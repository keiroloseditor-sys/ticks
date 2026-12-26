import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { SiteConfig } from '../types/siteConfig';
import { DEFAULT_SITE_CONFIG } from '../data/defaultSiteConfig';

interface AttentionNoticeProps {
  isAr: boolean;
  siteConfig?: SiteConfig;
}

export const AttentionNotice: React.FC<AttentionNoticeProps> = ({
  isAr,
  siteConfig = DEFAULT_SITE_CONFIG,
}) => {
  const s = siteConfig.site;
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
        <div className="w-14 sm:w-[76px] lg:w-[88px] shrink-0 bg-[#FACC15] border-e-2 border-[#111113] flex items-center justify-center transition-colors duration-250 group-hover:bg-[#F4C409]">
          <AlertTriangle
            className="w-6 h-6 sm:w-8 sm:h-8 lg:w-9 lg:h-9 text-[#111113] stroke-[2.2] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-110"
            aria-hidden="true"
          />
        </div>

        <div
          className={`flex-1 w-full min-w-0 px-4 sm:px-6 lg:px-7 py-4 sm:py-5 flex flex-col justify-center gap-1.5 ${
            isAr ? 'text-right' : 'text-left'
          }`}
        >
          <span className="block w-full text-[11.5px] sm:text-[13.5px] font-extrabold text-[#9A6B00] leading-tight">
            {isAr ? s.attentionTagAr : s.attentionTagEn}
          </span>

          <p className="w-full text-[15.5px] sm:text-[20px] lg:text-[23px] font-black text-[#111113] leading-snug tracking-[-0.01em]">
            {isAr ? s.attentionTitleAr : s.attentionTitleEn}
          </p>

          <p className="w-full text-[12.5px] sm:text-[14px] lg:text-[15px] font-semibold text-[#111113]/70 leading-relaxed">
            {isAr ? s.attentionDescAr : s.attentionDescEn}
          </p>
        </div>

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
