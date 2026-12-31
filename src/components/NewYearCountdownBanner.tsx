import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Sparkles } from 'lucide-react';
import { Language } from '../types';

export const NEW_YEAR_TARGET_MS = new Date('2027-01-01T00:00:00+02:00').getTime();

interface TimeRemaining {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isNewYear: boolean;
  isFinalMinute: boolean;
}

function computeRemaining(nowMs: number): TimeRemaining {
  const diff = NEW_YEAR_TARGET_MS - nowMs;
  if (diff <= 0) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isNewYear: true,
      isFinalMinute: false,
    };
  }
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((diff % (1000 * 60)) / 1000);
  return {
    days,
    hours,
    minutes,
    seconds,
    isNewYear: false,
    isFinalMinute: diff <= 60_000,
  };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

interface NewYearCountdownBannerProps {
  lang: Language;
  celebrationEnabled?: boolean;
  onTriggerCelebration: (autoTriggered: boolean) => void;
}

export const NewYearCountdownBanner: React.FC<NewYearCountdownBannerProps> = ({
  lang,
  celebrationEnabled = true,
  onTriggerCelebration,
}) => {
  const isAr = lang === 'ar';
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;

  const [remaining, setRemaining] = useState<TimeRemaining>(() => computeRemaining(Date.now()));
  const didAutoCelebrateRef = useRef(false);

  useEffect(() => {
    const initial = computeRemaining(Date.now());
    setRemaining(initial);

    // If the visitor lands right after midnight on New Year's Day (or beyond), auto-open once
    if (celebrationEnabled && initial.isNewYear && !didAutoCelebrateRef.current) {
      didAutoCelebrateRef.current = true;
      onTriggerCelebration(true);
    }

    const timer = window.setInterval(() => {
      const next = computeRemaining(Date.now());
      setRemaining(next);
      if (celebrationEnabled && next.isNewYear && !didAutoCelebrateRef.current) {
        didAutoCelebrateRef.current = true;
        onTriggerCelebration(true);
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [celebrationEnabled, onTriggerCelebration]);

  const snowSpecs = useMemo(
    () => [
      { left: '6%', size: 3, dur: '7.5s', delay: '0s' },
      { left: '16%', size: 2.5, dur: '9.2s', delay: '1.8s' },
      { left: '28%', size: 3.5, dur: '8.1s', delay: '0.6s' },
      { left: '42%', size: 2, dur: '10.4s', delay: '3.1s' },
      { left: '57%', size: 3, dur: '7.8s', delay: '1.2s' },
      { left: '70%', size: 2.5, dur: '9.5s', delay: '2.4s' },
      { left: '83%', size: 3.5, dur: '8.4s', delay: '0.9s' },
      { left: '93%', size: 2.5, dur: '7.2s', delay: '3.6s' },
    ],
    []
  );

  const units = remaining.days > 0
    ? [
        { key: 'd', value: pad2(remaining.days), label: isAr ? 'يوم' : 'Days' },
        { key: 'h', value: pad2(remaining.hours), label: isAr ? 'ساعة' : 'Hours' },
        { key: 'm', value: pad2(remaining.minutes), label: isAr ? 'دقيقة' : 'Min' },
        { key: 's', value: pad2(remaining.seconds), label: isAr ? 'ثانية' : 'Sec' },
      ]
    : [
        { key: 'h', value: pad2(remaining.hours), label: isAr ? 'ساعة' : 'Hours' },
        { key: 'm', value: pad2(remaining.minutes), label: isAr ? 'دقيقة' : 'Min' },
        { key: 's', value: pad2(remaining.seconds), label: isAr ? 'ثانية' : 'Sec' },
      ];

  return (
    <section
      aria-label={isAr ? 'العد التنازلي للسنة الجديدة 2027' : 'Countdown to New Year 2027'}
      className="max-w-5xl mx-auto px-4 sm:px-8 pt-5 pb-1 w-full"
    >
      <div className="relative rounded-2xl border-2 border-[#111113] shadow-brutal-md overflow-hidden bg-[#0E2C23] text-[#FAF6EE]">
        {/* Soft warm champagne radial spotlight */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background: remaining.isNewYear
              ? 'radial-gradient(ellipse at 50% 45%, rgba(250, 204, 21, 0.24) 0%, rgba(14, 44, 35, 0) 68%)'
              : remaining.isFinalMinute
              ? 'radial-gradient(ellipse at 50% 50%, rgba(235, 211, 146, 0.26) 0%, rgba(14, 44, 35, 0) 70%)'
              : 'radial-gradient(ellipse at 25% 50%, rgba(235, 211, 146, 0.16) 0%, rgba(14, 44, 35, 0) 62%)',
          }}
        />

        {/* Delicate drifting golden snow flecks */}
        <div aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden">
          {snowSpecs.map((s, idx) => (
            <span
              key={idx}
              className="ny-snow-dot absolute -top-2 rounded-full bg-[#F5E2AA]"
              style={{
                left: s.left,
                width: `${s.size}px`,
                height: `${s.size}px`,
                animationDuration: s.dur,
                animationDelay: s.delay,
              }}
            />
          ))}
        </div>

        {/* Fine botanical pine corner flourishes (crisp minimal vector foil) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 120 80"
          className="pointer-events-none absolute top-0 start-0 w-24 sm:w-32 h-auto opacity-35"
        >
          <path d="M-4 -4 Q30 18 68 8" stroke="#EBD392" strokeWidth="1.2" fill="none" />
          <path d="M12 6 L2 22 M18 8 L12 28 M28 10 L26 28 M38 11 L40 27 M50 10 L56 24" stroke="#EBD392" strokeWidth="1" strokeLinecap="round" />
          <circle cx="24" cy="14" r="2.2" fill="#B82936" />
          <circle cx="46" cy="12" r="2" fill="#FACC15" />
        </svg>

        <svg
          aria-hidden="true"
          viewBox="0 0 120 80"
          className="pointer-events-none absolute bottom-0 end-0 w-24 sm:w-32 h-auto opacity-30 rotate-180"
        >
          <path d="M-4 -4 Q30 18 68 8" stroke="#EBD392" strokeWidth="1.2" fill="none" />
          <path d="M12 6 L2 22 M18 8 L12 28 M28 10 L26 28 M38 11 L40 27 M50 10 L56 24" stroke="#EBD392" strokeWidth="1" strokeLinecap="round" />
          <circle cx="30" cy="14" r="2.2" fill="#FACC15" />
        </svg>

        {/* Top subtle gold hairline trim */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[2px]"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, rgba(235,211,146,0.75) 50%, transparent 100%)',
          }}
        />

        {remaining.isNewYear ? (
          /* ================= MIDNIGHT CELEBRATION BANNER STATE (2027) ================= */
          <div className="relative z-10 px-5 py-6 sm:px-8 sm:py-7 flex flex-col md:flex-row items-center justify-between gap-5 text-center md:text-start">
            <div className="space-y-1.5">
              <p className="font-christmas-el-messiri text-xs sm:text-sm font-bold text-[#EBD392] tracking-wide">
                {isAr
                  ? 'عيلة البابا أثناسيوس بتقولك · سنة جديدة سعيدة'
                  : 'Pope Athanasius Family · Happy New Year'}
              </p>
              <div className="flex flex-wrap items-baseline justify-center md:justify-start gap-x-3 gap-y-0.5">
                <span className="ny-gold-text text-3xl sm:text-4xl font-black font-mono tracking-tight leading-none">
                  2027
                </span>
                <span className="font-christmas-ruqaa text-2xl sm:text-3xl font-bold text-[#FAF6EE] leading-snug">
                  {isAr ? 'كل سنة وأنت وسطنا' : 'Blessed among us'}
                </span>
              </div>
            </div>

            {celebrationEnabled && (
              <button
                type="button"
                onClick={() => onTriggerCelebration(false)}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#EBD392] hover:bg-[#F5E2AA] text-[#0E2C23] border-2 border-[#111113] shadow-[3px_3px_0px_#111113] text-xs sm:text-sm font-black transition-all cursor-pointer shrink-0 whitespace-nowrap active:translate-y-0.5"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'شغّل الاحتفالية' : 'Play Celebration'}</span>
                <ArrowIcon className="w-4 h-4 shrink-0" />
              </button>
            )}
          </div>
        ) : (
          /* ================= LIVE FINAL-HOURS COUNTDOWN STATE ================= */
          <div className="relative z-10 px-5 py-5 sm:px-9 sm:py-6 flex flex-col md:flex-row items-center justify-between gap-5">
            {/* Editorial Title Block */}
            <div className="text-center md:text-start space-y-1">
              <div className="flex items-center justify-center md:justify-start gap-2 text-[11px] sm:text-xs font-bold text-[#EBD392]/90">
                <span>{isAr ? 'توقيت القاهرة' : 'Cairo Time'}</span>
                <span aria-hidden="true">·</span>
                <span>{isAr ? 'ليلة رأس السنة 2027' : 'New Year’s Eve 2027'}</span>
              </div>
              <h2 className="font-christmas-el-messiri text-xl sm:text-2xl lg:text-[26px] font-bold text-[#FAF6EE] leading-tight">
                {remaining.isFinalMinute
                  ? isAr
                    ? 'اللحظات الأخيرة قبل 2027'
                    : 'Final Seconds to 2027'
                  : isAr
                  ? 'الساعات الأخيرة من سنة 2026'
                  : 'Final Hours of 2026'}
              </h2>
            </div>

            {/* Architectural Clock Readout (always LTR so HH:MM:SS reads naturally) */}
            <div
              dir="ltr"
              className="flex items-center justify-center gap-2 sm:gap-3"
              aria-live="off"
            >
              {units.map((u, idx) => (
                <React.Fragment key={u.key}>
                  <div className="relative w-[68px] sm:w-[82px] py-2.5 sm:py-3 rounded-xl bg-[#091F18] border border-[#EBD392]/40 shadow-[inset_0_1px_0_rgba(255,244,210,0.16)] flex flex-col items-center justify-center">
                    <span
                      key={`${u.key}-${u.value}`}
                      className={`font-mono text-[26px] sm:text-[34px] font-black tabular-nums leading-none ${
                        u.key === 's' ? 'ny-digit-tick text-[#FACC15]' : 'text-[#FAF6EE]'
                      }`}
                    >
                      {u.value}
                    </span>
                    <span className="mt-1.5 text-[10px] sm:text-[11px] font-bold text-[#EBD392]/80 leading-none">
                      {u.label}
                    </span>
                  </div>
                  {idx < units.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="text-xl sm:text-2xl font-black text-[#EBD392]/60 pb-4 select-none"
                    >
                      :
                    </span>
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
