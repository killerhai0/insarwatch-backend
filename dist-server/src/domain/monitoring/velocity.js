"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.VELOCITY_CLASSES = void 0;
exports.thresholdFor = thresholdFor;
exports.classify = classify;
exports.getVelocityClass = getVelocityClass;
exports.alertLevelFor = alertLevelFor;
exports.alertLevelLabel = alertLevelLabel;
/**
 * Clases de velocidad de una ladera (Cruden & Varnes).
 *
 * Los umbrales horarios y diarios salen de la tabla del piloto. En la fila de
 * "Muy rápida" la tabla trae 432.000 mm/día, pero 3 m/min equivalen a
 * 4.320.000 mm/día; se usa el valor coherente con la velocidad típica.
 */
exports.VELOCITY_CLASSES = [
    {
        level: 1,
        id: 'extremadamente-lenta',
        name: 'Extremadamente lenta',
        description: '< 16 mm/año',
        minMmPerSecond: 0,
        minHourlyMm: 0,
        minDailyMm: 0,
    },
    {
        level: 2,
        id: 'muy-lenta',
        name: 'Muy lenta',
        description: '16 mm/año',
        minMmPerSecond: 0.0000005,
        minHourlyMm: 0.001825,
        minDailyMm: 0.0432,
    },
    {
        level: 3,
        id: 'lenta',
        name: 'Lenta',
        description: '1,6 m/año',
        minMmPerSecond: 0.00005,
        minHourlyMm: 0.1825,
        minDailyMm: 4.32,
    },
    {
        level: 4,
        id: 'moderada',
        name: 'Moderada',
        description: '13 m/mes',
        minMmPerSecond: 0.005,
        minHourlyMm: 18.1,
        minDailyMm: 432,
    },
    {
        level: 5,
        id: 'rapida',
        name: 'Rápida',
        description: '1,8 m/hora',
        minMmPerSecond: 0.5,
        minHourlyMm: 1_800,
        minDailyMm: 43_200,
    },
    {
        level: 6,
        id: 'muy-rapida',
        name: 'Muy rápida',
        description: '3 m/min',
        minMmPerSecond: 50,
        minHourlyMm: 180_000,
        minDailyMm: 4_320_000,
    },
    {
        level: 7,
        id: 'extremadamente-rapida',
        name: 'Extremadamente rápida',
        description: '5 m/s',
        minMmPerSecond: 5_000,
        minHourlyMm: 18_000_000,
        minDailyMm: 432_000_000,
    },
];
const BASE_CLASS = exports.VELOCITY_CLASSES[0];
function firstClass() {
    const base = BASE_CLASS;
    if (!base)
        throw new Error('La tabla de clases de velocidad está vacía');
    return base;
}
function thresholdFor(velocityClass, window) {
    return window === 'hourly' ? velocityClass.minHourlyMm : velocityClass.minDailyMm;
}
/** Devuelve la clase más alta cuyo umbral ya fue alcanzado. */
function classify(displacementMm, window) {
    const value = Math.abs(displacementMm);
    for (let index = exports.VELOCITY_CLASSES.length - 1; index >= 0; index -= 1) {
        const candidate = exports.VELOCITY_CLASSES[index];
        if (candidate && value >= thresholdFor(candidate, window)) {
            return candidate;
        }
    }
    return firstClass();
}
function getVelocityClass(level) {
    return exports.VELOCITY_CLASSES.find((item) => item.level === level) ?? firstClass();
}
function alertLevelFor(level) {
    if (level >= 7)
        return 'critico';
    if (level >= 5)
        return 'peligro';
    if (level >= 4)
        return 'precaucion';
    return 'normal';
}
function alertLevelLabel(level) {
    switch (level) {
        case 'critico':
            return 'Crítico';
        case 'peligro':
            return 'Peligro';
        case 'precaucion':
            return 'Precaución';
        default:
            return 'Normal';
    }
}
//# sourceMappingURL=velocity.js.map