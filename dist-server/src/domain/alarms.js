"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ALARM_SOUNDS = exports.DEFAULT_ALARM_SOUND_ID = void 0;
exports.getAlarmSound = getAlarmSound;
exports.isAlarmSoundId = isAlarmSoundId;
exports.DEFAULT_ALARM_SOUND_ID = 'siren';
exports.ALARM_SOUNDS = [
    {
        id: 'siren',
        name: 'Sirena clásica',
        description: 'Barrido ascendente-descendente, tipo alarma de emergencia.',
        file: 'siren.wav',
    },
    {
        id: 'two_tone',
        name: 'Doble tono',
        description: 'Dos tonos alternados, tipo ambulancia.',
        file: 'two_tone.wav',
    },
    {
        id: 'pulse',
        name: 'Pulso rápido',
        description: 'Pitidos agudos y rápidos, tipo detector de humo.',
        file: 'pulse.wav',
    },
    {
        id: 'klaxon',
        name: 'Klaxon grave',
        description: 'Tono bajo y pulsante, urgente y penetrante.',
        file: 'klaxon.wav',
    },
    {
        id: 'ascending',
        name: 'Sirena ascendente',
        description: 'Rampa continua de grave a agudo.',
        file: 'ascending.wav',
    },
];
function getAlarmSound(id) {
    return exports.ALARM_SOUNDS.find((sound) => sound.id === id) ?? exports.ALARM_SOUNDS[0];
}
function isAlarmSoundId(value) {
    return typeof value === 'string' && exports.ALARM_SOUNDS.some((sound) => sound.id === value);
}
//# sourceMappingURL=alarms.js.map