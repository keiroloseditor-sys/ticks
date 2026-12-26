import React from 'react';
import { Booking, Language } from '../types';
import { formatCurrency } from '../utils/seatGenerator';
import { 
  X, 
  Ticket, 
  Calendar, 
  Clock, 
  MapPin, 
  Trash2, 
  ExternalLink
} from 'lucide-react';

interface MyBookingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  bookings: Booking[];
  onCancelBooking: (bookingId: string) => void;
  onViewTicket: (booking: Booking) => void;
  lang: Language;
}

export const MyBookingsDrawer: React.FC<MyBookingsDrawerProps> = ({
  isOpen,
  onClose,
  bookings,
  onCancelBooking,
  onViewTicket,
  lang,
}) => {
  if (!isOpen) return null;
  const isAr = lang === 'ar';

  return (
    <div className="anim-backdrop-in fixed inset-0 z-50 overflow-hidden bg-[#111113]/60 backdrop-blur-xs">
      <div 
        className="fixed inset-y-0 max-w-full flex"
        style={{ [isAr ? 'left' : 'right']: 0 }}
        dir={isAr ? 'rtl' : 'ltr'}
      >
        <div
          className={`w-screen max-w-md bg-[#F8F7F4] text-[#111113] shadow-2xl border-l-2 border-r-2 border-[#111113] flex flex-col ${
            isAr ? 'anim-drawer-in-left' : 'anim-drawer-in-right'
          }`}
        >
          {/* Header */}
          <div className="px-6 py-5 border-b-2 border-[#111113] flex items-center justify-between bg-white">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#FACC15] border-2 border-[#111113] text-[#111113] flex items-center justify-center font-black shadow-brutal-sm">
                <Ticket className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-black text-[#111113]">
                  {isAr ? 'تذاكري ومحفظتي' : 'My Passes & Wallet'}
                </h3>
                <span className="font-mono text-xs opacity-60">
                  {bookings.length} {isAr ? 'تذاكر محفوظة' : 'saved passes'}
                </span>
              </div>
            </div>

            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg border-2 border-[#111113] bg-[#F8F7F4] hover:bg-[#EFECE6] flex items-center justify-center shadow-brutal-sm cursor-pointer transition-colors"
              aria-label="Close"
            >
              <X className="w-4 h-4 text-[#111113]" />
            </button>
          </div>

          {/* Bookings List */}
          <div className="p-6 overflow-y-auto flex-1 space-y-4">
            {bookings.length === 0 ? (
              <div className="py-16 text-center space-y-3 bg-white border-2 border-[#111113] rounded-2xl p-6 shadow-brutal-sm">
                <Ticket className="w-10 h-10 mx-auto text-[#111113] opacity-30" />
                <h4 className="text-sm font-black text-[#111113]">
                  {isAr ? 'لا توجد تذاكر محجوزة بعد' : 'No booked tickets yet'}
                </h4>
                <p className="text-xs opacity-75 max-w-xs mx-auto">
                  {isAr
                    ? 'استكشف الفعاليات المتاحة الآن واحجز تذكرتك بكل سهولة مع تأكيد فوري.'
                    : 'Explore current events and reserve your seats with instant confirmation.'}
                </p>
              </div>
            ) : (
              bookings.map((booking, idx) => {
                const isCancelled = booking.status === 'cancelled';

                return (
                  <div
                    key={booking.bookingId}
                    style={{ animationDelay: `${idx * 70}ms` }}
                    className={`anim-fade-up rounded-2xl border-2 border-[#111113] p-4 transition-all space-y-3 shadow-brutal-sm ${
                      isCancelled
                        ? 'opacity-60 bg-[#EFECE6]'
                        : 'bg-white hover:-translate-y-1 hover:shadow-brutal'
                    }`}
                  >
                    {/* Top Row: Ref & Status */}
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-black text-[#111113] px-2 py-0.5 rounded bg-[#FACC15] border border-[#111113]">
                        {booking.bookingId}
                      </span>
                      <span
                        className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded border border-[#111113] ${
                          isCancelled
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-emerald-100 text-emerald-900'
                        }`}
                      >
                        {isCancelled
                          ? isAr
                            ? 'ملغاة'
                            : 'Cancelled'
                          : isAr
                          ? 'مؤكدة وسارية'
                          : 'Active & Verified'}
                      </span>
                    </div>

                    {/* Title */}
                    <div>
                      <h4 className="text-sm font-black text-[#111113] line-clamp-1">
                        {isAr ? booking.eventTitle : booking.eventTitleEn}
                      </h4>
                      <span className="text-xs opacity-70 flex items-center gap-1 mt-1 font-medium">
                        <MapPin className="w-3.5 h-3.5 text-[#CA8A04]" />
                        {isAr ? booking.venue : booking.venueEn}
                      </span>
                    </div>

                    {/* Details */}
                    <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-[#111113]/10">
                      <div className="flex items-center gap-1 font-mono font-bold">
                        <Calendar className="w-3.5 h-3.5 text-[#CA8A04]" />
                        <span>{booking.date}</span>
                      </div>
                      <div className="flex items-center gap-1 font-mono font-bold">
                        <Clock className="w-3.5 h-3.5 text-[#CA8A04]" />
                        <span>{booking.time}</span>
                      </div>
                      <div className="col-span-2 text-xs font-mono">
                        <span className="opacity-60">{isAr ? 'عدد التذاكر:' : 'Passes:'} </span>
                        <span className="font-black text-[#CA8A04]">
                          {booking.seats.length} {isAr ? 'تذكرة · دخول حر' : 'pass · Open entry'}
                        </span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="pt-2 flex items-center justify-between gap-2 border-t border-[#111113]/10">
                      <button
                        onClick={() => onViewTicket(booking)}
                        className="btn-brutal px-3.5 py-1.5 rounded-lg text-xs font-black bg-[#FACC15] text-[#111113] border-1.5 border-[#111113] flex items-center gap-1.5 shadow-brutal-sm cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>{isAr ? 'عرض الباركود والتذكرة' : 'View Pass'}</span>
                      </button>

                      {!isCancelled && (
                        <button
                          onClick={() => {
                            if (
                              confirm(
                                isAr
                                  ? 'هل أنت متأكد من رغبتك في إلغاء هذا الحجز؟'
                                  : 'Are you sure you want to cancel this booking?'
                              )
                            ) {
                              onCancelBooking(booking.bookingId);
                            }
                          }}
                          className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                          title={isAr ? 'إلغاء الحجز' : 'Cancel booking'}
                          aria-label="Cancel booking"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
