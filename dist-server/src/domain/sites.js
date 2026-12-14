"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_SITE_ID = exports.SITE_LIST = exports.SITES = void 0;
exports.getSite = getSite;
exports.degreesToMillimeters = degreesToMillimeters;
/**
 * Factores de conversión entregados para el piloto.
 * 1 grado de inclinación equivale a 73,84 mm en Silvania y 91,53 mm en Fusagasugá.
 */
exports.SITES = {
    silvania: {
        id: 'silvania',
        name: 'Silvania',
        department: 'Cundinamarca',
        mmPerDegree: 73.84,
    },
    fusa: {
        id: 'fusa',
        name: 'Fusagasugá',
        department: 'Cundinamarca',
        mmPerDegree: 91.53,
    },
};
exports.SITE_LIST = [exports.SITES.silvania, exports.SITES.fusa];
/** Sede que se usa mientras un sensor no tenga una asignación explícita. */
exports.DEFAULT_SITE_ID = 'silvania';
function getSite(siteId) {
    return exports.SITES[siteId];
}
/** Convierte un cambio angular a desplazamiento absoluto en milímetros. */
function degreesToMillimeters(degrees, siteId) {
    return Math.abs(degrees) * getSite(siteId).mmPerDegree;
}
//# sourceMappingURL=sites.js.map