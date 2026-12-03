import { randomInt, randomUUID } from 'node:crypto';

// Ids: random UUIDs from node:crypto (never Math.random).
export function newId() {
  return randomUUID();
}

// References: short codes people can read aloud. No 0/O, 1/I/L lookalikes.
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

export function newReference(length = 8) {
  let ref = '';
  for (let i = 0; i < length; i++) {
    ref += ALPHABET[randomInt(ALPHABET.length)];
  }
  return ref;
}
