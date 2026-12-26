import React from 'react';
import { EventItem, Language } from '../types';
import { SiteConfig } from '../types/siteConfig';
import { ProgramBanner } from './ProgramBanner';

interface EventGridProps {
  events: EventItem[];
  onBookEvent: (event: EventItem) => void;
  onViewEventDetails: (event: EventItem) => void;
  wishlistIds: string[];
  onToggleWishlist: (eventId: string) => void;
  lang: Language;
  siteConfig?: SiteConfig;
}

export const EventGrid: React.FC<EventGridProps> = ({
  events,
  lang,
  siteConfig,
}) => {
  const mainEvent = events[0];
  if (!mainEvent) return null;
  if (siteConfig && !siteConfig.program.showProgramSection) return null;

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-8 py-8 sm:py-12 flex-1 w-full space-y-8 sm:space-y-10">
      <ProgramBanner lang={lang} siteConfig={siteConfig} />
    </div>
  );
};
