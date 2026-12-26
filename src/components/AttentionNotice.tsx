import React from 'react';
import { AlertTriangle } from 'lucide-react';

interface AttentionNoticeProps {
  isAr: boolean;
}

/**
 * Full-width Swiss architectural attention banner:
 * - Natural full-width text flow without narrow text-balance wrapping
 * - Exact max-w-3xl width matching the primary booking card directly above
 * - Full-height solid yellow icon bay paired with a crisp full-width white message panel
 */
export const AttentionNotice: React.FC<AttentionNoticeProps> = ({ isAr }) => {
  return (
    <div
      className="anim-fade-up max-w-3xl mx-auto mb-6 sm:mb-8"
      style={{ animationDelay: '440ms' }}
    >
      <div
        role="alert"
        aria-live="polite"
        className="notice-swiss group relative flex items-stretch w-full bg-white border-2 border-[#111113] rounded-2xl overflow-hidden shadow-brutal-md hover:-translate-y-1 hover:shadow-brutal-lg transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
      >
        {/* Full-Height Bold Architectural Icon Bay */}
        <div className="w-14 sm:w-[76px] lg:w-[88px] shrink-0 bg-[#FACC15] border-e-2 border-[#111113] flex items-center justify-center transition-colors duration-250 group-hover:bg-[#F4C409]">
          <AlertTriangle
            className="w-6 h-6 sm:w-8 sm:h-8 lg:w-9 lg:h-9 text-[#111113] stroke-[2.2] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-110"
            aria-hidden="true"
          />
        </div>

        {/* Full-Width Crisp Typographic Content (fills the entire box cleanly) */}
        <div
          className={`flex-1 w-full min-w-0 px-4 sm:px-6 lg:px-7 py-4 sm:py-5 flex flex-col justify-center gap-1.5 ${
            isAr ? 'text-right' : 'text-left'
          }`}
        >
          <span className="block w-full text-[11.5px] sm:text-[13.5px] font-extrabold text-[#9A6B00] leading-tight">
            {isAr ? 'تنبيه مهم قبل تأكيد الحجز' : 'Important notice before booking'}
          </span>

          <p className="w-full text-[15.5px] sm:text-[20px] lg:text-[23px] font-black text-[#111113] leading-snug tracking-[-0.01em]">
            {isAr
              ? 'يرجى التأكد من صحة البيانات المُدخلة عند الحجز.'
              : 'Please double-check all entered details when booking.'}
          </p>

          <p className="w-full text-[12.5px] sm:text-[14px] lg:text-[15px] font-semibold text-[#111113]/70 leading-relaxed">
            {isAr
              ? 'تأكد من كتابة الاسم ورقم الموبايل بشكل صحيح لضمان استلام تذكرتك الإلكترونية.'
              : 'Make sure your full name and mobile number are accurate so you receive your e-ticket.'}
          </p>
        </div>

        {/* Crisp bottom accent rule that scales smoothly on hover */}
        <span
          aria-hidden="true"
          className={`notice-swiss-bar pointer-events-none absolute bottom-0 inset-x-0 h-[3px] bg-[#111113] ${
            isAr ? 'origin-right' : 'origin-left'
          }`}
        />
      </div>
    </div>
  );
};
