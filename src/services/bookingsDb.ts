import { Booking, EventItem } from '../types';
import { buildBookingQRPayload } from '../components/RealQRCode';
import { AREA_OPTIONS } from '../data/areas';

const VALID_CODE_REGEX = /^[0-9]{4}$/;
const VALID_AREAS = new Set(AREA_OPTIONS.map((a) => a.value));

export function isValidBookingCode(code: string): boolean {
  return VALID_CODE_REGEX.test(code);
}

interface BackendBooking {
  bookingId: string;
  eventId?: string;
  eventTitle?: string;
  eventTitleEn?: string;
  date?: string;
  time?: string;
  venue?: string;
  venueEn?: string;
  fullName: string;
  phone: string;
  secondaryPhone?: string;
  gender: 'male' | 'female';
  isDeacon: boolean;
  area: string;
  address: string;
  age: string;
  statusType: 'student' | 'graduate';
  status: 'confirmed' | 'cancelled';
  checkedIn: boolean;
  checkedInAt?: string | Date;
  createdAt?: string | Date;
}

function mapBackendToBooking(data: BackendBooking, fallbackEvent: EventItem): Booking {
  let bookedAtIso = new Date().toISOString();
  if (data.createdAt) {
    const d = new Date(data.createdAt);
    if (!Number.isNaN(d.getTime())) {
      bookedAtIso = d.toISOString();
    }
  }

  let checkedInAtIso: string | undefined = undefined;
  if (data.checkedInAt) {
    const d = new Date(data.checkedInAt);
    if (!Number.isNaN(d.getTime())) {
      checkedInAtIso = d.toISOString();
    }
  }

  const booking: Booking = {
    bookingId: data.bookingId || '0000',
    eventId: data.eventId || fallbackEvent.id,
    eventTitle: data.eventTitle || fallbackEvent.title,
    eventTitleEn: data.eventTitleEn || fallbackEvent.titleEn,
    eventImage: fallbackEvent.image,
    date: data.date || fallbackEvent.date,
    time: data.time || fallbackEvent.time,
    venue: data.venue || fallbackEvent.venue,
    venueEn: data.venueEn || fallbackEvent.venueEn,
    city: fallbackEvent.city,
    cityEn: fallbackEvent.cityEn,
    gate: fallbackEvent.gate,
    zone: 'دخول حر',
    seats: ['تذكرة شخصية'],
    tierNameAr: 'دخول مجاني عام',
    tierNameEn: 'Free General Entry',
    attendee: {
      fullName: data.fullName || '',
      email: 'guest@raphael-church.local',
      phone: data.phone || '',
      secondaryPhone: data.secondaryPhone || undefined,
      nationalId: '',
      gender: data.gender === 'female' ? 'female' : 'male',
      isDeacon: data.gender === 'male' ? Boolean(data.isDeacon) : false,
      address: data.address || '',
      area: data.area || '',
      age: data.age || '20',
      statusType: data.statusType === 'graduate' ? 'graduate' : 'student',
    },
    addOns: [],
    subtotal: 0,
    discount: 0,
    totalAmount: 0,
    currency: fallbackEvent.currency,
    paymentMethod: 'free',
    bookedAt: bookedAtIso,
    status: data.status === 'cancelled' ? 'cancelled' : 'confirmed',
    qrCodeValue: '',
    checkedIn: Boolean(data.checkedIn),
    checkedInAt: checkedInAtIso,
  };
  booking.qrCodeValue = buildBookingQRPayload(booking);
  return booking;
}

export async function createBookingInDb(
  event: EventItem,
  input: {
    fullName: string;
    phone: string;
    secondaryPhone?: string;
    gender: 'male' | 'female';
    isDeacon: boolean;
    area: string;
    address: string;
    age: string;
    statusType: 'student' | 'graduate';
  }
): Promise<Booking> {
  const res = await fetch('/api/bookings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      eventId: event.id,
      ...input,
    }),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || 'Failed to create booking');
  }

  const data = await res.json();
  return mapBackendToBooking(data.booking, event);
}

export async function getBookingByCode(
  code: string,
  fallbackEvent: EventItem
): Promise<Booking | null> {
  const cleaned = code.trim();
  if (!isValidBookingCode(cleaned)) return null;

  try {
    const res = await fetch(`/api/bookings/${cleaned}`);
    if (!res.ok) return null;
    const data = await res.json();
    return mapBackendToBooking(data.booking, fallbackEvent);
  } catch {
    return null;
  }
}

export async function updateBookingInDb(updated: Booking): Promise<void> {
  if (!isValidBookingCode(updated.bookingId)) {
    throw new Error('Invalid 4-digit booking code');
  }
  const res = await fetch(`/api/bookings/${updated.bookingId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: updated.attendee.fullName,
      phone: updated.attendee.phone,
      secondaryPhone: updated.attendee.secondaryPhone,
      gender: updated.attendee.gender,
      isDeacon: updated.attendee.isDeacon,
      area: updated.attendee.area,
      address: updated.attendee.address,
      age: updated.attendee.age,
      statusType: updated.attendee.statusType,
    }),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || 'Failed to update booking');
  }
}

export async function cancelBookingInDb(bookingId: string): Promise<void> {
  if (!isValidBookingCode(bookingId)) return;
  await fetch(`/api/bookings/${bookingId}/cancel`, { method: 'POST' });
}

export async function listAllBookingsForAdmin(
  fallbackEvent: EventItem,
  maxCount = 1000
): Promise<Booking[]> {
  const res = await fetch('/api/admin/bookings');
  if (!res.ok) {
    throw new Error('Failed to load bookings');
  }
  const data = await res.json();
  const rawList: BackendBooking[] = data.bookings || [];
  return rawList.slice(0, maxCount).map((b) => mapBackendToBooking(b, fallbackEvent));
}

export async function deleteBookingInDb(bookingId: string): Promise<void> {
  if (!isValidBookingCode(bookingId)) {
    throw new Error('Invalid 4-digit booking code');
  }
  const res = await fetch(`/api/bookings/${bookingId}`, { method: 'DELETE' });
  if (!res.ok) {
    throw new Error('Failed to delete booking');
  }
}

export async function setBookingCheckInInDb(
  bookingId: string,
  checkedIn: boolean
): Promise<void> {
  if (!isValidBookingCode(bookingId)) {
    throw new Error('Invalid 4-digit booking code');
  }
  const res = await fetch(`/api/bookings/${bookingId}/checkin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ checkedIn }),
  });
  if (!res.ok) {
    throw new Error('Failed to update check-in status');
  }
}

export async function setBookingStatusInDb(
  bookingId: string,
  status: 'confirmed' | 'cancelled'
): Promise<void> {
  if (!isValidBookingCode(bookingId)) {
    throw new Error('Invalid 4-digit booking code');
  }
  if (status === 'cancelled') {
    await cancelBookingInDb(bookingId);
  }
}
