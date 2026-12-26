import React from 'react';
import { EventItem, Language } from '../types';
import { formatCurrency } from '../utils/seatGenerator';
import { ScrollReveal } from './ScrollReveal';
import { BookNowButton } from './BookNowButton';
import { ProgramBanner } from './ProgramBanner';
import { 
  Calendar, 
  MapPin, 
  Clock, 
  Star, 
  Ticket, 
  Info,
  CheckCircle2
} from 'lucide-react';

interface EventGridProps {
  events: EventItem[];
  onBookEvent: (event: EventItem) => void;
  onViewEventDetails: (event: EventItem) => void;
  wishlistIds: string[];
  onToggleWishlist: (eventId: string) => void;
  lang: Language;
}

export const EventGrid: React.FC<EventGridProps> = ({
  events,
  onBookEvent,
  onViewEventDetails,
  wishlistIds,
  onToggleWishlist,
  lang,
}) => {
  const isAr = lang === 'ar';
  const mainEvent = events[0];

  if (!mainEvent) return null;

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-8 py-8 sm:py-12 flex-1 w-full space-y-8 sm:space-y-10">
      {/* EVENT PROGRAM BANNER */}
      <ProgramBanner lang={lang} />
    </div>
  );
};
