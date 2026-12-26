import React from 'react';
import { EventItem, Language } from '../types';
import { formatCurrency } from '../utils/seatGenerator';
import { 
  X, 
  MapPin, 
  Calendar, 
  Clock, 
  ShieldCheck, 
  Ticket, 
  Check
} from 'lucide-react';

interface EventDetailModalProps {
  event: EventItem | null;
  isOpen: boolean;
  onClose: () => void;
  onBookNow: (event: EventItem) => void;
  lang: Language;
}

export const EventDetailModal: React.FC<EventDetailModalProps> = ({
  event,
  isOpen,
  onClose,
  onBookNow,
  lang,
}) => {
  if (!isOpen || !event) return null;
  const isAr = lang === 'ar';

  return (
    <div className="anim-backdrop-in fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#111113]/70 backdrop-blur-xs overflow-y-auto">
      <div 
        className="anim-modal-in relative w-full max-w-2xl bg-[#F8F7F4] text-[#111113] rounded-3xl border-2 border-[#111113] shadow-brutal-xl overflow-hidden my-6 transition-all"
        dir={isAr ? 'rtl' : 'ltr'}
      >
        {/* Hero Image Banner */}
        <div className="relative h-56 sm:h-64 w-full bg-slate-900 overflow-hidden border-b-2 border-[#111113]">
          <img
            src={event.image}
            alt={isAr ? event.title : event.titleEn}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#111113] via-transparent to-transparent" />

          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 w-9 h-9 rounded-lg border-2 border-[#111113] bg-white text-[#111113] flex items-center justify-center shadow-brutal-sm cursor-pointer hover:bg-[#EFECE6] transition-colors"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Bottom Title Overlay */}
          <div className="absolute bottom-4 inset-x-6 text-white space-y-1">
            <span className="font-mono text-xs font-black px-2.5 py-0.5 rounded bg-[#FACC15] text-[#111113] border border-[#111113] inline-block shadow-brutal-sm">
              {isAr ? event.categoryLabelAr : event.categoryLabelEn}
            </span>
            <h3 className="text-xl sm:text-2xl font-black leading-tight text-white drop-shadow-md">
              {isAr ? event.title : event.titleEn}
            </h3>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-6 max-h-[60vh] overflow-y-auto">
          {/* Key Facts Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-white border-2 border-[#111113] shadow-brutal-sm text-xs">
            <div>
              <span className="font-mono opacity-60 block mb-0.5 font-bold uppercase">{isAr ? 'الموعد' : 'Date & Time'}</span>
              <span className="font-mono font-black text-[#111113]">
                {event.date} · {event.time}
              </span>
            </div>

            <div>
              <span className="opacity-60 block mb-0.5 font-bold uppercase">{isAr ? 'الموقع' : 'Venue'}</span>
              <span className="font-black text-[#111113]">
                {isAr ? event.venue : event.venueEn}
              </span>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <span className="opacity-60 block mb-0.5 font-bold uppercase">{isAr ? 'المنظم' : 'Organizer'}</span>
              <span className="font-black text-[#111113]">
                {isAr ? event.artistOrOrganizer : event.artistOrOrganizerEn}
              </span>
            </div>
          </div>

          {/* Detailed Description */}
          <div className="space-y-2">
            <h4 className="text-sm font-black text-[#111113]">
              {isAr ? 'عن الفعالية' : 'About the Event'}
            </h4>
            <p className="text-xs sm:text-sm text-[#111113] opacity-85 leading-relaxed font-medium">
              {isAr ? event.description : event.descriptionEn}
            </p>
          </div>

          {/* Features and Amenities */}
          <div className="space-y-2.5">
            <h4 className="text-sm font-black text-[#111113]">
              {isAr ? 'المزايا المشمولة في الحجز' : 'Included Amenities'}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#111113] font-semibold">
              {(isAr ? event.featuresAr : event.featuresEn).map((feature, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="w-4 h-4 rounded bg-[#FACC15] border border-[#111113] flex items-center justify-center text-[10px] text-[#111113] font-black shrink-0">
                    ✓
                  </span>
                  <span>{feature}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Terms & Regulations */}
          <div className="p-4 rounded-xl bg-white border-2 border-[#111113] shadow-brutal-sm text-xs space-y-1.5 font-medium">
            <div className="flex items-center gap-2 font-black text-[#111113]">
              <ShieldCheck className="w-4 h-4 text-[#CA8A04]" />
              <span>{isAr ? 'الشروط والضوابط الرسمية' : 'Terms & Admission Policy'}</span>
            </div>
            <p className="opacity-75">
              {isAr
                ? '• التذكرة غير قابلة للاسترجاع إلا في حال تم إلغاء الفعالية من المنظم الرسمي.'
                : '• Tickets are non-refundable except in the event of official cancellation.'}
            </p>
            <p className="opacity-75">
              {isAr
                ? '• يُشترط إبراز التذكرة الإلكترونية مع الباركود عند بوابات الدخول الذكية.'
                : '• Electronic e-ticket barcode must be presented at the automated smart turnstiles.'}
            </p>
          </div>
        </div>

        {/* Footer with Book CTA */}
        <div className="p-5 bg-white border-t-2 border-[#111113] flex items-center justify-between">
          <div>
            <span className="font-mono text-[10px] opacity-60 block uppercase font-bold">{isAr ? 'يبدأ السعر من' : 'Starting from'}</span>
            <span className="text-xl font-black text-[#CA8A04] font-mono">
              {formatCurrency(event.price, event.currency, lang)}
            </span>
          </div>

          <button
            onClick={() => {
              onClose();
              onBookNow(event);
            }}
            className="btn-brutal px-6 py-3 rounded-lg text-xs font-black bg-[#FACC15] text-[#111113] border-2 border-[#111113] shadow-brutal flex items-center gap-2 cursor-pointer hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5 transition-all"
          >
            <Ticket className="w-4 h-4" />
            <span>{isAr ? 'حجز التذاكر الآن' : 'Book Tickets Now'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
