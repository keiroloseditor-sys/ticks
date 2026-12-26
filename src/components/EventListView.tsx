import React from 'react';
import { EventItem, Language, DesignThemeConfig } from '../types';
import { formatCurrency } from '../utils/seatGenerator';
import { 
  Calendar, 
  MapPin, 
  Clock, 
  Star, 
  Ticket, 
  Info, 
  Heart,
  ChevronLeft,
  ChevronRight,
  Flame
} from 'lucide-react';

interface EventListViewProps {
  events: EventItem[];
  theme: DesignThemeConfig;
  onBookEvent: (event: EventItem) => void;
  onViewEventDetails: (event: EventItem) => void;
  wishlistIds: string[];
  onToggleWishlist: (eventId: string) => void;
  lang: Language;
}

export const EventListView: React.FC<EventListViewProps> = ({
  events,
  theme,
  onBookEvent,
  onViewEventDetails,
  wishlistIds,
  onToggleWishlist,
  lang,
}) => {
  const isAr = lang === 'ar';

  return (
    <div className="space-y-4">
      {events.map((event) => {
        const isWishlisted = wishlistIds.includes(event.id);

        return (
          <div
            key={event.id}
            className={`group rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-sm hover:shadow-lg transition-all flex flex-col md:flex-row items-start md:items-center justify-between gap-4 sm:gap-6 ${theme.accentBorder}`}
          >
            {/* Left: Thumbnail & Date Badge */}
            <div className="flex items-center gap-4 w-full md:w-auto">
              <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden bg-slate-800 shrink-0">
                <img
                  src={event.image}
                  alt={isAr ? event.title : event.titleEn}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                <span className="absolute bottom-1.5 inset-x-1 text-center text-[10px] font-bold text-white uppercase tracking-wider bg-black/40 backdrop-blur-xs rounded">
                  {isAr ? event.categoryLabelAr : event.categoryLabelEn}
                </span>
              </div>

              {/* Event Main Info */}
              <div className="space-y-1.5 flex-1 min-w-0">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {isAr ? event.artistOrOrganizer : event.artistOrOrganizerEn}
                  </span>
                  <span aria-hidden="true">·</span>
                  <div className="flex items-center gap-1 text-amber-500 font-semibold">
                    <Star className="w-3.5 h-3.5 fill-current" />
                    <span>{event.rating}</span>
                  </div>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-600 dark:text-amber-400 font-medium">
                    {isAr ? `${event.availableTickets} تذكرة متبقية` : `${event.availableTickets} left`}
                  </span>
                </div>

                <h3 className="text-base font-bold text-slate-900 dark:text-white line-clamp-1 group-hover:text-amber-500 transition-colors">
                  {isAr ? event.title : event.titleEn}
                </h3>

                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                  <div className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <span>{event.date}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>{event.time}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    <span>{isAr ? event.venue : event.venueEn}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Pricing, Tiers & Actions */}
            <div className="flex items-center justify-between md:justify-end gap-6 w-full md:w-auto pt-3 md:pt-0 border-t md:border-t-0 border-slate-100 dark:border-slate-800">
              <div className="text-left md:text-right">
                <span className="text-[11px] text-slate-400 block">
                  {isAr ? 'السعر يبدأ من' : 'From'}
                </span>
                <span className="text-base sm:text-lg font-black text-slate-900 dark:text-white font-mono">
                  {formatCurrency(event.price, event.currency, lang)}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleWishlist(event.id)}
                  className={`p-2.5 rounded-xl border transition-colors ${
                    isWishlisted
                      ? 'border-rose-500/40 bg-rose-500/10 text-rose-500'
                      : 'border-slate-200 dark:border-slate-700 text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                  aria-label="Wishlist"
                >
                  <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
                </button>

                <button
                  type="button"
                  onClick={() => onViewEventDetails(event)}
                  className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
                  title={isAr ? 'تفاصيل' : 'Details'}
                >
                  <Info className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => onBookEvent(event)}
                  className={`px-5 py-2.5 rounded-xl text-xs font-bold text-slate-950 flex items-center gap-1.5 shadow-sm transition-all active:scale-95 whitespace-nowrap ${theme.accentBg} ${theme.accentHover}`}
                >
                  <Ticket className="w-4 h-4" />
                  <span>{isAr ? 'حجز التذاكر' : 'Book Now'}</span>
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
