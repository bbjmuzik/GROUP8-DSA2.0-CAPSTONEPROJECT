import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterEvents, searchEvents, sortEvents } from '../src/domain/eventSearch.js';

const make = (id, title, city, date, cheapestPriceCents, seatsLeft, venue = 'Hall') => ({
  id, title, city, venue, date, status: 'published', cheapestPriceCents, seatsLeft,
});

const events = Object.freeze([
  make('1', 'Lagos Tech Meetup', 'Lagos', '2026-12-10T10:00:00.000Z', 500000, 40),
  make('2', 'Abuja Jazz Night', 'Abuja', '2026-12-05T17:00:00.000Z', 1500000, 5),
  make('3', 'Lagos Food Fair', 'Lagos', '2026-12-05T17:00:00.000Z', 200000, 0),
  make('4', 'Draft Idea', 'Lagos', '2026-12-30T10:00:00.000Z', null, 0),
]);
const titles = (list) => list.map((e) => e.title);

// ---------- S05: search, filter, sort ----------

test('S05: searching "JAZZ" returns only Abuja Jazz Night', () => {
  assert.deepEqual(titles(filterEvents(events, { q: 'JAZZ' })), ['Abuja Jazz Night']);
});

test('S05: search also matches the venue', () => {
  const list = [make('9', 'Gala', 'Lagos', '2026-12-01', 100, 1, 'Eko Hotel')];
  assert.equal(filterEvents(list, { q: 'eko' }).length, 1);
});

test('S05: filtering by city "lagos" ignores capital letters', () => {
  assert.deepEqual(
    titles(filterEvents(events, { city: 'lagos' })),
    ['Lagos Tech Meetup', 'Lagos Food Fair', 'Draft Idea'],
  );
});

test('S05: max price plus sort by price: cheapest first, no-tier events left out', () => {
  const result = searchEvents(events, { maxPriceCents: 600000 }, 'price');
  assert.deepEqual(titles(result), ['Lagos Food Fair', 'Lagos Tech Meetup']);
});

test('S05: sorting by date: earlier first, equal dates stay in title order', () => {
  const result = sortEvents(events, 'date');
  assert.deepEqual(titles(result), [
    'Abuja Jazz Night',
    'Lagos Food Fair',
    'Lagos Tech Meetup',
    'Draft Idea',
  ]);
});

test('S05: an event at 5 PM on 5 December is included when filtering up to 2026-12-05', () => {
  const result = filterEvents(events, { to: '2026-12-05' });
  assert.deepEqual(titles(result), ['Abuja Jazz Night', 'Lagos Food Fair']);
});

test('S05: "from" is inclusive and can be combined with "to"', () => {
  const result = filterEvents(events, { from: '2026-12-05', to: '2026-12-10' });
  assert.equal(result.length, 3);
});

test('S05: a bad date, a non-whole price or an unknown sort option is VALIDATION', () => {
  assert.throws(() => filterEvents(events, { from: 'nope' }), { code: 'VALIDATION' });
  assert.throws(() => filterEvents(events, { to: '2026-13-45' }), { code: 'VALIDATION' });
  assert.throws(() => filterEvents(events, { maxPriceCents: 10.5 }), { code: 'VALIDATION' });
  assert.throws(() => sortEvents(events, 'popularity'), { code: 'VALIDATION' });
  assert.throws(() => searchEvents(events, {}, 'popularity'), { code: 'VALIDATION' });
});

test('S05: the original list is unchanged after filtering and sorting', () => {
  const before = JSON.stringify(events);
  filterEvents(events, { city: 'lagos', maxPriceCents: 999999 });
  sortEvents(events, 'price');
  searchEvents(events, { q: 'a' }, 'availability');
  assert.equal(JSON.stringify(events), before);
});

// ---------- more sort and filter behaviour ----------

test('sorting by price puts events with no price last', () => {
  assert.deepEqual(titles(sortEvents(events, 'price')), [
    'Lagos Food Fair',
    'Lagos Tech Meetup',
    'Abuja Jazz Night',
    'Draft Idea',
  ]);
});

test('sorting by availability puts the most seats first, ties by title', () => {
  assert.deepEqual(titles(sortEvents(events, 'availability')), [
    'Lagos Tech Meetup',
    'Abuja Jazz Night',
    'Draft Idea',
    'Lagos Food Fair',
  ]);
});

test('onlyAvailable leaves out sold-out events', () => {
  assert.deepEqual(
    titles(filterEvents(events, { onlyAvailable: true })),
    ['Lagos Tech Meetup', 'Abuja Jazz Night'],
  );
});

test('every function copes with an empty list', () => {
  assert.deepEqual(filterEvents([], { q: 'x' }), []);
  assert.deepEqual(sortEvents([], 'date'), []);
  assert.deepEqual(searchEvents([], {}, 'price'), []);
});

test('sorting twice gives the same order (equal prices fall back to title, then id)', () => {
  const same = [
    make('b', 'Same', 'Lagos', '2026-12-01', 100, 1),
    make('a', 'Same', 'Lagos', '2026-12-01', 100, 1),
  ];
  assert.deepEqual(sortEvents(same, 'price').map((e) => e.id), ['a', 'b']);
  assert.deepEqual(sortEvents(sortEvents(same, 'price'), 'price').map((e) => e.id), ['a', 'b']);
});
