import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  Copy,
  Delete,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Grid3X3,
  KeyRound,
  Loader2,
  Lock,
  MapPin,
  QrCode,
  Shield,
  Terminal,
  Users,
} from 'lucide-react';
import { Language } from '../../types';
import { SiteConfig } from '../../types/siteConfig';
import { measureFirestorePing } from '../../services/siteConfigDb';
import { getTotalBookingsCountInDb } from '../../services/bookingsDb';

interface DevLoginScreenProps {
  siteConfig: SiteConfig;
  lang: Language;
  expectedPassword: string;
  onSuccessLogin: (rememberMe: boolean) => void;
  onExitToSite: () => void;
  onToggleLang: () => void;
}

const FAIL_LOCK_STORAGE = 'tazkarti_dev_lock_until';
const FAIL_COUNT_STORAGE = 'tazkarti_dev_fail_count';

function toEnglishDigits(input: string): string {
  return input
    .replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (c) => String(c.charCodeAt(0) - 0x06f0));
}

export const DevLoginScreen: React.FC<DevLoginScreenProps> = ({
  siteConfig,
  lang,
  expectedPassword,
  onSuccessLogin,
  onExitToSite,
  onToggleLang,
}) => {
  const isAr = lang === 'ar';

  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [inputMode, setInputMode] = useState<'keyboard' | 'keypad'>('keyboard');
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [shake, setShake] = useState(false);

  const [failCount, setFailCount] = useState<number>(() => {
    const saved = Number(sessionStorage.getItem(FAIL_COUNT_STORAGE) || '0');
    return Number.isFinite(saved) ? saved : 0;
  });
  const [lockUntil, setLockUntil] = useState<number>(() => {
    const saved = Number(sessionStorage.getItem(FAIL_LOCK_STORAGE) || '0');
    return Number.isFinite(saved) ? saved : 0;
  });
  const [secondsLeft, setSecondsLeft] = useState(0);

  // Live DB telemetry on login screen (real queries only)
  const [liveCount, setLiveCount] = useState<number | null>(null);
  const [pingBusy, setPingBusy] = useState(false);
  const [pingInfo, setPingInfo] = useState<{ ok: boolean; latencyMs: number; error?: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    void getTotalBookingsCountInDb().then(setLiveCount).catch(() => setLiveCount(null));
  }, []);

  useEffect(() => {
    const tick = () => {
      const diff = Math.max(0, Math.ceil((lockUntil - Date.now()) / 1000));
      setSecondsLeft(diff);
      if (diff === 0 && lockUntil > 0) {
        setLockUntil(0);
        setFailCount(0);
        sessionStorage.removeItem(FAIL_LOCK_STORAGE);
        sessionStorage.removeItem(FAIL_COUNT_STORAGE);
      }
    };
    tick();
    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
  }, [lockUntil]);

  const handleRunPing = async () => {
    setPingBusy(true);
    const res = await measureFirestorePing();
    setPingInfo(res);
    setPingBusy(false);
  };

  const handleCopyPath = async (path: string, key: string) => {
    const full = `${window.location.origin}${path}`;
    try {
      await navigator.clipboard.writeText(full);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (secondsLeft > 0) return;

    const cleaned = toEnglishDigits(password).trim();
    if (!cleaned) {
      setErrorMsg(isAr ? 'اكتب الباسورد الأول.' : 'Please enter your password.');
      setShake(true);
      window.setTimeout(() => setShake(false), 450);
      return;
    }

    if (cleaned === expectedPassword) {
      sessionStorage.removeItem(FAIL_LOCK_STORAGE);
      sessionStorage.removeItem(FAIL_COUNT_STORAGE);
      onSuccessLogin(rememberMe);
      return;
    }

    const nextFails = failCount + 1;
    setFailCount(nextFails);
    sessionStorage.setItem(FAIL_COUNT_STORAGE, String(nextFails));

    if (nextFails >= 5) {
      const until = Date.now() + 30_000;
      setLockUntil(until);
      sessionStorage.setItem(FAIL_LOCK_STORAGE, String(until));
      setErrorMsg(
        isAr
          ? 'غلطت 5 مرات، استنى 30 ثانية وجرّب تاني.'
          : 'Too many wrong attempts. Please wait 30 seconds.'
      );
    } else {
      const left = 5 - nextFails;
      setErrorMsg(
        isAr
          ? `الباسورد غلط، جرّب تاني (فاضل ${left} محاولات).`
          : `Wrong password (${left} attempts left).`
      );
    }

    setShake(true);
    window.setTimeout(() => setShake(false), 450);
  };

  const handleKeypadPress = (digit: string) => {
    if (secondsLeft > 0) return;
    setErrorMsg('');
    setPassword((prev) => `${prev}${digit}`);
  };

  const portalStatusText = siteConfig.site.isMaintenanceMode
    ? isAr
      ? 'وضع الصيانة شغال'
      : 'Maintenance Mode'
    : siteConfig.site.isBookingOpen
    ? isAr
      ? 'الحجز مفتوح دلوقتي'
      : 'Booking Open'
    : isAr
    ? 'الحجز مقفول'
    : 'Booking Closed';

  const portalRoutes = [
    {
      id: 'home',
      titleAr: 'صفحة الحجز للناس',
      titleEn: 'Public Booking Site',
      path: '/',
      active: !siteConfig.site.isMaintenanceMode,
      icon: <Globe className="w-4 h-4 text-[#FACC15]" />,
    },
    {
      id: 'admin',
      titleAr: 'لوحة الإدارة',
      titleEn: 'Admin Control',
      path: '/admin',
      active: siteConfig.adminControl.enabled,
      icon: <Shield className="w-4 h-4 text-emerald-400" />,
    },
    {
      id: 'scanner',
      titleAr: 'ماسح تذاكر الدخول',
      titleEn: 'QR Scanner',
      path: '/scanner',
      active: siteConfig.scannerControl.enabled,
      icon: <QrCode className="w-4 h-4 text-sky-400" />,
    },
  ];

  return (
    <div
      className="min-h-screen bg-[#EFECE6] text-[#111113] flex flex-col relative overflow-x-hidden"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {/* Top Bar */}
      <header className="bg-white/95 backdrop-blur-xs border-b-2 border-[#111113] px-4 sm:px-8 py-3">
        <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#FACC15] border-2 border-[#111113] shadow-brutal-sm flex items-center justify-center shrink-0">
              <Terminal className="w-4 h-4 text-[#111113] stroke-[2.5]" />
            </div>
            <span className="text-sm sm:text-base font-black text-[#111113] whitespace-nowrap truncate">
              {isAr ? 'بوابة المطور' : 'Developer Portal'}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleLang}
              className="btn-brutal px-3 py-1.5 rounded-xl bg-[#F8F7F4] hover:bg-[#EFECE6] text-[#111113] border-2 border-[#111113] shadow-brutal-sm text-xs font-black whitespace-nowrap cursor-pointer"
            >
              {isAr ? 'EN' : 'عربي'}
            </button>
            <button
              type="button"
              onClick={onExitToSite}
              className="btn-brutal px-3.5 py-1.5 rounded-xl bg-[#111113] text-[#FACC15] border-2 border-[#111113] shadow-brutal-sm text-xs font-black flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              {isAr ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
              <span>{isAr ? 'رجوع للموقع' : 'Back to Site'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Split Container */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-10">
        <div className="w-full max-w-[1220px] grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left Architectural System Summary Panel */}
          <section className="lg:col-span-7 bg-[#111113] text-[#F8F7F4] border-2 border-[#111113] rounded-3xl shadow-brutal-xl p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-6">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#FACC15]">
                  <span>{isAr ? siteConfig.site.churchNameAr : siteConfig.site.churchNameEn}</span>
                  <span aria-hidden="true">·</span>
                  <span>{portalStatusText}</span>
                </div>

                <h1 className="text-2xl sm:text-4xl font-black text-white leading-tight text-balance">
                  {isAr ? 'تحكم كامل في الموقع والحجوزات' : 'Full Control Over Site & Bookings'}
                </h1>

                <p className="text-xs sm:text-sm font-semibold text-white/70 leading-relaxed max-w-xl">
                  {isAr
                    ? 'من هنا تقدر تغيّر كلام الموقع ومواعيده، تفتح أو تقفل الحجز، تتابع الأرقام والتذاكر لحظة بلحظة، وتنزّل نسخة Excel أو HTML كاملة.'
                    : 'Manage event copy, open/close registration, inspect live check-ins, and export Excel, backup JSON, or standalone HTML from one workspace.'}
                </p>
              </div>

              {/* Real Live Event Snapshot */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-2xl bg-white/5 border border-white/15 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-white/60">
                    <Calendar className="w-3.5 h-3.5 text-[#FACC15]" />
                    <span>{isAr ? 'موعد الحفلة' : 'Event Date'}</span>
                  </div>
                  <p className="text-xs sm:text-sm font-black text-white truncate">
                    {isAr ? siteConfig.site.eventDateAr : siteConfig.site.eventDateEn}
                  </p>
                  <p className="text-[11px] font-bold text-[#FACC15]">
                    {isAr ? siteConfig.site.eventTimeAr : siteConfig.site.eventTimeEn}
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-white/5 border border-white/15 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-white/60">
                    <Users className="w-3.5 h-3.5 text-[#FACC15]" />
                    <span>{isAr ? 'الحجوزات المسجلة' : 'Live Bookings'}</span>
                  </div>
                  <p className="text-lg sm:text-xl font-mono font-black tabular-nums text-white">
                    {liveCount !== null ? liveCount : '—'}
                  </p>
                  <p className="text-[11px] font-bold text-white/60 tabular-nums">
                    {siteConfig.site.maxCapacity > 0
                      ? isAr
                        ? `الحد الأقصى ${siteConfig.site.maxCapacity}`
                        : `Limit ${siteConfig.site.maxCapacity}`
                      : isAr
                      ? 'العدد مفتوح'
                      : 'Unlimited'}
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-white/5 border border-white/15 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-white/60">
                    <MapPin className="w-3.5 h-3.5 text-[#FACC15]" />
                    <span>{isAr ? 'المكان والمناطق' : 'Venue & Areas'}</span>
                  </div>
                  <p className="text-xs sm:text-sm font-black text-white truncate">
                    {isAr ? siteConfig.site.venueShortAr : siteConfig.site.venueShortEn}
                  </p>
                  <p className="text-[11px] font-bold text-white/60 tabular-nums">
                    {isAr
                      ? `${siteConfig.form.areas.length} منطقة متاحة`
                      : `${siteConfig.form.areas.length} areas configured`}
                  </p>
                </div>
              </div>

              {/* System Portals Quick Strip */}
              <div className="space-y-2.5">
                <p className="text-xs font-black text-white/75">
                  {isAr ? 'صفحات الموقع السريعة' : 'Quick Site Portals'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {portalRoutes.map((r) => (
                    <div
                      key={r.id}
                      className="p-3 rounded-2xl bg-white/5 border border-white/15 flex flex-col justify-between gap-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {r.icon}
                            <p className="text-xs font-black text-white truncate">
                              {isAr ? r.titleAr : r.titleEn}
                            </p>
                          </div>
                          <p dir="ltr" className="text-[11px] font-mono text-white/55 mt-0.5 text-start">
                            {r.path} · {r.active ? (isAr ? 'شغالة' : 'On') : isAr ? 'متوقفة' : 'Off'}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <a
                          href={r.path}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#FACC15] text-[#111113] text-[11px] font-black flex items-center justify-center gap-1 hover:bg-[#FDE047] transition-colors whitespace-nowrap"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>{isAr ? 'فتح' : 'Open'}</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => void handleCopyPath(r.path, r.id)}
                          className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer transition-colors"
                          title={isAr ? 'نسخ الرابط' : 'Copy Link'}
                        >
                          {copiedKey === r.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Live Connection Check + Credit */}
            <div className="pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleRunPing()}
                  disabled={pingBusy}
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-xs font-black text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
                >
                  {pingBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FACC15]" /> : <Activity className="w-3.5 h-3.5 text-[#FACC15]" />}
                  <span>{isAr ? 'اختبار اتصال القاعدة' : 'Test DB Ping'}</span>
                </button>
                {pingInfo && (
                  <span
                    className={`text-xs font-mono font-black tabular-nums ${
                      pingInfo.ok ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {pingInfo.ok
                      ? `${isAr ? 'شغال' : 'OK'} · ${pingInfo.latencyMs} ms`
                      : isAr
                      ? 'في مشكلة في الاتصال'
                      : 'Connection error'}
                  </span>
                )}
              </div>

              <span className="text-[11px] font-bold text-white/55">
                {isAr
                  ? `تصميم وتطوير ${siteConfig.site.developerCreditNameAr}`
                  : `Built by ${siteConfig.site.developerCreditNameEn}`}
              </span>
            </div>
          </section>

          {/* Right Auth Form Card */}
          <section
            className={`lg:col-span-5 bg-white border-2 border-[#111113] rounded-3xl shadow-brutal-xl p-6 sm:p-8 flex flex-col justify-between gap-5 ${
              shake ? 'anim-shake' : ''
            }`}
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#FACC15] border-2 border-[#111113] shadow-brutal-sm flex items-center justify-center shrink-0">
                    <KeyRound className="w-6 h-6 text-[#111113] stroke-[2.2]" />
                  </div>
                  <div>
                    <h2 className="text-xl sm:text-2xl font-black text-[#111113]">
                      {isAr ? 'دخول المطور' : 'Developer Sign In'}
                    </h2>
                    <p className="text-xs font-bold text-[#111113]/60">
                      {isAr ? 'اكتب الباسورد عشان تفتح لوحة التحكم الكاملة' : 'Enter your developer password to unlock'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Input Method Segmented Switcher */}
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#EFECE6] border-2 border-[#111113] rounded-xl">
                <button
                  type="button"
                  onClick={() => setInputMode('keyboard')}
                  className={`py-2 px-3 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-all whitespace-nowrap ${
                    inputMode === 'keyboard'
                      ? 'bg-[#FACC15] text-[#111113] border border-[#111113] shadow-brutal-sm'
                      : 'text-[#111113]/70 hover:text-[#111113]'
                  }`}
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{isAr ? 'كتابة الباسورد' : 'Keyboard'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode('keypad')}
                  className={`py-2 px-3 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-all whitespace-nowrap ${
                    inputMode === 'keypad'
                      ? 'bg-[#FACC15] text-[#111113] border border-[#111113] shadow-brutal-sm'
                      : 'text-[#111113]/70 hover:text-[#111113]'
                  }`}
                >
                  <Grid3X3 className="w-3.5 h-3.5" />
                  <span>{isAr ? 'لوحة الأرقام' : 'PIN Keypad'}</span>
                </button>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-50 border-2 border-red-400 text-red-900 text-xs font-black flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
                  <span>
                    {secondsLeft > 0
                      ? isAr
                        ? `محاولات كتير غلط، استنى ${secondsLeft} ثانية.`
                        : `Locked for ${secondsLeft}s due to failed attempts.`
                      : errorMsg}
                  </span>
                </div>
              )}

              {capsLockOn && inputMode === 'keyboard' && (
                <div className="px-3 py-2 rounded-xl bg-amber-50 border-2 border-amber-400 text-amber-900 text-[11px] font-black">
                  {isAr ? 'تنبيه: زرار الحروف الكبيرة (Caps Lock) شغال.' : 'Notice: Caps Lock is ON.'}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-black text-[#111113]/80">
                      {isAr ? 'باسورد المطور' : 'Developer Password'}
                    </label>
                    {password && (
                      <button
                        type="button"
                        onClick={() => setPassword('')}
                        className="text-[11px] font-black text-[#CA8A04] hover:underline cursor-pointer"
                      >
                        {isAr ? 'مسح' : 'Clear'}
                      </button>
                    )}
                  </div>

                  <div className="relative">
                    <input
                      type={showPass ? 'text' : 'password'}
                      value={password}
                      disabled={secondsLeft > 0}
                      onKeyUp={(e) => setCapsLockOn(e.getModifierState('CapsLock'))}
                      onChange={(e) => {
                        setErrorMsg('');
                        setPassword(e.target.value);
                      }}
                      placeholder="••••"
                      dir="ltr"
                      autoFocus
                      className="w-full px-12 py-3.5 rounded-xl bg-[#F8F7F4] border-2 border-[#111113] focus:bg-white focus:outline-none text-lg font-mono font-black text-[#111113] text-center tracking-widest shadow-brutal-sm disabled:opacity-50"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      className="absolute top-1/2 -translate-y-1/2 end-3 p-1.5 rounded-lg text-[#111113]/60 hover:text-[#111113] hover:bg-[#EFECE6] cursor-pointer"
                      aria-label="Toggle visibility"
                    >
                      {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Touch PIN Keypad when selected */}
                {inputMode === 'keypad' && (
                  <div className="grid grid-cols-3 gap-2" dir="ltr">
                    {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                      <button
                        key={digit}
                        type="button"
                        disabled={secondsLeft > 0}
                        onClick={() => handleKeypadPress(digit)}
                        className="btn-brutal py-2.5 rounded-xl bg-[#F8F7F4] hover:bg-[#FACC15] border-2 border-[#111113] shadow-brutal-sm font-mono font-black text-base text-[#111113] cursor-pointer disabled:opacity-50"
                      >
                        {digit}
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={secondsLeft > 0}
                      onClick={() => setPassword('')}
                      className="btn-brutal py-2.5 rounded-xl bg-[#EFECE6] hover:bg-red-100 border-2 border-[#111113] shadow-brutal-sm text-xs font-black text-[#111113] cursor-pointer disabled:opacity-50"
                    >
                      C
                    </button>
                    <button
                      type="button"
                      disabled={secondsLeft > 0}
                      onClick={() => handleKeypadPress('0')}
                      className="btn-brutal py-2.5 rounded-xl bg-[#F8F7F4] hover:bg-[#FACC15] border-2 border-[#111113] shadow-brutal-sm font-mono font-black text-base text-[#111113] cursor-pointer disabled:opacity-50"
                    >
                      0
                    </button>
                    <button
                      type="button"
                      disabled={secondsLeft > 0}
                      onClick={() => setPassword((prev) => prev.slice(0, -1))}
                      className="btn-brutal py-2.5 rounded-xl bg-[#EFECE6] hover:bg-amber-100 border-2 border-[#111113] shadow-brutal-sm flex items-center justify-center text-[#111113] cursor-pointer disabled:opacity-50"
                      aria-label="Backspace"
                    >
                      <Delete className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* Remember Me Switch */}
                <button
                  type="button"
                  onClick={() => setRememberMe((v) => !v)}
                  className="w-full p-3 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]/25 hover:border-[#111113] flex items-center justify-between gap-3 text-start cursor-pointer transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-black text-[#111113]">
                      {isAr ? 'تذكر الدخول على الجهاز ده' : 'Keep me signed in'}
                    </p>
                    <p className="text-[11px] font-semibold text-[#111113]/60">
                      {rememberMe
                        ? isAr
                          ? 'هتفضل مسجل حتى لو قفلت المتصفح'
                          : 'Saved across browser restarts'
                        : isAr
                        ? 'جلسة مؤقتة — بتتقفل أول ما تقفل الصفحة'
                        : 'Session only — locks when tab closes'}
                    </p>
                  </div>
                  <span
                    className={`w-10 h-5 rounded-full border-2 border-[#111113] p-0.5 flex items-center shrink-0 transition-colors ${
                      rememberMe ? 'bg-[#FACC15] justify-end' : 'bg-[#EFECE6] justify-start'
                    }`}
                  >
                    <span className="w-3.5 h-3.5 rounded-full bg-[#111113]" />
                  </span>
                </button>

                <button
                  type="submit"
                  disabled={secondsLeft > 0}
                  className="btn-editorial w-full py-3.5 px-5 rounded-xl font-black text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Lock className="w-4 h-4" />
                  <span>
                    {secondsLeft > 0
                      ? isAr
                        ? `مقفول (${secondsLeft}ث)`
                        : `Locked (${secondsLeft}s)`
                      : isAr
                      ? 'دخول لوحة المطور'
                      : 'Open Developer Panel'}
                  </span>
                </button>
              </form>
            </div>

            <div className="pt-3 border-t-2 border-[#111113]/10 flex items-center justify-between text-[11px] font-bold text-[#111113]/60">
              <span>{isAr ? 'تقدر تغيّر الباسورد من جوه في قسم الإدارة والأمان' : 'Password can be changed anytime inside'}</span>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};
