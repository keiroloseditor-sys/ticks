import React, { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import confetti from 'canvas-confetti';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  Loader2,
  Lock,
  LogOut,
  QrCode,
  RefreshCw,
  UserCheck,
} from 'lucide-react';
import { Booking, EventItem, Language } from '../types';
import { SiteConfig } from '../types/siteConfig';
import { DEFAULT_SITE_CONFIG } from '../data/defaultSiteConfig';
import { getBookingByCode, setBookingCheckInInDb } from '../services/bookingsDb';

function toEnglishDigits(input: string): string {
  return input
    .replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (c) => String(c.charCodeAt(0) - 0x06f0));
}

function extractBookingCodeFromQR(raw: string): string | null {
  const normalized = toEnglishDigits(raw).trim();
  const taggedMatch = normalized.match(/CODE:\s*([0-9]{4})/i);
  if (taggedMatch) return taggedMatch[1];
  if (/^[0-9]{4}$/.test(normalized)) return normalized;
  const fallbackMatch = normalized.match(/\b([0-9]{4})\b/);
  return fallbackMatch ? fallbackMatch[1] : null;
}

function formatTime(iso?: string, isAr = true): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  try {
    return date.toLocaleTimeString(isAr ? 'ar-EG' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return date.toTimeString().slice(0, 5);
  }
}

interface ScannerPageProps {
  event: EventItem;
  onGoToAdmin: () => void;
  lang: Language;
  siteConfig?: SiteConfig;
}

export const ScannerPage: React.FC<ScannerPageProps> = ({
  event,
  onGoToAdmin,
  lang,
  siteConfig = DEFAULT_SITE_CONFIG,
}) => {
  const isAr = lang === 'ar';
  const scanCfg = siteConfig.scannerControl;
  const activePassword = siteConfig.security.scannerPassword || '123456';

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return (
      localStorage.getItem('tazkarti_admin_auth') === 'true' ||
      sessionStorage.getItem('tazkarti_admin_auth') === 'true'
    );
  });
  const [loginPassword, setLoginPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [scannerPaused, setScannerPaused] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [lookupBusy, setLookupBusy] = useState(false);
  const [recentCount, setRecentCount] = useState(0);

  const [scannedResult, setScannedResult] = useState<{
    booking: Booking | null;
    code: string;
    notFound: boolean;
    alreadyCheckedIn: boolean;
    justCheckedIn: boolean;
  } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastScanRef = useRef<number>(0);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const handleScanCode = useCallback(
    async (rawCode: string) => {
      const cleaned = toEnglishDigits(rawCode).trim();
      if (!/^[0-9]{4}$/.test(cleaned)) return;

      setScannerPaused(true);
      setLookupBusy(true);
      setScannedResult(null);

      try {
        const matched = await getBookingByCode(cleaned, event);
        if (!matched) {
          setScannedResult({
            booking: null,
            code: cleaned,
            notFound: true,
            alreadyCheckedIn: false,
            justCheckedIn: false,
          });
          return;
        }

        if (matched.checkedIn) {
          setScannedResult({
            booking: matched,
            code: matched.bookingId,
            notFound: false,
            alreadyCheckedIn: true,
            justCheckedIn: false,
          });
          return;
        }

        // Automatically check in immediately so it syncs in real-time to Event Day page
        await setBookingCheckInInDb(matched.bookingId, true);
        const nowIso = new Date().toISOString();
        const updated: Booking = { ...matched, checkedIn: true, checkedInAt: nowIso };
        setRecentCount((c) => c + 1);

        if (scanCfg.celebrateConfetti) {
          try {
            confetti({
              particleCount: 55,
              spread: 60,
              origin: { y: 0.6 },
              colors: ['#FACC15', '#16A34A', '#111113'],
            });
          } catch {
            // ignore
          }
        }

        setScannedResult({
          booking: updated,
          code: updated.bookingId,
          notFound: false,
          alreadyCheckedIn: false,
          justCheckedIn: true,
        });
      } catch (err) {
        console.error('Scanner lookup/check-in error:', err);
        setScannedResult({
          booking: null,
          code: cleaned,
          notFound: true,
          alreadyCheckedIn: false,
          justCheckedIn: false,
        });
      } finally {
        setLookupBusy(false);
      }
    },
    [event]
  );

  const handleUndoCheckIn = async (booking: Booking) => {
    setLookupBusy(true);
    try {
      await setBookingCheckInInDb(booking.bookingId, false);
      setScannedResult({
        booking: { ...booking, checkedIn: false, checkedInAt: undefined },
        code: booking.bookingId,
        notFound: false,
        alreadyCheckedIn: false,
        justCheckedIn: false,
      });
    } catch (err) {
      console.error('Undo check-in error:', err);
    } finally {
      setLookupBusy(false);
    }
  };

  const scanFrame = useCallback(() => {
    if (!streamRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const now = performance.now();

    if (
      video &&
      canvas &&
      !scannerPaused &&
      video.readyState === video.HAVE_ENOUGH_DATA &&
      now - lastScanRef.current > 140
    ) {
      lastScanRef.current = now;
      const w = video.videoWidth;
      const h = video.videoHeight;
      if (w > 0 && h > 0) {
        const scale = Math.min(1, 640 / Math.max(w, h));
        const cw = Math.floor(w * scale);
        const ch = Math.floor(h * scale);
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(video, 0, 0, cw, ch);
          const imageData = ctx.getImageData(0, 0, cw, ch);
          const codeResult = jsQR(imageData.data, cw, ch, {
            inversionAttempts: 'attemptBoth',
          });
          if (codeResult?.data) {
            const extracted = extractBookingCodeFromQR(codeResult.data);
            if (extracted) {
              if (navigator.vibrate) {
                try {
                  navigator.vibrate(70);
                } catch {
                  // ignore
                }
              }
              void handleScanCode(extracted);
            }
          }
        }
      }
    }

    rafRef.current = requestAnimationFrame(scanFrame);
  }, [handleScanCode, scannerPaused]);

  const startCamera = useCallback(async () => {
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        isAr
          ? 'المتصفح مش بيدعم فتح الكاميرا مباشرة. استخدم خانة كتابة الكود (4 أرقام).'
          : 'Browser does not support direct camera access. Use 4-digit code box.'
      );
      return;
    }

    stopCamera();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setScannerPaused(false);
    } catch (err: unknown) {
      console.error('Camera access error:', err);
      const isPermissionDenied =
        err instanceof Error &&
        (err.name === 'NotAllowedError' || err.message.includes('Permission denied'));
      setCameraError(
        isPermissionDenied
          ? isAr
            ? 'تم رفض إذن الكاميرا من المتصفح. اسمح للكاميرا أو استخدم إدخال الكود (4 أرقام) بالأسفل.'
            : 'Camera permission denied. Allow camera or use 4-digit code entry below.'
          : isAr
          ? 'تعذر فتح الكاميرا. استخدم إدخال الكود (4 أرقام) بالأسفل.'
          : 'Could not open camera. Use 4-digit code entry below.'
      );
      setCameraActive(false);
    }
  }, [isAr, stopCamera]);

  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      const video = videoRef.current;
      video.srcObject = streamRef.current;
      void video.play().catch(() => {});
      rafRef.current = requestAnimationFrame(scanFrame);
    }
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [cameraActive, scanFrame]);

  useEffect(() => {
    if (isAuthenticated && scanCfg.enabled) {
      void startCamera();
    }
    return () => {
      stopCamera();
    };
  }, [isAuthenticated, scanCfg.enabled, startCamera, stopCamera]);

  const handlePasswordSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const cleaned = loginPassword.trim();
    if (!cleaned) {
      setAuthError(isAr ? 'اكتب كلمة المرور أولاً.' : 'Please enter password.');
      return;
    }

    setAuthLoading(true);
    setTimeout(() => {
      if (cleaned === activePassword) {
        localStorage.setItem('tazkarti_admin_auth', 'true');
        sessionStorage.setItem('tazkarti_admin_auth', 'true');
        setIsAuthenticated(true);
        setLoginPassword('');
      } else {
        setAuthError(isAr ? 'كلمة المرور غير صحيحة.' : 'Incorrect password.');
      }
      setAuthLoading(false);
    }, 250);
  };

  const handleLock = () => {
    stopCamera();
    localStorage.removeItem('tazkarti_admin_auth');
    sessionStorage.removeItem('tazkarti_admin_auth');
    setIsAuthenticated(false);
  };

  if (!scanCfg.enabled) {
    return (
      <div className="min-h-screen bg-[#111113] flex flex-col items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-white border-2 border-[#FACC15] rounded-3xl p-6 sm:p-8 text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#FACC15] border-2 border-[#111113] flex items-center justify-center">
            <Lock className="w-8 h-8 text-[#111113]" />
          </div>
          <h1 className="text-xl font-black text-[#111113]">
            {isAr ? 'الماسح متوقف حالياً' : 'QR Scanner Paused'}
          </h1>
          <p className="text-sm font-semibold text-[#111113]/70">
            {isAr ? scanCfg.disabledMessageAr : scanCfg.disabledMessageEn}
          </p>
          <button
            type="button"
            onClick={onGoToAdmin}
            className="w-full py-3 rounded-xl bg-[#111113] text-[#FACC15] font-black text-sm cursor-pointer"
          >
            {isAr ? 'الرجوع للوحة التحكم' : 'Back to Admin'}
          </button>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#111113] flex flex-col items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-white border-2 border-[#FACC15] rounded-3xl shadow-[6px_6px_0px_#FACC15] p-6 sm:p-8 text-center space-y-6">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#FACC15] border-2 border-[#111113] flex items-center justify-center">
            <QrCode className="w-8 h-8 text-[#111113]" />
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-black text-[#111113]">
              {isAr ? scanCfg.scannerTitleAr : scanCfg.scannerTitleEn}
            </h1>
            <p className="text-sm font-semibold text-[#111113]/70">
              {isAr ? 'اكتب كلمة المرور لفتح كاميرا الفحص' : 'Enter password to open scanner'}
            </p>
          </div>

          {authError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-300 text-red-700 text-xs font-bold flex items-center gap-2 text-start">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handlePasswordSignIn} className="space-y-4 text-start">
            <input
              type="password"
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              placeholder="123456"
              dir="ltr"
              autoFocus
              className="w-full px-4 py-3.5 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]/25 focus:border-[#111113] focus:outline-none text-lg font-black text-center tracking-widest text-[#111113]"
            />
            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-3.5 px-5 rounded-xl bg-[#FACC15] hover:bg-[#FBE165] text-[#111113] font-black text-sm border-2 border-[#111113] shadow-[3px_3px_0px_#111113] flex items-center justify-center gap-2 cursor-pointer"
            >
              {authLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Lock className="w-4 h-4" />}
              <span>{isAr ? 'فتح الماسح' : 'Open Scanner'}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#111113] text-white flex flex-col">
      {/* Focused Header */}
      <header className="sticky top-0 z-30 bg-[#18181B] border-b-2 border-[#FACC15]">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#FACC15] text-[#111113] flex items-center justify-center shrink-0">
              <QrCode className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-black leading-tight truncate">
                {isAr ? scanCfg.scannerTitleAr : scanCfg.scannerTitleEn}
              </h1>
              <p className="text-[11px] font-semibold text-white/65 truncate">
                {isAr
                  ? `مسح فوري وتحديث مباشر في لوحة التحكم · تم تسجيل ${recentCount} الآن`
                  : `Instant check-in synced live · ${recentCount} checked in`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onGoToAdmin}
              className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              {isAr ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{isAr ? 'لوحة التحكم' : 'Admin'}</span>
            </button>

            <button
              type="button"
              onClick={handleLock}
              className="p-2 rounded-lg bg-white/10 hover:bg-red-500/80 text-white cursor-pointer"
              title={isAr ? 'قفل الماسح' : 'Lock'}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Scanner Body */}
      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-6 space-y-5">
        {/* Camera Box */}
        <div className="bg-[#18181B] border-2 border-white/15 rounded-3xl p-4 sm:p-5 space-y-4">
          {cameraError ? (
            <div className="p-4 rounded-2xl bg-amber-500/15 border border-amber-400 text-amber-200 text-xs font-bold flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
              <span>{cameraError}</span>
            </div>
          ) : null}

          <div className="relative aspect-[4/3] sm:aspect-video w-full rounded-2xl overflow-hidden bg-black border-2 border-[#FACC15]/40">
            <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
            <canvas ref={canvasRef} className="hidden" />

            {/* Scanning Frame Overlay */}
            {cameraActive && !scannerPaused && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="w-48 h-48 sm:w-56 sm:h-56 border-4 border-[#FACC15] rounded-3xl shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
              </div>
            )}

            {!cameraActive && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#111113]/85 text-white p-6 text-center gap-4">
                <Camera className="w-12 h-12 text-[#FACC15]" />
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="px-6 py-3 rounded-xl bg-[#FACC15] hover:bg-[#FBE165] text-[#111113] font-black text-sm border-2 border-[#111113] cursor-pointer"
                >
                  {isAr ? 'تشغيل الكاميرا الآن' : 'Start Camera'}
                </button>
              </div>
            )}
          </div>

          {/* Manual 4-digit Code Entry */}
          {scanCfg.allowManualCode && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (manualCode.length === 4 && !lookupBusy) {
                  const code = manualCode;
                  setManualCode('');
                  void handleScanCode(code);
                }
              }}
              className="flex gap-2 pt-1"
            >
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={manualCode}
                onChange={(e) => setManualCode(toEnglishDigits(e.target.value).replace(/\D/g, '').slice(0, 4))}
                placeholder={isAr ? 'كود 4 أرقام...' : '4-digit code...'}
                dir="ltr"
                className="flex-1 px-4 py-3 rounded-xl bg-white/10 border-2 border-white/20 focus:border-[#FACC15] focus:outline-none text-lg font-black text-center tracking-widest text-white placeholder:text-white/40"
              />
              <button
                type="submit"
                disabled={manualCode.length !== 4 || lookupBusy}
                className="px-6 py-3 rounded-xl bg-[#FACC15] hover:bg-[#FBE165] text-[#111113] font-black text-sm disabled:opacity-40 cursor-pointer shrink-0"
              >
                {lookupBusy ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  isAr ? 'فحص وتحضير ✝' : 'Check In'
                )}
              </button>
            </form>
          )}
        </div>

        {/* Live Scan Result Card */}
        {lookupBusy && (
          <div className="bg-white/10 border border-white/20 rounded-3xl p-8 text-center space-y-3">
            <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#FACC15]" />
            <p className="text-sm font-bold text-white/80">
              {isAr ? 'جاري التحقق وتسجيل الحضور...' : 'Verifying and checking in...'}
            </p>
          </div>
        )}

        {!lookupBusy && scannedResult && (
          scannedResult.notFound ? (
            <div className="bg-red-950/90 border-2 border-red-500 rounded-3xl p-6 text-center space-y-4">
              <AlertCircle className="w-12 h-12 mx-auto text-red-400" />
              <div className="space-y-1">
                <h2 className="text-xl font-black text-white">
                  {isAr ? `الكود (${scannedResult.code}) غير موجود!` : `Code (${scannedResult.code}) Not Found`}
                </h2>
                <p className="text-xs font-semibold text-red-200">
                  {isAr ? 'تأكد من التذكرة أو رقم الكود وحاول مرة أخرى.' : 'Please verify the code and try again.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setScannedResult(null);
                  setScannerPaused(false);
                }}
                className="w-full py-3.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black text-sm cursor-pointer flex items-center justify-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                <span>{isAr ? 'مسح تذكرة أخرى' : 'Scan Next Ticket'}</span>
              </button>
            </div>
          ) : (
            <div
              className={`rounded-3xl p-6 border-2 space-y-5 ${
                scannedResult.justCheckedIn
                  ? 'bg-emerald-950/90 border-emerald-400'
                  : 'bg-amber-950/90 border-amber-400'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  dir="ltr"
                  className="px-3 py-1 rounded-lg bg-[#FACC15] text-[#111113] font-mono font-black text-base"
                >
                  #{scannedResult.booking?.bookingId}
                </span>

                {scannedResult.justCheckedIn ? (
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 text-white font-black text-sm shadow-sm">
                    <CheckCircle2 className="w-5 h-5" />
                    {isAr ? 'تم تسجيل حضوره ✓' : 'Checked In ✓'}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 text-black font-black text-sm">
                    <UserCheck className="w-5 h-5" />
                    {isAr
                      ? `تم تسجيل حضوره مسبقاً (${formatTime(scannedResult.booking?.checkedInAt, isAr)})`
                      : 'Already Checked In'}
                  </span>
                )}
              </div>

              <div className="space-y-1.5 bg-black/30 rounded-2xl p-4 border border-white/10">
                <h2 className="text-2xl font-black text-white">
                  {scannedResult.booking?.attendee.fullName}
                </h2>
                <p className="text-sm font-bold text-white/80">
                  {scannedResult.booking?.attendee.gender === 'male'
                    ? scannedResult.booking?.attendee.isDeacon
                      ? isAr
                        ? 'ولد · شماس'
                        : 'Male · Deacon'
                      : isAr
                      ? 'ولد'
                      : 'Male'
                    : isAr
                    ? 'بنت'
                    : 'Female'}{' '}
                  · {scannedResult.booking?.attendee.age} {isAr ? 'سنة' : 'yrs'} ·{' '}
                  {scannedResult.booking?.attendee.area}
                </p>
                <p dir="ltr" className="text-sm font-bold text-[#FACC15]">
                  {scannedResult.booking?.attendee.phone}
                </p>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setScannedResult(null);
                    setScannerPaused(false);
                  }}
                  className="flex-1 py-4 px-5 rounded-xl bg-[#FACC15] hover:bg-[#FBE165] text-[#111113] font-black text-base flex items-center justify-center gap-2 cursor-pointer"
                >
                  <QrCode className="w-5 h-5" />
                  <span>{isAr ? 'مسح التذكرة التالية' : 'Scan Next Ticket'}</span>
                </button>

                {scanCfg.allowUndo && scannedResult.booking?.checkedIn && (
                  <button
                    type="button"
                    onClick={() => void handleUndoCheckIn(scannedResult.booking!)}
                    className="px-4 py-4 rounded-xl bg-white/10 hover:bg-red-600/80 text-white font-bold text-xs cursor-pointer"
                  >
                    {isAr ? 'تراجع' : 'Undo'}
                  </button>
                )}
              </div>
            </div>
          )
        )}
      </main>
    </div>
  );
};
