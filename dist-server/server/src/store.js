"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.emptyState = emptyState;
exports.loadState = loadState;
exports.saveState = saveState;
const promises_1 = require("node:fs/promises");
const node_path_1 = require("node:path");
function emptyState() {
    return {
        devices: {},
        gates: {},
        readings: [],
        savedAt: 0,
    };
}
function isRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
async function loadState(file) {
    try {
        const raw = await (0, promises_1.readFile)(file, 'utf8');
        const parsed = JSON.parse(raw);
        if (!isRecord(parsed))
            return emptyState();
        const state = emptyState();
        if (isRecord(parsed.devices)) {
            for (const [token, value] of Object.entries(parsed.devices)) {
                if (!isRecord(value))
                    continue;
                const device = value;
                if (typeof device.platform !== 'string')
                    continue;
                if (typeof device.channelId !== 'string')
                    continue;
                if (typeof device.minAlertClass !== 'number')
                    continue;
                state.devices[token] = {
                    token,
                    provider: device.provider === 'fcm' ? 'fcm' : 'expo',
                    platform: device.platform === 'ios' ? 'ios' : 'android',
                    channelId: device.channelId,
                    soundFile: typeof device.soundFile === 'string' ? device.soundFile : null,
                    minAlertClass: device.minAlertClass,
                    sensorSites: isRecord(device.sensorSites) ? device.sensorSites : {},
                    notificationsEnabled: device.notificationsEnabled !== false,
                    registeredAt: typeof device.registeredAt === 'number' ? device.registeredAt : Date.now(),
                    updatedAt: typeof device.updatedAt === 'number' ? device.updatedAt : Date.now(),
                };
            }
        }
        if (isRecord(parsed.gates)) {
            for (const [token, value] of Object.entries(parsed.gates)) {
                if (!isRecord(value))
                    continue;
                const entries = {};
                for (const [key, entryValue] of Object.entries(value)) {
                    if (!isRecord(entryValue))
                        continue;
                    const entry = entryValue;
                    if (typeof entry.level === 'number' &&
                        typeof entry.at === 'number' &&
                        typeof entry.timestamp === 'number') {
                        entries[key] = {
                            level: entry.level,
                            at: entry.at,
                            timestamp: entry.timestamp,
                        };
                    }
                }
                state.gates[token] = entries;
            }
        }
        if (Array.isArray(parsed.readings)) {
            state.readings = parsed.readings;
        }
        state.savedAt = typeof parsed.savedAt === 'number' ? parsed.savedAt : 0;
        return state;
    }
    catch {
        return emptyState();
    }
}
async function saveState(file, state) {
    await (0, promises_1.mkdir)((0, node_path_1.dirname)(file), { recursive: true });
    state.savedAt = Date.now();
    const temporary = `${file}.tmp`;
    await (0, promises_1.writeFile)(temporary, JSON.stringify(state), { encoding: 'utf8', mode: 0o600 });
    await (0, promises_1.rename)(temporary, file);
}
//# sourceMappingURL=store.js.map