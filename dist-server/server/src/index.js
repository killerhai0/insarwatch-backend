"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const node_crypto_1 = require("node:crypto");
const node_http_1 = require("node:http");
const monitoring_1 = require("../../src/domain/monitoring");
const alarms_1 = require("../../src/domain/alarms");
const api_1 = require("../../src/services/api");
const firebase_1 = require("./firebase");
const config_1 = require("./config");
const push_1 = require("./push");
const store_1 = require("./store");
const config = (0, config_1.loadServerConfig)();
const SOUND_FILES = new Set(alarms_1.ALARM_SOUNDS.map((sound) => sound.file));
const CHANNEL_PATTERN = /^insar-alert-(silent|[a-z_]+)-[vn]$/;
const SAVE_INTERVAL_MS = 5 * 60 * 1000;
let state = (0, store_1.emptyState)();
let server = null;
let timer = null;
let lastPollAt = null;
let lastError = null;
let lastPushAt = null;
let lastPushError = null;
let lastPushCount = 0;
let lastSaveAt = 0;
let polling = false;
function isRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function setCors(response) {
    response.setHeader('Access-Control-Allow-Origin', '*');
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    response.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
}
function json(response, status, body) {
    setCors(response);
    response.statusCode = status;
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    response.end(JSON.stringify(body));
}
function readBody(request) {
    return new Promise((resolve, reject) => {
        const chunks = [];
        let size = 0;
        request.on('data', (chunk) => {
            size += chunk.length;
            if (size > 64 * 1024) {
                reject(new Error('Cuerpo demasiado grande'));
                request.destroy();
                return;
            }
            chunks.push(chunk);
        });
        request.on('end', () => {
            if (chunks.length === 0) {
                resolve(null);
                return;
            }
            try {
                resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
            }
            catch {
                reject(new Error('JSON inválido'));
            }
        });
        request.on('error', reject);
    });
}
function authorized(request) {
    if (!config.registrationSecret)
        return true;
    const header = request.headers.authorization ?? '';
    const expected = `Bearer ${config.registrationSecret}`;
    const left = Buffer.from(header);
    const right = Buffer.from(expected);
    return left.length === right.length && (0, node_crypto_1.timingSafeEqual)(left, right);
}
function parseSensorSites(value) {
    if (value === undefined)
        return {};
    if (!isRecord(value))
        return null;
    const entries = Object.entries(value);
    if (entries.length > 200)
        return null;
    const result = {};
    for (const [sensorId, siteId] of entries) {
        if (sensorId.length === 0 || sensorId.length > 64)
            return null;
        if (siteId !== 'silvania' && siteId !== 'fusa')
            return null;
        result[sensorId] = siteId;
    }
    return result;
}
async function persist(force) {
    const now = Date.now();
    if (!force && now - lastSaveAt < SAVE_INTERVAL_MS)
        return;
    await (0, store_1.saveState)(config.dataFile, state);
    lastSaveAt = now;
}
async function poll() {
    if (polling)
        return;
    polling = true;
    try {
        const incoming = await (0, api_1.fetchReadings)(config.apiUrl);
        state.readings = (0, monitoring_1.mergeReadings)(state.readings, incoming, config.readingRetentionMs);
        const now = Date.now();
        const expoMessages = [];
        const fcmPending = [];
        const pending = [];
        for (const device of Object.values(state.devices)) {
            if (!device.notificationsEnabled)
                continue;
            const mmPerDegreeBySensor = {};
            for (const [sensorId, siteId] of Object.entries(device.sensorSites)) {
                mmPerDegreeBySensor[sensorId] = (0, monitoring_1.getSite)(siteId).mmPerDegree;
            }
            const evaluations = (0, monitoring_1.evaluateSensors)(state.readings, {
                mmPerDegree: (0, monitoring_1.getSite)(monitoring_1.DEFAULT_SITE_ID).mmPerDegree,
                mmPerDegreeBySensor,
                minAlertClass: device.minAlertClass,
                staleAfterMs: 15 * 60 * 1000,
                now,
            });
            const events = (0, monitoring_1.buildAlertEvents)(evaluations, device.minAlertClass);
            const gates = state.gates[device.token] ?? {};
            const activeKeys = new Set(events.map((event) => `${event.sensorId}:${event.axis}`));
            for (const key of Object.keys(gates)) {
                if (!activeKeys.has(key))
                    delete gates[key];
            }
            for (const event of events) {
                const key = `${event.sensorId}:${event.axis}`;
                if (!(0, monitoring_1.shouldNotify)(gates[key], event.level, event.timestamp, now, config.reAlertMs)) {
                    continue;
                }
                pending.push({
                    token: device.token,
                    key,
                    level: event.level,
                    timestamp: event.timestamp,
                });
                if (device.provider === 'fcm') {
                    fcmPending.push({
                        device,
                        key,
                        level: event.level,
                        timestamp: event.timestamp,
                        title: `${(0, monitoring_1.alertLevelLabel)(event.severity)} · Sensor ${event.sensorId}`,
                        body: event.message,
                        data: {
                            sensorId: event.sensorId,
                            axis: event.axis,
                            level: String(event.level),
                            window: event.window,
                            timestamp: String(event.timestamp),
                        },
                    });
                }
                else {
                    expoMessages.push((0, push_1.buildPushMessage)(event, device));
                }
            }
            state.gates[device.token] = gates;
        }
        const failures = [];
        if (expoMessages.length > 0) {
            const errors = await (0, push_1.sendPushMessages)(expoMessages, config.pushEndpoint, config.expoAccessToken);
            failures.push(...errors);
        }
        for (const item of fcmPending) {
            try {
                await (0, firebase_1.sendFcmNotification)(item.device, item.title, item.body, item.data);
            }
            catch (cause) {
                const message = cause instanceof Error ? cause.message : String(cause);
                failures.push(`FCM ${item.device.token.slice(0, 14)}…: ${message}`.slice(0, 240));
            }
        }
        const total = expoMessages.length + fcmPending.length;
        if (total > 0) {
            lastPushAt = Date.now();
            lastPushCount = total;
            lastPushError = failures.length > 0 ? failures.slice(0, 3).join(' | ') : null;
            if (failures.length === 0) {
                for (const item of pending) {
                    const gates = state.gates[item.token] ?? {};
                    gates[item.key] = { level: item.level, at: now, timestamp: item.timestamp };
                    state.gates[item.token] = gates;
                }
                console.log(`[poll] ${total} alerta(s) enviadas`);
            }
            else {
                console.warn('[poll] push con errores:', lastPushError);
            }
        }
        lastPollAt = Date.now();
        lastError = null;
        await persist(false);
    }
    catch (cause) {
        lastError = cause instanceof Error ? cause.message : String(cause);
        console.error('[poll] error:', lastError);
    }
    finally {
        polling = false;
    }
}
async function handleRegister(request, response) {
    if (!authorized(request)) {
        json(response, 401, { ok: false, error: 'No autorizado' });
        return;
    }
    const body = await readBody(request);
    if (!isRecord(body)) {
        json(response, 400, { ok: false, error: 'Cuerpo JSON inválido' });
        return;
    }
    const token = typeof body.token === 'string' ? body.token.trim() : '';
    const provider = body.provider === 'fcm' ? 'fcm' : 'expo';
    if (provider === 'expo' && !(0, push_1.isExpoPushToken)(token)) {
        json(response, 400, { ok: false, error: 'Token de Expo inválido' });
        return;
    }
    if (provider === 'fcm' && (token.length < 40 || token.length > 4_096 || /\s/.test(token))) {
        json(response, 400, { ok: false, error: 'Token FCM inválido' });
        return;
    }
    const platform = body.platform === 'ios' ? 'ios' : body.platform === 'android' ? 'android' : null;
    if (!platform) {
        json(response, 400, { ok: false, error: 'platform debe ser android o ios' });
        return;
    }
    const channelId = typeof body.channelId === 'string' && CHANNEL_PATTERN.test(body.channelId)
        ? body.channelId
        : null;
    if (!channelId) {
        json(response, 400, { ok: false, error: 'channelId inválido' });
        return;
    }
    let soundFile = null;
    if (body.soundFile !== undefined && body.soundFile !== null) {
        if (typeof body.soundFile !== 'string' || !SOUND_FILES.has(body.soundFile)) {
            json(response, 400, { ok: false, error: 'soundFile inválido' });
            return;
        }
        soundFile = body.soundFile;
    }
    const minAlertClass = typeof body.minAlertClass === 'number'
        ? Math.round(body.minAlertClass)
        : Number.NaN;
    if (!Number.isInteger(minAlertClass) || minAlertClass < 1 || minAlertClass > 7) {
        json(response, 400, { ok: false, error: 'minAlertClass debe estar entre 1 y 7' });
        return;
    }
    const sensorSites = parseSensorSites(body.sensorSites);
    if (!sensorSites) {
        json(response, 400, { ok: false, error: 'sensorSites inválido' });
        return;
    }
    const existing = state.devices[token];
    if (!existing && Object.keys(state.devices).length >= config.maxDevices) {
        json(response, 429, { ok: false, error: 'Máximo de dispositivos alcanzado' });
        return;
    }
    const now = Date.now();
    const device = {
        token,
        provider,
        platform,
        channelId,
        soundFile,
        minAlertClass,
        sensorSites,
        notificationsEnabled: body.notificationsEnabled !== false,
        registeredAt: existing?.registeredAt ?? now,
        updatedAt: now,
    };
    state.devices[token] = device;
    if (!state.gates[token])
        state.gates[token] = {};
    await persist(true);
    console.log(`[register] ${platform} ${token.slice(0, 22)}… (${Object.keys(state.devices).length} dispositivos)`);
    json(response, 200, {
        ok: true,
        devices: Object.keys(state.devices).length,
    });
}
async function handleUnregister(request, response) {
    if (!authorized(request)) {
        json(response, 401, { ok: false, error: 'No autorizado' });
        return;
    }
    const body = await readBody(request);
    if (!isRecord(body) || typeof body.token !== 'string') {
        json(response, 400, { ok: false, error: 'Falta token' });
        return;
    }
    delete state.devices[body.token];
    delete state.gates[body.token];
    await persist(true);
    json(response, 200, { ok: true });
}
async function handleTest(request, response) {
    if (!authorized(request)) {
        json(response, 401, { ok: false, error: 'No autorizado' });
        return;
    }
    const body = await readBody(request);
    if (!isRecord(body) || typeof body.token !== 'string') {
        json(response, 400, { ok: false, error: 'Falta token' });
        return;
    }
    const device = state.devices[body.token];
    if (!device) {
        json(response, 404, { ok: false, error: 'Dispositivo no registrado' });
        return;
    }
    if (device.provider === 'fcm') {
        let errors = [];
        try {
            await (0, firebase_1.sendFcmNotification)(device, 'Prueba de alerta · INSAR Watch', 'El servidor push está enviando notificaciones correctamente.', { test: 'true' });
        }
        catch (cause) {
            errors = [cause instanceof Error ? cause.message : String(cause)];
        }
        json(response, errors.length > 0 ? 502 : 200, {
            ok: errors.length === 0,
            errors,
        });
        return;
    }
    const errors = await (0, push_1.sendPushMessages)([(0, push_1.buildTestPush)(device)], config.pushEndpoint, config.expoAccessToken);
    json(response, errors.length > 0 ? 502 : 200, {
        ok: errors.length === 0,
        errors,
    });
}
async function handleRequest(request, response) {
    setCors(response);
    if (request.method === 'OPTIONS') {
        response.statusCode = 204;
        response.end();
        return;
    }
    const url = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`);
    if (request.method === 'GET' && url.pathname === '/health') {
        json(response, 200, {
            ok: true,
            service: 'insar-push',
            firebaseReady: (0, firebase_1.firebaseReady)(),
            devices: Object.keys(state.devices).length,
            readings: state.readings.length,
            apiUrl: config.apiUrl,
            pollSeconds: config.pollSeconds,
            lastPollAt,
            lastError,
            lastPushAt,
            lastPushError,
            lastPushCount,
            savedAt: state.savedAt,
        });
        return;
    }
    if (request.method === 'GET' && url.pathname === '/') {
        json(response, 200, {
            ok: true,
            service: 'insar-push',
            endpoints: ['/health', '/register', '/unregister', '/test'],
        });
        return;
    }
    if (request.method === 'POST' && url.pathname === '/register') {
        await handleRegister(request, response);
        return;
    }
    if (request.method === 'POST' && url.pathname === '/unregister') {
        await handleUnregister(request, response);
        return;
    }
    if (request.method === 'POST' && url.pathname === '/test') {
        await handleTest(request, response);
        return;
    }
    json(response, 404, { ok: false, error: 'Ruta no encontrada' });
}
async function shutdown() {
    if (timer)
        clearInterval(timer);
    await (0, store_1.saveState)(config.dataFile, state).catch((cause) => {
        console.error('[shutdown] no se pudo guardar:', cause);
    });
    server?.close();
    process.exit(0);
}
async function main() {
    state = await (0, store_1.loadState)(config.dataFile);
    lastSaveAt = Date.now();
    server = (0, node_http_1.createServer)((request, response) => {
        void handleRequest(request, response).catch((cause) => {
            console.error('[http] error:', cause);
            if (!response.headersSent) {
                json(response, 500, { ok: false, error: 'Error interno' });
            }
            else {
                response.end();
            }
        });
    });
    server.listen(config.port, () => {
        console.log(`[insar-push] escuchando en :${config.port}`);
        console.log(`[insar-push] API: ${config.apiUrl}`);
        console.log(`[insar-push] dispositivos: ${Object.keys(state.devices).length}`);
    });
    await poll();
    timer = setInterval(() => {
        void poll();
    }, config.pollSeconds * 1000);
}
process.on('SIGINT', () => {
    void shutdown();
});
process.on('SIGTERM', () => {
    void shutdown();
});
void main().catch((cause) => {
    console.error('[insar-push] no se pudo iniciar:', cause);
    process.exit(1);
});
//# sourceMappingURL=index.js.map