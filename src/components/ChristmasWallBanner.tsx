import React from 'react';
import { ArrowLeft, ArrowRight, Camera } from 'lucide-react';
import { Language } from '../types';
import { ChristmasDecoratedPhoto } from './ChristmasDecoratedPhoto';

interface ChristmasWallBannerProps {
  lang: Language;
  onOpenChristmasWall: () => void;
}

export const ChristmasWallBanner: React.FC<ChristmasWallBannerProps> = ({
  lang,
  onOpenChristmasWall,
}) => {
  const isAr = lang === 'ar';
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-8 pt-6 pb-2 w-full">
      <div className="relative rounded-2xl border-2 border-[#111113] overflow-hidden shadow-brutal-md bg-[#0E2C23] grid grid-cols-1 md:grid-cols-12 items-center">
        <div className="md:col-span-5 p-5 sm:p-6 flex items-center justify-center gap-3 bg-[#091F18]">
          <div className="w-24 sm:w-28 -rotate-6 shadow-xl rounded-xl">
            <ChristmasDecoratedPhoto
              frameId="ivory_polaroid"
              thumbnailMode={true}
              isAr={isAr}
            />
          </div>
          <div className="w-24 sm:w-28 rotate-6 translate-y-2 shadow-xl rounded-xl">
            <ChristmasDecoratedPhoto
              frameId="crimson_gifts_gala"
              thumbnailMode={true}
              isAr={isAr}
            />
          </div>
        </div>

        <div className="md:col-span-7 p-5 sm:p-7 flex flex-col justify-center gap-3 text-start text-[#FAF6EE]">
          <h2 className="text-xl sm:text-2xl font-black leading-snug">
            {isAr ? 'صور الكريسماس' : 'Christmas Photos'}
          </h2>
          <p className="text-xs sm:text-sm font-medium text-[#FAF6EE]/85 leading-relaxed">
            {isAr
              ? 'ارفع صورتك واختار التصميم المناسب وحمّلها مباشرة.'
              : 'Upload your photo, choose your favorite style, and download instantly.'}
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={onOpenChristmasWall}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#EBD392] hover:bg-[#F5E2AA] text-[#0E2C23] text-xs sm:text-sm font-black transition-colors cursor-pointer"
            >
              <Camera className="w-4 h-4 shrink-0" />
              <span>{isAr ? 'ابدأ الآن' : 'Start Now'}</span>
              <ArrowIcon className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
