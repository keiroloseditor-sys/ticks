import React, { useState } from 'react';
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
  ShieldCheck,
  Sparkles
} from 'lucide-react';

interface EventSpotlightViewProps {
  events: EventItem[];
  theme: DesignThemeConfig;
  onBookEvent: (event: EventItem) => void;
  onViewEventDetails: (event: EventItem) => void;
  wishlistIds: string[];
  onToggleWishlist: (eventId: string) => void;
  lang: Language;
}

export const EventSpotlightView: React.FC<EventSpotlightViewProps> = ({
  events,
  theme,
  onBookEvent,
  onViewEventDetails,
  wishlistIds,
  onToggleWishlist,
  lang,
}) => {
  const isAr = lang === 'ar';
  const [selectedIndex, setSelectedIndex] = useState(0);

  if (events.length === 0) return null;

  const currentEvent = events[selectedIndex] || events[0];
  const isWishlisted = wishlistIds.includes(currentEvent.id);

  const handleNext = () => {
    setSelectedIndex((prev) => (prev + 1) % events.length);
  };

  const handlePrev = () => {
    setSelectedIndex((prev) => (prev - 1 + events.length) % events.length);
  };

  return (
    <div className="space-y-6">
      {/* Grand Spotlight Stage Container */}
      <div className="relative rounded-3xl overflow-hidden bg-slate-950 text-white border border-slate-800 shadow-2xl min-h-[460px] sm:min-h-[520px] flex flex-col justify-end p-6 sm:p-10">
        {/* Dynamic Backdrop Image */}
        <div className="absolute inset-0 z-0">
          <img
            key={currentEvent.id}
            src={currentEvent.image}
            alt={isAr ? currentEvent.title : currentEvent.titleEn}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center transform scale-105 transition-all duration-700 opacity-40 animate-fade-in"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/70 to-slate-950/30" />
        </div>

        {/* Top Badges & Navigation Buttons */}
        <div className="relative z-10 flex items-center justify-between mb-auto">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-amber-300 border border-white/15">
              {isAr ? currentEvent.categoryLabelAr : currentEvent.categoryLabelEn}
            </span>
            <span className="text-xs text-slate-300 bg-black/40 backdrop-blur-md px-3 py-1 rounded-full border border-white/10">
              {currentEvent.date} · {currentEvent.time}
            </span>
          </div>

          {/* Prev / Next controls */}
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrev}
              aria-label="Previous event"
              className="w-9 h-9 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center border border-white/10 backdrop-blur-md transition-all active:scale-90"
            >
              {isAr ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
            </button>
            <button
              onClick={handleNext}
              aria-label="Next event"
              className="w-9 h-9 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center border border-white/10 backdrop-blur-md transition-all active:scale-90"
            >
              {isAr ? <ChevronLeft className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Featured Content Details */}
        <div className="relative z-10 max-w-3xl space-y-4 pt-8">
          <div className="flex items-center gap-3 text-xs text-slate-300">
            <span className="font-semibold text-white">
              {isAr ? currentEvent.artistOrOrganizer : currentEvent.artistOrOrganizerEn}
            </span>
            <span aria-hidden="true">·</span>
            <div className="flex items-center gap-1 text-amber-400">
              <Star className="w-3.5 h-3.5 fill-current" />
              <span className="font-bold">{currentEvent.rating}</span>
            </div>
            <span aria-hidden="true">·</span>
            <div className="flex items-center gap-1 text-slate-300">
              <MapPin className="w-3.5 h-3.5 text-amber-400" />
              <span>
                {isAr ? currentEvent.venue : currentEvent.venueEn} - {isAr ? currentEvent.city : currentEvent.cityEn}
              </span>
            </div>
          </div>

          <h2 className="text-2xl sm:text-4xl font-black text-white leading-tight">
            {isAr ? currentEvent.title : currentEvent.titleEn}
          </h2>

          <p className="text-xs sm:text-sm text-slate-300 line-clamp-2 leading-relaxed">
            {isAr ? currentEvent.description : currentEvent.descriptionEn}
          </p>

          {/* Pricing & Booking CTA */}
          <div className="pt-2 flex flex-wrap items-center gap-4">
            <div>
              <span className="text-[11px] text-slate-400 block">
                {isAr ? 'تذاكر تبدأ من' : 'Tickets from'}
              </span>
              <span className="text-xl sm:text-2xl font-black text-amber-400 font-mono">
                {formatCurrency(currentEvent.price, currentEvent.currency, lang)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onBookEvent(currentEvent)}
                className={`px-6 py-3 rounded-xl text-xs font-bold text-slate-950 flex items-center gap-2 shadow-lg transition-all active:scale-95 ${theme.accentBg} ${theme.accentHover}`}
              >
                <Ticket className="w-4 h-4" />
                <span>{isAr ? 'حجز التذاكر واختيار المقاعد' : 'Select Seats & Book'}</span>
              </button>

              <button
                type="button"
                onClick={() => onViewEventDetails(currentEvent)}
                className="px-4 py-3 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/15 backdrop-blur-md transition-colors flex items-center gap-1.5"
              >
                <Info className="w-4 h-4" />
                <span>{isAr ? 'التفاصيل والشروط' : 'Details & Policy'}</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleWishlist(currentEvent.id)}
                className={`p-3 rounded-xl border backdrop-blur-md transition-colors ${
                  isWishlisted
                    ? 'bg-rose-500/20 border-rose-500 text-rose-400'
                    : 'bg-white/10 border-white/15 text-white hover:text-rose-400'
                }`}
                aria-label="Wishlist"
              >
                <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Horizontal Carousel Thumbnails Strip */}
      <div className="flex items-center gap-3 overflow-x-auto pb-2 scrollbar-none">
        {events.map((ev, index) => {
          const isSelected = index === selectedIndex;
          return (
            <button
              key={ev.id}
              onClick={() => setSelectedIndex(index)}
              className={`group flex items-center gap-3 p-2.5 rounded-2xl border text-right transition-all shrink-0 min-w-[240px] sm:min-w-[280px] ${
                isSelected
                  ? 'bg-slate-900 text-white border-amber-500/60 ring-2 ring-amber-500/30'
                  : 'bg-white dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300'
              }`}
            >
              <img
                src={ev.image}
                alt={isAr ? ev.title : ev.titleEn}
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-xl object-cover shrink-0"
              />
              <div className="min-w-0 flex-1">
                <span className="text-[10px] text-amber-500 font-semibold block truncate">
                  {isAr ? ev.categoryLabelAr : ev.categoryLabelEn} · {ev.date}
                </span>
                <h4 className="text-xs font-bold truncate mt-0.5">
                  {isAr ? ev.title : ev.titleEn}
                </h4>
                <span className="text-[11px] font-mono text-slate-400 block mt-0.5">
                  {formatCurrency(ev.price, ev.currency, lang)}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
