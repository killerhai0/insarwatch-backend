"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.axisValue = axisValue;
function axisValue(reading, axis) {
    const value = reading[axis];
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
}
//# sourceMappingURL=types.js.map