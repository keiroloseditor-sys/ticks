import React from 'react';
import { Seat, EventItem, Language } from '../types';
import { formatCurrency } from '../utils/seatGenerator';

interface InteractiveSeatMapProps {
  event: EventItem;
  seats: Seat[];
  selectedSeatIds: string[];
  onToggleSeat: (seatId: string) => void;
  lang: Language;
}

export const InteractiveSeatMap: React.FC<InteractiveSeatMapProps> = ({
  event,
  seats,
  selectedSeatIds,
  onToggleSeat,
  lang,
}) => {
  const isAr = lang === 'ar';
  const rows = ['A', 'B', 'C', 'D', 'E', 'F'];

  const tierMap = new Map(event.tiers.map((t) => [t.id, t]));

  const getStageLabel = () => {
    switch (event.seatLayoutType) {
      case 'cinema':
        return isAr ? 'شاشة العرض IMAX المنحنية' : 'Curved IMAX Laser Screen';
      case 'stadium':
        return isAr ? 'أرضية الملعب ومقاعد البدلاء' : 'Pitch & Players Dugout';
      case 'train':
        return isAr ? 'كابينة قيادة القطار (مقدمة العربة)' : 'Locomotive Front Direction';
      case 'theatre':
        return isAr ? 'خشبة المسرح والستارة الرئيسية' : 'Main Stage & Theatre Proscenium';
      default:
        return isAr ? 'خشبة المسرح ومنصة الأداء' : 'Main Stage & Performance Area';
    }
  };

  return (
    <div className="w-full bg-white text-[#111113] rounded-2xl p-4 sm:p-6 border-2 border-[#111113] shadow-brutal-md">
      {/* Stage / Screen indicator */}
      <div className="mb-8 flex flex-col items-center">
        <div className="anim-stage-shimmer w-3/4 max-w-md h-3.5 border-2 border-[#111113] rounded-full shadow-brutal-sm" />
        <span className="mt-2 text-xs font-mono font-bold tracking-wider text-[#111113] uppercase">
          {getStageLabel()}
        </span>
      </div>

      {/* Seat Grid */}
      <div className="flex flex-col gap-3 max-w-2xl mx-auto overflow-x-auto pb-4">
        {rows.map((rowLetter) => {
          const rowSeats = seats.filter((s) => s.row === rowLetter);
          const leftHalf = rowSeats.filter((s) => s.number <= 5);
          const rightHalf = rowSeats.filter((s) => s.number > 5);

          return (
            <div key={rowLetter} className="flex items-center justify-center gap-3 sm:gap-6 min-w-max">
              {/* Row Letter Left */}
              <span className="w-6 text-center text-xs font-black text-[#111113] font-mono">
                {rowLetter}
              </span>

              {/* Left group */}
              <div className="flex items-center gap-1.5 sm:gap-2">
                {leftHalf.map((seat) => renderSeatButton(seat))}
              </div>

              {/* Aisle Divider */}
              <div className="w-4 sm:w-8 h-6 flex items-center justify-center text-[10px] text-[#111113]/40 select-none font-mono">
                |
              </div>

              {/* Right group */}
              <div className="flex items-center gap-1.5 sm:gap-2">
                {rightHalf.map((seat) => renderSeatButton(seat))}
              </div>

              {/* Row Letter Right */}
              <span className="w-6 text-center text-xs font-black text-[#111113] font-mono">
                {rowLetter}
              </span>
            </div>
          );
        })}
      </div>

      {/* Seat Map Legend */}
      <div className="mt-6 pt-5 border-t-2 border-[#111113]/15 flex flex-wrap items-center justify-center gap-4 sm:gap-8 text-xs font-bold text-[#111113]">
        {event.tiers.map((tier) => (
          <div key={tier.id} className="flex items-center gap-2">
            <span
              className="w-3.5 h-3.5 rounded border border-[#111113] shadow-brutal-sm"
              style={{ backgroundColor: tier.color }}
            />
            <span>
              {isAr ? tier.nameAr : tier.nameEn}{' '}
              <span className="font-mono text-[#111113]/70 font-semibold">
                ({formatCurrency(tier.price, event.currency, lang)})
              </span>
            </span>
          </div>
        ))}

        <div className="flex items-center gap-2">
          <span className="w-3.5 h-3.5 rounded bg-[#FACC15] border border-[#111113] shadow-brutal-sm" />
          <span>{isAr ? 'المقعد المحدد' : 'Selected'}</span>
        </div>

        <div className="flex items-center gap-2">
          <span className="w-3.5 h-3.5 rounded bg-[#EFECE6] border border-[#111113]/40 opacity-60" />
          <span className="text-[#111113]/50">{isAr ? 'محجوز مسبقاً' : 'Occupied'}</span>
        </div>
      </div>
    </div>
  );

  function renderSeatButton(seat: Seat) {
    const isSelected = selectedSeatIds.includes(seat.id);
    const isReserved = seat.status === 'reserved';
    const tier = tierMap.get(seat.tierId);
    const tierColor = tier ? tier.color : '#94a3b8';

    if (isReserved) {
      return (
        <button
          key={seat.id}
          disabled
          aria-label={`Seat ${seat.id} reserved`}
          className="w-7 h-7 sm:w-8 sm:h-8 rounded bg-[#EFECE6] border border-[#111113]/30 text-[#111113]/30 text-[10px] font-mono flex items-center justify-center cursor-not-allowed select-none"
        >
          ✕
        </button>
      );
    }

    if (isSelected) {
      return (
        <button
          key={`${seat.id}-selected`}
          type="button"
          onClick={() => onToggleSeat(seat.id)}
          aria-label={`Seat ${seat.id} selected`}
          className="btn-brutal anim-seat-pop w-7 h-7 sm:w-8 sm:h-8 rounded bg-[#FACC15] border-2 border-[#111113] text-[#111113] font-black text-[11px] font-mono flex items-center justify-center shadow-brutal-sm cursor-pointer"
        >
          ✓
        </button>
      );
    }

    return (
      <button
        key={seat.id}
        type="button"
        onClick={() => onToggleSeat(seat.id)}
        title={`${seat.id} - ${formatCurrency(seat.price, event.currency, lang)}`}
        aria-label={`Seat ${seat.id} - ${formatCurrency(seat.price, event.currency, lang)}`}
        className="btn-brutal group relative w-7 h-7 sm:w-8 sm:h-8 rounded bg-[#F8F7F4] border-[1.5px] border-[#111113] hover:bg-[#FEF08A] text-[#111113] text-[10px] font-mono font-bold flex items-center justify-center shadow-brutal-sm cursor-pointer"
        style={{ borderTop: `3px solid ${tierColor}` }}
      >
        <span>{seat.number}</span>
      </button>
    );
  }
};
