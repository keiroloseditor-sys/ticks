import { pgTable, serial, text, timestamp, boolean } from 'drizzle-orm/pg-core';

export const bookingsTable = pgTable('bookings', {
  id: serial('id').primaryKey(),
  bookingId: text('booking_id').notNull().unique(), // 4-digit code
  eventId: text('event_id').notNull(),
  eventTitle: text('event_title').notNull(),
  eventTitleEn: text('event_title_en').notNull(),
  date: text('date').notNull(),
  time: text('time').notNull(),
  venue: text('venue').notNull(),
  venueEn: text('venue_en').notNull(),
  fullName: text('full_name').notNull(),
  phone: text('phone').notNull(),
  secondaryPhone: text('secondary_phone'),
  gender: text('gender').notNull(), // 'male' | 'female'
  isDeacon: boolean('is_deacon').default(false),
  area: text('area').notNull(),
  address: text('address').notNull(),
  age: text('age').notNull(),
  statusType: text('status_type').notNull(), // 'student' | 'graduate'
  status: text('status').notNull().default('confirmed'), // 'confirmed' | 'cancelled'
  checkedIn: boolean('checked_in').default(false),
  checkedInAt: timestamp('checked_in_at'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});
