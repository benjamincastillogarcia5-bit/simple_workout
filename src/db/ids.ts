import { getRandomBytes } from 'expo-crypto';

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

// UUID v7: los primeros 48 bits son el timestamp, así los ids creados sin conexión quedan ordenados.
export function uuidv7() {
  const bytes = getRandomBytes(16);
  const ms = Date.now();
  for (let i = 0; i < 6; i++) bytes[i] = Math.floor(ms / 2 ** (8 * (5 - i))) % 256;
  bytes[6] = (bytes[6] & 0x0f) | 0x70;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const h = hex(bytes);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

// Reloj lógico híbrido: ordena los cambios entre dispositivos aunque sus relojes no coincidan.
// Formato ordenable como texto: milisegundos, contador y dispositivo.
let deviceId = 'local';
let lastMs = 0;
let counter = 0;

export function setDeviceId(id: string) {
  deviceId = id;
}

export function stamp() {
  const now = Date.now();
  if (now > lastMs) {
    lastMs = now;
    counter = 0;
  } else {
    counter++;
  }
  return `${lastMs.toString(36).padStart(9, '0')}:${counter.toString(36).padStart(4, '0')}:${deviceId}`;
}
