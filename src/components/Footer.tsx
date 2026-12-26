import React, { useState } from 'react';
import { Language } from '../types';

interface FooterProps {
  lang: Language;
}

const INSTAGRAM_URL = 'https://www.instagram.com/kero_sfwat/?__pwa=1#';

const TinyStarAccent: React.FC<{ delayed?: boolean }> = ({ delayed = false }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 12 12"
    className={`w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0 text-[#CA8A04] transition-transform duration-300 group-hover/credit:scale-125 group-hover/credit:rotate-45 ${
      delayed ? 'footer-star-delayed' : 'footer-star'
    }`}
    fill="currentColor"
  >
    <path d="M6 0L7.35 4.65L12 6L7.35 7.35L6 12L4.65 7.35L0 6L4.65 4.65L6 0Z" />
  </svg>
);

export const Footer: React.FC<FooterProps> = ({ lang }) => {
  const isAr = lang === 'ar';
  const [burstKey, setBurstKey] = useState(0);

  const handleLinkClick = () => {
    setBurstKey((prev) => prev + 1);
  };

  return (
    <footer className="bg-[#EFECE6] text-[#111113] border-t-2 border-[#111113] py-5 sm:py-6 px-3.5 sm:px-8 mt-auto">
      <div className="max-w-3xl mx-auto flex flex-row items-center justify-between gap-2 sm:gap-4">
        {/* Right side in RTL (start): Copyright */}
        <p className="text-[11px] sm:text-sm font-bold text-[#111113]/80 tabular-nums leading-snug">
          {isAr ? 'جميع الحقوق محفوظة © 2026' : 'All rights reserved © 2026'}
        </p>

        {/* Left side in RTL (end): Developer credit with clickable Instagram link & animations */}
        <div className="group/credit inline-flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-sm font-bold text-[#111113]/90 leading-snug shrink-0">
          <TinyStarAccent />

          <span className="whitespace-nowrap">
            {isAr ? 'تطوير وتصميم ' : 'Design & Dev by '}
            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleLinkClick}
              aria-label={
                isAr
                  ? 'حساب إنستجرام كيرلس صفوت'
                  : 'Kirollos Safwat Instagram profile'
              }
              className="footer-credit-link relative inline-block isolate font-black text-[#111113] ms-0.5 cursor-pointer rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111113] focus-visible:ring-offset-2 focus-visible:ring-offset-[#EFECE6]"
            >
              <span className="relative z-10 inline-block">
                {isAr ? 'كيرلس صفوت' : 'Kirollos Safwat'}
              </span>

              {/* Yellow marker highlight swells smoothly on hover */}
              <span
                aria-hidden="true"
                className="footer-credit-marker anim-highlighter absolute inset-x-[-0.14em] bottom-[0.04em] h-[0.28em] bg-[#FBE165] z-0 rounded-[2px]"
              />

              {/* Golden ring burst animation on click */}
              {burstKey > 0 && (
                <span
                  key={burstKey}
                  aria-hidden="true"
                  className="footer-credit-burst pointer-events-none absolute -inset-x-2 -inset-y-1 rounded-lg border-2 border-[#CA8A04] z-20"
                />
              )}
            </a>
          </span>

          <TinyStarAccent delayed />
        </div>
      </div>
    </footer>
  );
};
