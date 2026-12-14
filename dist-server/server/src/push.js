"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isExpoPushToken = isExpoPushToken;
exports.buildPushMessage = buildPushMessage;
exports.buildTestPush = buildTestPush;
exports.sendPushMessages = sendPushMessages;
const monitoring_1 = require("../../src/domain/monitoring");
function isExpoPushToken(token) {
    return /^(ExponentPushToken|ExpoPushToken)\[[^\]]+\]$/.test(token);
}
/**
 * Android necesita un push de datos para que Expo construya la notificación y
 * respete el canal. Si enviamos title/body, FCM la muestra directamente y la
 * marca silenciosa cuando el payload no trae sonido.
 */
function androidDataMessage(device, title, body, extra) {
    return {
        to: device.token,
        priority: 'high',
        data: {
            alertTitle: title,
            alertBody: body,
            fromServer: 'true',
            channelId: device.channelId,
            sound: device.soundFile ?? 'default',
            vibrate: 'true',
            ...extra,
        },
    };
}
function buildPushMessage(event, device) {
    const title = `${(0, monitoring_1.alertLevelLabel)(event.severity)} · Sensor ${event.sensorId}`;
    if (device.platform === 'android') {
        return androidDataMessage(device, title, event.message, {
            sensorId: event.sensorId,
            axis: event.axis,
            level: String(event.level),
            window: event.window,
            timestamp: String(event.timestamp),
        });
    }
    return {
        to: device.token,
        title,
        body: event.message,
        sound: device.soundFile,
        channelId: device.channelId,
        priority: 'high',
        data: {
            sensorId: event.sensorId,
            axis: event.axis,
            level: event.level,
            window: event.window,
            timestamp: event.timestamp,
        },
    };
}
function buildTestPush(device) {
    const title = 'Prueba de alerta · INSAR Watch';
    const body = 'El servidor push está enviando notificaciones correctamente.';
    if (device.platform === 'android') {
        return androidDataMessage(device, title, body, { test: 'true' });
    }
    return {
        to: device.token,
        title,
        body,
        sound: device.soundFile,
        channelId: device.channelId,
        priority: 'high',
        data: { test: true },
    };
}
async function sendPushMessages(messages, endpoint, accessToken) {
    const errors = [];
    for (let index = 0; index < messages.length; index += 100) {
        const batch = messages.slice(index, index + 100);
        const headers = {
            'Content-Type': 'application/json',
            Accept: 'application/json',
        };
        if (accessToken)
            headers.Authorization = `Bearer ${accessToken}`;
        const response = await fetch(endpoint, {
            method: 'POST',
            headers,
            body: JSON.stringify(batch),
        });
        if (!response.ok) {
            const text = await response.text().catch(() => '');
            throw new Error(`Expo Push respondió HTTP ${response.status}: ${text.slice(0, 200)}`);
        }
        const payload = (await response.json().catch(() => null));
        for (const item of payload?.data ?? []) {
            if (item.status === 'error') {
                const detail = `${item.message ?? 'Expo Push error'} ${item.details ? JSON.stringify(item.details) : ''}`.trim();
                errors.push(detail.slice(0, 240));
                console.warn('[push] Expo Push error:', item.message, item.details);
            }
        }
    }
    return errors;
}
//# sourceMappingURL=push.js.map