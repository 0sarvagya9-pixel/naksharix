# Legacy appointment route migration

`POST /api/appointments` is retired. Authenticated requests now receive HTTP 410
with `LEGACY_APPOINTMENTS_RETIRED`, `/astrologers` as the booking entry point and
`/api/consultation-bookings` as the current booking API. Anonymous requests retain
HTTP 401. The retired handler does not consume or forward the submitted payload,
create an appointment, take payment or send a message.

The old route accepted demo practitioner identifiers and returned an appointment
ID without persistence. Its other branch wrote legacy `Appointment` records
without the current provider, availability, fee and collision checks. There are
no active web or mobile callers of the retired route in the current source.

Clients must let the customer choose a currently listed practitioner and a real
availability slot through the consultation directory. The current route owns its
own request contract and performs its existing approval, slot, fee and concurrent
booking checks. Do not automatically translate old `astrologerId` or
`scheduledAt` payloads into a new reservation, or retry a 410 as a payment.

This change does not delete, migrate, settle or relabel existing `Appointment`,
`ConsultationBooking`, payment or fulfilment history. Historical reconciliation
continues through the existing owner/admin records and evidence process.

Scoped verification: `node scripts/qa-legacy-appointments.mjs`. The optional
`--baseline <immutable-commit>` mode reproduces the two former write behaviours
with isolated identity and persistence adapters before exercising the current
handler. It creates no real booking and proves no provider acceptance.
