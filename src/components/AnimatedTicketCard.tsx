import React, { useState } from 'react';
import { Booking, Language } from '../types';
import {
  Copy,
  Check,
  Download,
  Printer,
  Calendar,
  Clock,
  MapPin,
  User,
  Phone,
  GraduationCap,
} from 'lucide-react';
import {
  RealQRCode,
  buildBookingQRPayload,
  downloadTicketCardPng,
} from './RealQRCode';

interface AnimatedTicketCardProps {
  booking: Booking;
  lang: Language;
  showSuccessBanner?: boolean;
}

export const AnimatedTicketCard: React.FC<AnimatedTicketCardProps> = ({
  booking,
  lang,
  showSuccessBanner = false,
}) => {
  const isAr = lang === 'ar';
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const qrPayload = buildBookingQRPayload(booking);

  const handleCopyCode = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(booking.bookingId).catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadQR = async () => {
    setDownloading(true);
    try {
      await downloadTicketCardPng(booking, `ticket-${booking.bookingId}`);
    } finally {
      setDownloading(false);
    }
  };

  const genderLabel =
    booking.attendee.gender === 'male'
      ? isAr
        ? `ولد${booking.attendee.isDeacon ? ' (شماس)' : ''}`
        : `Male${booking.attendee.isDeacon ? ' (Deacon)' : ''}`
      : booking.attendee.gender === 'female'
      ? isAr
        ? 'بنت'
        : 'Female'
      : null;

  const statusLabel =
    booking.attendee.statusType === 'student'
      ? isAr
        ? 'طالب جامعي'
        : 'University Student'
      : booking.attendee.statusType === 'graduate'
      ? isAr
        ? 'خريج'
        : 'Graduate'
      : null;

  return (
    <div className="w-full space-y-6">
      {/* Animated Success Checkmark Header */}
      {showSuccessBanner && (
        <div className="text-center space-y-3">
          <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
            <span
              aria-hidden="true"
              className="anim-check-ring absolute inset-0 rounded-full border-4 border-[#FACC15]"
            />
            <div className="anim-check-circle relative w-20 h-20 rounded-full bg-[#FACC15] border-[3px] border-[#111113] shadow-brutal flex items-center justify-center">
              <svg
                viewBox="0 0 48 48"
                className="w-10 h-10"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M12 25 L21 34 L37 15"
                  stroke="#111113"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="anim-check-stroke"
                />
              </svg>
            </div>
          </div>

          <div className="space-y-1">
            <h2 className="text-2xl sm:text-3xl font-black text-[#111113]">
              {isAr ? 'تم الحجز بنجاح!' : 'Booking Confirmed!'}
            </h2>
            <p className="text-xs sm:text-sm font-bold text-[#111113]/70">
              {isAr
                ? 'احتفظ بالكود والـ QR ده — هتحتاجهم عند الدخول أو لو حبيت تعدّل بياناتك.'
                : 'Save this code & QR — you can use them at entry or to edit your info later.'}
            </p>
          </div>
        </div>
      )}

      {/* Animated Ticket Boarding Pass Card */}
      <article
        id="printable-ticket"
        className="anim-ticket-reveal relative max-w-md mx-auto bg-white border-2 border-[#111113] rounded-3xl shadow-brutal-xl overflow-hidden"
      >
        {/* Top Obsidian Header Band */}
        <div className="px-5 py-4 bg-[#111113] text-white flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[10.5px] font-bold text-[#FACC15] block leading-tight">
              {isAr ? 'تذكرة دخول إلكترونية' : 'Electronic Entry Pass'}
            </span>
            <h3 className="text-sm sm:text-base font-black text-white truncate mt-0.5">
              {isAr ? 'حفلة العيد 2027' : 'Feast Celebration 2027'}
            </h3>
          </div>
          <span className="w-9 h-9 shrink-0 rounded-xl bg-[#FACC15] text-[#111113] font-black text-base flex items-center justify-center">
            ✝
          </span>
        </div>

        {/* Real Scannable QR Section */}
        <div className="px-5 pt-6 pb-5 flex flex-col items-center text-center bg-white">
          <div className="relative w-48 h-48 sm:w-52 sm:h-52 p-3 bg-white border-2 border-[#111113] rounded-2xl shadow-brutal-sm overflow-hidden">
            <span
              aria-hidden="true"
              className="anim-scanline absolute inset-x-2 h-[3px] bg-[#FACC15] rounded-full opacity-90 pointer-events-none z-10"
            />
            <RealQRCode
              value={qrPayload}
              size={200}
              alt={`${isAr ? 'كيو آر التذكرة' : 'Ticket QR'} ${booking.bookingId}`}
            />
          </div>

          <span className="text-[11px] font-bold text-[#111113]/55 mt-3">
            {isAr ? 'امسح الكود بكاميرا الموبايل عند الدخول' : 'Scan with phone camera at entry'}
          </span>

          {/* Name (yellow highlighted) + Lookup Code ("كود التعريف") Strip */}
          <div className="w-full mt-4 p-3.5 rounded-2xl bg-[#EFECE6] border-2 border-[#111113] flex items-center justify-between gap-3">
            <div className={`${isAr ? 'text-right' : 'text-left'} min-w-0 flex-1`}>
              <span className="text-[10px] font-bold text-[#111113]/60 block leading-tight mb-0.5">
                {isAr ? 'الاسم' : 'Name'}
              </span>
              <span className="relative inline-block isolate max-w-full">
                <span className="relative z-10 text-sm sm:text-base font-black text-[#111113] leading-snug break-words">
                  {booking.attendee.fullName}
                </span>
                <span
                  aria-hidden="true"
                  className="absolute inset-x-[-0.1em] bottom-[0.06em] h-[0.38em] bg-[#FBE165] z-0"
                />
              </span>
            </div>

            <div className="flex flex-col items-center gap-1 shrink-0">
              <span className="font-mono text-sm sm:text-base font-black text-[#111113] bg-[#FACC15] border-2 border-[#111113] rounded-lg px-2.5 py-1 tracking-wider tabular-nums shadow-brutal-sm">
                {booking.bookingId}
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                className="text-[10.5px] font-black text-[#111113]/70 hover:text-[#111113] inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                {copied ? (
                  <>
                    <Check className="w-3 h-3 stroke-[3]" />
                    <span>{isAr ? 'اتنسخ الكود' : 'Copied'}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3 stroke-[2.5]" />
                    <span>{isAr ? 'نسخ الكود' : 'Copy'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Perforated Tear Line */}
        <div className="relative flex items-center justify-between">
          <span
            aria-hidden="true"
            className="w-5 h-5 -ms-2.5 rounded-full bg-[#F8F7F4] border-2 border-[#111113] shrink-0"
          />
          <div className="flex-1 border-b-2 border-dashed border-[#111113]/35 mx-1.5" />
          <span
            aria-hidden="true"
            className="w-5 h-5 -me-2.5 rounded-full bg-[#F8F7F4] border-2 border-[#111113] shrink-0"
          />
        </div>

        {/* Name, Date, Time, Venue & Registered Info */}
        <div className={`px-5 py-5 bg-[#F8F7F4] space-y-3 text-xs sm:text-[13px] ${isAr ? 'text-right' : 'text-left'}`}>
          <div className="flex items-center gap-2.5 pb-2.5 border-b border-[#111113]/12">
            <User className="w-4 h-4 text-[#CA8A04] shrink-0" />
            <div className="min-w-0">
              <span className="text-[10px] font-bold text-[#111113]/55 block">
                {isAr ? 'الاسم بالكامل' : 'Full Name'}
              </span>
              <span className="text-sm sm:text-base font-black text-[#111113] block leading-snug">
                {booking.attendee.fullName}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex items-start gap-2 min-w-0">
              <Calendar className="w-4 h-4 text-[#CA8A04] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="text-[10px] font-bold text-[#111113]/55 block">
                  {isAr ? 'التاريخ' : 'Date'}
                </span>
                <span className="font-black text-[#111113] leading-snug block">
                  {isAr ? 'الخميس ١٤ يناير ٢٠٢٧' : 'Thu, Jan 14, 2027'}
                </span>
              </div>
            </div>

            <div className="flex items-start gap-2 min-w-0">
              <Clock className="w-4 h-4 text-[#CA8A04] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="text-[10px] font-bold text-[#111113]/55 block">
                  {isAr ? 'المعاد' : 'Time'}
                </span>
                <span className="font-black text-[#111113] tabular-nums leading-snug block">
                  {isAr ? '06:30 مساءً' : '06:30 PM'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2">
            <MapPin className="w-4 h-4 text-[#CA8A04] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <span className="text-[10px] font-bold text-[#111113]/55 block">
                {isAr ? 'المكان' : 'Venue'}
              </span>
              <span className="font-black text-[#111113] leading-snug block">
                {isAr
                  ? 'مسرح كنيسة الملاك روفائيل بالعشرين فيصل'
                  : 'Archangel Raphael Church Theatre, El-Eshreen Faisal'}
              </span>
            </div>
          </div>

          <div className="flex items-start gap-2">
            <Phone className="w-4 h-4 text-[#CA8A04] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <span className="text-[10px] font-bold text-[#111113]/55 block">
                {isAr ? 'رقم الموبايل' : 'Mobile'}
              </span>
              <span className="font-black text-[#111113] tabular-nums block" dir="ltr">
                {booking.attendee.phone}
                {booking.attendee.secondaryPhone ? ` / ${booking.attendee.secondaryPhone}` : ''}
              </span>
            </div>
          </div>

          {(genderLabel || booking.attendee.age || statusLabel || booking.attendee.area) && (
            <div className="pt-2.5 border-t border-[#111113]/12 flex items-start gap-2">
              <GraduationCap className="w-4 h-4 text-[#CA8A04] shrink-0 mt-0.5" />
              <div className="text-xs font-bold text-[#111113]/85 leading-relaxed">
                {[
                  genderLabel,
                  booking.attendee.age
                    ? isAr
                      ? `${booking.attendee.age} سنة`
                      : `Age ${booking.attendee.age}`
                    : null,
                  statusLabel,
                  booking.attendee.area,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            </div>
          )}

          {booking.attendee.address && (
            <p className="text-[11.5px] font-semibold text-[#111113]/65 leading-snug">
              {isAr ? `العنوان: ${booking.attendee.address}` : `Address: ${booking.attendee.address}`}
            </p>
          )}
        </div>

        {/* Download & Print Bar inside Ticket Footer */}
        <div className="px-5 py-3.5 bg-white border-t-2 border-[#111113] grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleDownloadQR}
            disabled={downloading}
            className="btn-brutal py-2.5 px-3 rounded-xl bg-[#FACC15] text-[#111113] border-2 border-[#111113] text-xs font-black shadow-brutal-sm flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Download className="w-4 h-4 stroke-[2.5]" />
            <span>{isAr ? 'حفظ الـ QR' : 'Save QR'}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="btn-brutal py-2.5 px-3 rounded-xl bg-white text-[#111113] border-2 border-[#111113] text-xs font-black shadow-brutal-sm hover:bg-[#EFECE6] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-4 h-4 stroke-[2.3]" />
            <span>{isAr ? 'طباعة' : 'Print'}</span>
          </button>
        </div>
      </article>
    </div>
  );
};
