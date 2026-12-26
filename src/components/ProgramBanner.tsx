import React, { useState, useEffect } from 'react';
import { Language } from '../types';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { ScrollReveal } from './ScrollReveal';

interface ProgramBannerProps {
  lang: Language;
}

type SegmentId = 'blacklight' | 'sketch' | 'spiritual';

interface ProgramSegment {
  id: SegmentId;
  number: string;
  titleAr: string;
  titleEn: string;
  kickerAr: string;
  kickerEn: string;
  descAr: string;
  descEn: string;
  stageBg: string;
  stageText: string;
  stageMuted: string;
}

const SEGMENTS: ProgramSegment[] = [
  {
    id: 'blacklight',
    number: '01',
    titleAr: 'مسرح أسود',
    titleEn: 'Black Light Theatre',
    kickerAr: 'من تقديم شباب الاجتماع',
    kickerEn: 'By Our Youth & Graduates',
    descAr: 'عرض مسرحي جميل من تقديم شباب وخريجين كنيسة الملاك روفائيل، تعبوا فيه عشان يقدموا لكم حاجة حلوة تفرحكم.',
    descEn: 'A heartfelt stage show prepared by the youth and graduates of Archangel Raphael Church.',
    stageBg: 'bg-[#111113]',
    stageText: 'text-[#FFFFFF]',
    stageMuted: 'text-[#FACC15]',
  },
  {
    id: 'sketch',
    number: '02',
    titleAr: 'سكتش وألعاب',
    titleEn: 'Sketch & Games',
    kickerAr: 'ضحك ولمّة حلوة',
    kickerEn: 'Laughs & Good Times',
    descAr: 'سكتش خفيف هيضحّكنا كلنا، ومعاه ألعاب ومسابقات بسيطة عشان نشارك سوا وننبسط باللمّة.',
    descEn: 'A lighthearted comedy sketch followed by easy, fun games for everyone to join in.',
    stageBg: 'bg-[#FACC15]',
    stageText: 'text-[#111113]',
    stageMuted: 'text-[#111113]/75',
  },
  {
    id: 'spiritual',
    number: '03',
    titleAr: 'كلمة روحية',
    titleEn: 'Spiritual Word',
    kickerAr: 'كلمة بسيطة من القلب',
    kickerEn: 'A Simple Word from the Heart',
    descAr: 'كلمة روحية بسيطة وقريبة للقلب نسمعها كلنا سوا ونفرح بيها بمعنى العيد الحقيقي.',
    descEn: 'A simple, honest message to gather around the true joy of the feast together.',
    stageBg: 'bg-[#EFECE6]',
    stageText: 'text-[#111113]',
    stageMuted: 'text-[#CA8A04]',
  },
];

const AUTO_CYCLE_MS = 4800;

const StageArtwork: React.FC<{ id: SegmentId }> = ({ id }) => {
  if (id === 'blacklight') {
    return (
      <div className="relative w-full h-full flex items-center justify-center overflow-hidden select-none">
        {/* Sweeping Geometric UV Spotlight Beams */}
        <svg
          aria-hidden="true"
          viewBox="0 0 320 260"
          className="absolute inset-0 w-full h-full pointer-events-none"
          preserveAspectRatio="xMidYMid slice"
        >
          {/* Subtle Stage Floor Perspective Grid */}
          <g stroke="#FACC15" strokeOpacity="0.16" strokeWidth="1">
            <line x1="20" y1="215" x2="300" y2="215" />
            <line x1="0" y1="242" x2="320" y2="242" />
            <line x1="65" y1="215" x2="25" y2="260" />
            <line x1="125" y1="215" x2="105" y2="260" />
            <line x1="195" y1="215" x2="215" y2="260" />
            <line x1="255" y1="215" x2="295" y2="260" />
          </g>

          {/* Left Sweeping Spotlight */}
          <g className="anim-beam-left">
            <polygon points="88,-10 18,225 170,225" fill="#FACC15" />
          </g>

          {/* Right Sweeping Spotlight */}
          <g className="anim-beam-right">
            <polygon points="232,-10 150,225 302,225" fill="#FEF08A" />
          </g>

          {/* Soft Stage Floor Pool */}
          <ellipse cx="160" cy="215" rx="76" ry="12" fill="#FACC15" fillOpacity="0.22" />

          {/* Top Rig Lights */}
          <rect x="78" y="0" width="20" height="8" rx="2" fill="#FACC15" />
          <rect x="222" y="0" width="20" height="8" rx="2" fill="#FACC15" />
        </svg>

        {/* Center Floating Theatre Mask Emblem */}
        <div className="anim-stage-float relative z-10 flex flex-col items-center gap-3">
          <svg
            aria-hidden="true"
            viewBox="0 0 120 120"
            className="w-24 h-24 sm:w-28 sm:h-28 drop-shadow-[0_12px_20px_rgba(0,0,0,0.5)]"
          >
            {/* Outer Framed Badge */}
            <circle cx="60" cy="60" r="50" fill="#18181B" stroke="#FACC15" strokeWidth="3" />
            {/* Theatre Mask Silhouette */}
            <path
              d="M34 38 C34 32, 86 32, 86 38 L86 58 C86 80, 68 92, 60 95 C52 92, 34 80, 34 58 Z"
              fill="#111113"
              stroke="#FACC15"
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            {/* Mask Eyes */}
            <path
              d="M44 54 Q50 48 55 54"
              fill="none"
              stroke="#FACC15"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="M65 54 Q70 48 76 54"
              fill="none"
              stroke="#FACC15"
              strokeWidth="3"
              strokeLinecap="round"
            />
            {/* Mask Smile */}
            <path
              d="M47 69 Q60 80 73 69"
              fill="none"
              stroke="#FEF08A"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {/* Crisp 4-Point Stage Sparks */}
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="anim-stage-star absolute top-8 right-9 w-5 h-5 text-[#FACC15]"
        >
          <path d="M12 0 L14.5 9.5 L24 12 L14.5 14.5 L12 24 L9.5 14.5 L0 12 L9.5 9.5 Z" fill="currentColor" />
        </svg>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="anim-stage-star-delay absolute bottom-12 left-9 w-4 h-4 text-[#FEF08A]"
        >
          <path d="M12 0 L14.5 9.5 L24 12 L14.5 14.5 L12 24 L9.5 14.5 L0 12 L9.5 9.5 Z" fill="currentColor" />
        </svg>
      </div>
    );
  }

  if (id === 'sketch') {
    return (
      <div className="relative w-full h-full flex items-center justify-center overflow-hidden select-none">
        {/* Crisp Architectural Dot Field */}
        <svg
          aria-hidden="true"
          viewBox="0 0 320 260"
          className="absolute inset-0 w-full h-full pointer-events-none opacity-20"
          preserveAspectRatio="xMidYMid slice"
        >
          <pattern id="sketch-dots" width="24" height="24" patternUnits="userSpaceOnUse">
            <circle cx="4" cy="4" r="1.8" fill="#111113" />
          </pattern>
          <rect width="320" height="260" fill="url(#sketch-dots)" />
        </svg>

        {/* Kinetic Composition: Dialogue Bubble (Sketch) + Geometric Game Die (Games) */}
        <div className="relative z-10 flex items-center justify-center gap-3 sm:gap-4">
          {/* Speech Bubble (Comedy Sketch) */}
          <div className="anim-tile-a w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-[#111113] border-2 border-[#111113] shadow-[5px_5px_0_#FFFFFF] flex flex-col items-center justify-center gap-1.5 relative">
            <span className="w-10 h-1.5 rounded-full bg-[#FACC15]" />
            <span className="w-12 h-1.5 rounded-full bg-white" />
            <span className="w-7 h-1.5 rounded-full bg-[#FACC15] self-end me-4 sm:me-5" />
            <span
              aria-hidden="true"
              className="absolute -bottom-2.5 right-4 w-4 h-4 bg-[#111113] rotate-45 border-e-2 border-b-2 border-[#111113]"
            />
          </div>

          {/* Geometric Game Die (Games) */}
          <div className="anim-tile-b w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white border-2 border-[#111113] shadow-[5px_5px_0_#111113] grid grid-cols-2 place-items-center p-3 sm:p-3.5 mt-7">
            <span className="w-3 h-3 rounded-full bg-[#111113]" />
            <span className="w-3 h-3 rounded-full bg-[#CA8A04]" />
            <span className="w-3 h-3 rounded-full bg-[#CA8A04]" />
            <span className="w-3 h-3 rounded-full bg-[#111113]" />
          </div>
        </div>

        {/* Crisp 4-Point Accents */}
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="anim-stage-star absolute top-7 left-9 w-5 h-5 text-[#111113]"
        >
          <path d="M12 0 L14.5 9.5 L24 12 L14.5 14.5 L12 24 L9.5 14.5 L0 12 L9.5 9.5 Z" fill="currentColor" />
        </svg>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="anim-stage-star-delay absolute bottom-9 right-10 w-4 h-4 text-white"
        >
          <path d="M12 0 L14.5 9.5 L24 12 L14.5 14.5 L12 24 L9.5 14.5 L0 12 L9.5 9.5 Z" fill="currentColor" />
        </svg>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full flex items-center justify-center overflow-hidden select-none">
      {/* Concentric Breathing Radiating Halo Arcs */}
      <svg
        aria-hidden="true"
        viewBox="0 0 260 260"
        className="absolute w-64 h-64 sm:w-72 sm:h-72 pointer-events-none"
      >
        <circle
          cx="130"
          cy="130"
          r="98"
          fill="none"
          stroke="#FACC15"
          strokeWidth="2"
          strokeDasharray="6 8"
          className="anim-halo-outer"
        />
        <circle
          cx="130"
          cy="130"
          r="70"
          fill="#FBE165"
          fillOpacity="0.45"
          stroke="#111113"
          strokeWidth="1.5"
          strokeOpacity="0.2"
          className="anim-halo-inner"
        />
      </svg>

      {/* Dignified Rising Minimal Cross Over Open Book */}
      <div className="anim-stage-float relative z-10 flex flex-col items-center">
        <svg
          aria-hidden="true"
          viewBox="0 0 120 124"
          className="w-24 h-24 sm:w-28 sm:h-28"
        >
          {/* Minimal Cross */}
          <g fill="#111113">
            <rect x="55" y="10" width="10" height="52" rx="2" />
            <rect x="40" y="25" width="40" height="10" rx="2" />
          </g>
          {/* Open Book Base */}
          <path
            d="M18 76 C32 70, 48 72, 60 80 L60 108 C48 100, 32 98, 18 104 Z"
            fill="#FFFFFF"
            stroke="#111113"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path
            d="M102 76 C88 70, 72 72, 60 80 L60 108 C72 100, 88 98, 102 104 Z"
            fill="#FACC15"
            stroke="#111113"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Subtle Page Lines */}
          <line x1="28" y1="84" x2="50" y2="87" stroke="#111113" strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.45" />
          <line x1="28" y1="93" x2="48" y2="96" stroke="#111113" strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.45" />
          <line x1="70" y1="87" x2="92" y2="84" stroke="#111113" strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.45" />
          <line x1="72" y1="96" x2="92" y2="93" stroke="#111113" strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.45" />
        </svg>
      </div>

      {/* Subtle Twin 4-Point Stars */}
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="anim-stage-star absolute top-8 right-10 w-4 h-4 text-[#CA8A04]"
      >
        <path d="M12 0 L14.5 9.5 L24 12 L14.5 14.5 L12 24 L9.5 14.5 L0 12 L9.5 9.5 Z" fill="currentColor" />
      </svg>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="anim-stage-star-delay absolute bottom-10 left-10 w-3.5 h-3.5 text-[#111113]/60"
      >
        <path d="M12 0 L14.5 9.5 L24 12 L14.5 14.5 L12 24 L9.5 14.5 L0 12 L9.5 9.5 Z" fill="currentColor" />
      </svg>
    </div>
  );
};

export const ProgramBanner: React.FC<ProgramBannerProps & { siteConfig?: import('../types/siteConfig').SiteConfig }> = ({
  lang,
  siteConfig,
}) => {
  const isAr = lang === 'ar';
  const programCfg = siteConfig?.program;
  const activeSegments: ProgramSegment[] = (programCfg?.segments?.length
    ? programCfg.segments.map((seg) => ({
        id: seg.visualType,
        number: seg.number,
        titleAr: seg.titleAr,
        titleEn: seg.titleEn,
        kickerAr: seg.kickerAr,
        kickerEn: seg.kickerEn,
        descAr: seg.descAr,
        descEn: seg.descEn,
        stageBg:
          seg.visualType === 'blacklight'
            ? 'bg-[#111113]'
            : seg.visualType === 'sketch'
            ? 'bg-[#FACC15]'
            : 'bg-[#EFECE6]',
        stageText: seg.visualType === 'blacklight' ? 'text-[#FFFFFF]' : 'text-[#111113]',
        stageMuted:
          seg.visualType === 'blacklight'
            ? 'text-[#FACC15]'
            : seg.visualType === 'sketch'
            ? 'text-[#111113]/75'
            : 'text-[#CA8A04]',
      }))
    : SEGMENTS);

  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const safeIndex = activeIndex < activeSegments.length ? activeIndex : 0;

  useEffect(() => {
    if (isPaused || activeSegments.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % activeSegments.length);
    }, AUTO_CYCLE_MS);
    return () => window.clearInterval(timer);
  }, [isPaused, safeIndex, activeSegments.length]);

  if (programCfg && !programCfg.showProgramSection) {
    return null;
  }

  const activeSegment = activeSegments[safeIndex];
  const totalCountStr = String(activeSegments.length).padStart(2, '0');

  return (
    <ScrollReveal>
      <section
        id="program-section"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        className="max-w-3xl mx-auto bg-white border-2 border-[#111113] rounded-2xl sm:rounded-3xl shadow-brutal-lg overflow-hidden"
      >
        {/* Crisp Editorial Playbill Header */}
        <div
          className={`px-5 sm:px-8 py-4 sm:py-5 border-b-2 border-[#111113] bg-white flex items-end justify-between gap-4 ${
            isAr ? 'text-right' : 'text-left'
          }`}
        >
          <div className="min-w-0">
            <span className="text-[11px] sm:text-xs font-black text-[#CA8A04] tracking-wide block mb-0.5">
              {isAr
                ? programCfg?.sectionKickerAr || 'برنامج الحفلة'
                : programCfg?.sectionKickerEn || 'Event Program'}
            </span>
            <h2 className="text-xl sm:text-2xl lg:text-[30px] font-black text-[#111113] leading-tight">
              <span className="relative inline-block isolate">
                <span className="relative z-10">
                  {isAr
                    ? programCfg?.sectionTitleAr || 'فقرات حفلة العيد'
                    : programCfg?.sectionTitleEn || 'Feast Program'}
                </span>
                <span
                  aria-hidden="true"
                  className="anim-highlighter absolute inset-x-[-0.1em] bottom-[0.04em] h-[0.26em] bg-[#FBE165] z-0"
                />
              </span>
            </h2>
          </div>

          <span className="font-mono text-xs sm:text-sm font-black text-[#111113]/55 whitespace-nowrap shrink-0 tabular-nums pb-0.5">
            {`${activeSegment.number} / ${totalCountStr}`}
          </span>
        </div>

        {/* Asymmetric Interactive Split Playbill */}
        <div className="grid grid-cols-1 sm:grid-cols-12">
          {/* Live Animated Stage Frame */}
          <div
            className={`sm:col-span-5 sm:order-2 relative h-[220px] sm:h-auto sm:min-h-[340px] border-b-2 sm:border-b-0 sm:border-s-2 border-[#111113] transition-colors duration-500 flex flex-col justify-between overflow-hidden ${activeSegment.stageBg}`}
          >
            <div key={`${activeSegment.id}-${safeIndex}`} className="anim-stage-scene flex-1 w-full relative">
              <StageArtwork id={activeSegment.id} />
            </div>

            <div
              className={`relative z-10 px-5 py-3.5 flex items-baseline justify-between gap-2 border-t ${
                activeSegment.id === 'blacklight'
                  ? 'border-white/12 bg-black/25'
                  : 'border-[#111113]/12 bg-white/30'
              }`}
            >
              <span
                key={`cap-${activeSegment.id}-${safeIndex}`}
                className={`anim-stage-scene text-xs sm:text-[13px] font-black leading-tight ${activeSegment.stageText}`}
              >
                {isAr ? activeSegment.kickerAr : activeSegment.kickerEn}
              </span>
              <span
                className={`font-mono text-sm font-black tabular-nums shrink-0 ${activeSegment.stageMuted}`}
              >
                {activeSegment.number}
              </span>
            </div>
          </div>

          {/* Interactive Segment Selector List */}
          <div className="sm:col-span-7 sm:order-1 flex flex-col">
            {activeSegments.map((segment, index) => {
              const isActive = index === safeIndex;
              return (
                <button
                  key={`${segment.number}-${index}`}
                  type="button"
                  onClick={() => setActiveIndex(index)}
                  aria-pressed={isActive}
                  className={`group relative flex-1 w-full px-5 sm:px-7 py-4 sm:py-5 border-b-2 last:border-b-0 border-[#111113] transition-colors duration-250 cursor-pointer flex flex-col justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#FACC15] ${
                    isAr ? 'text-right' : 'text-left'
                  } ${isActive ? 'bg-[#F8F7F4]' : 'bg-white hover:bg-[#F8F7F4]/60'}`}
                >
                  <div className="flex items-center justify-between gap-3 w-full">
                    <div className="flex items-baseline gap-3 min-w-0">
                      <span
                        className={`font-mono text-sm sm:text-base font-black tabular-nums shrink-0 transition-colors duration-250 ${
                          isActive ? 'text-[#CA8A04]' : 'text-[#111113]/30 group-hover:text-[#111113]/60'
                        }`}
                      >
                        {segment.number}
                      </span>
                      <h3
                        className={`text-lg sm:text-xl lg:text-[23px] font-black leading-snug transition-colors duration-250 ${
                          isActive ? 'text-[#111113]' : 'text-[#111113]/60 group-hover:text-[#111113]'
                        }`}
                      >
                        {isAr ? segment.titleAr : segment.titleEn}
                      </h3>
                    </div>

                    <span
                      className={`w-8 h-8 rounded-xl border-2 border-[#111113] flex items-center justify-center shrink-0 transition-all duration-300 ${
                        isActive
                          ? 'bg-[#FACC15] text-[#111113] shadow-brutal-sm scale-100'
                          : 'bg-white text-[#111113]/40 scale-90 group-hover:scale-100 group-hover:text-[#111113]'
                      }`}
                    >
                      {isAr ? (
                        <ArrowLeft className="w-4 h-4 stroke-[2.5] transition-transform duration-300 group-hover:-translate-x-0.5" />
                      ) : (
                        <ArrowRight className="w-4 h-4 stroke-[2.5] transition-transform duration-300 group-hover:translate-x-0.5" />
                      )}
                    </span>
                  </div>

                  <p
                    className={`mt-1.5 text-[12.5px] sm:text-[13.5px] font-semibold leading-relaxed transition-colors duration-250 ps-7 sm:ps-8 ${
                      isActive ? 'text-[#111113]/80' : 'text-[#111113]/45'
                    }`}
                  >
                    {isAr ? segment.descAr : segment.descEn}
                  </p>

                  {isActive && !isPaused && (
                    <span
                      key={`bar-${safeIndex}`}
                      aria-hidden="true"
                      className="prog-bar-fill pointer-events-none absolute bottom-0 inset-x-0 h-[4px] bg-[#FACC15]"
                    />
                  )}
                  {isActive && isPaused && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-0 inset-x-0 h-[4px] bg-[#FACC15]"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </ScrollReveal>
  );
};
