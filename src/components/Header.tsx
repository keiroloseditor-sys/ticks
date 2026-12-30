import React, { useState, useEffect } from 'react';
import { Language } from '../types';

interface HeaderProps {
  lang: Language;
  onToggleLang: () => void;
  bookingsCount: number;
  onOpenBookings: () => void;
  onBookNow: () => void;
  onOpenLookup: () => void;
  onOpenChristmasWall?: () => void;
  onScrollToSection: (sectionId: string) => void;
  lookupEnabled?: boolean;
  isBookingAllowed?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  lang,
  onBookNow,
  onOpenLookup,
  onOpenChristmasWall,
  onScrollToSection,
  lookupEnabled = true,
  isBookingAllowed = true,
}) => {
  const isAr = lang === 'ar';
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsVisible(window.scrollY > 120);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <header
      className={`fixed top-0 inset-x-0 z-40 bg-white/95 backdrop-blur-sm border-b-2 border-[#111113] transition-all duration-300 ease-out ${
        isVisible
          ? 'translate-y-0 opacity-100 pointer-events-auto shadow-brutal-sm'
          : '-translate-y-full opacity-0 pointer-events-none'
      }`}
    >
      <nav
        aria-label={isAr ? 'التنقل الرئيسي' : 'Main Navigation'}
        className="max-w-4xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3 flex items-center justify-center gap-2 sm:gap-5 overflow-x-auto"
      >
        <button
          type="button"
          onClick={() => onScrollToSection('top')}
          className="relative group px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-black text-[#111113] bg-[#FACC15] border-2 border-[#111113] shadow-brutal-sm cursor-pointer whitespace-nowrap shrink-0 transition-transform duration-200 hover:-translate-y-0.5"
        >
          {isAr ? 'الصفحة الرئيسية' : 'Home'}
        </button>

        {isBookingAllowed && (
          <button
            type="button"
            onClick={onBookNow}
            className="relative group px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-black text-[#111113] hover:bg-[#EFECE6] border-2 border-transparent hover:border-[#111113] cursor-pointer whitespace-nowrap shrink-0 transition-all duration-200"
          >
            {isAr ? 'صفحة الحجز' : 'Booking Page'}
            <span className="absolute bottom-0.5 inset-x-3 h-0.5 bg-[#FACC15] scale-x-0 group-hover:scale-x-100 transition-transform duration-300 origin-center rounded-full" />
          </button>
        )}

        {lookupEnabled && (
          <button
            type="button"
            onClick={onOpenLookup}
            className="relative group px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-black text-[#111113] hover:bg-[#EFECE6] border-2 border-transparent hover:border-[#111113] cursor-pointer whitespace-nowrap shrink-0 transition-all duration-200"
          >
            {isAr ? 'كود التعريف' : 'Lookup Code'}
            <span className="absolute bottom-0.5 inset-x-3 h-0.5 bg-[#FACC15] scale-x-0 group-hover:scale-x-100 transition-transform duration-300 origin-center rounded-full" />
          </button>
        )}

        {onOpenChristmasWall && (
          <button
            type="button"
            onClick={onOpenChristmasWall}
            className="relative group px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-black text-[#0F2A22] hover:bg-[#E7F0EC] border-2 border-transparent hover:border-[#0F2A22] cursor-pointer whitespace-nowrap shrink-0 transition-all duration-200"
          >
            {isAr ? 'صور الكريسماس' : 'Christmas Wall'}
            <span className="absolute bottom-0.5 inset-x-3 h-0.5 bg-[#C99A2E] scale-x-0 group-hover:scale-x-100 transition-transform duration-300 origin-center rounded-full" />
          </button>
        )}
      </nav>
    </header>
  );
};
