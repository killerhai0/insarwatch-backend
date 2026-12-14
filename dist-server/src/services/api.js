"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseTimestamp = parseTimestamp;
exports.parseReading = parseReading;
exports.parseReadings = parseReadings;
exports.fetchReadings = fetchReadings;
function asRecord(value) {
    if (typeof value !== 'object' || value === null || Array.isArray(value))
        return null;
    return value;
}
function asFiniteNumber(value) {
    if (typeof value === 'number' && Number.isFinite(value))
        return value;
    if (typeof value === 'string' && value.trim().length > 0) {
        const parsed = Number(value);
        return Number.isFinite(parsed) ? parsed : null;
    }
    return null;
}
function asString(value) {
    if (typeof value === 'string' && value.trim().length > 0)
        return value.trim();
    if (typeof value === 'number' && Number.isFinite(value))
        return String(value);
    return null;
}
function parseTimestamp(value) {
    if (typeof value === 'number' && Number.isFinite(value)) {
        return value > 1_000_000_000_000 ? value : value * 1_000;
    }
    if (typeof value === 'string') {
        const trimmed = value.trim();
        if (trimmed.length === 0)
            return null;
        if (/^\d+$/.test(trimmed)) {
            return parseTimestamp(Number(trimmed));
        }
        const parsed = Date.parse(trimmed);
        return Number.isFinite(parsed) ? parsed : null;
    }
    return null;
}
function parseReading(value) {
    const raw = asRecord(value);
    if (!raw)
        return null;
    const sensorId = asString(raw.sensor_id ?? raw.sensorId ?? raw.sensor);
    const timestamp = parseTimestamp(raw.timestamp ?? raw.created_at ?? raw.createdAt ?? raw.time);
    const pitch = asFiniteNumber(raw.pitch);
    const roll = asFiniteNumber(raw.roll);
    if (!sensorId || timestamp === null || (pitch === null && roll === null)) {
        return null;
    }
    const rawId = asString(raw.id);
    const id = rawId ?? `${sensorId}-${timestamp}`;
    return {
        id,
        sensorId,
        timestamp,
        pitch,
        roll,
        temperature: asFiniteNumber(raw.temp ?? raw.temperature),
        humidity: asFiniteNumber(raw.hum ?? raw.humidity),
        lat: asFiniteNumber(raw.lat ?? raw.latitude),
        lng: asFiniteNumber(raw.lng ?? raw.longitude),
    };
}
function parseReadings(payload) {
    let list = [];
    if (Array.isArray(payload)) {
        list = payload;
    }
    else {
        const record = asRecord(payload);
        const data = record?.data ?? record?.lecturas ?? record?.readings;
        if (Array.isArray(data)) {
            list = data;
        }
        else if (data !== undefined && data !== null && asRecord(data)) {
            list = [data];
        }
        else if (record) {
            list = [payload];
        }
    }
    const readings = [];
    for (const item of list) {
        const reading = parseReading(item);
        if (reading)
            readings.push(reading);
    }
    return readings;
}
async function fetchReadings(apiUrl, signal) {
    const trimmed = apiUrl.trim();
    if (!/^https?:\/\//i.test(trimmed)) {
        throw new Error('La URL de la API debe iniciar con http:// o https://');
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);
    try {
        const response = await fetch(trimmed, {
            headers: { Accept: 'application/json' },
            signal: signal ?? controller.signal,
        });
        if (!response.ok) {
            throw new Error(`La API respondió HTTP ${response.status}`);
        }
        const payload = await response.json();
        return parseReadings(payload);
    }
    catch (cause) {
        if (cause instanceof Error && cause.name === 'AbortError') {
            throw new Error('La API tardó demasiado en responder');
        }
        throw cause;
    }
    finally {
        clearTimeout(timeout);
    }
}
//# sourceMappingURL=api.js.map