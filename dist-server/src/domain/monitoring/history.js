"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.READING_HISTORY_MS = void 0;
exports.mergeReadings = mergeReadings;
exports.READING_HISTORY_MS = 26 * 60 * 60 * 1000;
function readingKey(reading) {
    return `${reading.sensorId}:${reading.timestamp}`;
}
/**
 * Une lecturas nuevas con el historial en memoria, elimina duplicados y poda
 * todo lo anterior a la retención indicada.
 *
 * La poda se calcula desde la lectura más reciente, no desde el reloj local,
 * para no perder datos si el sensor va con retraso.
 */
function mergeReadings(existing, incoming, retainMs = exports.READING_HISTORY_MS) {
    const byKey = new Map();
    for (const reading of existing) {
        byKey.set(readingKey(reading), reading);
    }
    for (const reading of incoming) {
        const key = readingKey(reading);
        const previous = byKey.get(key);
        if (!previous || reading.timestamp >= previous.timestamp) {
            byKey.set(key, reading);
        }
    }
    const all = Array.from(byKey.values());
    const groups = new Map();
    for (const reading of all) {
        const group = groups.get(reading.sensorId);
        if (group) {
            group.push(reading);
        }
        else {
            groups.set(reading.sensorId, [reading]);
        }
    }
    const result = [];
    for (const group of groups.values()) {
        group.sort((left, right) => left.timestamp - right.timestamp);
        const newest = group[group.length - 1];
        if (!newest)
            continue;
        const cutoff = newest.timestamp - retainMs;
        for (const reading of group) {
            if (reading.timestamp >= cutoff)
                result.push(reading);
        }
    }
    result.sort((left, right) => left.timestamp - right.timestamp);
    return result;
}
//# sourceMappingURL=history.js.map