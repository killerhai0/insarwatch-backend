"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.shouldNotify = shouldNotify;
/**
 * Decide si una alerta debe notificarse de nuevo.
 *
 * - La primera vez siempre avisa.
 * - Avisa si sube la clase.
 * - Si la clase se mantiene, solo reavisa cuando hay una lectura nueva y
 *   pasó el tiempo mínimo de reaviso.
 */
function shouldNotify(previous, level, timestamp, now, reAlertMs) {
    if (!previous)
        return true;
    if (level > previous.level)
        return true;
    return timestamp > previous.timestamp && now - previous.at >= reAlertMs;
}
//# sourceMappingURL=notificationGate.js.map