"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.evaluateSensors = evaluateSensors;
exports.buildAlertEvents = buildAlertEvents;
const accumulate_1 = require("./accumulate");
const velocity_1 = require("./velocity");
function groupBySensor(readings) {
    const groups = new Map();
    for (const reading of readings) {
        const existing = groups.get(reading.sensorId);
        if (existing) {
            existing.push(reading);
        }
        else {
            groups.set(reading.sensorId, [reading]);
        }
    }
    for (const group of groups.values()) {
        group.sort((left, right) => left.timestamp - right.timestamp);
    }
    return groups;
}
function evaluateSensors(readings, options) {
    const groups = groupBySensor(readings);
    const evaluations = [];
    for (const [sensorId, sensorReadings] of groups) {
        const latest = sensorReadings[sensorReadings.length - 1];
        if (!latest)
            continue;
        const axes = [];
        const mmPerDegree = options.mmPerDegreeBySensor?.[sensorId] ?? options.mmPerDegree;
        for (const axis of ['pitch', 'roll']) {
            const evaluation = (0, accumulate_1.evaluateAxis)(sensorReadings, axis, mmPerDegree);
            if (evaluation)
                axes.push(evaluation);
        }
        if (axes.length === 0)
            continue;
        const alertClass = axes.reduce((highest, axis) => Math.max(highest, axis.alertClass), 1);
        const ageMs = Math.max(0, options.now - latest.timestamp);
        evaluations.push({
            sensorId,
            latest,
            axes,
            alertClass,
            alertLevel: (0, velocity_1.alertLevelFor)(alertClass),
            stale: ageMs > options.staleAfterMs,
            ageMs,
            mmPerDegree,
        });
    }
    evaluations.sort((left, right) => {
        if (left.alertClass !== right.alertClass)
            return right.alertClass - left.alertClass;
        return left.sensorId.localeCompare(right.sensorId);
    });
    return evaluations;
}
function chooseTriggerWindow(axis) {
    if (axis.hourly && axis.daily) {
        return axis.hourly.velocityClass.level >= axis.daily.velocityClass.level ? axis.hourly : axis.daily;
    }
    return axis.hourly ?? axis.daily;
}
function buildAlertEvents(evaluations, minAlertClass) {
    const events = [];
    for (const sensor of evaluations) {
        for (const axis of sensor.axes) {
            if (axis.alertClass < minAlertClass)
                continue;
            const trigger = chooseTriggerWindow(axis);
            if (!trigger)
                continue;
            const velocityClass = (0, velocity_1.getVelocityClass)(axis.alertClass);
            const axisLabel = axis.axis === 'pitch' ? 'Pitch' : 'Roll';
            const windowLabel = trigger.window === 'hourly' ? '1 h' : '24 h';
            events.push({
                id: `${sensor.sensorId}:${axis.axis}:${trigger.window}:${velocityClass.level}`,
                sensorId: sensor.sensorId,
                axis: axis.axis,
                level: velocityClass.level,
                severity: (0, velocity_1.alertLevelFor)(velocityClass.level),
                window: trigger.window,
                displacementMm: trigger.displacementMm,
                deltaDegrees: trigger.deltaDegrees,
                hourly: axis.hourly,
                daily: axis.daily,
                timestamp: trigger.windowEnd,
                message: `${sensor.sensorId} · ${axisLabel}: clase ${velocityClass.level} (${velocityClass.name}), ${trigger.displacementMm.toLocaleString('es-CO', {
                    maximumFractionDigits: 2,
                })} mm acumulados en ${windowLabel}.`,
            });
        }
    }
    return events;
}
//# sourceMappingURL=evaluate.js.map