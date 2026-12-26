# Security Specification — Archangel Raphael Church Feast 2027

## 1. Data Invariants
1. Each document in `/bookings/{bookingId}` is keyed strictly by a 4-digit English numeric code (`^[0-9]{4}$`), and `data.bookingId == bookingId`.
2. A booking can only be created with `status == 'confirmed'` and server timestamps (`createdAt == request.time`, `updatedAt == request.time`).
3. Existing bookings can never be overwritten via `create` or deleted from the client (`allow delete: if false`).
4. Collection-wide listing/scraping is completely blocked (`allow list: if false`) so attendee phone numbers, names, and home addresses cannot be enumerated.
5. `isDeacon` must always be `false` when `gender == 'female'`.
6. Updates are only allowed while `existing().status == 'confirmed'`, must preserve all immutable identity/event fields (`bookingId`, `eventId`, `eventTitle`, `eventTitleEn`, `date`, `time`, `venue`, `venueEn`, `createdAt`), must update `updatedAt == request.time`, and must pass `isValidBooking(incoming())`.
7. Area must strictly match one of the 5 approved neighborhood choices.
8. Unknown ("shadow") fields are rejected on both `create` and `update`.

## 2. The "Dirty Dozen" Payloads (All Must Return PERMISSION_DENIED)
1. **Invalid ID poisoning:** Create `/bookings/ABC1234567` (non-4-digit ID).
2. **ID mismatch:** Create `/bookings/4829` with `{ bookingId: "9999" }`.
3. **Shadow field injection on create:** Include extra field `{ isAdmin: true }`.
4. **Shadow field injection on update:** Update with `{ verified: true }`.
5. **Collection scrape:** Run `list` query on `/bookings`.
6. **Client delete:** Call `deleteDoc` on `/bookings/4829`.
7. **Forged status on create:** Create with `{ status: "cancelled" }`.
8. **Immutable field tamper on update:** Change `bookingId` or `createdAt` or `eventId`.
9. **Client-forged timestamp:** Create or update with `createdAt: new Date("2020-01-01")`.
10. **Invalid area enum:** Create/update with `{ area: "منطقة عشوائية" }`.
11. **Oversized string poisoning:** Create/update with `fullName` of 500 characters or `address` of 2,000 characters.
12. **Logic violation:** Create/update with `{ gender: "female", isDeacon: true }` or update a booking whose `status == 'cancelled'`.
