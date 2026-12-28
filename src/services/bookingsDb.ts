import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  documentId,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  Query,
  QueryDocumentSnapshot,
  QuerySnapshot,
  DocumentData,
  runTransaction,
  startAfter,
  updateDoc,
  writeBatch,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { db, OperationType, handleFirestoreError } from '../firebase';
import { Booking, EventItem } from '../types';
import { buildBookingQRPayload } from '../components/RealQRCode';
import { AREA_OPTIONS } from '../data/areas';

const BOOKINGS_COLLECTION = 'bookings';
const VALID_CODE_REGEX = /^[0-9]{4}$/;

export function isValidBookingCode(code: string): boolean {
  return VALID_CODE_REGEX.test(code);
}

interface FirestoreBookingDoc {
  bookingId: string;
  eventId: string;
  eventTitle: string;
  eventTitleEn: string;
  date: string;
  time: string;
  venue: string;
  venueEn: string;
  fullName: string;
  phone: string;
  secondaryPhone: string;
  gender: 'male' | 'female';
  isDeacon: boolean;
  area: string;
  address: string;
  age: string;
  statusType: 'student' | 'graduate';
  status: 'confirmed' | 'cancelled';
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
  checkedIn?: boolean;
  checkedInAt?: Timestamp | Date | string;
}

function timestampToIso(ts: Timestamp | Date | string | undefined): string {
  if (!ts) return new Date().toISOString();
  if (ts instanceof Timestamp) return ts.toDate().toISOString();
  if (ts instanceof Date) return ts.toISOString();
  return ts;
}

function mapDocToBooking(data: FirestoreBookingDoc, fallbackEvent: EventItem): Booking {
  const booking: Booking = {
    bookingId: data.bookingId,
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
      fullName: data.fullName,
      email: 'guest@raphael-church.local',
      phone: data.phone,
      secondaryPhone: data.secondaryPhone || undefined,
      nationalId: '',
      gender: data.gender,
      isDeacon: data.gender === 'male' ? Boolean(data.isDeacon) : false,
      address: data.address,
      area: data.area,
      age: data.age,
      statusType: data.statusType,
    },
    addOns: [],
    subtotal: 0,
    discount: 0,
    totalAmount: 0,
    currency: fallbackEvent.currency,
    paymentMethod: 'free',
    bookedAt: timestampToIso(data.createdAt),
    status: data.status,
    qrCodeValue: '',
    checkedIn: Boolean(data.checkedIn),
    checkedInAt: data.checkedInAt ? timestampToIso(data.checkedInAt) : undefined,
  };
  booking.qrCodeValue = buildBookingQRPayload(booking);
  return booking;
}

function sanitizeArea(raw: string | undefined): string {
  const trimmed = (raw || '').trim().slice(0, 80);
  if (trimmed) return trimmed;
  return AREA_OPTIONS[0].value;
}

function sanitizeAge(raw: string | undefined): string {
  const digits = (raw || '').replace(/\D/g, '').slice(0, 2);
  const num = Number(digits);
  if (Number.isFinite(num) && num >= 5 && num <= 99) return String(num);
  return '20';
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
  const sanitizedFullName = input.fullName.trim().slice(0, 120);
  const sanitizedPhone = input.phone.trim().slice(0, 25);
  const sanitizedSecondaryPhone = (input.secondaryPhone || '').trim().slice(0, 25);
  const sanitizedAddress = input.address.trim().slice(0, 240);
  const sanitizedArea = sanitizeArea(input.area);
  const sanitizedAge = sanitizeAge(input.age);
  const sanitizedIsDeacon = input.gender === 'male' ? Boolean(input.isDeacon) : false;

  let allocatedCode: string | null = null;
  let lastError: unknown = null;

  for (let attempt = 0; attempt < 12; attempt++) {
    const candidate = String(Math.floor(1000 + Math.random() * 9000));
    const path = `${BOOKINGS_COLLECTION}/${candidate}`;
    const docRef = doc(db, BOOKINGS_COLLECTION, candidate);

    try {
      const won = await runTransaction(db, async (tx) => {
        const snap = await tx.get(docRef);
        if (snap.exists()) return false;

        tx.set(docRef, {
          bookingId: candidate,
          eventId: event.id.slice(0, 64),
          eventTitle: event.title.slice(0, 160),
          eventTitleEn: event.titleEn.slice(0, 160),
          date: event.date.slice(0, 80),
          time: event.time.slice(0, 80),
          venue: event.venue.slice(0, 160),
          venueEn: event.venueEn.slice(0, 160),
          fullName: sanitizedFullName,
          phone: sanitizedPhone,
          secondaryPhone: sanitizedSecondaryPhone,
          gender: input.gender,
          isDeacon: sanitizedIsDeacon,
          area: sanitizedArea,
          address: sanitizedAddress,
          age: sanitizedAge,
          statusType: input.statusType,
          status: 'confirmed',
          checkedIn: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return true;
      });

      if (won) {
        allocatedCode = candidate;
        break;
      }
    } catch (error) {
      lastError = error;
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  if (!allocatedCode) {
    handleFirestoreError(
      lastError || new Error('Could not allocate a unique 4-digit booking code'),
      OperationType.CREATE,
      BOOKINGS_COLLECTION
    );
  }

  return mapDocToBooking(
    {
      bookingId: allocatedCode,
      eventId: event.id,
      eventTitle: event.title,
      eventTitleEn: event.titleEn,
      date: event.date,
      time: event.time,
      venue: event.venue,
      venueEn: event.venueEn,
      fullName: sanitizedFullName,
      phone: sanitizedPhone,
      secondaryPhone: sanitizedSecondaryPhone,
      gender: input.gender,
      isDeacon: sanitizedIsDeacon,
      area: sanitizedArea,
      address: sanitizedAddress,
      age: sanitizedAge,
      statusType: input.statusType,
      status: 'confirmed',
    },
    event
  );
}

export async function getBookingByCode(
  code: string,
  fallbackEvent: EventItem
): Promise<Booking | null> {
  const cleaned = code.trim();
  if (!isValidBookingCode(cleaned)) return null;

  const path = `${BOOKINGS_COLLECTION}/${cleaned}`;
  try {
    const snap = await getDoc(doc(db, BOOKINGS_COLLECTION, cleaned));
    if (!snap.exists()) return null;
    return mapDocToBooking(snap.data() as FirestoreBookingDoc, fallbackEvent);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updateBookingInDb(updated: Booking): Promise<void> {
  if (!isValidBookingCode(updated.bookingId)) {
    throw new Error('Invalid 4-digit booking code');
  }
  const path = `${BOOKINGS_COLLECTION}/${updated.bookingId}`;
  const gender = updated.attendee.gender === 'female' ? 'female' : 'male';
  const isDeacon = gender === 'male' ? Boolean(updated.attendee.isDeacon) : false;

  try {
    await updateDoc(doc(db, BOOKINGS_COLLECTION, updated.bookingId), {
      fullName: updated.attendee.fullName.trim().slice(0, 120),
      phone: updated.attendee.phone.trim().slice(0, 25),
      secondaryPhone: (updated.attendee.secondaryPhone || '').trim().slice(0, 25),
      gender,
      isDeacon,
      area: sanitizeArea(updated.attendee.area),
      address: (updated.attendee.address || 'غير محدد').trim().slice(0, 240),
      age: sanitizeAge(updated.attendee.age),
      statusType: updated.attendee.statusType === 'graduate' ? 'graduate' : 'student',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelBookingInDb(bookingId: string): Promise<void> {
  if (!isValidBookingCode(bookingId)) return;
  const path = `${BOOKINGS_COLLECTION}/${bookingId}`;
  try {
    await updateDoc(doc(db, BOOKINGS_COLLECTION, bookingId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listAllBookingsForAdmin(
  fallbackEvent: EventItem,
  maxCount = 1000
): Promise<Booking[]> {
  try {
    const q = query(
      collection(db, BOOKINGS_COLLECTION),
      orderBy('createdAt', 'desc'),
      limit(maxCount)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) =>
      mapDocToBooking(d.data() as FirestoreBookingDoc, fallbackEvent)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, BOOKINGS_COLLECTION);
  }
}

export async function fetchAllBookingsForExport(
  fallbackEvent: EventItem
): Promise<Booking[]> {
  const PAGE_SIZE = 500;
  const all: Booking[] = [];
  let lastDoc: QueryDocumentSnapshot<DocumentData> | null = null;

  try {
    while (true) {
      const q: Query<DocumentData> = lastDoc
        ? query(
            collection(db, BOOKINGS_COLLECTION),
            orderBy('createdAt', 'desc'),
            orderBy(documentId()),
            startAfter(lastDoc),
            limit(PAGE_SIZE)
          )
        : query(
            collection(db, BOOKINGS_COLLECTION),
            orderBy('createdAt', 'desc'),
            orderBy(documentId()),
            limit(PAGE_SIZE)
          );

      const snap: QuerySnapshot<DocumentData> = await getDocs(q);
      for (const d of snap.docs) {
        all.push(mapDocToBooking(d.data() as FirestoreBookingDoc, fallbackEvent));
      }
      if (snap.docs.length < PAGE_SIZE) {
        break;
      }
      lastDoc = snap.docs[snap.docs.length - 1];
    }
    return all;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, BOOKINGS_COLLECTION);
  }
}

export function subscribeToAllBookingsForAdmin(
  fallbackEvent: EventItem,
  onData: (bookings: Booking[]) => void,
  onError?: (err: Error) => void,
  maxCount = 1000
): () => void {
  const q = query(
    collection(db, BOOKINGS_COLLECTION),
    orderBy('createdAt', 'desc'),
    limit(maxCount)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) =>
        mapDocToBooking(d.data() as FirestoreBookingDoc, fallbackEvent)
      );
      onData(items);
    },
    (error) => {
      console.error('Firestore onSnapshot error:', error);
      if (onError) onError(error);
    }
  );
}

export async function deleteBookingInDb(bookingId: string): Promise<void> {
  if (!isValidBookingCode(bookingId)) {
    throw new Error('Invalid 4-digit booking code');
  }
  const path = `${BOOKINGS_COLLECTION}/${bookingId}`;
  try {
    await deleteDoc(doc(db, BOOKINGS_COLLECTION, bookingId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function setBookingCheckInInDb(
  bookingId: string,
  checkedIn: boolean
): Promise<void> {
  if (!isValidBookingCode(bookingId)) {
    throw new Error('Invalid 4-digit booking code');
  }
  const path = `${BOOKINGS_COLLECTION}/${bookingId}`;
  try {
    await updateDoc(doc(db, BOOKINGS_COLLECTION, bookingId), {
      checkedIn,
      checkedInAt: checkedIn ? serverTimestamp() : deleteField(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setBookingStatusInDb(
  bookingId: string,
  status: 'confirmed' | 'cancelled'
): Promise<void> {
  if (!isValidBookingCode(bookingId)) {
    throw new Error('Invalid 4-digit booking code');
  }
  const path = `${BOOKINGS_COLLECTION}/${bookingId}`;
  try {
    await updateDoc(doc(db, BOOKINGS_COLLECTION, bookingId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function getTotalBookingsCountInDb(): Promise<number> {
  try {
    const snap = await getCountFromServer(collection(db, BOOKINGS_COLLECTION));
    return snap.data().count;
  } catch {
    return 0;
  }
}

export async function createBookingWithOptionalCodeInDb(
  event: EventItem,
  input: {
    customCode?: string;
    fullName: string;
    phone: string;
    secondaryPhone?: string;
    gender: 'male' | 'female';
    isDeacon: boolean;
    area: string;
    address: string;
    age: string;
    statusType: 'student' | 'graduate';
    status?: 'confirmed' | 'cancelled';
    checkedIn?: boolean;
  }
): Promise<Booking> {
  const sanitizedFullName = input.fullName.trim().slice(0, 120);
  const sanitizedPhone = input.phone.trim().slice(0, 25);
  const sanitizedSecondaryPhone = (input.secondaryPhone || '').trim().slice(0, 25);
  const sanitizedAddress = (input.address || 'غير محدد').trim().slice(0, 240);
  const sanitizedArea = sanitizeArea(input.area);
  const sanitizedAge = sanitizeAge(input.age);
  const sanitizedIsDeacon = input.gender === 'male' ? Boolean(input.isDeacon) : false;
  const targetStatus = input.status === 'cancelled' ? 'cancelled' : 'confirmed';
  const targetCheckedIn = Boolean(input.checkedIn);

  const cleanedCustom = (input.customCode || '').trim();
  if (cleanedCustom && !isValidBookingCode(cleanedCustom)) {
    throw new Error('Custom booking code must be 4 English digits');
  }

  let allocatedCode: string | null = null;
  const attempts = cleanedCustom ? [cleanedCustom] : Array.from({ length: 12 }, () => String(Math.floor(1000 + Math.random() * 9000)));

  for (const candidate of attempts) {
    const path = `${BOOKINGS_COLLECTION}/${candidate}`;
    const docRef = doc(db, BOOKINGS_COLLECTION, candidate);
    try {
      const won = await runTransaction(db, async (tx) => {
        const snap = await tx.get(docRef);
        if (snap.exists()) return false;
        tx.set(docRef, {
          bookingId: candidate,
          eventId: event.id.slice(0, 64),
          eventTitle: event.title.slice(0, 160),
          eventTitleEn: event.titleEn.slice(0, 160),
          date: event.date.slice(0, 80),
          time: event.time.slice(0, 80),
          venue: event.venue.slice(0, 160),
          venueEn: event.venueEn.slice(0, 160),
          fullName: sanitizedFullName,
          phone: sanitizedPhone,
          secondaryPhone: sanitizedSecondaryPhone,
          gender: input.gender,
          isDeacon: sanitizedIsDeacon,
          area: sanitizedArea,
          address: sanitizedAddress,
          age: sanitizedAge,
          statusType: input.statusType,
          status: targetStatus,
          checkedIn: targetCheckedIn,
          ...(targetCheckedIn ? { checkedInAt: serverTimestamp() } : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return true;
      });
      if (won) {
        allocatedCode = candidate;
        break;
      } else if (cleanedCustom) {
        throw new Error(`الكود ${cleanedCustom} مستخدم بالفعل لحجز آخر.`);
      }
    } catch (error) {
      if (cleanedCustom && error instanceof Error && error.message.includes('مستخدم بالفعل')) {
        throw error;
      }
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  if (!allocatedCode) {
    throw new Error('Could not allocate a unique 4-digit booking code');
  }

  return mapDocToBooking(
    {
      bookingId: allocatedCode,
      eventId: event.id,
      eventTitle: event.title,
      eventTitleEn: event.titleEn,
      date: event.date,
      time: event.time,
      venue: event.venue,
      venueEn: event.venueEn,
      fullName: sanitizedFullName,
      phone: sanitizedPhone,
      secondaryPhone: sanitizedSecondaryPhone,
      gender: input.gender,
      isDeacon: sanitizedIsDeacon,
      area: sanitizedArea,
      address: sanitizedAddress,
      age: sanitizedAge,
      statusType: input.statusType,
      status: targetStatus,
      checkedIn: targetCheckedIn,
    },
    event
  );
}

export async function devUpdateFullBookingInDb(updated: Booking): Promise<void> {
  if (!isValidBookingCode(updated.bookingId)) {
    throw new Error('Invalid 4-digit booking code');
  }
  const path = `${BOOKINGS_COLLECTION}/${updated.bookingId}`;
  const gender = updated.attendee.gender === 'female' ? 'female' : 'male';
  const isDeacon = gender === 'male' ? Boolean(updated.attendee.isDeacon) : false;

  try {
    await updateDoc(doc(db, BOOKINGS_COLLECTION, updated.bookingId), {
      fullName: updated.attendee.fullName.trim().slice(0, 120),
      phone: updated.attendee.phone.trim().slice(0, 25),
      secondaryPhone: (updated.attendee.secondaryPhone || '').trim().slice(0, 25),
      gender,
      isDeacon,
      area: sanitizeArea(updated.attendee.area),
      address: (updated.attendee.address || 'غير محدد').trim().slice(0, 240),
      age: sanitizeAge(updated.attendee.age),
      statusType: updated.attendee.statusType === 'graduate' ? 'graduate' : 'student',
      status: updated.status === 'cancelled' ? 'cancelled' : 'confirmed',
      checkedIn: Boolean(updated.checkedIn),
      checkedInAt: updated.checkedIn ? serverTimestamp() : deleteField(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function bulkResetCheckInsInDb(bookings: Booking[]): Promise<number> {
  const checked = bookings.filter((b) => b.checkedIn && isValidBookingCode(b.bookingId));
  if (checked.length === 0) return 0;

  let processed = 0;
  for (let i = 0; i < checked.length; i += 400) {
    const chunk = checked.slice(i, i + 400);
    const batch = writeBatch(db);
    for (const b of chunk) {
      batch.update(doc(db, BOOKINGS_COLLECTION, b.bookingId), {
        checkedIn: false,
        checkedInAt: deleteField(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    processed += chunk.length;
  }
  return processed;
}

export async function bulkDeleteCancelledInDb(bookings: Booking[]): Promise<number> {
  const cancelled = bookings.filter((b) => b.status === 'cancelled' && isValidBookingCode(b.bookingId));
  if (cancelled.length === 0) return 0;

  let processed = 0;
  for (let i = 0; i < cancelled.length; i += 400) {
    const chunk = cancelled.slice(i, i + 400);
    const batch = writeBatch(db);
    for (const b of chunk) {
      batch.delete(doc(db, BOOKINGS_COLLECTION, b.bookingId));
    }
    await batch.commit();
    processed += chunk.length;
  }
  return processed;
}

export async function bulkDeleteAllBookingsInDb(bookings: Booking[]): Promise<number> {
  const targets = bookings.filter((b) => isValidBookingCode(b.bookingId));
  if (targets.length === 0) return 0;

  let processed = 0;
  for (let i = 0; i < targets.length; i += 400) {
    const chunk = targets.slice(i, i + 400);
    const batch = writeBatch(db);
    for (const b of chunk) {
      batch.delete(doc(db, BOOKINGS_COLLECTION, b.bookingId));
    }
    await batch.commit();
    processed += chunk.length;
  }
  return processed;
}

export async function bulkSetCheckInForIdsInDb(
  bookingIds: string[],
  checkedIn: boolean
): Promise<number> {
  const validIds = bookingIds.filter((id) => isValidBookingCode(id));
  if (validIds.length === 0) return 0;

  let processed = 0;
  for (let i = 0; i < validIds.length; i += 400) {
    const chunk = validIds.slice(i, i + 400);
    const batch = writeBatch(db);
    for (const id of chunk) {
      batch.update(doc(db, BOOKINGS_COLLECTION, id), {
        checkedIn,
        checkedInAt: checkedIn ? serverTimestamp() : deleteField(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    processed += chunk.length;
  }
  return processed;
}

export async function bulkSetStatusForIdsInDb(
  bookingIds: string[],
  status: 'confirmed' | 'cancelled'
): Promise<number> {
  const validIds = bookingIds.filter((id) => isValidBookingCode(id));
  if (validIds.length === 0) return 0;

  let processed = 0;
  for (let i = 0; i < validIds.length; i += 400) {
    const chunk = validIds.slice(i, i + 400);
    const batch = writeBatch(db);
    for (const id of chunk) {
      batch.update(doc(db, BOOKINGS_COLLECTION, id), {
        status,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    processed += chunk.length;
  }
  return processed;
}

export async function bulkDeleteByIdsInDb(bookingIds: string[]): Promise<number> {
  const validIds = bookingIds.filter((id) => isValidBookingCode(id));
  if (validIds.length === 0) return 0;

  let processed = 0;
  for (let i = 0; i < validIds.length; i += 400) {
    const chunk = validIds.slice(i, i + 400);
    const batch = writeBatch(db);
    for (const id of chunk) {
      batch.delete(doc(db, BOOKINGS_COLLECTION, id));
    }
    await batch.commit();
    processed += chunk.length;
  }
  return processed;
}

export async function importBookingsInDb(
  event: EventItem,
  records: Array<Partial<Booking>>
): Promise<number> {
  let imported = 0;
  const validRecords = records.filter((r) => r.bookingId && isValidBookingCode(String(r.bookingId)) && r.attendee?.fullName);
  for (let i = 0; i < validRecords.length; i += 350) {
    const chunk = validRecords.slice(i, i + 350);
    const batch = writeBatch(db);
    for (const rec of chunk) {
      const code = String(rec.bookingId);
      const gender = rec.attendee?.gender === 'female' ? 'female' : 'male';
      batch.set(doc(db, BOOKINGS_COLLECTION, code), {
        bookingId: code,
        eventId: event.id.slice(0, 64),
        eventTitle: event.title.slice(0, 160),
        eventTitleEn: event.titleEn.slice(0, 160),
        date: event.date.slice(0, 80),
        time: event.time.slice(0, 80),
        venue: event.venue.slice(0, 160),
        venueEn: event.venueEn.slice(0, 160),
        fullName: String(rec.attendee?.fullName || '').trim().slice(0, 120),
        phone: String(rec.attendee?.phone || '01000000000').trim().slice(0, 25),
        secondaryPhone: String(rec.attendee?.secondaryPhone || '').trim().slice(0, 25),
        gender,
        isDeacon: gender === 'male' ? Boolean(rec.attendee?.isDeacon) : false,
        area: sanitizeArea(rec.attendee?.area),
        address: String(rec.attendee?.address || 'غير محدد').trim().slice(0, 240),
        age: sanitizeAge(rec.attendee?.age),
        statusType: rec.attendee?.statusType === 'graduate' ? 'graduate' : 'student',
        status: rec.status === 'cancelled' ? 'cancelled' : 'confirmed',
        checkedIn: Boolean(rec.checkedIn),
        ...(rec.checkedIn ? { checkedInAt: serverTimestamp() } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    imported += chunk.length;
  }
  return imported;
}
