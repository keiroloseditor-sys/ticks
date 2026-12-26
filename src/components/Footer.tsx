import React, { useState } from 'react';
import { Language } from '../types';
import { SiteConfig } from '../types/siteConfig';
import { DEFAULT_SITE_CONFIG } from '../data/defaultSiteConfig';

interface FooterProps {
  lang: Language;
  siteConfig?: SiteConfig;
}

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

export const Footer: React.FC<FooterProps> = ({
  lang,
  siteConfig = DEFAULT_SITE_CONFIG,
}) => {
  const isAr = lang === 'ar';
  const [burstKey, setBurstKey] = useState(0);
  const s = siteConfig.site;

  const handleLinkClick = () => {
    setBurstKey((prev) => prev + 1);
  };

  return (
    <footer className="bg-[#EFECE6] text-[#111113] border-t-2 border-[#111113] py-5 sm:py-6 px-3.5 sm:px-8 mt-auto">
      <div className="max-w-3xl mx-auto flex flex-row items-center justify-between gap-2 sm:gap-4">
        <p className="text-[11px] sm:text-sm font-bold text-[#111113]/80 tabular-nums leading-snug">
          {isAr ? s.copyrightTextAr : s.copyrightTextEn}
        </p>

        <div className="group/credit inline-flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-sm font-bold text-[#111113]/90 leading-snug shrink-0">
          <TinyStarAccent />

          <span className="whitespace-nowrap">
            {isAr ? 'تطوير وتصميم ' : 'Design & Dev by '}
            <a
              href={s.developerCreditUrl || 'https://www.instagram.com/kero_sfwat/?__pwa=1#'}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleLinkClick}
              aria-label={
                isAr
                  ? `حساب ${s.developerCreditNameAr}`
                  : `${s.developerCreditNameEn} profile`
              }
              className="footer-credit-link relative inline-block isolate font-black text-[#111113] ms-0.5 cursor-pointer rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111113] focus-visible:ring-offset-2 focus-visible:ring-offset-[#EFECE6]"
            >
              <span className="relative z-10 inline-block">
                {isAr ? s.developerCreditNameAr : s.developerCreditNameEn}
              </span>

              <span
                aria-hidden="true"
                className="footer-credit-marker anim-highlighter absolute inset-x-[-0.14em] bottom-[0.04em] h-[0.28em] bg-[#FBE165] z-0 rounded-[2px]"
              />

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
