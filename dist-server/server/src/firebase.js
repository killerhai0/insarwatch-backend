"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.initFirebaseAdmin = initFirebaseAdmin;
exports.firebaseReady = firebaseReady;
exports.sendFcmNotification = sendFcmNotification;
const app_1 = require("firebase-admin/app");
const messaging_1 = require("firebase-admin/messaging");
let initialized = false;
function initFirebaseAdmin() {
    if (initialized)
        return true;
    if ((0, app_1.getApps)().length > 0) {
        initialized = true;
        return true;
    }
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
    if (!raw)
        return false;
    try {
        const serviceAccount = JSON.parse(raw);
        (0, app_1.initializeApp)({ credential: (0, app_1.cert)(serviceAccount) });
        initialized = true;
        return true;
    }
    catch (cause) {
        console.error('[firebase] no se pudo inicializar Firebase Admin');
        console.error('[firebase] detalle:', cause instanceof Error ? cause.message : cause);
        return false;
    }
}
function firebaseReady() {
    return initFirebaseAdmin();
}
async function sendFcmNotification(device, title, body, data = {}) {
    if (!initFirebaseAdmin()) {
        throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON no está configurado');
    }
    // En Android el sonido y la vibración los define el canal de notificación
    // que la app registró (insar-alert-<tono>-<v|n>). Enviar "sound" aquí puede
    // hacer que FCM marque la notificación como silenciosa si no lo resuelve.
    const message = {
        token: device.token,
        notification: { title, body },
        android: {
            priority: 'high',
            notification: {
                channelId: device.channelId,
                priority: 'max',
                defaultVibrateTimings: false,
            },
        },
        data,
    };
    await (0, messaging_1.getMessaging)().send(message);
}
//# sourceMappingURL=firebase.js.map