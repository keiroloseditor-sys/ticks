import React, { useEffect } from 'react';
import { ArrowLeft, ArrowRight, Sparkles, Trees, X } from 'lucide-react';
import { Language } from '../types';
import { ChristmasDecoratedPhoto } from './ChristmasDecoratedPhoto';

interface ChristmasPromoModalProps {
  isOpen: boolean;
  lang: Language;
  onSkip: () => void;
  onGoToTree: () => void;
}

export const ChristmasPromoModal: React.FC<ChristmasPromoModalProps> = ({
  isOpen,
  lang,
  onSkip,
  onGoToTree,
}) => {
  const isAr = lang === 'ar';
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onSkip();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onSkip]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#111113]/65 backdrop-blur-sm anim-backdrop-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="christmas-promo-title"
      onClick={onSkip}
    >
      <div
        className="relative w-full max-w-[460px] rounded-3xl bg-[#F8F7F4] border-2 border-[#111113] shadow-brutal-xl overflow-hidden anim-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Close Button */}
        <button
          type="button"
          onClick={onSkip}
          aria-label={isAr ? 'تخطي الإعلان' : 'Skip announcement'}
          className="absolute top-3.5 end-3.5 z-30 w-9 h-9 rounded-full bg-[#F8F7F4] hover:bg-[#FACC15] text-[#111113] border-2 border-[#111113] shadow-brutal-sm flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4 stroke-[2.5]" />
        </button>

        {/* Evergreen Showcase Header with Fanned Trio of the 3 Featured Designs */}
        <div className="relative bg-[#0E2C23] pt-7 pb-6 px-5 border-b-2 border-[#111113] overflow-hidden">
          {/* Subtle golden studio radial glow */}
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(ellipse at 50% 60%, rgba(250, 204, 21, 0.18) 0%, rgba(14, 44, 35, 0) 70%)',
            }}
          />

          {/* Shimmering "إضافة جديدة" Badge matching site style */}
          <div className="relative z-10 flex justify-center mb-5">
            <span className="new-feature-badge inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full border-2 border-[#111113] text-[#111113] text-xs font-black tracking-wide">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{isAr ? 'إضافة جديدة' : 'New Feature'}</span>
            </span>
          </div>

          {/* Fanned trio of the 3 featured frames */}
          <div className="relative z-10 flex items-end justify-center gap-2 sm:gap-3 pt-1">
            <div className="w-20 sm:w-24 -rotate-9 translate-y-2 rounded-xl shadow-[0_14px_26px_-8px_rgba(0,0,0,0.5)] border border-[#EBD392]/40 overflow-hidden bg-white p-0.5 shrink-0">
              <ChristmasDecoratedPhoto
                frameId="ivory_garland_fest"
                thumbnailMode={true}
                isAr={isAr}
                className="rounded-lg"
              />
            </div>

            <div className="w-24 sm:w-28 z-10 -translate-y-1 rounded-xl shadow-[0_18px_36px_-10px_rgba(0,0,0,0.62)] border-2 border-[#FACC15] overflow-hidden bg-white p-0.5 shrink-0">
              <ChristmasDecoratedPhoto
                frameId="snowy_slate_gifts"
                thumbnailMode={true}
                isAr={isAr}
                className="rounded-lg"
              />
            </div>

            <div className="w-20 sm:w-24 rotate-9 translate-y-2 rounded-xl shadow-[0_14px_26px_-8px_rgba(0,0,0,0.5)] border border-[#EBD392]/40 overflow-hidden bg-white p-0.5 shrink-0">
              <ChristmasDecoratedPhoto
                frameId="sage_festive_trees"
                thumbnailMode={true}
                isAr={isAr}
                className="rounded-lg"
              />
            </div>
          </div>
        </div>

        {/* Clean Warm-Paper Content Body */}
        <div className="p-6 sm:p-7 text-center space-y-4">
          <div className="space-y-2">
            <h2
              id="christmas-promo-title"
              className="text-xl sm:text-2xl font-black text-[#111113] leading-snug"
            >
              {isAr ? 'جرّب دلوقتي وحط صورتك' : 'Try It Now & Add Your Photo'}
            </h2>
            <p className="text-sm sm:text-[15px] font-semibold text-[#111113]/75 leading-relaxed max-w-[34ch] mx-auto">
              {isAr
                ? 'حط صورتك وطلّعها في شجرة الكريسماس في اجتماع البابا أثناسيوس، واختار الشكل اللي يعجبك وحمّلها فوراً.'
                : 'Put your photo inside the Pope Athanasius meeting Christmas card frame and download it instantly.'}
            </p>
          </div>

          {/* Action Buttons matching exact site .btn-editorial language */}
          <div className="flex flex-col gap-2.5 pt-1">
            <button
              type="button"
              onClick={onGoToTree}
              className="btn-editorial w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl text-sm sm:text-base font-black cursor-pointer"
            >
              <Trees className="w-4 h-4 shrink-0" />
              <span>{isAr ? 'ودّيني على الشجرة' : 'Take Me to the Tree'}</span>
              <ArrowIcon className={`w-4 h-4 shrink-0 cta-arrow ${isAr ? 'cta-arrow-rtl' : 'cta-arrow-ltr'}`} />
            </button>

            <button
              type="button"
              onClick={onSkip}
              className="w-full py-2.5 rounded-xl text-xs sm:text-sm font-bold text-[#111113]/65 hover:text-[#111113] hover:bg-[#111113]/5 transition-colors cursor-pointer"
            >
              {isAr ? 'تخطّي' : 'Skip for now'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
