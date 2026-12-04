import { DomainError, ErrorCodes } from './errors.js';
import { newId, newReference } from './ids.js';
import { Queue } from './waitlistQueue.js';

const MAX_TICKETS_PER_BOOKING = 10;

// ---------- validation helpers (all throw DomainError VALIDATION) ----------

function requireText(value, field) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new DomainError(ErrorCodes.VALIDATION, `${field} is required`);
  }
  return value.trim();
}

function requireWholeNumber(value, field, min) {
  // Money and counts are whole numbers: never decimals, never NaN.
  if (!Number.isSafeInteger(value) || value < min) {
    throw new DomainError(
      ErrorCodes.VALIDATION,
      `${field} must be a whole number of at least ${min}`,
    );
  }
  return value;
}

function requireQuantity(quantity) {
  if (
    !Number.isSafeInteger(quantity) ||
    quantity < 1 ||
    quantity > MAX_TICKETS_PER_BOOKING
  ) {
    throw new DomainError(
      ErrorCodes.VALIDATION,
      `quantity must be a whole number from 1 to ${MAX_TICKETS_PER_BOOKING}`,
    );
  }
  return quantity;
}

function requireDate(value) {
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) {
    throw new DomainError(ErrorCodes.VALIDATION, 'date must be a real ISO date');
  }
  return value;
}

// ---------- the store: plain Maps, so every lookup by key is O(1) ----------

export function createStore() {
  return {
    events: new Map(), // eventId -> event
    tiers: new Map(), // tierId -> tier
    bookings: new Map(), // bookingId -> booking
    bookingsByReference: new Map(), // reference -> booking
    waitlists: new Map(), // tierId -> Queue of { userId, quantity }
  };
}

function getEvent(store, eventId) {
  const event = store.events.get(eventId);
  if (!event) throw new DomainError(ErrorCodes.NOT_FOUND, 'event not found');
  return event;
}

function getTier(store, tierId) {
  const tier = store.tiers.get(tierId);
  if (!tier) throw new DomainError(ErrorCodes.NOT_FOUND, 'tier not found');
  return tier;
}

export function seatsLeft(store, tierId) {
  const tier = getTier(store, tierId);
  return tier.capacity - tier.sold;
}

// ---------- events and tiers ----------

export function createEvent(store, { title, city, venue, date } = {}) {
  const event = {
    id: newId(),
    title: requireText(title, 'title'),
    city: requireText(city, 'city'),
    venue: requireText(venue, 'venue'),
    date: requireDate(date),
    status: 'draft',
    tierIds: [],
  };
  store.events.set(event.id, event);
  return event;
}

export function addTier(store, eventId, { name, priceCents, capacity } = {}) {
  const event = getEvent(store, eventId);
  const tier = {
    id: newId(),
    eventId: event.id,
    name: requireText(name, 'tier name'),
    priceCents: requireWholeNumber(priceCents, 'priceCents', 0),
    capacity: requireWholeNumber(capacity, 'capacity', 1),
    sold: 0,
  };
  store.tiers.set(tier.id, tier);
  store.waitlists.set(tier.id, new Queue());
  event.tierIds.push(tier.id);
  return tier;
}

// ---------- bookings ----------

export function bookTickets(store, { userId, tierId, quantity } = {}) {
  // 1. Check everything first. Nothing below the checks runs if one fails,
  //    so a failed booking changes nothing.
  requireText(userId, 'userId');
  requireQuantity(quantity);
  const tier = getTier(store, tierId);
  const left = tier.capacity - tier.sold;
  if (quantity > left) {
    throw new DomainError(
      ErrorCodes.SOLD_OUT,
      `only ${left} seat(s) left, ${quantity} requested`,
    );
  }

  // 2. Only now change state.
  let reference = newReference();
  while (store.bookingsByReference.has(reference)) reference = newReference();

  const booking = {
    id: newId(),
    reference,
    userId,
    tierId,
    quantity,
    amountCents: tier.priceCents * quantity,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  tier.sold += quantity;
  store.bookings.set(booking.id, booking);
  store.bookingsByReference.set(booking.reference, booking);
  return booking;
}

export function findBookingByReference(store, reference) {
  // O(1): a Map lookup, not a scan.
  const booking = store.bookingsByReference.get(reference);
  if (!booking) throw new DomainError(ErrorCodes.NOT_FOUND, 'booking not found');
  return booking;
}

export function cancelBooking(store, bookingId) {
  const booking = store.bookings.get(bookingId);
  if (!booking) throw new DomainError(ErrorCodes.NOT_FOUND, 'booking not found');
  if (booking.status === 'cancelled') {
    throw new DomainError(ErrorCodes.INVALID_STATE, 'booking is already cancelled');
  }

  booking.status = 'cancelled';
  getTier(store, booking.tierId).sold -= booking.quantity;

  // Name (do not remove) the person at the front of the line.
  const nextInLine = store.waitlists.get(booking.tierId).peek() ?? null;
  return { booking, nextInLine };
}

// ---------- waitlist ----------

export function joinWaitlist(store, { userId, tierId, quantity } = {}) {
  requireText(userId, 'userId');
  requireQuantity(quantity);
  const tier = getTier(store, tierId);
  if (tier.capacity - tier.sold >= quantity) {
    throw new DomainError(
      ErrorCodes.INVALID_STATE,
      'seats are available, so book instead of joining the waitlist',
    );
  }
  const queue = store.waitlists.get(tierId);
  queue.enqueue({ userId, quantity });
  return { position: queue.size };
}

// ---------- publishing and the public list (Build 2) ----------

export function publishEvent(store, eventId) {
  const event = getEvent(store, eventId);
  if (event.tierIds.length === 0) {
    throw new DomainError(
      ErrorCodes.INVALID_STATE,
      'an event needs at least one ticket tier before it can be published',
    );
  }
  event.status = 'published';
  return event;
}

export function unpublishEvent(store, eventId) {
  const event = getEvent(store, eventId);
  event.status = 'draft';
  return event;
}

// A flat, read-only summary of each event, ready to search, filter and sort.
// cheapestPriceCents is null when the event has no tiers.
export function listEventSummaries(store, { publishedOnly = true } = {}) {
  const summaries = [];
  for (const event of store.events.values()) {
    if (publishedOnly && event.status !== 'published') continue;
    let cheapestPriceCents = null;
    let seatsLeftTotal = 0;
    for (const tierId of event.tierIds) {
      const tier = store.tiers.get(tierId);
      if (cheapestPriceCents === null || tier.priceCents < cheapestPriceCents) {
        cheapestPriceCents = tier.priceCents;
      }
      seatsLeftTotal += tier.capacity - tier.sold;
    }
    summaries.push({
      id: event.id,
      title: event.title,
      city: event.city,
      venue: event.venue,
      date: event.date,
      status: event.status,
      cheapestPriceCents,
      seatsLeft: seatsLeftTotal,
    });
  }
  return summaries;
}
