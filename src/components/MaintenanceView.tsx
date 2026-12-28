import React, { useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  RefreshCw,
  Search,
  Ticket,
  X,
} from 'lucide-react';
import { Booking, EventItem, Language } from '../types';
import { SiteConfig } from '../types/siteConfig';
import { Footer } from './Footer';
import { RealQRCode, buildBookingQRPayload } from './RealQRCode';
import { getBookingByCode, isValidBookingCode } from '../services/bookingsDb';
import { measureFirestorePing } from '../services/siteConfigDb';

interface MaintenanceViewProps {
  event: EventItem;
  siteConfig: SiteConfig;
  lang: Language;
  onToggleLang: () => void;
}

function toEnglishDigits(input: string): string {
  return input
    .replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (c) => String(c.charCodeAt(0) - 0x06f0));
}

function getCountdownParts(targetIso: string) {
  const target = new Date(targetIso).getTime();
  if (!Number.isFinite(target)) return null;
  const diff = Math.max(0, target - Date.now());
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { days, hours, minutes, seconds };
}

export const MaintenanceView: React.FC<MaintenanceViewProps> = ({
  event,
  siteConfig,
  lang,
  onToggleLang,
}) => {
  const isAr = lang === 'ar';
  const s = siteConfig.site;

  const [checking, setChecking] = useState(false);
  const [checkNote, setCheckNote] = useState<string | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<Date>(() => new Date());
  const [countdown, setCountdown] = useState(() => getCountdownParts(s.countdownTargetIso));

  // Optional 4-digit ticket lookup during maintenance
  const [lookupCode, setLookupCode] = useState('');
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [foundTicket, setFoundTicket] = useState<Booking | null>(null);

  useEffect(() => {
    setCountdown(getCountdownParts(s.countdownTargetIso));
    const timer = window.setInterval(() => {
      setCountdown(getCountdownParts(s.countdownTargetIso));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [s.countdownTargetIso]);

  const handleRefreshCheck = async () => {
    setChecking(true);
    setCheckNote(null);
    const res = await measureFirestorePing();
    setLastCheckedAt(new Date());
    setChecking(false);
    if (res.ok) {
      setCheckNote(
        isAr
          ? 'لسه الصيانة شغالة — الصفحة هتفتح لوحدها أول ما نخلص.'
          : 'Maintenance is still active — this page updates automatically once complete.'
      );
    } else {
      setCheckNote(
        isAr ? 'مفيش اتصال بالنت حالياً، جرّب تاني بعد شوية.' : 'Unable to reach server right now.'
      );
    }
  };

  const handleQuickLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError('');
    setFoundTicket(null);
    const cleaned = toEnglishDigits(lookupCode).trim();
    if (!isValidBookingCode(cleaned)) {
      setLookupError(isAr ? 'اكتب كود التذكرة من 4 أرقام صح.' : 'Enter a valid 4-digit booking code.');
      return;
    }
    setLookupBusy(true);
    try {
      const booking = await getBookingByCode(cleaned, event);
      if (!booking) {
        setLookupError(isAr ? `مفيش حجز بالكود #${cleaned}.` : `No booking found for #${cleaned}.`);
      } else {
        setFoundTicket(booking);
      }
    } catch {
      setLookupError(isAr ? 'حصلت مشكلة أثناء البحث، جرّب تاني.' : 'Search failed, please try again.');
    } finally {
      setLookupBusy(false);
    }
  };

  const rawTitle = (isAr ? s.maintenanceTitleAr : s.maintenanceTitleEn).trim();
  const titleWords = rawTitle.split(/\s+/);
  const titleLead = titleWords.length > 1 ? titleWords.slice(0, -1).join(' ') : '';
  const titleTail = titleWords.length > 1 ? titleWords[titleWords.length - 1] : rawTitle;

  const formattedLastChecked = lastCheckedAt.toLocaleTimeString(isAr ? 'ar-EG' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  return (
    <div
      className="min-h-screen bg-[#EFECE6] text-[#111113] flex flex-col relative overflow-x-hidden"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {/* Top Single-Row Editorial Bar */}
      <header className="bg-white/95 backdrop-blur-xs border-b-2 border-[#111113] px-4 sm:px-8 py-3.5 sticky top-0 z-30">
        <div className="max-w-[1280px] mx-auto flex items-center justify-between gap-4">
          <span className="text-sm sm:text-base font-black text-[#111113] whitespace-nowrap truncate">
            {isAr ? s.churchNameAr : s.churchNameEn}
          </span>

          <div className="flex items-center gap-2 shrink-0">
            {siteConfig.theme.showHeaderLangSwitch && (
              <button
                type="button"
                onClick={onToggleLang}
                className="btn-brutal px-3 py-1.5 rounded-xl bg-[#F8F7F4] hover:bg-[#EFECE6] text-[#111113] border-2 border-[#111113] shadow-brutal-sm text-xs font-black whitespace-nowrap cursor-pointer"
              >
                {isAr ? 'EN' : 'عربي'}
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleRefreshCheck()}
              disabled={checking}
              className="btn-brutal px-3.5 py-1.5 rounded-xl bg-[#FACC15] text-[#111113] border-2 border-[#111113] shadow-brutal-sm text-xs font-black flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-65"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
              <span>{isAr ? 'تحديث الحالة' : 'Check Status'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Split Architectural Viewport */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-8 py-8 sm:py-12">
        <div className="w-full max-w-[1280px] grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Left / Start Editorial Copy & Quick Actions */}
          <section className="lg:col-span-7 bg-white border-2 border-[#111113] rounded-3xl shadow-brutal-xl p-6 sm:p-10 flex flex-col justify-between gap-7">
            <div className="space-y-6">
              {/* Unboxed Clean Editorial Kicker */}
              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-black text-[#CA8A04]">
                <span>{isAr ? 'تحديث وصيانة مؤقتة' : 'Scheduled Maintenance'}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#111113]/65 font-bold">
                  {isAr ? s.heroSubtitleAr : s.heroSubtitleEn}
                </span>
              </div>

              {/* Hero Display Headline with Signature Marker Highlight */}
              <div className="space-y-4">
                <h1 className="anim-fade-up text-3xl sm:text-5xl font-black text-[#111113] leading-[1.18] tracking-tight text-balance">
                  {titleLead ? `${titleLead} ` : ''}
                  <span className="relative inline-block isolate">
                    <span className="relative z-10">{titleTail}</span>
                    <span
                      aria-hidden="true"
                      className="anim-highlighter absolute inset-x-[-0.08em] bottom-[0.06em] h-[0.28em] bg-[#FBE165] z-0"
                    />
                  </span>
                </h1>

                <p className="text-sm sm:text-base font-bold text-[#111113]/75 leading-relaxed max-w-xl">
                  {isAr ? s.maintenanceMessageAr : s.maintenanceMessageEn}
                </p>
              </div>

              {/* Check Status Feedback */}
              {checkNote && (
                <div className="p-3.5 rounded-2xl bg-[#EFECE6] border-2 border-[#111113] text-xs sm:text-sm font-black text-[#111113] flex items-center justify-between gap-3">
                  <span>{checkNote}</span>
                  <button
                    type="button"
                    onClick={() => setCheckNote(null)}
                    className="p-1 rounded-lg hover:bg-white cursor-pointer shrink-0"
                    aria-label="Close"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Primary Action Row */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => void handleRefreshCheck()}
                  disabled={checking}
                  className="btn-editorial px-6 py-3.5 rounded-2xl font-black text-sm flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-65"
                >
                  <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
                  <span>{isAr ? 'تحقق من عودة الموقع' : 'Refresh Availability'}</span>
                </button>

                <span className="text-xs font-bold text-[#111113]/55 tabular-nums">
                  {isAr ? `آخر فحص: ${formattedLastChecked}` : `Last check: ${formattedLastChecked}`}
                </span>
              </div>
            </div>

            {/* Secondary Working Utility: Quick 4-Digit Ticket Check Even During Maintenance */}
            {s.lookupEnabled && (
              <div className="pt-6 border-t-2 border-[#111113]/10 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs sm:text-sm font-black text-[#111113] flex items-center gap-2">
                    <Ticket className="w-4 h-4 text-[#CA8A04]" />
                    <span>
                      {isAr
                        ? 'حجزت قبل كده وعايز تطمن على تذكرتك؟'
                        : 'Already booked? Check your ticket code'}
                    </span>
                  </p>
                </div>

                <form onSubmit={handleQuickLookup} className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[#111113]/45 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      dir="ltr"
                      value={lookupCode}
                      onChange={(e) => {
                        setLookupError('');
                        setLookupCode(toEnglishDigits(e.target.value).replace(/\D/g, '').slice(0, 4));
                      }}
                      placeholder={isAr ? 'كود التذكرة (4 أرقام)' : '4-digit ticket code'}
                      className="w-full ps-10 pe-4 py-2.5 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]/30 focus:border-[#111113] focus:bg-white focus:outline-none text-sm font-mono font-black text-[#111113] tracking-widest"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={lookupBusy}
                    className="btn-brutal px-5 py-2.5 rounded-xl bg-[#111113] text-[#FACC15] border-2 border-[#111113] shadow-brutal-sm text-xs font-black whitespace-nowrap cursor-pointer disabled:opacity-60"
                  >
                    {lookupBusy ? (isAr ? 'بيدور...' : 'Checking...') : isAr ? 'استعلام' : 'Check Ticket'}
                  </button>
                </form>

                {lookupError && (
                  <p className="text-xs font-black text-red-700">{lookupError}</p>
                )}

                {foundTicket && (
                  <div className="p-4 rounded-2xl bg-[#F8F7F4] border-2 border-[#111113] flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 text-xs font-black text-emerald-700">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>
                          {foundTicket.status === 'cancelled'
                            ? isAr
                              ? 'التذكرة ملغية'
                              : 'Ticket Cancelled'
                            : isAr
                            ? 'تذكرتك مؤكدة وجاهزة ✓'
                            : 'Ticket Confirmed ✓'}
                        </span>
                      </div>
                      <p className="text-sm font-black text-[#111113]">
                        #{foundTicket.bookingId} · {foundTicket.attendee.fullName}
                      </p>
                      <p className="text-xs font-bold text-[#111113]/65">
                        {foundTicket.attendee.area} · {isAr ? s.eventDateAr : s.eventDateEn}
                      </p>
                    </div>
                    <div className="w-20 h-20 p-1.5 rounded-xl bg-white border-2 border-[#111113] shrink-0">
                      <RealQRCode
                        value={buildBookingQRPayload(foundTicket)}
                        size={72}
                        alt={foundTicket.bookingId}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Right / End Architectural Obsidian Visual Panel */}
          <aside className="lg:col-span-5 bg-[#111113] text-[#F8F7F4] border-2 border-[#111113] rounded-3xl shadow-brutal-xl p-6 sm:p-8 flex flex-col justify-between gap-6 relative overflow-hidden">
            {/* Precision Architectural Blueprint SVG Illustration */}
            <div className="relative flex flex-col items-center justify-center py-4 sm:py-6">
              <svg
                viewBox="0 0 280 220"
                className="w-full max-w-[280px] h-auto"
                aria-hidden="true"
              >
                {/* Subtle Blueprint Grid Lines */}
                <g stroke="rgba(255,255,255,0.08)" strokeWidth="1">
                  <line x1="20" y1="40" x2="260" y2="40" />
                  <line x1="20" y1="110" x2="260" y2="110" />
                  <line x1="20" y1="180" x2="260" y2="180" />
                  <line x1="70" y1="15" x2="70" y2="205" />
                  <line x1="140" y1="15" x2="140" y2="205" />
                  <line x1="210" y1="15" x2="210" y2="205" />
                </g>

                {/* Outer Rotating Dashed Calibration Ring */}
                <circle
                  cx="140"
                  cy="110"
                  r="78"
                  fill="none"
                  stroke="rgba(250, 204, 21, 0.35)"
                  strokeWidth="2"
                  strokeDasharray="8 6"
                  style={{
                    transformOrigin: '140px 110px',
                    animation: 'spin 28s linear infinite',
                  }}
                />

                {/* Inner Counter-Rotating Structural Ring */}
                <circle
                  cx="140"
                  cy="110"
                  r="58"
                  fill="rgba(250, 204, 21, 0.06)"
                  stroke="#F8F7F4"
                  strokeWidth="2"
                  strokeDasharray="24 10"
                  style={{
                    transformOrigin: '140px 110px',
                    animation: 'spin 18s linear infinite reverse',
                  }}
                />

                {/* Center Neo-Brutalist Badge Plate */}
                <rect
                  x="104"
                  y="74"
                  width="72"
                  height="72"
                  rx="18"
                  fill="#FACC15"
                  stroke="#F8F7F4"
                  strokeWidth="2.5"
                />

                {/* Clean Geometric Wrench / Precision Cross Emblem */}
                <g
                  fill="none"
                  stroke="#111113"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M148 96a9.5 9.5 0 0 0-12.4 12.4l-9.2 9.2a3.2 3.2 0 1 0 4.5 4.5l9.2-9.2A9.5 9.5 0 0 0 152.5 100l-5.2 5.2-3.8-3.8 4.5-5.4z" />
                </g>

                {/* Corner Alignment Reticles */}
                <path d="M24 28 V18 H34" fill="none" stroke="#FACC15" strokeWidth="2" />
                <path d="M256 28 V18 H246" fill="none" stroke="#FACC15" strokeWidth="2" />
                <path d="M24 192 V202 H34" fill="none" stroke="#FACC15" strokeWidth="2" />
                <path d="M256 192 V202 H246" fill="none" stroke="#FACC15" strokeWidth="2" />
              </svg>

              <p className="text-xs font-bold text-[#FACC15] text-center mt-2">
                {isAr ? s.heroTitleAr : s.heroTitleEn}
              </p>
            </div>

            {/* Live Countdown to Feast (if enabled) */}
            {s.showCountdown && countdown && (
              <div className="p-4 rounded-2xl bg-white/5 border border-white/15 space-y-2.5">
                <p className="text-[11px] font-bold text-white/65 text-center">
                  {isAr ? 'العد التنازلي لموعد الحفلة' : 'Countdown to Event'}
                </p>
                <div className="grid grid-cols-4 gap-2 text-center" dir="ltr">
                  {[
                    { val: countdown.days, labelAr: 'يوم', labelEn: 'Days' },
                    { val: countdown.hours, labelAr: 'ساعة', labelEn: 'Hrs' },
                    { val: countdown.minutes, labelAr: 'دقيقة', labelEn: 'Min' },
                    { val: countdown.seconds, labelAr: 'ثانية', labelEn: 'Sec' },
                  ].map((item) => (
                    <div
                      key={item.labelEn}
                      className="py-2 px-1 rounded-xl bg-white/10 border border-white/10"
                    >
                      <span className="block font-mono text-lg sm:text-xl font-black tabular-nums text-[#FACC15]">
                        {String(item.val).padStart(2, '0')}
                      </span>
                      <span className="block text-[10px] font-bold text-white/70">
                        {isAr ? item.labelAr : item.labelEn}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Concrete Event Schedule Facts */}
            <div className="pt-4 border-t border-white/15 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-white/65 font-bold">
                  <Calendar className="w-3.5 h-3.5 text-[#FACC15]" />
                  <span>{isAr ? 'الموعد' : 'Date'}</span>
                </span>
                <span className="font-black text-white">{isAr ? s.eventDateAr : s.eventDateEn}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-white/65 font-bold">
                  <Clock className="w-3.5 h-3.5 text-[#FACC15]" />
                  <span>{isAr ? 'الوقت' : 'Time'}</span>
                </span>
                <span className="font-black text-white">
                  {isAr ? `${s.eventTimeAr} · ${s.doorsTimeAr}` : `${s.eventTimeEn} · ${s.doorsTimeEn}`}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-white/65 font-bold">
                  <MapPin className="w-3.5 h-3.5 text-[#FACC15]" />
                  <span>{isAr ? 'المكان' : 'Venue'}</span>
                </span>
                <span className="font-black text-white truncate max-w-[200px]">
                  {isAr ? s.venueShortAr : s.venueShortEn}
                </span>
              </div>
            </div>
          </aside>
        </div>
      </main>

      <Footer lang={lang} siteConfig={siteConfig} />
    </div>
  );
};
