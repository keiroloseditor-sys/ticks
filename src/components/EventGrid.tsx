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

      {/* FAQ & ATTENDANCE GUIDELINES */}
      <ScrollReveal>
      <section id="faq-section" className="max-w-3xl mx-auto bg-white border-2 border-[#111113] rounded-2xl sm:rounded-3xl p-4 sm:p-7 lg:p-8 shadow-brutal-lg">
        <div className="w-full space-y-5 sm:space-y-6">
          <div className="text-center">
            <span className="font-mono text-[10.5px] sm:text-xs font-bold text-[#CA8A04] uppercase tracking-wider block mb-1">
              {isAr ? 'إرشادات وتنبيهات' : 'Guidelines & FAQ'}
            </span>
            <h3 className="text-lg sm:text-2xl font-black text-[#111113]" style={{ textWrap: 'balance' }}>
              {isAr ? 'أسئلة شائعة وتنبيهات هامة للحضور' : 'Important Admission Information'}
            </h3>
          </div>

          <div className="space-y-3 sm:space-y-4 text-xs font-medium text-[#111113]">
            <div className="p-4 sm:p-5 bg-[#F8F7F4] border-2 border-[#111113] rounded-xl text-center shadow-brutal-sm hover:-translate-y-1 hover:shadow-brutal transition-all duration-300">
              <p className="font-black text-xs sm:text-sm md:text-base text-[#111113]/75">
                {isAr ? 'لسه ما كتبناش حاجة' : 'Nothing written yet'}
              </p>
            </div>

            <div className="p-4 sm:p-5 bg-[#F8F7F4] border-2 border-[#111113] rounded-xl text-center shadow-brutal-sm hover:-translate-y-1 hover:shadow-brutal transition-all duration-300">
              <p className="font-black text-xs sm:text-sm md:text-base text-[#111113]/75">
                {isAr ? 'لسه ما كتبناش حاجة' : 'Nothing written yet'}
              </p>
            </div>

            <div className="p-4 sm:p-5 bg-[#F8F7F4] border-2 border-[#111113] rounded-xl text-center shadow-brutal-sm hover:-translate-y-1 hover:shadow-brutal transition-all duration-300">
              <p className="font-black text-xs sm:text-sm md:text-base text-[#111113]/75">
                {isAr ? 'لسه ما كتبناش حاجة' : 'Nothing written yet'}
              </p>
            </div>
          </div>

          {/* Final Call to Action Box */}
          <div className="pt-6 border-t-2 border-[#111113]/15">
            <BookNowButton onClick={() => onBookEvent(mainEvent)} isAr={isAr} size="lg" />
          </div>
        </div>
      </section>
      </ScrollReveal>
    </div>
  );
};
