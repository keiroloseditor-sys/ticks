import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  GoogleAuthProvider,
  User,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import jsQR from 'jsqr';
import confetti from 'canvas-confetti';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Camera,
  CameraOff,
  Check,
  CheckCircle2,
  Link2,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  Phone,
  QrCode,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  Undo2,
  Users,
  X,
} from 'lucide-react';
import { auth } from '../firebase';
import { Booking, EventItem, Language } from '../types';
import {
  deleteBookingInDb,
  getBookingByCode,
  listAllBookingsForAdmin,
  setBookingCheckInInDb,
} from '../services/bookingsDb';

const ADMIN_EMAIL = 'keiroloseditor@gmail.com';
const ADMIN_LOGIN_EMAIL = 'admin@raphael2027.com';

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

function formatDateTime(iso?: string, isAr = true): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  try {
    return date.toLocaleString(isAr ? 'ar-EG' : 'en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return date.toISOString().slice(0, 16).replace('T', ' ');
  }
}

function isAuthorizedAdmin(user: User | null): boolean {
  return Boolean(
    user &&
      user.emailVerified &&
      user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );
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

  // Auth state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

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

  const isAdmin = isAuthorizedAdmin(user);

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
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return () => {
      unsub();
      if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    };
  }, []);

  const fetchAllBookings = useCallback(async () => {
    if (!isAuthorizedAdmin(auth.currentUser)) return;
    setLoadingList(true);
    setListError('');
    try {
      const items = await listAllBookingsForAdmin(event, 1000);
      setBookings(items);
    } catch (err) {
      console.error(err);
      setListError(
        isAr
          ? 'تعذر تحميل قائمة المسجلين دلوقتي. تأكد من الاتصال وحاول تاني.'
          : 'Could not load registrations right now. Check connection and retry.'
      );
    } finally {
      setLoadingList(false);
    }
  }, [event, isAr]);

  useEffect(() => {
    if (authReady && isAdmin) {
      void fetchAllBookings();
    }
  }, [authReady, isAdmin, fetchAllBookings]);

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
        // First check cached list for instant response; fall back to Firestore for newly registered guests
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
    if (activeTab === 'scanner' && isAdmin) {
      void startCamera();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [activeTab, isAdmin]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleGoogleSignIn = async () => {
    setAuthError('');
    setAuthLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider);
    } catch (err) {
      console.error('Admin sign-in error:', err);
      setAuthError(
        isAr
          ? 'تعذر تسجيل الدخول بجوجل. تأكد إن النافذة المنبثقة مش محجوبة وحاول تاني.'
          : 'Could not sign in with Google. Please allow popups and try again.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handlePasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!loginPassword) {
      setAuthError(
        isAr ? 'اكتب كلمة المرور أولاً.' : 'Please enter the password.'
      );
      return;
    }

    setAuthLoading(true);
    try {
      await signInWithEmailAndPassword(auth, ADMIN_LOGIN_EMAIL, loginPassword);
      setLoginPassword('');
    } catch (err: unknown) {
      console.error('Admin password sign-in error:', err);
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (code === 'auth/operation-not-allowed') {
        setAuthError(
          isAr
            ? 'الدخول بالباسورد غير مفعّل بعد. فعّل Email/Password من Firebase Console أولاً.'
            : 'Password sign-in is not enabled yet in Firebase Console.'
        );
      } else if (code === 'auth/too-many-requests') {
        setAuthError(
          isAr
            ? 'محاولات دخول كثيرة. انتظر قليلاً وحاول تاني.'
            : 'Too many attempts. Please wait and try again.'
        );
      } else {
        setAuthError(
          isAr
            ? 'كلمة المرور غير صحيحة.'
            : 'Incorrect password.'
        );
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    stopCamera();
    await signOut(auth);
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

  // Summary stats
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
    const percent = total > 0 ? Math.round((checkedIn.length / total) * 100) : 0;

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
      percent,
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

  // --- Auth Gate Screens ---
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#EFECE6] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-[#111113]" />
          <p className="text-sm font-bold text-[#111113]/70">
            {isAr ? 'جاري التحقق...' : 'Checking access...'}
          </p>
        </div>
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="min-h-screen bg-[#EFECE6] flex flex-col items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-white border-2 border-[#111113] rounded-3xl shadow-[6px_6px_0px_#111113] p-6 sm:p-8 text-center space-y-6">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#FACC15] border-2 border-[#111113] shadow-[3px_3px_0px_#111113] flex items-center justify-center">
            {user && !isAdmin ? (
              <ShieldAlert className="w-8 h-8 text-[#111113]" />
            ) : (
              <Users className="w-8 h-8 text-[#111113]" />
            )}
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-black text-[#111113]">
              {isAr ? 'لوحة التحكم · حفلة العيد 2027' : 'Admin Control Panel'}
            </h1>
            <p className="text-sm font-semibold text-[#111113]/70 leading-relaxed">
              {user && !isAdmin
                ? isAr
                  ? `الحساب (${user.email}) مش مصرح له بفتح بيانات المسجلين. سجّل بحساب الأدمن المعتمد.`
                  : `Account (${user.email}) is not authorized for the admin panel.`
                : isAr
                ? 'اكتب كلمة المرور للدخول للوحة التحكم وماسح الـ QR يوم الحفلة، أو سجّل بحساب جوجل المعتمد.'
                : 'Enter the password to open the control panel and QR scanner, or sign in with the authorized Google account.'}
            </p>
          </div>

          {authError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-300 text-red-700 text-xs font-bold flex items-center gap-2 text-start">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          <div className="space-y-4">
            {!user ? (
              <>
                <form onSubmit={handlePasswordSignIn} className="space-y-3 text-start">
                  <div>
                    <label className="block text-xs font-extrabold text-[#111113]/75 mb-1.5">
                      {isAr ? 'كلمة المرور' : 'Password'}
                    </label>
                    <input
                      type="password"
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••"
                      dir="ltr"
                      autoFocus
                      className="w-full px-4 py-3 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]/25 focus:border-[#111113] focus:outline-none text-base font-bold text-center tracking-widest"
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
                    <span>
                      {isAr ? 'دخول للوحة التحكم' : 'Enter Control Panel'}
                    </span>
                  </button>
                </form>

                <div className="flex items-center gap-3 text-[11px] font-bold text-[#111113]/40">
                  <span className="h-px flex-1 bg-[#111113]/15" />
                  <span>{isAr ? 'أو' : 'OR'}</span>
                  <span className="h-px flex-1 bg-[#111113]/15" />
                </div>

                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={authLoading}
                  className="w-full py-3 px-5 rounded-xl bg-[#111113] hover:bg-[#111113]/90 text-white font-black text-sm border-2 border-[#111113] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {authLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4 text-[#FACC15]" />
                  )}
                  <span>
                    {isAr ? 'تسجيل الدخول بحساب جوجل' : 'Sign in with Google'}
                  </span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full py-3.5 px-5 rounded-xl bg-[#111113] text-white font-black text-sm border-2 border-[#111113] hover:bg-[#111113]/90 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>{isAr ? 'تسجيل الخروج' : 'Sign Out'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 px-4 rounded-xl bg-[#F8F7F4] hover:bg-[#EFECE6] text-[#111113] font-bold text-xs border border-[#111113]/20 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {isAr ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
              <span>{isAr ? 'الرجوع لصفحة الحجز' : 'Back to Booking Site'}</span>
            </button>
          </div>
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
                {isAr ? 'لوحة التحكم' : 'Control Panel'}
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
                {copiedLink
                  ? isAr
                    ? 'تم النسخ'
                    : 'Copied'
                  : isAr
                  ? 'نسخ اللينك'
                  : 'Copy Link'}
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
              title={isAr ? 'تسجيل الخروج' : 'Sign out'}
              aria-label={isAr ? 'تسجيل الخروج' : 'Sign out'}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Prominent 2-page switcher right at the top */}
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

            {/* Loading State */}
            {loadingList && bookings.length === 0 ? (
              <div className="bg-white border-2 border-[#111113] rounded-2xl p-12 text-center space-y-3">
                <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#111113]" />
                <p className="text-sm font-bold text-[#111113]/70">
                  {isAr ? 'جاري تحميل بيانات المسجلين...' : 'Loading registrations...'}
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
                                {b.attendee.secondaryPhone && (
                                  <div dir="ltr" className="text-start text-[#111113]/55 mt-0.5">
                                    {b.attendee.secondaryPhone}
                                  </div>
                                )}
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
                              <td className="py-3 px-4">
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
                                    title={b.checkedIn ? 'إلغاء تسجيل الحضور' : 'تسجيل حضور'}
                                  >
                                    {b.checkedIn
                                      ? isAr
                                        ? 'تراجع'
                                        : 'Undo'
                                      : isAr
                                      ? 'حضر'
                                      : 'Check In'}
                                  </button>

                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => setPendingDelete(b)}
                                    className="p-1.5 rounded-lg bg-red-50 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 hover:border-red-600 transition-colors cursor-pointer disabled:opacity-50"
                                    title={isAr ? 'حذف التسجيل' : 'Delete booking'}
                                    aria-label={isAr ? 'حذف التسجيل' : 'Delete booking'}
                                  >
                                    <Trash2 className="w-4 h-4" />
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

                {/* Mobile Cards */}
                <div className="grid grid-cols-1 gap-3 lg:hidden">
                  {filteredBookings.map((b, idx) => {
                    const isBusy = busyCode === b.bookingId;
                    return (
                      <article
                        key={b.bookingId}
                        className={`rounded-2xl border-2 p-4 space-y-3 ${
                          b.checkedIn
                            ? 'bg-emerald-50/70 border-emerald-700 shadow-[3px_3px_0px_#047857]'
                            : 'bg-white border-[#111113] shadow-[3px_3px_0px_#111113]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] font-bold text-[#111113]/45 tabular-nums">
                                #{idx + 1}
                              </span>
                              <h3 className="font-black text-base text-[#111113] truncate">
                                {b.attendee.fullName}
                              </h3>
                            </div>
                            <p className="text-xs font-bold text-[#111113]/65 mt-0.5">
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
                                : 'Female'}{' '}
                              · {b.attendee.age || '—'} {isAr ? 'سنة' : 'yrs'} ·{' '}
                              {b.attendee.statusType === 'graduate'
                                ? isAr
                                  ? 'خريج'
                                  : 'Graduate'
                                : isAr
                                ? 'طالب جامعي'
                                : 'Student'}
                            </p>
                          </div>
                          <span
                            dir="ltr"
                            className="px-2.5 py-1 rounded-lg bg-[#FACC15] border-2 border-[#111113] font-mono font-black text-sm text-[#111113] shrink-0"
                          >
                            {b.bookingId}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 gap-1.5 text-xs font-semibold text-[#111113]/85 pt-2 border-t border-[#111113]/10">
                          <div className="flex items-center gap-2">
                            <Phone className="w-3.5 h-3.5 text-[#111113]/50 shrink-0" />
                            <span dir="ltr">{b.attendee.phone}</span>
                            {b.attendee.secondaryPhone && (
                              <span dir="ltr" className="text-[#111113]/55">
                                / {b.attendee.secondaryPhone}
                              </span>
                            )}
                          </div>
                          <div className="flex items-start gap-2">
                            <MapPin className="w-3.5 h-3.5 text-[#111113]/50 shrink-0 mt-0.5" />
                            <span>
                              <strong>{b.attendee.area || '—'}</strong>
                              {b.attendee.address ? ` — ${b.attendee.address}` : ''}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleToggleCheckIn(b, !b.checkedIn)}
                            className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-black border-2 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                              b.checkedIn
                                ? 'bg-white border-emerald-700 text-emerald-800'
                                : 'bg-emerald-600 border-emerald-800 text-white'
                            }`}
                          >
                            {b.checkedIn ? (
                              <>
                                <Undo2 className="w-3.5 h-3.5" />
                                <span>
                                  {isAr
                                    ? `حضر (${formatTime(b.checkedInAt, true)}) · تراجع`
                                    : `Checked in · Undo`}
                                </span>
                              </>
                            ) : (
                              <>
                                <Check className="w-4 h-4" />
                                <span>{isAr ? 'تسجيل حضور' : 'Check In'}</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setPendingDelete(b)}
                            className="py-2.5 px-3.5 rounded-xl bg-red-50 hover:bg-red-600 text-red-700 hover:text-white border-2 border-red-300 hover:border-red-700 transition-colors cursor-pointer disabled:opacity-50"
                            aria-label={isAr ? 'حذف التسجيل' : 'Delete'}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            )}
          </>
        ) : (
          /* --- Event-Day Live QR Scanner Tab --- */
          <div className="max-w-2xl mx-auto space-y-5">
            {/* Live Attendance Counter */}
            <section className="bg-[#111113] text-white rounded-3xl border-2 border-[#111113] shadow-[5px_5px_0px_#FACC15] p-5 space-y-3">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-extrabold text-[#FACC15]">
                    {isAr ? 'يوم الحفلة · عداد الحضور المباشر' : 'Event Day · Live Attendance'}
                  </p>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-4xl font-black tabular-nums text-white">
                      {stats.checkedInCount}
                    </span>
                    <span className="text-sm font-bold text-white/70">
                      {isAr ? `من إجمالي ${stats.total} مسجل` : `of ${stats.total} registered`}
                    </span>
                  </div>
                </div>
                <div className="text-center px-3.5 py-2 rounded-2xl bg-emerald-500/20 border border-emerald-400/50">
                  <p className="text-2xl font-black tabular-nums text-emerald-300">
                    {stats.percent}%
                  </p>
                  <p className="text-[10px] font-bold text-emerald-200/80">
                    {isAr ? 'نسبة الحضور' : 'Arrived'}
                  </p>
                </div>
              </div>

              <div className="h-2.5 w-full rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full bg-[#FACC15] transition-all duration-500"
                  style={{ width: `${stats.percent}%` }}
                />
              </div>
            </section>

            {/* Camera QR Scanner Card */}
            <section className="bg-white border-2 border-[#111113] rounded-3xl shadow-[5px_5px_0px_#111113] overflow-hidden">
              <div className="px-4 py-3 bg-[#EFECE6] border-b-2 border-[#111113] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Camera className="w-4 h-4 text-[#111113]" />
                  <h2 className="text-sm font-black text-[#111113]">
                    {isAr ? 'كاميرا مسح الـ QR' : 'QR Camera Scanner'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => (cameraActive ? stopCamera() : void startCamera())}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black border border-[#111113] flex items-center gap-1.5 cursor-pointer ${
                    cameraActive ? 'bg-white text-[#111113]' : 'bg-[#FACC15] text-[#111113]'
                  }`}
                >
                  {cameraActive ? (
                    <>
                      <CameraOff className="w-3.5 h-3.5" />
                      <span>{isAr ? 'إيقاف الكاميرا' : 'Stop Camera'}</span>
                    </>
                  ) : (
                    <>
                      <Camera className="w-3.5 h-3.5" />
                      <span>{isAr ? 'تشغيل الكاميرا' : 'Start Camera'}</span>
                    </>
                  )}
                </button>
              </div>

              <div className="relative bg-[#111113] aspect-square max-h-[380px] w-full flex items-center justify-center overflow-hidden">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  autoPlay
                  className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
                />
                <canvas ref={canvasRef} className="hidden" />

                {cameraActive && !scannerPaused && (
                  <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                    <div className="relative w-56 h-56 sm:w-64 sm:h-64">
                      <span className="absolute top-0 start-0 w-9 h-9 border-t-4 border-s-4 border-[#FACC15] rounded-ts-2xl" />
                      <span className="absolute top-0 end-0 w-9 h-9 border-t-4 border-e-4 border-[#FACC15] rounded-te-2xl" />
                      <span className="absolute bottom-0 start-0 w-9 h-9 border-b-4 border-s-4 border-[#FACC15] rounded-bs-2xl" />
                      <span className="absolute bottom-0 end-0 w-9 h-9 border-b-4 border-e-4 border-[#FACC15] rounded-be-2xl" />
                      <div className="w-full h-0.5 bg-[#FACC15]/90 absolute top-1/2 -translate-y-1/2 animate-pulse" />
                    </div>
                  </div>
                )}

                {!cameraActive && (
                  <div className="p-6 text-center text-white/85 space-y-3">
                    <QrCode className="w-12 h-12 mx-auto text-[#FACC15]" />
                    <p className="text-sm font-bold leading-relaxed max-w-xs mx-auto">
                      {cameraError ||
                        (isAr
                          ? 'اضغط "تشغيل الكاميرا" فوق ووجّه الكاميرا على الـ QR بتاع التذكرة.'
                          : 'Tap "Start Camera" above and point it at the ticket QR code.')}
                    </p>
                  </div>
                )}

                {scannerPaused && cameraActive && (
                  <div className="absolute inset-0 bg-[#111113]/65 flex items-center justify-center p-4">
                    <div className="bg-white text-[#111113] rounded-2xl border-2 border-[#111113] px-5 py-3 text-sm font-black">
                      {lookupBusy
                        ? isAr
                          ? 'جاري قراءة بيانات التذكرة...'
                          : 'Reading ticket...'
                        : isAr
                        ? 'تم قراءة الكود — شوف النتيجة تحت'
                        : 'Code scanned — see result below'}
                    </div>
                  </div>
                )}
              </div>

              {/* Manual 4-digit fallback */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleLookupScannedCode(manualCode);
                }}
                className="p-4 bg-[#F8F7F4] border-t-2 border-[#111113] flex items-center gap-2"
              >
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={manualCode}
                  onChange={(e) => setManualCode(toEnglishDigits(e.target.value).replace(/\D/g, '').slice(0, 4))}
                  placeholder={isAr ? 'أو اكتب كود التعريف (4 أرقام)...' : 'Or enter 4-digit code...'}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-white border-2 border-[#111113]/25 focus:border-[#111113] focus:outline-none text-sm font-bold font-mono"
                />
                <button
                  type="submit"
                  disabled={manualCode.length !== 4 || lookupBusy}
                  className="px-4 py-2.5 rounded-xl bg-[#FACC15] hover:bg-[#FBE165] border-2 border-[#111113] font-black text-xs sm:text-sm cursor-pointer disabled:opacity-50"
                >
                  {isAr ? 'بحث' : 'Lookup'}
                </button>
              </form>
            </section>

            {/* Scanned Result Card */}
            {scannedResult && (
              <section
                className={`rounded-3xl border-2 p-5 space-y-4 ${
                  scannedResult.notFound
                    ? 'bg-red-50 border-red-600 shadow-[4px_4px_0px_#B91C1C]'
                    : scannedResult.justCheckedIn
                    ? 'bg-emerald-50 border-emerald-700 shadow-[4px_4px_0px_#047857]'
                    : scannedResult.alreadyCheckedIn
                    ? 'bg-amber-50 border-amber-600 shadow-[4px_4px_0px_#D97706]'
                    : 'bg-white border-[#111113] shadow-[4px_4px_0px_#111113]'
                }`}
              >
                {scannedResult.notFound || !scannedResult.booking ? (
                  <div className="text-center space-y-3">
                    <AlertCircle className="w-10 h-10 text-red-600 mx-auto" />
                    <h3 className="text-lg font-black text-red-900">
                      {isAr
                        ? `مفيش حجز بالكود (${scannedResult.code})`
                        : `No booking found for code (${scannedResult.code})`}
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setScannedResult(null);
                        setManualCode('');
                        setScannerPaused(false);
                      }}
                      className="px-5 py-2.5 rounded-xl bg-[#111113] text-white font-black text-xs cursor-pointer"
                    >
                      {isAr ? 'مسح تذكرة تانية' : 'Scan Another Ticket'}
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <p className="text-[11px] font-extrabold text-[#111113]/55">
                          {isAr ? 'بيانات صاحب التذكرة' : 'Ticket Holder'}
                        </p>
                        <h3 className="text-2xl font-black text-[#111113]">
                          <span className="bg-[#FBE165] px-2 py-0.5 rounded-md">
                            {scannedResult.booking.attendee.fullName}
                          </span>
                        </h3>
                      </div>
                      <span
                        dir="ltr"
                        className="px-3 py-1.5 rounded-xl bg-[#FACC15] border-2 border-[#111113] font-mono font-black text-lg text-[#111113]"
                      >
                        {scannedResult.booking.bookingId}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 text-xs font-bold bg-white/80 rounded-2xl p-3 border border-[#111113]/15">
                      <div>
                        <span className="text-[#111113]/50">{isAr ? 'الموبايل: ' : 'Phone: '}</span>
                        <span dir="ltr">{scannedResult.booking.attendee.phone}</span>
                      </div>
                      <div>
                        <span className="text-[#111113]/50">{isAr ? 'النوع: ' : 'Gender: '}</span>
                        <span>
                          {scannedResult.booking.attendee.gender === 'male'
                            ? scannedResult.booking.attendee.isDeacon
                              ? isAr
                                ? 'ولد · شماس'
                                : 'Male · Deacon'
                              : isAr
                              ? 'ولد'
                              : 'Male'
                            : isAr
                            ? 'بنت'
                            : 'Female'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#111113]/50">{isAr ? 'المنطقة: ' : 'Area: '}</span>
                        <span>{scannedResult.booking.attendee.area || '—'}</span>
                      </div>
                      <div>
                        <span className="text-[#111113]/50">{isAr ? 'الحالة: ' : 'Type: '}</span>
                        <span>
                          {scannedResult.booking.attendee.statusType === 'graduate'
                            ? isAr
                              ? 'خريج'
                              : 'Graduate'
                            : isAr
                            ? 'طالب جامعي'
                            : 'Student'}
                        </span>
                      </div>
                    </div>

                    {scannedResult.justCheckedIn ? (
                      <div className="p-3.5 rounded-xl bg-emerald-600 text-white font-black text-sm flex items-center justify-center gap-2">
                        <CheckCircle2 className="w-5 h-5" />
                        <span>
                          {isAr
                            ? 'تم تسجيل حضوره في الحفلة بنجاح!'
                            : 'Successfully checked in!'}
                        </span>
                      </div>
                    ) : scannedResult.alreadyCheckedIn ? (
                      <div className="p-3.5 rounded-xl bg-amber-500 text-[#111113] font-black text-sm flex items-center justify-center gap-2">
                        <AlertCircle className="w-5 h-5" />
                        <span>
                          {isAr
                            ? `تم تسجيل حضوره بالفعل الساعة ${formatTime(scannedResult.booking.checkedInAt, true)}`
                            : `Already checked in at ${formatTime(scannedResult.booking.checkedInAt, false)}`}
                        </span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={busyCode === scannedResult.booking.bookingId}
                        onClick={() =>
                          void handleToggleCheckIn(scannedResult.booking!, true, true)
                        }
                        className="w-full py-4 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-base border-2 border-emerald-900 shadow-[3px_3px_0px_#064E3B] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                      >
                        {busyCode === scannedResult.booking.bookingId ? (
                          <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-5 h-5" />
                        )}
                        <span>
                          {isAr ? 'تسجيل حضور للحفلة' : 'Confirm Check-In'}
                        </span>
                      </button>
                    )}

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setScannedResult(null);
                          setManualCode('');
                          setScannerPaused(false);
                        }}
                        className="flex-1 py-2.5 px-4 rounded-xl bg-[#111113] text-white font-black text-xs cursor-pointer"
                      >
                        {isAr ? 'مسح تذكرة تانية' : 'Scan Next Ticket'}
                      </button>
                      {scannedResult.booking.checkedIn && (
                        <button
                          type="button"
                          disabled={busyCode === scannedResult.booking.bookingId}
                          onClick={() =>
                            void handleToggleCheckIn(scannedResult.booking!, false, true)
                          }
                          className="py-2.5 px-3.5 rounded-xl bg-white border border-[#111113]/30 text-[#111113] font-bold text-xs cursor-pointer"
                        >
                          {isAr ? 'إلغاء الحضور' : 'Undo'}
                        </button>
                      )}
                    </div>
                  </>
                )}
              </section>
            )}

            {/* Checked-in list today */}
            <section className="bg-white border-2 border-[#111113] rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-[#111113] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>
                    {isAr
                      ? `الناس اللي حضروا (${checkedInList.length})`
                      : `Checked-In Guests (${checkedInList.length})`}
                  </span>
                </h3>
                <button
                  type="button"
                  onClick={() => void fetchAllBookings()}
                  className="text-xs font-bold text-[#111113]/65 hover:text-[#111113] flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
                  <span>{isAr ? 'تحديث' : 'Refresh'}</span>
                </button>
              </div>

              {checkedInList.length === 0 ? (
                <p className="text-xs font-bold text-[#111113]/50 text-center py-4">
                  {isAr ? 'لسه مفيش حد اتسجل حضوره النهاردة.' : 'No guests checked in yet.'}
                </p>
              ) : (
                <ul className="divide-y divide-[#111113]/10">
                  {checkedInList.map((b) => (
                    <li
                      key={b.bookingId}
                      className="py-2.5 flex items-center justify-between gap-3 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-black text-[#111113] truncate">
                          {b.attendee.fullName}
                        </p>
                        <p className="text-[11px] font-bold text-[#111113]/55">
                          {b.attendee.area || '—'} · {formatDateTime(b.checkedInAt, isAr)}
                        </p>
                      </div>
                      <span
                        dir="ltr"
                        className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-900 font-mono font-black text-xs shrink-0"
                      >
                        {b.bookingId}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </main>

      {/* In-App Delete Confirmation Dialog */}
      {pendingDelete && (
        <div
          className="fixed inset-0 z-50 bg-[#111113]/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm bg-white border-2 border-[#111113] rounded-3xl shadow-[6px_6px_0px_#111113] p-6 space-y-5 text-center">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-red-100 border-2 border-red-600 flex items-center justify-center">
              <Trash2 className="w-6 h-6 text-red-700" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg font-black text-[#111113]">
                {isAr ? 'تأكيد حذف التسجيل' : 'Confirm Deletion'}
              </h3>
              <p className="text-sm font-semibold text-[#111113]/75">
                {isAr
                  ? `متأكد إنك عايز تحذف تسجيل "${pendingDelete.attendee.fullName}" كود (${pendingDelete.bookingId}) نهائياً؟`
                  : `Delete "${pendingDelete.attendee.fullName}" (${pendingDelete.bookingId}) permanently?`}
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={busyCode === pendingDelete.bookingId}
                onClick={() => void handleConfirmDelete()}
                className="flex-1 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black text-sm border-2 border-red-900 cursor-pointer disabled:opacity-60"
              >
                {busyCode === pendingDelete.bookingId ? (
                  <Loader2 className="w-4 h-4 animate-spin mx-auto" />
                ) : isAr ? (
                  'نعم، احذف'
                ) : (
                  'Yes, Delete'
                )}
              </button>
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="flex-1 py-3 rounded-xl bg-[#EFECE6] hover:bg-[#E4E0D8] text-[#111113] font-black text-sm border-2 border-[#111113] cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
