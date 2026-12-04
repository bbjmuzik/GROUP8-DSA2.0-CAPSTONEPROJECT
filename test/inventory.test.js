import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addTier,
  bookTickets,
  cancelBooking,
  createEvent,
  createStore,
  joinWaitlist,
  listEventSummaries,
  publishEvent,
  seatsLeft,
  unpublishEvent,
} from '../src/domain/inventory.js';

const validEvent = {
  title: 'Lagos Tech Meetup',
  city: 'Lagos',
  venue: 'Landmark Centre',
  date: '2026-12-20T17:00:00.000Z',
};

function storeWithTier(capacity = 3) {
  const store = createStore();
  const event = createEvent(store, validEvent);
  const tier = addTier(store, event.id, { name: 'General', priceCents: 500000, capacity });
  return { store, event, tier };
}

// ---------- S02: create an event ----------

test('S02: a valid event is saved as a draft with a new id, not on the public list', () => {
  const store = createStore();
  const event = createEvent(store, validEvent);
  assert.equal(event.status, 'draft');
  assert.ok(event.id);
  assert.equal(store.events.size, 1);
  assert.deepEqual(listEventSummaries(store), []);
});

test('S02: missing title or city, or a fake date, is rejected with VALIDATION and nothing is saved', () => {
  const store = createStore();
  assert.throws(() => createEvent(store, { ...validEvent, title: '' }), { code: 'VALIDATION' });
  assert.throws(() => createEvent(store, { ...validEvent, city: undefined }), { code: 'VALIDATION' });
  assert.throws(() => createEvent(store, { ...validEvent, date: 'not a date' }), { code: 'VALIDATION' });
  assert.equal(store.events.size, 0);
});

// ---------- S03: add ticket tiers ----------

test('S03: a tier is saved with 0 sold and all seats left', () => {
  const { store, tier } = storeWithTier(100);
  assert.equal(tier.sold, 0);
  assert.equal(tier.priceCents, 500000);
  assert.equal(seatsLeft(store, tier.id), 100);
});

test('S03: a price that is not a whole number, or capacity below 1, is rejected with VALIDATION', () => {
  const { store, event } = storeWithTier();
  assert.throws(() => addTier(store, event.id, { name: 'X', priceCents: 99.5, capacity: 5 }), { code: 'VALIDATION' });
  assert.throws(() => addTier(store, event.id, { name: 'X', priceCents: 100, capacity: 0 }), { code: 'VALIDATION' });
});

test('S03: adding a tier to an unknown event is rejected with NOT_FOUND', () => {
  const store = createStore();
  assert.throws(
    () => addTier(store, 'missing', { name: 'X', priceCents: 100, capacity: 5 }),
    { code: 'NOT_FOUND' },
  );
});

// ---------- S04: publish and unpublish (criteria written by the class) ----------

test('S04: publishing an event with a tier puts it on the public list', () => {
  const { store, event } = storeWithTier();
  publishEvent(store, event.id);
  const list = listEventSummaries(store);
  assert.equal(list.length, 1);
  assert.equal(list[0].id, event.id);
});

test('S04: publishing an event with no tiers is rejected with INVALID_STATE and it stays a draft', () => {
  const store = createStore();
  const event = createEvent(store, validEvent);
  assert.throws(() => publishEvent(store, event.id), { code: 'INVALID_STATE' });
  assert.equal(store.events.get(event.id).status, 'draft');
});

test('S04: unpublishing removes the event from the public list but keeps it as a draft', () => {
  const { store, event } = storeWithTier();
  publishEvent(store, event.id);
  unpublishEvent(store, event.id);
  assert.deepEqual(listEventSummaries(store), []);
  assert.equal(listEventSummaries(store, { publishedOnly: false }).length, 1);
});

test('S04: publishing or unpublishing an unknown event is rejected with NOT_FOUND', () => {
  const store = createStore();
  assert.throws(() => publishEvent(store, 'missing'), { code: 'NOT_FOUND' });
  assert.throws(() => unpublishEvent(store, 'missing'), { code: 'NOT_FOUND' });
});

test('summaries show the cheapest tier and the total seats left', () => {
  const { store, event } = storeWithTier(3);
  addTier(store, event.id, { name: 'VIP', priceCents: 900000, capacity: 2 });
  publishEvent(store, event.id);
  const [summary] = listEventSummaries(store);
  assert.equal(summary.cheapestPriceCents, 500000);
  assert.equal(summary.seatsLeft, 5);
});

// ---------- S06: book tickets ----------

test('S06: booking 2 of 3 seats makes a pending booking priced in whole cents', () => {
  const { store, tier } = storeWithTier(3);
  const booking = bookTickets(store, { userId: 'ada', tierId: tier.id, quantity: 2 });
  assert.equal(booking.status, 'pending');
  assert.equal(booking.quantity, 2);
  assert.equal(booking.amountCents, 1000000);
  assert.equal(seatsLeft(store, tier.id), 1);
});

test('S06: asking for more seats than are left is SOLD_OUT and changes nothing', () => {
  const { store, tier } = storeWithTier(3);
  bookTickets(store, { userId: 'ada', tierId: tier.id, quantity: 2 });
  assert.throws(
    () => bookTickets(store, { userId: 'bayo', tierId: tier.id, quantity: 2 }),
    { code: 'SOLD_OUT' },
  );
  assert.equal(seatsLeft(store, tier.id), 1);
  assert.equal(store.bookings.size, 1);
});

test('S06: quantity 0, negative, fractional or above 10 is rejected with VALIDATION', () => {
  const { store, tier } = storeWithTier(50);
  for (const quantity of [0, -1, 1.5, 11, '2', NaN]) {
    assert.throws(
      () => bookTickets(store, { userId: 'ada', tierId: tier.id, quantity }),
      { code: 'VALIDATION' },
      `quantity ${quantity}`,
    );
  }
  assert.equal(store.bookings.size, 0);
});

// ---------- Build 1 rules still hold ----------

test('cancelling releases the seats, twice is INVALID_STATE, and the waitlist head is named', () => {
  const { store, tier } = storeWithTier(2);
  const booking = bookTickets(store, { userId: 'ada', tierId: tier.id, quantity: 2 });
  joinWaitlist(store, { userId: 'chidi', tierId: tier.id, quantity: 1 });
  const { nextInLine } = cancelBooking(store, booking.id);
  assert.equal(seatsLeft(store, tier.id), 2);
  assert.deepEqual(nextInLine, { userId: 'chidi', quantity: 1 });
  assert.throws(() => cancelBooking(store, booking.id), { code: 'INVALID_STATE' });
});
