export type EventCategory = 'all' | 'concert' | 'sports' | 'cinema' | 'travel' | 'theatre';

export interface TicketTier {
  id: string;
  nameAr: string;
  nameEn: string;
  price: number;
  color: string;
  perksAr: string[];
  perksEn: string[];
  available: number;
}

export interface EventItem {
  id: string;
  title: string;
  titleEn: string;
  category: 'concert' | 'sports' | 'cinema' | 'travel' | 'theatre';
  categoryLabelAr: string;
  categoryLabelEn: string;
  image: string;
  venue: string;
  venueEn: string;
  city: string;
  cityEn: string;
  date: string;
  time: string;
  price: number;
  currency: string;
  rating: number;
  reviewsCount: number;
  availableTickets: number;
  totalCapacity: number;
  description: string;
  descriptionEn: string;
  artistOrOrganizer: string;
  artistOrOrganizerEn: string;
  seatLayoutType: 'arena' | 'stadium' | 'cinema' | 'train' | 'theatre';
  tiers: TicketTier[];
  featuresAr: string[];
  featuresEn: string[];
  gate: string;
  zone: string;
}

export interface Seat {
  id: string; // e.g. "A-1"
  row: string;
  number: number;
  tierId: string;
  price: number;
  status: 'available' | 'reserved' | 'selected';
}

export interface AddOn {
  id: string;
  titleAr: string;
  titleEn: string;
  price: number;
  iconName: string;
}

export interface Booking {
  bookingId: string;
  eventId: string;
  eventTitle: string;
  eventTitleEn: string;
  eventImage: string;
  date: string;
  time: string;
  venue: string;
  venueEn: string;
  city: string;
  cityEn: string;
  gate: string;
  zone: string;
  seats: string[];
  tierNameAr: string;
  tierNameEn: string;
  attendee: {
    fullName: string;
    email: string;
    phone: string;
    nationalId?: string;
    gender?: 'male' | 'female';
    isDeacon?: boolean;
    secondaryPhone?: string;
    address?: string;
    area?: string;
    age?: string;
    statusType?: 'student' | 'graduate';
  };
  addOns: { id: string; titleAr: string; titleEn: string; price: number }[];
  subtotal: number;
  discount: number;
  totalAmount: number;
  currency: string;
  paymentMethod: string;
  bookedAt: string;
  status: 'confirmed' | 'cancelled';
  qrCodeValue: string;
  checkedIn?: boolean;
  checkedInAt?: string;
}

export type Language = 'ar' | 'en';
export type CurrencyCode = 'SAR' | 'USD' | 'AED' | 'EGP';

export type DesignThemeId = 'royal' | 'neon' | 'stadium' | 'minimal';
export type LayoutViewMode = 'grid' | 'list' | 'spotlight';

export interface DesignThemeConfig {
  id: DesignThemeId;
  nameAr: string;
  nameEn: string;
  taglineAr: string;
  taglineEn: string;
  primaryBg: string;
  accentBg: string;
  accentHover: string;
  accentText: string;
  accentBorder: string;
  cardBg: string;
  glowColor: string;
  previewColor: string;
}
