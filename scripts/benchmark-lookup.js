import { performance } from 'node:perf_hooks';
import { newId, newReference } from '../src/domain/ids.js';

// Double BOOKINGS and run again: which time grows, and which stays flat?
const BOOKINGS = 100_000;
const LOOKUPS = 500;

const list = [];
const map = new Map();
for (let i = 0; i < BOOKINGS; i++) {
  const booking = { id: newId(), reference: newReference(10), quantity: 1 };
  list.push(booking);
  map.set(booking.reference, booking);
}

// Look up references spread across the whole list (including near the end).
const targets = [];
for (let i = 0; i < LOOKUPS; i++) {
  targets.push(list[Math.floor((i / LOOKUPS) * BOOKINGS)].reference);
}

let start = performance.now();
for (const ref of targets) list.find((b) => b.reference === ref);
const arrayMs = performance.now() - start;

start = performance.now();
for (const ref of targets) map.get(ref);
const mapMs = performance.now() - start;

console.log(`${LOOKUPS} lookups among ${BOOKINGS.toLocaleString()} bookings`);
console.log(`Array.find  O(n): ${arrayMs.toFixed(2)} ms`);
console.log(`Map.get     O(1): ${mapMs.toFixed(2)} ms`);
console.log(`Map was about ${Math.round(arrayMs / Math.max(mapMs, 0.001))}x faster`);
