"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.loadServerConfig = loadServerConfig;
const node_path_1 = require("node:path");
function integer(value, fallback, min, max) {
    const parsed = Number.parseInt(value ?? '', 10);
    if (!Number.isFinite(parsed))
        return fallback;
    return Math.min(max, Math.max(min, parsed));
}
const LEGACY_API_URL = 'https://sensorinsar.ddns.net/api/lecturas';
const DEFAULT_API_URL = 'https://monitoreosat.com/api/lecturas';
function loadServerConfig(env = process.env) {
    const rawApiUrl = (env.API_URL ?? '').trim();
    // Render conserva la variable API_URL con la URL anterior. La migramos para
    // que el servidor no quede consultando un dominio que ya no resuelve.
    const apiUrl = rawApiUrl.length === 0 || rawApiUrl === LEGACY_API_URL
        ? DEFAULT_API_URL
        : rawApiUrl;
    if (!/^https?:\/\//i.test(apiUrl)) {
        throw new Error('API_URL debe iniciar con http:// o https://');
    }
    return {
        port: integer(env.PORT, 8787, 1, 65_535),
        apiUrl,
        pollSeconds: integer(env.POLL_SECONDS, 20, 10, 3_600),
        dataFile: (0, node_path_1.resolve)(env.DATA_FILE ?? 'server/data/state.json'),
        registrationSecret: env.REGISTRATION_SECRET?.trim() || null,
        expoAccessToken: env.EXPO_ACCESS_TOKEN?.trim() || null,
        pushEndpoint: env.PUSH_ENDPOINT?.trim() || 'https://exp.host/--/api/v2/push/send',
        reAlertMs: integer(env.REALERT_MINUTES, 30, 1, 1_440) * 60 * 1000,
        readingRetentionMs: integer(env.READING_RETENTION_HOURS, 26, 2, 72) * 60 * 60 * 1000,
        maxDevices: integer(env.MAX_DEVICES, 1_000, 1, 100_000),
    };
}
//# sourceMappingURL=config.js.map