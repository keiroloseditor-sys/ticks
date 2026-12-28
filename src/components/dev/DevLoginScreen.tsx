import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Delete,
  Eye,
  EyeOff,
  Grid3X3,
  KeyRound,
  Lock,
  Terminal,
} from 'lucide-react';
import { Language } from '../../types';

interface DevLoginScreenProps {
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

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (secondsLeft > 0) return;

    const cleaned = toEnglishDigits(password).trim();
    if (!cleaned) {
      setErrorMsg(isAr ? 'اكتب الباسورد' : 'Enter password');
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
      setErrorMsg(isAr ? 'استنى 30 ثانية' : 'Locked for 30s');
    } else {
      setErrorMsg(isAr ? 'الباسورد غلط' : 'Wrong password');
    }

    setShake(true);
    window.setTimeout(() => setShake(false), 450);
  };

  const handleKeypadPress = (digit: string) => {
    if (secondsLeft > 0) return;
    setErrorMsg('');
    setPassword((prev) => `${prev}${digit}`);
  };

  return (
    <div
      className="min-h-screen bg-[#EFECE6] text-[#111113] flex flex-col relative overflow-x-hidden"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {/* Minimal Single-Row Header */}
      <header className="bg-white/95 backdrop-blur-xs border-b-2 border-[#111113] px-4 sm:px-8 py-3.5">
        <div className="max-w-[1120px] mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#FACC15] border-2 border-[#111113] shadow-brutal-sm flex items-center justify-center shrink-0">
              <Terminal className="w-4 h-4 text-[#111113] stroke-[2.5]" />
            </div>
            <span className="text-sm sm:text-base font-black text-[#111113] whitespace-nowrap">
              {isAr ? 'بوابة المطور' : 'Developer'}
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
              <span>{isAr ? 'رجوع' : 'Back'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Split Stage — Pure Design, Zero Data Leakage */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-[1040px] grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Obsidian Visual Emblem Panel */}
          <section className="lg:col-span-6 bg-[#111113] text-[#F8F7F4] border-2 border-[#111113] rounded-3xl shadow-brutal-xl p-8 sm:p-10 flex flex-col items-center justify-center gap-8 relative overflow-hidden">
            <svg
              viewBox="0 0 300 240"
              className="w-full max-w-[290px] h-auto"
              aria-hidden="true"
            >
              {/* Subtle Architectural Grid */}
              <g stroke="rgba(255,255,255,0.08)" strokeWidth="1">
                <line x1="20" y1="45" x2="280" y2="45" />
                <line x1="20" y1="120" x2="280" y2="120" />
                <line x1="20" y1="195" x2="280" y2="195" />
                <line x1="75" y1="18" x2="75" y2="222" />
                <line x1="150" y1="18" x2="150" y2="222" />
                <line x1="225" y1="18" x2="225" y2="222" />
              </g>

              {/* Outer Precision Ring */}
              <circle
                cx="150"
                cy="120"
                r="84"
                fill="none"
                stroke="rgba(250, 204, 21, 0.38)"
                strokeWidth="2"
                strokeDasharray="10 7"
                className="motion-safe:animate-[spin_30s_linear_infinite]"
                style={{ transformOrigin: '150px 120px' }}
              />

              {/* Inner Counter-Rotating Ring */}
              <circle
                cx="150"
                cy="120"
                r="62"
                fill="rgba(250, 204, 21, 0.06)"
                stroke="#F8F7F4"
                strokeWidth="2"
                strokeDasharray="28 12"
                className="motion-safe:animate-[spin_20s_linear_infinite_reverse]"
                style={{ transformOrigin: '150px 120px' }}
              />

              {/* Center Neo-Brutalist Plate */}
              <rect
                x="110"
                y="80"
                width="80"
                height="80"
                rx="20"
                fill="#FACC15"
                stroke="#F8F7F4"
                strokeWidth="2.5"
              />

              {/* Clean Geometric Lock Symbol */}
              <g
                fill="none"
                stroke="#111113"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="133" y="114" width="34" height="26" rx="6" fill="#111113" stroke="#111113" />
                <path d="M139 114v-8a11 11 0 0 1 22 0v8" stroke="#111113" strokeWidth="3.5" />
                <circle cx="150" cy="127" r="3" fill="#FACC15" stroke="none" />
              </g>

              {/* Corner Alignment Reticles */}
              <path d="M24 30 V20 H34" fill="none" stroke="#FACC15" strokeWidth="2" />
              <path d="M276 30 V20 H266" fill="none" stroke="#FACC15" strokeWidth="2" />
              <path d="M24 210 V220 H34" fill="none" stroke="#FACC15" strokeWidth="2" />
              <path d="M276 210 V220 H266" fill="none" stroke="#FACC15" strokeWidth="2" />
            </svg>

            <h1 className="text-2xl sm:text-3xl font-black text-white text-center leading-tight tracking-tight text-balance">
              {isAr ? 'دخول ' : 'Developer '}
              <span className="relative inline-block isolate">
                <span className="relative z-10 text-[#FACC15]">
                  {isAr ? 'المطور' : 'Access'}
                </span>
              </span>
            </h1>
          </section>

          {/* Clean Auth Form Panel */}
          <section
            className={`lg:col-span-6 bg-white border-2 border-[#111113] rounded-3xl shadow-brutal-xl p-6 sm:p-10 flex flex-col justify-center gap-6 ${
              shake ? 'anim-shake' : ''
            }`}
          >
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-[#FACC15] border-2 border-[#111113] shadow-brutal-sm flex items-center justify-center shrink-0">
                <KeyRound className="w-6 h-6 text-[#111113] stroke-[2.2]" />
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-[#111113]">
                {isAr ? 'تسجيل الدخول' : 'Sign In'}
              </h2>
            </div>

            {/* Input Mode Switcher */}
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
                <span>{isAr ? 'كتابة' : 'Password'}</span>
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
                <span>{isAr ? 'أرقام' : 'Keypad'}</span>
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-50 border-2 border-red-400 text-red-900 text-xs font-black flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
                <span>
                  {secondsLeft > 0
                    ? isAr
                      ? `مقفول ${secondsLeft} ثانية`
                      : `Locked ${secondsLeft}s`
                    : errorMsg}
                </span>
              </div>
            )}

            {capsLockOn && inputMode === 'keyboard' && (
              <div className="px-3 py-2 rounded-xl bg-amber-50 border-2 border-amber-400 text-amber-900 text-xs font-black">
                {isAr ? 'Caps Lock مفتوح' : 'Caps Lock is ON'}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-black text-[#111113]/80">
                    {isAr ? 'كلمة المرور' : 'Password'}
                  </label>
                  {password && (
                    <button
                      type="button"
                      onClick={() => setPassword('')}
                      className="text-xs font-black text-[#CA8A04] hover:underline cursor-pointer"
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

              {/* Touch Keypad */}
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

              {/* Compact Remember Toggle */}
              <button
                type="button"
                onClick={() => setRememberMe((v) => !v)}
                className="w-full px-3.5 py-3 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]/25 hover:border-[#111113] flex items-center justify-between gap-3 cursor-pointer transition-colors"
              >
                <span className="text-xs font-black text-[#111113]">
                  {isAr ? 'تذكر الدخول' : 'Remember me'}
                </span>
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
                      ? `${secondsLeft} ث`
                      : `${secondsLeft}s`
                    : isAr
                    ? 'دخول'
                    : 'Sign In'}
                </span>
              </button>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
};
