import {
  addTier,
  bookTickets,
  cancelBooking,
  createEvent,
  createStore,
  findBookingByReference,
  joinWaitlist,
  seatsLeft,
} from '../src/domain/inventory.js';
import { DomainError } from '../src/domain/errors.js';

const ok = (msg) => console.log(`OK    ${msg}`);
const refused = (msg) => console.log(`REFUSED ${msg}`);

const store = createStore();

const event = createEvent(store, {
  title: 'Lagos Tech Meetup',
  city: 'Lagos',
  venue: 'Landmark Centre',
  date: '2026-12-20T17:00:00.000Z',
});
const tier = addTier(store, event.id, {
  name: 'General',
  priceCents: 500000, // 5,000.00 stored as whole cents
  capacity: 3,
});
console.log(`Event "${event.title}" has ${seatsLeft(store, tier.id)} seats.\n`);

// 1. Ada books 2 of 3 seats.
const ada = bookTickets(store, { userId: 'ada', tierId: tier.id, quantity: 2 });
ok(`Ada books 2 seats (reference ${ada.reference})`);
console.log(`Seats left: ${seatsLeft(store, tier.id)}\n`);

// 2. Bayo asks for 2 but only 1 is left: refused, nothing changes.
try {
  bookTickets(store, { userId: 'bayo', tierId: tier.id, quantity: 2 });
} catch (err) {
  if (!(err instanceof DomainError)) throw err;
  refused(`Bayo asks for 2 seats: ${err.code} (${err.message})`);
}
console.log(`Seats left: ${seatsLeft(store, tier.id)} (unchanged)\n`);

// 3. Bayo takes the last seat. The event is sold out.
bookTickets(store, { userId: 'bayo', tierId: tier.id, quantity: 1 });
ok('Bayo books the last seat');
console.log(`Seats left: ${seatsLeft(store, tier.id)}\n`);

// 4. Two people join the waitlist, in order.
joinWaitlist(store, { userId: 'chidi', tierId: tier.id, quantity: 2 });
ok('Chidi joins the waitlist for 2 seats');
joinWaitlist(store, { userId: 'dayo', tierId: tier.id, quantity: 1 });
ok('Dayo joins the waitlist for 1 seat\n');

// 5. Look a booking up by its reference (O(1) Map lookup).
console.log(`Looking Ada's booking up by reference ${ada.reference}:`);
console.log(findBookingByReference(store, ada.reference));
console.log();

// 6. Ada cancels. Her seats are released and the next person is named.
const { nextInLine } = cancelBooking(store, ada.id);
ok('Ada cancels');
console.log(`Seats left: ${seatsLeft(store, tier.id)}`);
console.log('Next on the waitlist:', nextInLine);
