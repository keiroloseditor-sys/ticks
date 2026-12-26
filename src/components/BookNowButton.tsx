import React, { useRef } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';

interface BookNowButtonProps {
  onClick: () => void;
  isAr: boolean;
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Clean, minimal, modern "حجز الآن" button with a crisp pointer-origin iris wipe:
 * - At rest: pure solid matte obsidian surface with crisp white label & arrow
 * - On hover/focus: a razor-sharp solid yellow circle expands from the exact entry point,
 *   cleanly inverting the text & arrow from white to black along the moving edge
 */
export const BookNowButton: React.FC<BookNowButtonProps> = ({
  onClick,
  isAr,
  label,
  size = 'lg',
  className = '',
}) => {
  const btnRef = useRef<HTMLButtonElement>(null);
  const text = label || (isAr ? 'حجز الآن' : 'Book Now');

  const updateOrigin = (e: React.PointerEvent<HTMLButtonElement>) => {
    const el = btnRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    el.style.setProperty('--iris-x', `${x}%`);
    el.style.setProperty('--iris-y', `${y}%`);
  };

  const isSmall = size === 'sm';
  const isMedium = size === 'md';

  const radiusClass = isSmall ? 'rounded-xl' : 'rounded-2xl';
  const paddingClass = isSmall
    ? 'px-2.5 sm:px-5 py-1.5 sm:py-2.5 gap-1 sm:gap-2 text-[10.5px] sm:text-sm'
    : isMedium
    ? 'px-5 sm:px-6 py-3.5 sm:py-4 gap-2 sm:gap-2.5 text-sm sm:text-lg'
    : 'px-6 sm:px-8 py-4 sm:py-5 gap-2.5 sm:gap-3 text-base sm:text-[22px]';

  const arrowClass = isSmall
    ? 'w-3.5 h-3.5'
    : isMedium
    ? 'w-[18px] h-[18px]'
    : 'w-5 h-5 sm:w-[22px] sm:h-[22px]';

  const arrowShift = isAr ? 'group-hover:-translate-x-1.5' : 'group-hover:translate-x-1.5';

  const renderContent = () => (
    <>
      <span className="font-black tracking-wide leading-none whitespace-nowrap">
        {text}
      </span>
      {isAr ? (
        <ArrowLeft
          className={`${arrowClass} shrink-0 stroke-[2.5] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${arrowShift}`}
          aria-hidden="true"
        />
      ) : (
        <ArrowRight
          className={`${arrowClass} shrink-0 stroke-[2.5] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${arrowShift}`}
          aria-hidden="true"
        />
      )}
    </>
  );

  return (
    <button
      ref={btnRef}
      type="button"
      onClick={onClick}
      onPointerEnter={updateOrigin}
      onPointerLeave={updateOrigin}
      className={`book-btn-iris group relative inline-flex items-center justify-center overflow-hidden ${radiusClass} bg-[#111113] text-[#F8F7F4] border-2 border-[#111113] cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15] focus-visible:ring-offset-2 ${
        isSmall ? '' : 'w-full'
      } ${className}`}
    >
      {/* Base solid matte obsidian layer */}
      <span className={`relative z-0 flex items-center justify-center w-full ${paddingClass}`}>
        {renderContent()}
      </span>

      {/* Crisp solid yellow iris-wipe layer inverting text pixel-by-pixel */}
      <span
        aria-hidden="true"
        className={`book-btn-iris-layer pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[#FACC15] text-[#111113] ${paddingClass}`}
      >
        {renderContent()}
      </span>
    </button>
  );
};
