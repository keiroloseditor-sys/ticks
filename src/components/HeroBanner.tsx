import React, { useState, useEffect } from 'react';
import { Language } from '../types';
import { Calendar, MapPin, Clock, Quote, KeyRound } from 'lucide-react';
import { BookNowButton } from './BookNowButton';
import { AttentionNotice } from './AttentionNotice';

interface HeroBannerProps {
  onBookNow: () => void;
  onOpenLookup: () => void;
  onViewDetails: () => void;
  lang: Language;
}

export const HeroBanner: React.FC<HeroBannerProps> = ({
  onBookNow,
  onOpenLookup,
  onViewDetails,
  lang,
}) => {
  const isAr = lang === 'ar';

  // Live countdown to Thursday, January 14, 2027 at 18:30 (Egypt local time)
  const [timeLeft, setTimeLeft] = useState<{ days: number; hours: number; minutes: number; seconds: number }>({
    days: 384,
    hours: 2,
    minutes: 30,
    seconds: 0,
  });

  useEffect(() => {
    const targetDate = new Date('2027-01-14T18:30:00+02:00').getTime();

    const interval = setInterval(() => {
      const now = new Date().getTime();
      const difference = targetDate - now;

      if (difference > 0) {
        const days = Math.floor(difference / (1000 * 60 * 60 * 24));
        const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((difference % (1000 * 60)) / 1000);
        setTimeLeft({ days, hours, minutes, seconds });
      }
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="bg-[#EFECE6] border-b-2 border-[#111113] pt-14 sm:pt-20 pb-12 sm:pb-16 px-4 sm:px-8 relative overflow-hidden">
      {/* Decorative Floating Festive Accents (visible across all screens, scaled down on mobile) */}
      <span
        aria-hidden="true"
        className="anim-float-slow pointer-events-none block absolute top-4 right-[4%] sm:top-14 sm:right-[8%] w-3.5 h-3.5 sm:w-6 sm:h-6 rounded-sm sm:rounded-md bg-[#FACC15] border sm:border-2 border-[#111113] rotate-12 opacity-80 shadow-brutal-sm"
      />
      <span
        aria-hidden="true"
        className="anim-float-reverse pointer-events-none block absolute top-14 left-[4%] sm:top-28 sm:left-[10%] w-3 h-3 sm:w-5 sm:h-5 rounded-full bg-[#FBE165] border sm:border-2 border-[#111113] opacity-85"
      />
      <span
        aria-hidden="true"
        className="anim-float-reverse pointer-events-none block bottom-8 right-[5%] sm:bottom-20 sm:right-[12%] absolute w-2.5 h-2.5 sm:w-4 sm:h-4 rounded-[2px] sm:rounded-sm bg-[#111113] rotate-45 opacity-15"
      />
      <span
        aria-hidden="true"
        className="anim-float-slow pointer-events-none block bottom-12 left-[4%] sm:bottom-28 sm:left-[8%] absolute w-4 h-4 sm:w-8 sm:h-8 rounded-full bg-[#FACC15]/40 border sm:border-2 border-[#111113]/40"
      />

      <div className="max-w-[1040px] mx-auto text-center relative z-10">
        {/* Church & Meeting Badge */}
        <div
          className="anim-pop-in inline-flex items-center gap-2 font-mono text-[11px] sm:text-sm uppercase tracking-wider bg-white border-2 border-[#111113] px-3.5 sm:px-5 py-1.5 sm:py-2 rounded-full mb-5 sm:mb-6 shadow-brutal-sm hover:-translate-y-0.5 transition-transform max-w-full"
          style={{ animationDelay: '60ms' }}
        >
          <span className="relative flex h-2 w-2 sm:h-2.5 sm:w-2.5 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FACC15] opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 sm:h-2.5 sm:w-2.5 bg-[#FACC15] border border-[#111113]" />
          </span>
          <span className="font-black text-[#111113] leading-tight">
            {isAr
              ? 'كنيسة الملاك روفائيل بالعشرين فيصل'
              : 'Archangel Raphael Church, El-Eshreen Faisal'}
          </span>
        </div>

        {/* Main Headline */}
        <h1
          className="anim-fade-up text-[26px] sm:text-5xl lg:text-6xl font-black text-[#111113] tracking-tight leading-[1.24] mb-4 sm:mb-5"
          style={{ textWrap: 'balance', animationDelay: '160ms' }}
        >
          {isAr ? (
            <>
              حجز حفلة العيد 2027 <br />
              <span className="relative inline-block isolate mt-1 text-[#111113]">
                <span className="relative z-10">اجتماع الشباب والخريجين</span>
                <span
                  aria-hidden="true"
                  className="anim-highlighter absolute inset-x-[-0.12em] bottom-[0.04em] h-[0.26em] bg-[#FBE165] z-0"
                />
              </span>
            </>
          ) : (
            <>
              Feast Celebration 2027 Booking <br />
              <span className="relative inline-block isolate mt-1 text-[#111113]">
                <span className="relative z-10">Youth & Graduates Meeting</span>
                <span
                  aria-hidden="true"
                  className="anim-highlighter absolute inset-x-[-0.12em] bottom-[0.04em] h-[0.26em] bg-[#FBE165] z-0"
                />
              </span>
            </>
          )}
        </h1>

        {/* Full-Width Balanced Welcome Text Box */}
        <div
          className="anim-fade-up max-w-3xl mx-auto mb-8 sm:mb-10"
          style={{ animationDelay: '240ms' }}
        >
          <div className="notice-swiss group relative flex items-stretch w-full bg-white border-2 border-[#111113] rounded-2xl overflow-hidden shadow-brutal-sm hover:-translate-y-0.5 hover:shadow-brutal-md transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]">
            {/* Full-Height Yellow Quote Bay */}
            <div
              aria-hidden="true"
              className="w-14 sm:w-[76px] lg:w-[88px] shrink-0 bg-[#FACC15] border-e-2 border-[#111113] flex items-center justify-center transition-colors duration-250 group-hover:bg-[#F4C409]"
            >
              <Quote className="w-6 h-6 sm:w-7 sm:h-7 lg:w-8 lg:h-8 text-[#111113] stroke-[2.2] fill-[#111113]/15 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-rotate-6 group-hover:scale-110" />
            </div>

            {/* Balanced Full-Width Invitation Copy (fills the entire box cleanly) */}
            <div
              className={`flex-1 w-full min-w-0 px-4 sm:px-6 lg:px-7 py-4 sm:py-5 flex flex-col justify-center gap-1.5 ${
                isAr ? 'text-right' : 'text-left'
              }`}
            >
              <p className="w-full text-[16px] sm:text-[20px] lg:text-[23px] font-black text-[#111113] leading-snug">
                {isAr ? (
                  <>
                    مستنيينكم كلكم في{' '}
                    <span className="relative inline-block isolate">
                      <span className="relative z-10">حفلة العيد</span>
                      <span
                        aria-hidden="true"
                        className="invite-highlight absolute inset-x-[-0.1em] bottom-[0.06em] h-[0.3em] bg-[#FBE165] z-0"
                      />
                    </span>
                  </>
                ) : (
                  <>
                    We can’t wait to see you at{' '}
                    <span className="relative inline-block isolate">
                      <span className="relative z-10">the Feast</span>
                      <span
                        aria-hidden="true"
                        className="invite-highlight absolute inset-x-[-0.1em] bottom-[0.06em] h-[0.3em] bg-[#FBE165] z-0"
                      />
                    </span>
                  </>
                )}
              </p>

              <p className="w-full text-[12.5px] sm:text-[14.5px] lg:text-[15.5px] font-semibold text-[#111113]/75 leading-relaxed">
                {isAr
                  ? 'كل واحد يسجل بياناته دلوقتي عشان نكون سوا ونفرح كلنا بوجودكم.'
                  : 'Please register your details now so we can celebrate together.'}
              </p>
            </div>

            {/* Subtle bottom hover accent bar */}
            <span
              aria-hidden="true"
              className={`notice-swiss-bar pointer-events-none absolute bottom-0 inset-x-0 h-[3px] bg-[#111113] ${
                isAr ? 'origin-right' : 'origin-left'
              }`}
            />
          </div>
        </div>

        {/* Core Event Information Box */}
        <div
          className={`relative anim-fade-up bg-white border-2 border-[#111113] rounded-2xl p-3.5 sm:p-7 lg:p-8 shadow-brutal-xl text-center max-w-3xl mx-auto mb-6 sm:mb-8 hover:-translate-y-1 transition-transform duration-300 ${
            isAr ? 'sm:text-right' : 'sm:text-left'
          }`}
          style={{ animationDelay: '360ms' }}
        >
          {/* Floating Corner Stamp: "الحجز متاح الآن" (zero impact on inner layout) */}
          <div
            className={`absolute -top-3.5 ${
              isAr ? 'left-4 sm:left-6' : 'right-4 sm:right-6'
            } z-20 inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-white border-2 border-[#111113] shadow-brutal-sm`}
          >
            <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600" />
            </span>
            <span className="text-[10.5px] sm:text-xs font-black text-emerald-700 whitespace-nowrap leading-none">
              {isAr ? 'الحجز متاح الآن' : 'Booking Open'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 sm:gap-5 lg:gap-6 pb-4 sm:pb-6 border-b-2 border-[#111113]/15">
            {/* Date with explicit day of week as requested */}
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-1.5 sm:gap-3 min-w-0 px-1 sm:px-0 border-e border-[#111113]/12 sm:border-e-0">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-[#FACC15] border-2 border-[#111113] text-[#111113] flex items-center justify-center font-black shrink-0 shadow-brutal-sm">
                <Calendar className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="min-w-0">
                <span className="font-mono text-[9.5px] sm:text-[11px] font-bold uppercase text-[#111113] opacity-60 block leading-tight">
                  {isAr ? 'تاريخ الحفلة' : 'Date & Day'}
                </span>
                <span className="font-black text-[11.5px] sm:text-sm lg:text-base text-[#111113] block mt-0.5 leading-snug">
                  {isAr ? 'الخميس ١٤ يناير ٢٠٢٧' : 'Thu, Jan 14, 2027'}
                </span>
                <span className="font-mono text-[10px] sm:text-xs text-[#CA8A04] font-bold block tabular-nums mt-0.5">
                  (14 / 1 / 2027)
                </span>
              </div>
            </div>

            {/* Time */}
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-1.5 sm:gap-3 min-w-0 px-1 sm:px-0 border-e border-[#111113]/12 sm:border-e-0">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-white border-2 border-[#111113] text-[#111113] flex items-center justify-center font-black shrink-0 shadow-brutal-sm">
                <Clock className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="min-w-0">
                <span className="font-mono text-[9.5px] sm:text-[11px] font-bold uppercase text-[#111113] opacity-60 block leading-tight">
                  {isAr ? 'موعد الحفل' : 'Showtime'}
                </span>
                <span className="font-black text-[11.5px] sm:text-sm lg:text-base text-[#111113] block mt-0.5 leading-snug tabular-nums">
                  {isAr ? '06:30 مساءً' : '06:30 PM'}
                </span>
                <span className="text-[10px] sm:text-xs text-[#111113] opacity-75 font-medium block leading-snug mt-0.5 tabular-nums">
                  {isAr ? 'فتح الأبواب 06:00 م' : 'Doors 06:00 PM'}
                </span>
              </div>
            </div>

            {/* Venue */}
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-1.5 sm:gap-3 min-w-0 px-1 sm:px-0">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-[#EFECE6] border-2 border-[#111113] text-[#111113] flex items-center justify-center font-black shrink-0 shadow-brutal-sm">
                <MapPin className="w-4 h-4 sm:w-5 sm:h-5 text-[#CA8A04]" />
              </div>
              <div className="min-w-0">
                <span className="font-mono text-[9.5px] sm:text-[11px] font-bold uppercase text-[#111113] opacity-60 block leading-tight">
                  {isAr ? 'المكان والقاعة' : 'Venue'}
                </span>
                <span className="font-black text-[11.5px] sm:text-sm lg:text-base text-[#111113] block mt-0.5 leading-snug">
                  {isAr ? 'مسرح الكنيسة' : 'Church Theatre'}
                </span>
                <span className="text-[10px] sm:text-xs text-[#111113] opacity-75 font-semibold block leading-snug mt-0.5">
                  {isAr ? 'كنيسة الملاك روفائيل بالعشرين فيصل' : 'Archangel Raphael Church, El-Eshreen Faisal'}
                </span>
              </div>
            </div>
          </div>

          {/* Free Admission Line & Full-Width Luxury "حجز الآن" CTA */}
          <div className="pt-6 space-y-5">
            {/* Clean Ticket-Stub Style Admission Row (exact original centered shape) */}
            <div className="flex flex-row items-center justify-center gap-2 sm:gap-3 text-center">
              <span className="text-[11px] sm:text-xs font-bold text-[#111113]/55 tracking-wide">
                {isAr ? 'رسوم الدخول' : 'Admission'}
              </span>
              <span className="relative inline-block isolate text-base sm:text-2xl font-black text-[#111113] leading-tight">
                <span className="relative z-10">{isAr ? 'دخول مجاني بالكامل' : 'Free Admission'}</span>
                <span
                  aria-hidden="true"
                  className="absolute inset-x-[-0.08em] bottom-[0.06em] h-[0.32em] bg-[#FBE165] z-0"
                />
              </span>
            </div>

            {/* Full-Width Bespoke Luxury Button: "حجز الآن" */}
            <BookNowButton onClick={onBookNow} isAr={isAr} size="lg" />

            {/* Clean Entry Button to "كود التعريف" Lookup Page */}
            <button
              type="button"
              onClick={onOpenLookup}
              className="btn-brutal w-full py-2.5 sm:py-3 px-4 rounded-xl bg-[#F8F7F4] border-2 border-[#111113] text-[#111113] text-xs sm:text-sm font-black shadow-brutal-sm hover:bg-[#FACC15] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <KeyRound className="w-4 h-4 text-[#CA8A04] shrink-0 stroke-[2.5]" />
              <span>
                {isAr
                  ? 'كود التعريف · عرض التذكرة أو تعديل البيانات'
                  : 'Lookup Code · View QR or Edit Details'}
              </span>
            </button>
          </div>
        </div>

        {/* Tactile Matte Letterpress Attention Notice (above countdown) */}
        <AttentionNotice isAr={isAr} />

        {/* Live Countdown to January 14, 2027 (moved below attention banner) */}
        <div
          className="anim-fade-up max-w-3xl mx-auto pt-6 sm:pt-8 border-t-2 border-dashed border-[#111113]/25"
          style={{ animationDelay: '540ms' }}
        >
          <div className="max-w-3xl mx-auto bg-white border-2 border-[#111113] rounded-2xl p-4 sm:p-5 shadow-brutal-sm hover:-translate-y-0.5 transition-transform duration-300">
            <span className="font-mono text-[9.5px] sm:text-[11px] font-bold text-[#111113] opacity-65 block mb-2.5 sm:mb-3 leading-snug">
              {isAr ? '⏳ العد التنازلي لموعد الحفل (الخميس ١٤ يناير ٢٠٢٧)' : 'Countdown to Feast Celebration (Thu, Jan 14, 2027)'}
            </span>
            <div className="grid grid-cols-4 gap-2 sm:gap-2.5 text-center">
              <div className="py-2 sm:py-2.5 px-1 bg-[#F8F7F4] border border-[#111113] rounded-lg overflow-hidden">
                <span key={`d-${timeLeft.days}`} className="anim-tick font-mono tabular-nums text-base sm:text-xl font-black text-[#CA8A04] block leading-tight">{timeLeft.days}</span>
                <span className="text-[9.5px] sm:text-[11px] font-bold text-[#111113] opacity-70">{isAr ? 'يوم' : 'Days'}</span>
              </div>
              <div className="py-2 sm:py-2.5 px-1 bg-[#F8F7F4] border border-[#111113] rounded-lg overflow-hidden">
                <span key={`h-${timeLeft.hours}`} className="anim-tick font-mono tabular-nums text-base sm:text-xl font-black text-[#111113] block leading-tight">{timeLeft.hours}</span>
                <span className="text-[9.5px] sm:text-[11px] font-bold text-[#111113] opacity-70">{isAr ? 'ساعة' : 'Hours'}</span>
              </div>
              <div className="py-2 sm:py-2.5 px-1 bg-[#F8F7F4] border border-[#111113] rounded-lg overflow-hidden">
                <span key={`m-${timeLeft.minutes}`} className="anim-tick font-mono tabular-nums text-base sm:text-xl font-black text-[#111113] block leading-tight">{timeLeft.minutes}</span>
                <span className="text-[9.5px] sm:text-[11px] font-bold text-[#111113] opacity-70">{isAr ? 'دقيقة' : 'Mins'}</span>
              </div>
              <div className="py-2 sm:py-2.5 px-1 bg-[#F8F7F4] border border-[#111113] rounded-lg overflow-hidden">
                <span key={`s-${timeLeft.seconds}`} className="anim-tick font-mono tabular-nums text-base sm:text-xl font-black text-[#CA8A04] block leading-tight">{timeLeft.seconds}</span>
                <span className="text-[9.5px] sm:text-[11px] font-bold text-[#111113] opacity-70">{isAr ? 'ثانية' : 'Secs'}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
