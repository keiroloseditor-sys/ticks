import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import jsQR from 'jsqr';
import confetti from 'canvas-confetti';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Link2,
  Loader2,
  Lock,
  LogOut,
  QrCode,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { Booking, EventItem, Language } from '../types';
import {
  deleteBookingInDb,
  getBookingByCode,
  listAllBookingsForAdmin,
  setBookingCheckInInDb,
} from '../services/bookingsDb';

const ADMIN_PASSWORD = '123456';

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

interface AdminPageProps {
  event: EventItem;
  onClose: () => void;
  lang: Language;
}

type AdminTab = 'list' | 'scanner';
type AttendanceFilter = 'all' | 'checked-in' | 'pending';

export const AdminPage: React.FC<AdminPageProps> = ({ event, onClose, lang }) => {
  const isAr = lang === 'ar';

  // Auth state with password 123456
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(() => {
    return sessionStorage.getItem('tazkarti_admin_auth') === 'true';
  });
  const [loginPassword, setLoginPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Dashboard state
  const [activeTab, setActiveTab] = useState<AdminTab>('list');
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<AttendanceFilter>('all');
  const [copiedLink, setCopiedLink] = useState(false);
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<{
    type: 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Booking | null>(null);

  // Scanner state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [scannerPaused, setScannerPaused] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [lookupBusy, setLookupBusy] = useState(false);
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
  const bannerTimerRef = useRef<number | null>(null);

  const showBanner = useCallback(
    (type: 'success' | 'warning' | 'error', text: string) => {
      setActionBanner({ type, text });
      if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = window.setTimeout(() => {
        setActionBanner(null);
      }, 3600);
    },
    []
  );

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    return () => {
      if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    };
  }, []);

  const fetchAllBookings = useCallback(async () => {
    if (!isAdminAuthenticated) return;
    setLoadingList(true);
    setListError('');
    try {
      const items = await listAllBookingsForAdmin(event, 1000);
      setBookings(items);
    } catch (err) {
      console.error(err);
      setListError(
        isAr
          ? 'تعذر تحميل قائمة المسجلين من قاعدة البيانات. تأكد من الاتصال وحاول تاني.'
          : 'Could not load registrations from database. Check connection and retry.'
      );
    } finally {
      setLoadingList(false);
    }
  }, [event, isAr, isAdminAuthenticated]);

  useEffect(() => {
    if (isAdminAuthenticated) {
      void fetchAllBookings();
    }
  }, [isAdminAuthenticated, fetchAllBookings]);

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

  const handleLookupScannedCode = useCallback(
    async (rawCode: string) => {
      const cleaned = toEnglishDigits(rawCode).trim();
      if (!/^[0-9]{4}$/.test(cleaned)) {
        showBanner('warning', isAr ? 'كود التعريف لازم يكون 4 أرقام إنجليزي.' : 'Code must be 4 English digits.');
        return;
      }

      setScannerPaused(true);
      setLookupBusy(true);
      setScannedResult(null);

      try {
        let matched = bookings.find((b) => b.bookingId === cleaned) || null;
        if (!matched) {
          matched = await getBookingByCode(cleaned, event);
          if (matched) {
            setBookings((prev) => {
              if (prev.some((b) => b.bookingId === matched!.bookingId)) return prev;
              return [matched!, ...prev];
            });
          }
        }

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

        setScannedResult({
          booking: matched,
          code: matched.bookingId,
          notFound: false,
          alreadyCheckedIn: Boolean(matched.checkedIn),
          justCheckedIn: false,
        });
      } catch (err) {
        console.error(err);
        showBanner('error', isAr ? 'حصل خطأ أثناء البحث عن الكود.' : 'Error looking up this code.');
        setScannerPaused(false);
      } finally {
        setLookupBusy(false);
      }
    },
    [bookings, event, isAr, showBanner]
  );

  const handleToggleCheckIn = useCallback(
    async (booking: Booking, nextCheckedIn: boolean, fromScanner = false) => {
      setBusyCode(booking.bookingId);
      try {
        await setBookingCheckInInDb(booking.bookingId, nextCheckedIn);
        const nowIso = nextCheckedIn ? new Date().toISOString() : undefined;

        setBookings((prev) =>
          prev.map((item) =>
            item.bookingId === booking.bookingId
              ? { ...item, checkedIn: nextCheckedIn, checkedInAt: nowIso }
              : item
          )
        );

        if (fromScanner) {
          setScannedResult((prev) =>
            prev && prev.booking?.bookingId === booking.bookingId
              ? {
                  ...prev,
                  booking: {
                    ...prev.booking,
                    checkedIn: nextCheckedIn,
                    checkedInAt: nowIso,
                  },
                  alreadyCheckedIn: nextCheckedIn,
                  justCheckedIn: nextCheckedIn,
                }
              : prev
          );
          if (nextCheckedIn) {
            try {
              confetti({
                particleCount: 55,
                spread: 60,
                origin: { y: 0.6 },
                colors: ['#FACC15', '#16A34A', '#111113'],
              });
            } catch {
              // ignore confetti error
            }
          }
        }

        showBanner(
          'success',
          nextCheckedIn
            ? isAr
              ? `تم تسجيل حضور ${booking.attendee.fullName} بنجاح`
              : `${booking.attendee.fullName} checked in`
            : isAr
            ? `تم إلغاء تسجيل حضور ${booking.attendee.fullName}`
            : `Check-in removed for ${booking.attendee.fullName}`
        );
      } catch (err) {
        console.error(err);
        showBanner(
          'error',
          isAr ? 'تعذر تحديث حالة الحضور. حاول تاني.' : 'Could not update check-in status.'
        );
      } finally {
        setBusyCode(null);
      }
    },
    [isAr, showBanner]
  );

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    const target = pendingDelete;
    setBusyCode(target.bookingId);
    try {
      await deleteBookingInDb(target.bookingId);
      setBookings((prev) => prev.filter((b) => b.bookingId !== target.bookingId));
      setPendingDelete(null);
      showBanner(
        'warning',
        isAr
          ? `تم حذف تسجيل ${target.attendee.fullName} (${target.bookingId})`
          : `Deleted booking ${target.bookingId}`
      );
    } catch (err) {
      console.error(err);
      showBanner('error', isAr ? 'تعذر حذف التسجيل. حاول تاني.' : 'Could not delete booking.');
    } finally {
      setBusyCode(null);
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
                  // ignore vibrate error
                }
              }
              void handleLookupScannedCode(extracted);
            }
          }
        }
      }
    }

    rafRef.current = requestAnimationFrame(scanFrame);
  }, [handleLookupScannedCode, scannerPaused]);

  const startCamera = useCallback(async () => {
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        isAr
          ? 'المتصفح ده مش بيدعم فتح الكاميرا مباشرة. استخدم خانة كتابة الكود تحت.'
          : 'This browser does not support camera access. Use the code box below.'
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
    } catch (err) {
      console.error('Camera access error:', err);
      setCameraError(
        isAr
          ? 'تعذر فتح الكاميرا. اسمح للموقع باستخدام الكاميرا من إعدادات المتصفح أو استخدم البحث بالكود تحت.'
          : 'Could not open camera. Please allow camera permission or enter the 4-digit code below.'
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
    if (activeTab === 'scanner' && isAdminAuthenticated) {
      void startCamera();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [activeTab, isAdminAuthenticated, startCamera, stopCamera]);

  const handlePasswordSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const cleaned = loginPassword.trim();
    if (!cleaned) {
      setAuthError(isAr ? 'اكتب كلمة المرور أولاً (123456).' : 'Please enter the password (123456).');
      return;
    }

    setAuthLoading(true);
    setTimeout(() => {
      if (cleaned === ADMIN_PASSWORD) {
        sessionStorage.setItem('tazkarti_admin_auth', 'true');
        setIsAdminAuthenticated(true);
        setLoginPassword('');
      } else {
        setAuthError(isAr ? 'كلمة المرور غير صحيحة. الباسورد هو 123456' : 'Incorrect password. Password is 123456');
      }
      setAuthLoading(false);
    }, 300);
  };

  const handleSignOut = () => {
    stopCamera();
    sessionStorage.removeItem('tazkarti_admin_auth');
    setIsAdminAuthenticated(false);
    setBookings([]);
    setScannedResult(null);
  };

  const handleCopyAdminLink = async () => {
    const basePath = window.location.pathname.replace(/\/admin\/?$/i, '').replace(/\/+$/, '');
    const adminUrl = `${window.location.origin}${basePath}/admin`;
    try {
      await navigator.clipboard.writeText(adminUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
      showBanner('success', isAr ? 'تم نسخ لينك لوحة التحكم' : 'Admin link copied');
    } catch {
      showBanner('warning', adminUrl);
    }
  };

  const stats = useMemo(() => {
    const total = bookings.length;
    const confirmed = bookings.filter((b) => b.status === 'confirmed');
    const checkedIn = bookings.filter((b) => b.checkedIn);
    const pending = confirmed.filter((b) => !b.checkedIn);
    const boys = bookings.filter((b) => b.attendee.gender === 'male').length;
    const girls = bookings.filter((b) => b.attendee.gender === 'female').length;
    const deacons = bookings.filter((b) => b.attendee.isDeacon).length;
    const students = bookings.filter((b) => b.attendee.statusType === 'student').length;
    const graduates = bookings.filter((b) => b.attendee.statusType === 'graduate').length;

    return {
      total,
      confirmedCount: confirmed.length,
      checkedInCount: checkedIn.length,
      pendingCount: pending.length,
      boys,
      girls,
      deacons,
      students,
      graduates,
    };
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    const raw = toEnglishDigits(searchQuery).trim().toLowerCase();
    return bookings.filter((b) => {
      if (filterMode === 'checked-in' && !b.checkedIn) return false;
      if (filterMode === 'pending' && b.checkedIn) return false;
      if (!raw) return true;
      return (
        b.bookingId.includes(raw) ||
        b.attendee.fullName.toLowerCase().includes(raw) ||
        b.attendee.phone.toLowerCase().includes(raw) ||
        (b.attendee.secondaryPhone || '').toLowerCase().includes(raw) ||
        (b.attendee.area || '').toLowerCase().includes(raw)
      );
    });
  }, [bookings, filterMode, searchQuery]);

  const checkedInList = useMemo(() => {
    return bookings
      .filter((b) => b.checkedIn)
      .sort((a, b) => {
        const ta = a.checkedInAt ? new Date(a.checkedInAt).getTime() : 0;
        const tb = b.checkedInAt ? new Date(b.checkedInAt).getTime() : 0;
        return tb - ta;
      });
  }, [bookings]);

  // Auth Gate Screen
  if (!isAdminAuthenticated) {
    return (
      <div className="min-h-screen bg-[#EFECE6] flex flex-col items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-white border-2 border-[#111113] rounded-3xl shadow-[6px_6px_0px_#111113] p-6 sm:p-8 text-center space-y-6">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#FACC15] border-2 border-[#111113] shadow-[3px_3px_0px_#111113] flex items-center justify-center">
            <Lock className="w-8 h-8 text-[#111113]" />
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-black text-[#111113]">
              {isAr ? 'لوحة التحكم · حفلة العيد 2027' : 'Admin Control Panel'}
            </h1>
            <p className="text-sm font-semibold text-[#111113]/70 leading-relaxed">
              {isAr
                ? 'اكتب كلمة المرور (123456) للدخول إلى لوحة التحكم وماسح الـ QR الخاص بالحضور.'
                : 'Enter password (123456) to access the control panel and QR attendance scanner.'}
            </p>
          </div>

          {authError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-300 text-red-700 text-xs font-bold flex items-center gap-2 text-start">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handlePasswordSignIn} className="space-y-4 text-start">
            <div>
              <label className="block text-xs font-extrabold text-[#111113]/75 mb-1.5">
                {isAr ? 'كلمة المرور (الباسورد)' : 'Password'}
              </label>
              <input
                type="password"
                autoComplete="current-password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="123456"
                dir="ltr"
                autoFocus
                className="w-full px-4 py-3.5 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]/25 focus:border-[#111113] focus:outline-none text-lg font-black text-center tracking-widest text-[#111113]"
              />
            </div>

            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-3.5 px-5 rounded-xl bg-[#FACC15] hover:bg-[#FBE165] text-[#111113] font-black text-sm border-2 border-[#111113] shadow-[3px_3px_0px_#111113] active:translate-x-[1px] active:translate-y-[1px] active:shadow-[2px_2px_0px_#111113] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {authLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Lock className="w-4 h-4" />
              )}
              <span>{isAr ? 'دخول لوحة التحكم' : 'Enter Control Panel'}</span>
            </button>
          </form>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 px-4 rounded-xl bg-[#F8F7F4] hover:bg-[#EFECE6] text-[#111113] font-bold text-xs border border-[#111113]/20 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {isAr ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
            <span>{isAr ? 'الرجوع للموقع' : 'Back to Website'}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#111113] flex flex-col">
      {/* Sticky Top Control Bar */}
      <header className="sticky top-0 z-40 bg-[#111113] text-white border-b-2 border-[#FACC15]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#FACC15] text-[#111113] flex items-center justify-center font-black shrink-0">
              ✝
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-black leading-tight truncate">
                {isAr ? 'لوحة التحكم (قاعدة بيانات خارجية)' : 'Control Panel (External Cloud SQL)'}
              </h1>
              <p className="text-[11px] sm:text-xs font-semibold text-white/70 truncate">
                {isAr
                  ? 'حفلة العيد 2027 · كنيسة الملاك روفائيل'
                  : 'Feast Celebration 2027 · Archangel Raphael Church'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyAdminLink}
              className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              title={isAr ? 'نسخ لينك لوحة التحكم' : 'Copy admin link'}
            >
              {copiedLink ? (
                <Check className="w-3.5 h-3.5 text-[#FACC15]" />
              ) : (
                <Link2 className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">
                {copiedLink ? (isAr ? 'تم النسخ' : 'Copied') : (isAr ? 'نسخ اللينك' : 'Copy Link')}
              </span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {isAr ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{isAr ? 'الموقع' : 'Site'}</span>
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              className="p-2 rounded-lg bg-white/10 hover:bg-red-500/80 text-white transition-colors cursor-pointer"
              title={isAr ? 'قفل لوحة التحكم' : 'Lock Control Panel'}
              aria-label={isAr ? 'قفل لوحة التحكم' : 'Lock Control Panel'}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tab switcher */}
        <div className="bg-[#1B1B1F] border-t border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 grid grid-cols-2 gap-2 sm:flex sm:items-center sm:gap-3">
            <button
              type="button"
              onClick={() => setActiveTab('list')}
              className={`px-4 py-2.5 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'list'
                  ? 'bg-[#FACC15] text-[#111113] shadow-[0_2px_0_#CA8A04]'
                  : 'bg-white/5 text-white/80 hover:bg-white/10'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" />
              <span className="truncate">{isAr ? 'قائمة المسجلين' : 'Registrations'}</span>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[11px] font-black tabular-nums ${
                  activeTab === 'list' ? 'bg-[#111113] text-[#FACC15]' : 'bg-white/15 text-white'
                }`}
              >
                {stats.total}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('scanner');
                setScannedResult(null);
              }}
              className={`px-4 py-2.5 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'scanner'
                  ? 'bg-emerald-500 text-white shadow-[0_2px_0_#15803D]'
                  : 'bg-white/5 text-white/80 hover:bg-white/10'
              }`}
            >
              <QrCode className="w-4 h-4 shrink-0" />
              <span className="truncate">
                {isAr ? 'ماسح QR · يوم الحفلة' : 'Event-Day QR Scanner'}
              </span>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[11px] font-black tabular-nums ${
                  activeTab === 'scanner' ? 'bg-white text-emerald-700' : 'bg-emerald-500/25 text-emerald-300'
                }`}
              >
                {stats.checkedInCount}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Inline Feedback Banner */}
      {actionBanner && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-4">
          <div
            className={`px-4 py-3 rounded-xl border-2 font-bold text-xs sm:text-sm flex items-center justify-between gap-3 ${
              actionBanner.type === 'success'
                ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                : actionBanner.type === 'warning'
                ? 'bg-amber-50 border-amber-500 text-amber-900'
                : 'bg-red-50 border-red-500 text-red-900'
            }`}
          >
            <div className="flex items-center gap-2">
              {actionBanner.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{actionBanner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionBanner(null)}
              className="p-1 rounded hover:bg-black/5 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {activeTab === 'list' ? (
          <>
            {/* KPI Count Cards */}
            <section className="grid grid-cols-3 gap-3 sm:gap-4">
              <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-[4px_4px_0px_#111113] p-4">
                <p className="text-[11px] sm:text-xs font-extrabold text-[#111113]/60">
                  {isAr ? 'إجمالي المسجلين' : 'Total Registered'}
                </p>
                <p className="text-2xl sm:text-4xl font-black tabular-nums mt-1 text-[#111113]">
                  {stats.total}
                </p>
              </div>

              <div className="bg-emerald-50 border-2 border-emerald-700 rounded-2xl shadow-[4px_4px_0px_#047857] p-4">
                <p className="text-[11px] sm:text-xs font-extrabold text-emerald-900/75">
                  {isAr ? 'حضروا الحفلة' : 'Checked In'}
                </p>
                <p className="text-2xl sm:text-4xl font-black tabular-nums mt-1 text-emerald-800">
                  {stats.checkedInCount}
                </p>
              </div>

              <div className="bg-[#FFFBEB] border-2 border-[#111113] rounded-2xl shadow-[4px_4px_0px_#111113] p-4">
                <p className="text-[11px] sm:text-xs font-extrabold text-[#111113]/60">
                  {isAr ? 'لسه ما حضروش' : 'Not Yet Arrived'}
                </p>
                <p className="text-2xl sm:text-4xl font-black tabular-nums mt-1 text-[#111113]">
                  {stats.pendingCount}
                </p>
              </div>
            </section>

            {/* Quick Breakdown Line */}
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#111113]/80">
              <span className="px-3 py-1.5 rounded-lg bg-white border border-[#111113]/20">
                {isAr ? `أولاد: ${stats.boys}` : `Boys: ${stats.boys}`}
              </span>
              <span className="px-3 py-1.5 rounded-lg bg-white border border-[#111113]/20">
                {isAr ? `بنات: ${stats.girls}` : `Girls: ${stats.girls}`}
              </span>
              <span className="px-3 py-1.5 rounded-lg bg-white border border-[#111113]/20">
                {isAr ? `شمامسة: ${stats.deacons}` : `Deacons: ${stats.deacons}`}
              </span>
              <span className="px-3 py-1.5 rounded-lg bg-white border border-[#111113]/20">
                {isAr ? `طلبة: ${stats.students}` : `Students: ${stats.students}`}
              </span>
              <span className="px-3 py-1.5 rounded-lg bg-white border border-[#111113]/20">
                {isAr ? `خريجين: ${stats.graduates}` : `Graduates: ${stats.graduates}`}
              </span>
            </div>

            {/* Search & Filter Toolbar */}
            <section className="bg-white border-2 border-[#111113] rounded-2xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#111113]/45 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    isAr
                      ? 'ابحث بالاسم، الموبايل، المنطقة، أو الكود (4 أرقام)...'
                      : 'Search by name, phone, area, or 4-digit code...'
                  }
                  className="w-full ps-10 pe-4 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#111113]/20 focus:border-[#111113] focus:outline-none text-sm font-semibold"
                />
              </div>

              <div className="flex items-center gap-2">
                <div className="flex rounded-xl bg-[#F8F7F4] p-1 border border-[#111113]/15">
                  {(
                    [
                      { id: 'all', labelAr: 'الكل', labelEn: 'All' },
                      { id: 'checked-in', labelAr: 'حضروا', labelEn: 'Arrived' },
                      { id: 'pending', labelAr: 'لسه', labelEn: 'Pending' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFilterMode(f.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-black transition-colors cursor-pointer ${
                        filterMode === f.id
                          ? 'bg-[#111113] text-[#FACC15]'
                          : 'text-[#111113]/70 hover:text-[#111113]'
                      }`}
                    >
                      {isAr ? f.labelAr : f.labelEn}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => void fetchAllBookings()}
                  disabled={loadingList}
                  className="p-2.5 rounded-xl bg-[#FACC15] hover:bg-[#FBE165] border-2 border-[#111113] transition-colors cursor-pointer disabled:opacity-50"
                  title={isAr ? 'تحديث القائمة' : 'Refresh'}
                  aria-label={isAr ? 'تحديث القائمة' : 'Refresh'}
                >
                  <RefreshCw className={`w-4 h-4 ${loadingList ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </section>

            {/* List Error */}
            {listError && (
              <div className="p-4 rounded-xl bg-red-50 border-2 border-red-400 text-red-800 text-sm font-bold flex items-center gap-2">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <span>{listError}</span>
              </div>
            )}

            {/* Loading or Empty State */}
            {loadingList && bookings.length === 0 ? (
              <div className="bg-white border-2 border-[#111113] rounded-2xl p-12 text-center space-y-3">
                <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#111113]" />
                <p className="text-sm font-bold text-[#111113]/70">
                  {isAr ? 'جاري تحميل بيانات المسجلين من قاعدة البيانات...' : 'Loading registrations from database...'}
                </p>
              </div>
            ) : filteredBookings.length === 0 ? (
              <div className="bg-white border-2 border-[#111113] rounded-2xl p-12 text-center space-y-2">
                <Users className="w-10 h-10 mx-auto text-[#111113]/30" />
                <p className="text-base font-black text-[#111113]">
                  {bookings.length === 0
                    ? isAr
                      ? 'لسه مفيش حد سجل لحد دلوقتي'
                      : 'No registrations yet'
                    : isAr
                    ? 'مفيش نتائج مطابقة للبحث'
                    : 'No matching registrations'}
                </p>
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden lg:block bg-white border-2 border-[#111113] rounded-2xl shadow-[4px_4px_0px_#111113] overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-start border-collapse">
                      <thead>
                        <tr className="bg-[#111113] text-[#FACC15] text-xs font-black">
                          <th className="py-3 px-4 text-start">#</th>
                          <th className="py-3 px-4 text-start">{isAr ? 'الكود' : 'Code'}</th>
                          <th className="py-3 px-4 text-start">{isAr ? 'الاسم بالكامل' : 'Full Name'}</th>
                          <th className="py-3 px-4 text-start">{isAr ? 'الموبايل' : 'Phone'}</th>
                          <th className="py-3 px-4 text-start">{isAr ? 'النوع / شماس' : 'Gender'}</th>
                          <th className="py-3 px-4 text-start">{isAr ? 'السن' : 'Age'}</th>
                          <th className="py-3 px-4 text-start">{isAr ? 'المنطقة والعنوان' : 'Area & Address'}</th>
                          <th className="py-3 px-4 text-start">{isAr ? 'الحالة' : 'Type'}</th>
                          <th className="py-3 px-4 text-start">{isAr ? 'الحضور' : 'Check-in'}</th>
                          <th className="py-3 px-4 text-center">{isAr ? 'إجراءات' : 'Actions'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#111113]/10 text-sm">
                        {filteredBookings.map((b, idx) => {
                          const isBusy = busyCode === b.bookingId;
                          return (
                            <tr
                              key={b.bookingId}
                              className={`${
                                b.checkedIn ? 'bg-emerald-50/50' : 'hover:bg-[#F8F7F4]'
                              } transition-colors`}
                            >
                              <td className="py-3 px-4 text-xs font-bold text-[#111113]/45 tabular-nums">
                                {idx + 1}
                              </td>
                              <td className="py-3 px-4">
                                <span
                                  dir="ltr"
                                  className="inline-block px-2.5 py-1 rounded-lg bg-[#FACC15] border border-[#111113] font-mono font-black text-xs text-[#111113]"
                                >
                                  {b.bookingId}
                                </span>
                              </td>
                              <td className="py-3 px-4 font-black text-[#111113]">
                                {b.attendee.fullName}
                                {b.status === 'cancelled' && (
                                  <span className="ms-2 px-1.5 py-0.5 rounded bg-red-100 text-red-700 text-[10px] font-black">
                                    {isAr ? 'ملغي' : 'Cancelled'}
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4 font-semibold text-xs tabular-nums">
                                <div dir="ltr" className="text-start">
                                  {b.attendee.phone}
                                </div>
                              </td>
                              <td className="py-3 px-4 text-xs font-bold">
                                {b.attendee.gender === 'male'
                                  ? b.attendee.isDeacon
                                    ? isAr
                                      ? 'ولد · شماس'
                                      : 'Male · Deacon'
                                    : isAr
                                    ? 'ولد'
                                    : 'Male'
                                  : isAr
                                  ? 'بنت'
                                  : 'Female'}
                              </td>
                              <td className="py-3 px-4 text-xs font-bold tabular-nums">
                                {b.attendee.age || '—'}
                              </td>
                              <td className="py-3 px-4 text-xs max-w-[240px]">
                                <div className="font-extrabold text-[#111113]">
                                  {b.attendee.area || '—'}
                                </div>
                                <div className="text-[#111113]/65 truncate" title={b.attendee.address}>
                                  {b.attendee.address || '—'}
                                </div>
                              </td>
                              <td className="py-3 px-4 text-xs font-bold">
                                {b.attendee.statusType === 'graduate'
                                  ? isAr
                                    ? 'خريج'
                                    : 'Graduate'
                                  : isAr
                                  ? 'طالب جامعي'
                                  : 'Student'}
                              </td>
                              <td className="py-3 px-4">
                                {b.checkedIn ? (
                                  <div className="space-y-0.5">
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[11px] font-black">
                                      <Check className="w-3 h-3" />
                                      {isAr ? 'حضر' : 'Checked In'}
                                    </span>
                                    <p className="text-[10px] font-bold text-emerald-800/75">
                                      {formatTime(b.checkedInAt, isAr)}
                                    </p>
                                  </div>
                                ) : (
                                  <span className="inline-block px-2 py-0.5 rounded-md bg-[#EFECE6] text-[#111113]/65 text-[11px] font-bold">
                                    {isAr ? 'لسه' : 'Pending'}
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-center">
                                <div className="flex items-center justify-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleToggleCheckIn(b, !b.checkedIn)}
                                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black border transition-colors cursor-pointer disabled:opacity-50 ${
                                      b.checkedIn
                                        ? 'bg-white border-emerald-600 text-emerald-800 hover:bg-emerald-50'
                                        : 'bg-emerald-600 border-emerald-700 text-white hover:bg-emerald-700'
                                    }`}
                                  >
                                    {b.checkedIn ? (isAr ? 'تراجع' : 'Undo') : (isAr ? 'حضر' : 'Check In')}
                                  </button>

                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => setPendingDelete(b)}
                                    className="p-1.5 rounded-lg bg-red-50 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 hover:border-red-600 transition-colors cursor-pointer disabled:opacity-50"
                                    title={isAr ? 'حذف' : 'Delete'}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Mobile Card List */}
                <div className="lg:hidden space-y-3">
                  {filteredBookings.map((b) => {
                    const isBusy = busyCode === b.bookingId;
                    return (
                      <div
                        key={b.bookingId}
                        className={`bg-white border-2 border-[#111113] rounded-2xl p-4 shadow-[3px_3px_0px_#111113] space-y-3 ${
                          b.checkedIn ? 'border-emerald-600 bg-emerald-50/30' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            dir="ltr"
                            className="px-2.5 py-1 rounded-lg bg-[#FACC15] border border-[#111113] font-mono font-black text-xs text-[#111113]"
                          >
                            {b.bookingId}
                          </span>
                          {b.checkedIn ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[11px] font-black">
                              <Check className="w-3 h-3" />
                              {isAr ? 'حضر' : 'Checked In'}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md bg-[#EFECE6] text-[#111113]/65 text-[11px] font-bold">
                              {isAr ? 'لسه' : 'Pending'}
                            </span>
                          )}
                        </div>

                        <div>
                          <h3 className="font-black text-base text-[#111113]">{b.attendee.fullName}</h3>
                          <p className="text-xs font-bold text-[#111113]/70">
                            {b.attendee.gender === 'male' ? (b.attendee.isDeacon ? (isAr ? 'ولد · شماس' : 'Male · Deacon') : (isAr ? 'ولد' : 'Male')) : (isAr ? 'بنت' : 'Female')} · {b.attendee.age} {isAr ? 'سنة' : 'yrs'} · {b.attendee.area}
                          </p>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-[#111113]/10 gap-2">
                          <a
                            href={`tel:${b.attendee.phone}`}
                            dir="ltr"
                            className="text-xs font-bold text-blue-700 underline"
                          >
                            {b.attendee.phone}
                          </a>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleToggleCheckIn(b, !b.checkedIn)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-black border transition-colors cursor-pointer disabled:opacity-50 ${
                                b.checkedIn
                                  ? 'bg-white border-emerald-600 text-emerald-800'
                                  : 'bg-emerald-600 border-emerald-700 text-white'
                              }`}
                            >
                              {b.checkedIn ? (isAr ? 'تراجع' : 'Undo') : (isAr ? 'حضر' : 'Check In')}
                            </button>

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setPendingDelete(b)}
                              className="p-1.5 rounded-lg bg-red-50 text-red-600 border border-red-200"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </>
        ) : (
          /* Scanner Tab */
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border-2 border-[#111113] rounded-3xl p-6 shadow-[6px_6px_0px_#111113] space-y-4 text-center">
              <h2 className="text-xl font-black text-[#111113]">
                {isAr ? 'ماسح الـ QR السريع' : 'Fast QR Scanner'}
              </h2>
              <p className="text-xs font-semibold text-[#111113]/70">
                {isAr
                  ? 'وجّه كاميرا الهاتف نحو كود QR الموجود في تذكرة الحاضر لتسجيل حضوره فوراً.'
                  : 'Point camera at attendee QR ticket to check them in instantly.'}
              </p>

              {cameraError ? (
                <div className="p-4 rounded-xl bg-amber-50 border-2 border-amber-400 text-amber-900 text-xs font-bold">
                  {cameraError}
                </div>
              ) : null}

              <div className="relative aspect-video w-full max-w-md mx-auto rounded-2xl overflow-hidden bg-black border-2 border-[#111113]">
                <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
                <canvas ref={canvasRef} className="hidden" />

                {!cameraActive && (
                  <div className="absolute inset-0 flex items-center justify-center bg-[#111113]/80 text-white p-4">
                    <button
                      type="button"
                      onClick={() => void startCamera()}
                      className="px-5 py-3 rounded-xl bg-[#FACC15] text-[#111113] font-black text-sm border-2 border-[#111113]"
                    >
                      {isAr ? 'تشغيل الكاميرا' : 'Start Camera'}
                    </button>
                  </div>
                )}
              </div>

              {/* Manual Code Lookup */}
              <div className="pt-4 border-t border-[#111113]/10 space-y-3 text-start">
                <label className="block text-xs font-black text-[#111113]">
                  {isAr ? 'أو اكتب كود التذكرة (4 أرقام):' : 'Or enter 4-digit code manually:'}
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={4}
                    value={manualCode}
                    onChange={(e) => setManualCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="1234"
                    dir="ltr"
                    className="w-32 px-4 py-2.5 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]/25 focus:border-[#111113] focus:outline-none text-base font-black text-center tracking-widest"
                  />
                  <button
                    type="button"
                    disabled={manualCode.length !== 4 || lookupBusy}
                    onClick={() => {
                      const code = manualCode;
                      setManualCode('');
                      void handleLookupScannedCode(code);
                    }}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-[#111113] text-[#FACC15] font-black text-xs border-2 border-[#111113] disabled:opacity-50 cursor-pointer"
                  >
                    {lookupBusy ? (
                      <Loader2 className="w-4 h-4 animate-spin mx-auto" />
                    ) : (
                      isAr ? 'بحث عن الكود' : 'Lookup Code'
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Scan Result Card */}
            <div className="bg-white border-2 border-[#111113] rounded-3xl p-6 shadow-[6px_6px_0px_#111113] flex flex-col justify-between">
              <div>
                <h3 className="text-lg font-black text-[#111113] mb-4">
                  {isAr ? 'نتيجة الفحص والحضور' : 'Scan & Check-in Result'}
                </h3>

                {!scannedResult ? (
                  <div className="py-16 text-center space-y-3 text-[#111113]/50">
                    <QrCode className="w-16 h-16 mx-auto stroke-[1.5]" />
                    <p className="text-sm font-bold">
                      {isAr ? 'في انتظار مسح كود QR أو إدخاله...' : 'Waiting for QR scan or code entry...'}
                    </p>
                  </div>
                ) : scannedResult.notFound ? (
                  <div className="p-6 rounded-2xl bg-red-50 border-2 border-red-500 text-red-900 space-y-3 text-center">
                    <AlertCircle className="w-10 h-10 mx-auto text-red-600" />
                    <h4 className="text-base font-black">
                      {isAr ? `الكود (${scannedResult.code}) غير مسجل!` : `Code (${scannedResult.code}) not found!`}
                    </h4>
                    <p className="text-xs font-semibold">
                      {isAr
                        ? 'تأكد من صحة التذكرة أو أن الكود ينتمي لهذه الحفلة.'
                        : 'Verify ticket validity.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => setScannerPaused(false)}
                      className="px-4 py-2 rounded-xl bg-red-600 text-white font-bold text-xs cursor-pointer"
                    >
                      {isAr ? 'مسح تذكرة أخرى' : 'Scan Another'}
                    </button>
                  </div>
                ) : (
                  <div
                    className={`p-6 rounded-2xl border-2 space-y-4 ${
                      scannedResult.booking?.checkedIn
                        ? 'bg-emerald-50 border-emerald-600 text-emerald-950'
                        : 'bg-amber-50 border-amber-500 text-amber-950'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        dir="ltr"
                        className="px-3 py-1 rounded-lg bg-[#111113] text-[#FACC15] font-mono font-black text-sm"
                      >
                        {scannedResult.booking?.bookingId}
                      </span>
                      {scannedResult.booking?.checkedIn ? (
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-black text-xs">
                          {isAr ? '✓ تم حضور هذا الشخص بالفعل' : 'Already Checked In'}
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-lg bg-amber-500 text-white font-black text-xs">
                          {isAr ? 'لم يسجل حضور بعد' : 'Not Checked In Yet'}
                        </span>
                      )}
                    </div>

                    <div className="space-y-1">
                      <h4 className="text-xl font-black">
                        {scannedResult.booking?.attendee.fullName}
                      </h4>
                      <p className="text-xs font-bold opacity-80">
                        {scannedResult.booking?.attendee.gender === 'male'
                          ? scannedResult.booking?.attendee.isDeacon
                            ? (isAr ? 'ولد · شماس' : 'Male · Deacon')
                            : (isAr ? 'ولد' : 'Male')
                          : (isAr ? 'بنت' : 'Female')} · {scannedResult.booking?.attendee.age} {isAr ? 'سنة' : 'yrs'} · {scannedResult.booking?.attendee.area}
                      </p>
                      <p dir="ltr" className="text-xs font-bold">
                        {scannedResult.booking?.attendee.phone}
                      </p>
                    </div>

                    <div className="pt-2 flex gap-3">
                      {scannedResult.booking && !scannedResult.booking.checkedIn ? (
                        <button
                          type="button"
                          onClick={() => {
                            void handleToggleCheckIn(scannedResult.booking!, true, true);
                          }}
                          className="flex-1 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm border-2 border-emerald-800 shadow-[3px_3px_0px_#064E3B] cursor-pointer"
                        >
                          {isAr ? 'تأكيد تسجيل الحضور ✝' : 'Confirm Check-In ✝'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (scannedResult.booking) {
                              void handleToggleCheckIn(scannedResult.booking, false, true);
                            }
                          }}
                          className="flex-1 py-3 px-4 rounded-xl bg-white hover:bg-amber-100 text-amber-900 font-black text-sm border-2 border-amber-600 cursor-pointer"
                        >
                          {isAr ? 'إلغاء الحضور (تراجع)' : 'Undo Check-In'}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setScannedResult(null);
                          setScannerPaused(false);
                        }}
                        className="py-3 px-4 rounded-xl bg-[#111113] text-white font-bold text-xs cursor-pointer"
                      >
                        {isAr ? 'التالي' : 'Next'}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {scannedResult && (
                <div className="pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setScannedResult(null);
                      setScannerPaused(false);
                    }}
                    className="w-full py-2.5 rounded-xl bg-[#F8F7F4] hover:bg-[#EFECE6] text-[#111113] font-bold text-xs border border-[#111113]/20 cursor-pointer"
                  >
                    {isAr ? 'مسح تذكرة جديدة' : 'Scan Next Ticket'}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Delete Confirmation Modal */}
      {pendingDelete && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border-2 border-[#111113] rounded-3xl p-6 max-w-md w-full shadow-[8px_8px_0px_#111113] space-y-4">
            <h3 className="text-lg font-black text-[#111113]">
              {isAr ? 'تأكيد حذف الحجز' : 'Confirm Delete Booking'}
            </h3>
            <p className="text-sm font-semibold text-[#111113]/75">
              {isAr
                ? `متأكد من حذف حجز باسم (${pendingDelete.attendee.fullName}) بالكود (${pendingDelete.bookingId})؟ الإجراء لا يمكن التراجع عنه.`
                : `Are you sure you want to delete booking ${pendingDelete.bookingId} for ${pendingDelete.attendee.fullName}?`}
            </p>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="flex-1 py-3 rounded-xl bg-[#F8F7F4] hover:bg-[#EFECE6] text-[#111113] font-black text-xs border border-[#111113]/20 cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                className="flex-1 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black text-xs border-2 border-red-800 shadow-[3px_3px_0px_#991B1B] cursor-pointer"
              >
                {isAr ? 'نعم، حذف نهائي' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
