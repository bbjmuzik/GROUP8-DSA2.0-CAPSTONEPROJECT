import { DomainError, ErrorCodes } from './errors.js';
import { mergeSort } from './sorting.js';

// Pure functions: a list of event summaries goes in, a NEW list comes out.
// The list that was passed in is never changed.

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const SORT_OPTIONS = ['date', 'price', 'availability'];

function fail(message) {
  return new DomainError(ErrorCodes.VALIDATION, message);
}

// 'from' and 'to' are inclusive. A date-only 'to' (2026-12-05) means the whole
// of that day, so a 5 PM event on the 5th is still included.
function parseBoundary(value, field, endOfDay) {
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) {
    throw fail(`${field} must be a real ISO date`);
  }
  const ms = Date.parse(value);
  return endOfDay && DATE_ONLY.test(value) ? ms + 24 * 60 * 60 * 1000 - 1 : ms;
}

const isSet = (value) => value !== undefined && value !== null;

export function filterEvents(
  summaries,
  { q, city, from, to, maxPriceCents, onlyAvailable } = {},
) {
  // Validate every criterion before looking at any event.
  if (isSet(q) && typeof q !== 'string') throw fail('q must be text');
  if (isSet(city) && typeof city !== 'string') throw fail('city must be text');
  const fromMs = isSet(from) ? parseBoundary(from, 'from', false) : null;
  const toMs = isSet(to) ? parseBoundary(to, 'to', true) : null;
  if (isSet(maxPriceCents) && !Number.isSafeInteger(maxPriceCents)) {
    throw fail('maxPriceCents must be a whole number');
  }

  const text = isSet(q) ? q.trim().toLowerCase() : '';
  const cityKey = isSet(city) ? city.trim().toLowerCase() : '';

  return summaries.filter((event) => {
    if (text && !`${event.title} ${event.venue}`.toLowerCase().includes(text)) {
      return false;
    }
    if (cityKey && event.city.toLowerCase() !== cityKey) return false;
    const when = Date.parse(event.date);
    if (fromMs !== null && when < fromMs) return false;
    if (toMs !== null && when > toMs) return false;
    if (isSet(maxPriceCents)) {
      // An event with no tiers has no price, so a price filter leaves it out.
      if (event.cheapestPriceCents === null) return false;
      if (event.cheapestPriceCents > maxPriceCents) return false;
    }
    if (onlyAvailable && event.seatsLeft <= 0) return false;
    return true;
  });
}

const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// Ties are always broken by title, then id, so the order is fully predictable.
function tieBreak(a, b) {
  return byText(a.title.toLowerCase(), b.title.toLowerCase()) || byText(a.id, b.id);
}

const COMPARATORS = {
  // earliest first
  date: (a, b) => Date.parse(a.date) - Date.parse(b.date) || tieBreak(a, b),
  // cheapest first, events with no price last
  price: (a, b) => {
    const pa = a.cheapestPriceCents;
    const pb = b.cheapestPriceCents;
    if (pa === null && pb !== null) return 1;
    if (pa !== null && pb === null) return -1;
    return (pa ?? 0) - (pb ?? 0) || tieBreak(a, b);
  },
  // most seats left first
  availability: (a, b) => b.seatsLeft - a.seatsLeft || tieBreak(a, b),
};

export function sortEvents(summaries, sortBy = 'date') {
  if (!SORT_OPTIONS.includes(sortBy)) {
    throw fail(`sortBy must be one of: ${SORT_OPTIONS.join(', ')}`);
  }
  return mergeSort(summaries, COMPARATORS[sortBy]);
}

export function searchEvents(summaries, criteria = {}, sortBy = 'date') {
  return sortEvents(filterEvents(summaries, criteria), sortBy);
}
