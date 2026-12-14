"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WINDOW_MS = void 0;
exports.evaluateWindow = evaluateWindow;
exports.evaluateAxis = evaluateAxis;
const types_1 = require("./types");
const velocity_1 = require("./velocity");
exports.WINDOW_MS = {
    hourly: 60 * 60 * 1000,
    daily: 24 * 60 * 60 * 1000,
};
function sortPoints(readings, axis, windowEnd) {
    const points = [];
    for (const reading of readings) {
        if (reading.timestamp > windowEnd)
            continue;
        const value = (0, types_1.axisValue)(reading, axis);
        if (value === null)
            continue;
        points.push({ timestamp: reading.timestamp, value });
    }
    points.sort((left, right) => left.timestamp - right.timestamp);
    return points;
}
function findBaselineIndex(points, windowStart, maxGapMs) {
    for (let index = points.length - 1; index >= 0; index -= 1) {
        const point = points[index];
        if (!point || point.timestamp > windowStart)
            continue;
        if (windowStart - point.timestamp <= maxGapMs)
            return index;
        break;
    }
    for (let index = 0; index < points.length; index += 1) {
        const point = points[index];
        if (point && point.timestamp >= windowStart)
            return index;
    }
    return -1;
}
/**
 * Acumulado neto de una ventana móvil.
 *
 * Se toma como referencia la última lectura en o antes del inicio de la
 * ventana. Si no existe, se usa la primera lectura disponible dentro de la
 * ventana y se reporta una cobertura parcial.
 */
function evaluateWindow(readings, axis, windowEnd, window, mmPerDegree) {
    const points = sortPoints(readings, axis, windowEnd);
    if (points.length === 0)
        return null;
    const windowStart = windowEnd - exports.WINDOW_MS[window];
    const maxBaselineGap = Math.min(10 * 60 * 1000, exports.WINDOW_MS[window] / 12);
    const baselineIndex = findBaselineIndex(points, windowStart, maxBaselineGap);
    const baseline = points[baselineIndex];
    const current = points[points.length - 1];
    if (!baseline || !current)
        return null;
    const deltaDegrees = current.value - baseline.value;
    const displacementMm = Math.abs(deltaDegrees) * mmPerDegree;
    const coverage = baseline.timestamp <= windowStart
        ? 1
        : Math.min(1, Math.max(0, (windowEnd - baseline.timestamp) / exports.WINDOW_MS[window]));
    return {
        window,
        windowStart,
        windowEnd,
        baselineTimestamp: baseline.timestamp,
        deltaDegrees,
        displacementMm,
        sampleCount: points.length - baselineIndex,
        coverage,
        velocityClass: (0, velocity_1.classify)(displacementMm, window),
    };
}
function evaluateAxis(readings, axis, mmPerDegree) {
    let latestTimestamp = null;
    let currentDegrees = null;
    for (const reading of readings) {
        const value = (0, types_1.axisValue)(reading, axis);
        if (value === null)
            continue;
        if (latestTimestamp === null || reading.timestamp >= latestTimestamp) {
            latestTimestamp = reading.timestamp;
            currentDegrees = value;
        }
    }
    if (latestTimestamp === null || currentDegrees === null)
        return null;
    const hourly = evaluateWindow(readings, axis, latestTimestamp, 'hourly', mmPerDegree);
    const daily = evaluateWindow(readings, axis, latestTimestamp, 'daily', mmPerDegree);
    const hourlyLevel = hourly?.velocityClass.level ?? 1;
    const dailyLevel = daily?.velocityClass.level ?? 1;
    const alertClass = Math.max(hourlyLevel, dailyLevel);
    const triggerWindow = hourlyLevel >= dailyLevel ? (hourly ? 'hourly' : daily ? 'daily' : null) : daily ? 'daily' : null;
    return {
        axis,
        currentDegrees,
        latestTimestamp,
        hourly,
        daily,
        alertClass,
        triggerWindow,
    };
}
//# sourceMappingURL=accumulate.js.map