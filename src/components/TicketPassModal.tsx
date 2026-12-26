import React, { useState } from 'react';
import { Booking, Language } from '../types';
import { formatCurrency } from '../utils/seatGenerator';
import { 
  X, 
  Printer, 
  Share2, 
  CheckCircle2, 
  Calendar, 
  Clock, 
  MapPin, 
  User, 
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import { RealQRCode, buildBookingQRPayload } from './RealQRCode';

interface TicketPassModalProps {
  booking: Booking | null;
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
}

export const TicketPassModal: React.FC<TicketPassModalProps> = ({
  booking,
  isOpen,
  onClose,
  lang,
}) => {
  const [copied, setCopied] = useState(false);
  const [walletAdded, setWalletAdded] = useState(false);

  if (!isOpen || !booking) return null;
  const isAr = lang === 'ar';

  const handlePrint = () => {
    window.print();
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: booking.eventTitle,
        text: `${isAr ? 'تذكرتي المحجوزة:' : 'My Booked Ticket:'} ${booking.eventTitle} (${booking.bookingId})`,
        url: window.location.href,
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(
        `${booking.eventTitle} - ${isAr ? 'رقم الحجز:' : 'Booking Ref:'} ${booking.bookingId}`
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleAddToWallet = () => {
    setWalletAdded(true);
    setTimeout(() => setWalletAdded(false), 3000);
  };

  return (
    <div className="anim-backdrop-in fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#111113]/70 backdrop-blur-xs overflow-y-auto">
      <div 
        className="anim-modal-in relative w-full max-w-2xl bg-[#F8F7F4] text-[#111113] rounded-3xl border-2 border-[#111113] shadow-brutal-xl overflow-hidden my-6 transition-all"
        dir={isAr ? 'rtl' : 'ltr'}
      >
        {/* Top Control Bar */}
        <div className="flex items-center justify-between px-6 py-4 bg-white border-b-2 border-[#111113]">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-[#10b981] border border-[#111113]" />
            <h3 className="text-sm sm:text-base font-black text-[#111113]">
              {isAr ? 'بطاقة الدخول الإلكترونية المعتمدة' : 'Official Electronic E-Ticket Pass'}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg border-2 border-[#111113] bg-[#F8F7F4] hover:bg-[#EFECE6] flex items-center justify-center shadow-brutal-sm cursor-pointer transition-colors"
            aria-label="Close"
          >
            <X className="w-4 h-4 text-[#111113]" />
          </button>
        </div>

        {/* Printable Boarding Pass Card */}
        <div id="printable-ticket" className="p-6">
          <div className="relative bg-white text-[#111113] rounded-2xl overflow-hidden border-2 border-[#111113] shadow-brutal-lg">
            {/* Top Banner Strip */}
            <div className="px-6 py-3.5 bg-[#EFECE6] border-b-2 border-[#111113] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#CA8A04]" />
                <span className="font-mono text-xs font-black uppercase tracking-wider text-[#111113]">
                  {isAr ? 'تذكرة دخول ذكية معتمدة' : 'Verified Smart Pass'}
                </span>
              </div>
              <span className="font-mono text-xs font-black tracking-wider px-3 py-1 rounded bg-[#FACC15] text-[#111113] border border-[#111113] shadow-brutal-sm">
                {booking.bookingId}
              </span>
            </div>

            {/* Main Ticket Info */}
            <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Event Info (2 cols) */}
              <div className="md:col-span-2 space-y-4">
                <div>
                  <span className="font-mono text-[10px] font-bold text-[#111113] opacity-60 uppercase tracking-wider">
                    {isAr ? 'اسم الفعالية / العرض' : 'Event / Show Name'}
                  </span>
                  <h4 className="text-lg sm:text-xl font-black text-[#111113] mt-1 leading-snug">
                    {isAr ? booking.eventTitle : booking.eventTitleEn}
                  </h4>
                </div>

                <div className="grid grid-cols-2 gap-4 text-xs pt-1">
                  <div>
                    <span className="text-[#111113] opacity-60 flex items-center gap-1 mb-1 font-bold">
                      <Calendar className="w-3.5 h-3.5 text-[#CA8A04]" />
                      {isAr ? 'التاريخ' : 'Date'}
                    </span>
                    <span className="font-mono font-black text-sm text-[#111113]">{booking.date}</span>
                  </div>

                  <div>
                    <span className="text-[#111113] opacity-60 flex items-center gap-1 mb-1 font-bold">
                      <Clock className="w-3.5 h-3.5 text-[#CA8A04]" />
                      {isAr ? 'موعد البدء' : 'Showtime'}
                    </span>
                    <span className="font-mono font-black text-sm text-[#111113]">{booking.time}</span>
                  </div>

                  <div className="col-span-2">
                    <span className="text-[#111113] opacity-60 flex items-center gap-1 mb-1 font-bold">
                      <MapPin className="w-3.5 h-3.5 text-[#CA8A04]" />
                      {isAr ? 'الموقع والقاعة' : 'Venue & City'}
                    </span>
                    <span className="font-bold text-xs sm:text-sm text-[#111113]">
                      {isAr ? booking.venue : booking.venueEn} - {isAr ? booking.city : booking.cityEn}
                    </span>
                  </div>
                </div>

                {/* Gate & Seats Strip */}
                <div className="p-3 bg-[#EFECE6] border-2 border-[#111113] rounded-xl grid grid-cols-3 gap-2 text-center text-xs shadow-brutal-sm">
                  <div>
                    <span className="opacity-60 block text-[10px] font-bold uppercase">{isAr ? 'البوابة' : 'Gate'}</span>
                    <span className="font-mono font-black text-[#111113] text-sm">{booking.gate}</span>
                  </div>
                  <div>
                    <span className="opacity-60 block text-[10px] font-bold uppercase">{isAr ? 'المنطقة' : 'Zone'}</span>
                    <span className="font-black text-[#111113] text-xs sm:text-sm truncate">{booking.zone}</span>
                  </div>
                  <div>
                    <span className="opacity-60 block text-[10px] font-bold uppercase">
                      {isAr ? 'عدد التذاكر' : 'Passes'}
                    </span>
                    <span className="font-mono font-black text-[#111113] text-sm">
                      {booking.seats.length} {isAr ? 'تذكرة' : 'pass'}
                    </span>
                  </div>
                </div>

                {/* Attendee */}
                <div className="flex items-center justify-between text-xs text-[#111113] pt-2 border-t border-[#111113]/10">
                  <div className="flex items-center gap-1.5 font-bold">
                    <User className="w-3.5 h-3.5 text-[#CA8A04]" />
                    <span>{booking.attendee.fullName}</span>
                  </div>
                  <span className="font-mono font-semibold opacity-75">{booking.attendee.phone}</span>
                </div>
              </div>

              {/* Stub / QR Section (1 col) */}
              <div className="flex flex-col items-center justify-between p-4 bg-[#F8F7F4] rounded-xl border-2 border-[#111113] text-center shadow-brutal-sm">
                <div className="w-full">
                  <span className="font-mono text-[10px] font-black text-[#111113] uppercase block mb-2">
                    {isAr ? 'امسح عند البوابة' : 'Scan at Gate'}
                  </span>
                  
                  {/* Real Scannable QR with live scanline */}
                  <div className="relative w-32 h-32 mx-auto bg-white p-2 rounded-lg border-2 border-[#111113] shadow-brutal-sm flex items-center justify-center overflow-hidden">
                    <span
                      aria-hidden="true"
                      className="anim-scanline absolute inset-x-1 h-0.5 bg-[#FACC15] shadow-[0_0_8px_2px_rgba(250,204,21,0.9)] pointer-events-none z-10"
                    />
                    <RealQRCode
                      value={buildBookingQRPayload(booking)}
                      size={120}
                      alt={`${isAr ? 'كيو آر التذكرة' : 'Ticket QR'} ${booking.bookingId}`}
                    />
                  </div>
                </div>

                {/* Barcode */}
                <div className="w-full mt-3 pt-2 border-t border-[#111113]/20">
                  <div className="h-7 w-full flex items-center justify-between px-2 bg-[#EFECE6] border border-[#111113] rounded tracking-[2.5px] text-[#111113] font-mono text-[9px] overflow-hidden select-none">
                    |||||||| | ||||| |||| |||||| |||| | ||||||||
                  </div>
                  <span className="font-mono text-[9px] font-bold text-[#111113] opacity-60 mt-1 block">
                    AUTH #{booking.bookingId}
                  </span>
                </div>
              </div>
            </div>

            {/* Perforated Divider */}
            <div className="relative py-2 flex items-center justify-between overflow-hidden">
              <div className="w-5 h-5 -ml-2.5 rounded-full bg-[#F8F7F4] border-2 border-[#111113]" />
              <div className="flex-1 border-b-2 border-dashed border-[#111113] mx-2" />
              <div className="w-5 h-5 -mr-2.5 rounded-full bg-[#F8F7F4] border-2 border-[#111113]" />
            </div>

            {/* Footer Summary */}
            <div className="px-6 py-3 bg-[#EFECE6] flex items-center justify-between text-xs text-[#111113]">
              <div className="flex items-center gap-2">
                <span className="opacity-70 font-bold">
                  {booking.totalAmount === 0
                    ? isAr
                      ? 'رسوم الدخول:'
                      : 'Admission:'
                    : isAr
                    ? 'الإجمالي المدفوع:'
                    : 'Total Paid:'}
                </span>
                <span className="font-mono font-black text-sm text-[#111113]">
                  {formatCurrency(booking.totalAmount, booking.currency, lang)}
                </span>
                <span className="font-mono text-[10px] font-bold bg-[#111113] text-[#FACC15] px-2.5 py-0.5 rounded">
                  {booking.totalAmount === 0
                    ? isAr
                      ? 'دخول مجاني مؤكد'
                      : 'Free Entry'
                    : isAr
                    ? 'مدفوع بالكامل'
                    : 'Paid'}
                </span>
              </div>
              <span className="font-mono text-[10px] opacity-60">
                {booking.bookedAt.split('T')[0]}
              </span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="p-6 bg-white border-t-2 border-[#111113] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={handleAddToWallet}
              className={`btn-brutal px-4 py-2.5 rounded-lg text-xs font-black border-2 border-[#111113] flex items-center gap-2 shadow-brutal-sm cursor-pointer ${
                walletAdded
                  ? 'bg-[#10b981] text-white'
                  : 'bg-[#111113] text-[#F8F7F4] hover:bg-black'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-[#FACC15]" />
              <span>{walletAdded ? (isAr ? 'تمت الإضافة!' : 'Added!') : (isAr ? 'إضافة إلى المحفظة' : 'Add to Wallet')}</span>
            </button>

            <button
              onClick={handleShare}
              className="btn-brutal px-3.5 py-2.5 rounded-lg text-xs font-bold bg-white text-[#111113] border-2 border-[#111113] shadow-brutal-sm hover:bg-[#EFECE6] cursor-pointer flex items-center gap-1.5"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{copied ? (isAr ? 'تم النسخ!' : 'Copied!') : (isAr ? 'مشاركة' : 'Share')}</span>
            </button>
          </div>

          <button
            onClick={handlePrint}
            className="btn-brutal px-5 py-2.5 rounded-lg text-xs font-black bg-[#FACC15] text-[#111113] border-2 border-[#111113] shadow-brutal hover:-translate-y-0.5 cursor-pointer flex items-center gap-2"
          >
            <Printer className="w-4 h-4" />
            <span>{isAr ? 'طباعة التذكرة / حفظ PDF' : 'Print Ticket / Save PDF'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
