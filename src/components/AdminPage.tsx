import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Edit3,
  ExternalLink,
  FileDown,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Link2,
  Loader2,
  Lock,
  LogOut,
  QrCode,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  Users,
  UserX,
  X,
} from 'lucide-react';
import { Booking, EventItem, Language } from '../types';
import { SiteConfig } from '../types/siteConfig';
import { DEFAULT_SITE_CONFIG } from '../data/defaultSiteConfig';
import {
  deleteBookingInDb,
  fetchAllBookingsForExport,
  listAllBookingsForAdmin,
  setBookingCheckInInDb,
  subscribeToAllBookingsForAdmin,
  updateBookingInDb,
} from '../services/bookingsDb';
import {
  exportBookingsToExcel,
  exportBookingsToPdf,
  formatBookedAtDisplay,
  sortBookingsByLatest,
} from '../utils/exportBookings';
import { getChristmasPhotosCount } from '../services/christmasPhotosDb';
import { ChristmasPhotosManager } from './ChristmasPhotosManager';

function toEnglishDigits(input: string): string {
  return input
    .replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (c) => String(c.charCodeAt(0) - 0x06f0));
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
  siteConfig?: SiteConfig;
}

type AdminTab = 'list' | 'event-day' | 'christmas-photos';

export const AdminPage: React.FC<AdminPageProps> = ({
  event,
  onClose,
  lang,
  siteConfig = DEFAULT_SITE_CONFIG,
}) => {
  const isAr = lang === 'ar';
  const adminCfg = siteConfig.adminControl;
  const activePassword = siteConfig.security.adminPassword || '123456';
  const areaList = siteConfig.form.areas.length > 0 ? siteConfig.form.areas : DEFAULT_SITE_CONFIG.form.areas;

  // Auth state (persisted in localStorage & sessionStorage so /scanner new tab stays signed in)
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(() => {
    return (
      localStorage.getItem('tazkarti_admin_auth') === 'true' ||
      sessionStorage.getItem('tazkarti_admin_auth') === 'true'
    );
  });
  const [loginPassword, setLoginPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Dashboard tabs
  const [activeTab, setActiveTab] = useState<AdminTab>(() =>
    adminCfg.showListTab ? 'list' : 'event-day'
  );
  useEffect(() => {
    if (activeTab === 'list' && !adminCfg.showListTab && adminCfg.showEventDayTab) {
      setActiveTab('event-day');
    } else if (activeTab === 'event-day' && !adminCfg.showEventDayTab && adminCfg.showListTab) {
      setActiveTab('list');
    }
  }, [activeTab, adminCfg.showListTab, adminCfg.showEventDayTab]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState('');
  const [christmasPhotosCount, setChristmasPhotosCount] = useState<number>(0);

  // Separate search queries for Registrations tab and Event Day tab
  const [listSearchQuery, setListSearchQuery] = useState('');
  const [eventDaySearchQuery, setEventDaySearchQuery] = useState('');
  const [eventDaySubmittedQuery, setEventDaySubmittedQuery] = useState('');

  const [copiedLink, setCopiedLink] = useState(false);
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<{
    type: 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);

  // Deletion & Editing state
  const [pendingDelete, setPendingDelete] = useState<Booking | null>(null);
  const [editingBooking, setEditingBooking] = useState<Booking | null>(null);
  const [editForm, setEditForm] = useState({
    fullName: '',
    phone: '',
    secondaryPhone: '',
    gender: 'male' as 'male' | 'female',
    isDeacon: false,
    area: areaList[0].value,
    address: '',
    age: '20',
    statusType: 'student' as 'student' | 'graduate',
  });
  const [editBusy, setEditBusy] = useState(false);
  const [exportingType, setExportingType] = useState<'pdf' | 'excel' | null>(null);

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

  // Real-time listener so any scan on the dedicated /scanner page immediately appears here
  useEffect(() => {
    if (!isAdminAuthenticated) return;
    setLoadingList(true);
    setListError('');

    const unsubscribe = subscribeToAllBookingsForAdmin(
      event,
      (items) => {
        setBookings(items);
        setLoadingList(false);
        setListError('');
      },
      (err) => {
        console.error(err);
        setListError(
          isAr
            ? 'تعذر تحميل قائمة المسجلين من قاعدة البيانات. تأكد من الاتصال وحاول تاني.'
            : 'Could not load registrations from database. Check connection and retry.'
        );
        setLoadingList(false);
      },
      1000
    );

    return () => {
      unsubscribe();
    };
  }, [isAdminAuthenticated, event, isAr]);

  useEffect(() => {
    if (!isAdminAuthenticated) return;
    void getChristmasPhotosCount().then(setChristmasPhotosCount);
  }, [isAdminAuthenticated]);

  const handleToggleCheckIn = useCallback(
    async (booking: Booking, nextCheckedIn: boolean) => {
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

  const handleOpenEdit = (booking: Booking) => {
    setEditingBooking(booking);
    setEditForm({
      fullName: booking.attendee.fullName,
      phone: booking.attendee.phone,
      secondaryPhone: booking.attendee.secondaryPhone || '',
      gender: (booking.attendee.gender === 'female' ? 'female' : 'male') as 'male' | 'female',
      isDeacon: Boolean(booking.attendee.isDeacon),
      area: booking.attendee.area || areaList[0].value,
      address: booking.attendee.address || '',
      age: booking.attendee.age || '20',
      statusType: (booking.attendee.statusType === 'graduate' ? 'graduate' : 'student') as
        | 'student'
        | 'graduate',
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBooking) return;
    setEditBusy(true);

    try {
      const updatedBooking: Booking = {
        ...editingBooking,
        attendee: {
          ...editingBooking.attendee,
          fullName: editForm.fullName,
          phone: editForm.phone,
          secondaryPhone: editForm.secondaryPhone,
          gender: editForm.gender,
          isDeacon: editForm.gender === 'male' ? editForm.isDeacon : false,
          area: editForm.area,
          address: editForm.address,
          age: editForm.age,
          statusType: editForm.statusType,
        },
      };

      await updateBookingInDb(updatedBooking);
      setBookings((prev) =>
        prev.map((b) => (b.bookingId === updatedBooking.bookingId ? updatedBooking : b))
      );
      setEditingBooking(null);
      showBanner('success', isAr ? 'تم تعديل بيانات الحجز بنجاح' : 'Booking updated successfully');
    } catch (err) {
      console.error(err);
      showBanner('error', isAr ? 'تعذر تعديل البيانات. حاول تاني.' : 'Failed to update booking.');
    } finally {
      setEditBusy(false);
    }
  };

  const handlePasswordSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const cleaned = loginPassword.trim();
    if (!cleaned) {
      setAuthError(
        isAr ? 'اكتب كلمة المرور أولاً.' : 'Please enter the password.'
      );
      return;
    }

    setAuthLoading(true);
    setTimeout(() => {
      if (cleaned === activePassword) {
        localStorage.setItem('tazkarti_admin_auth', 'true');
        sessionStorage.setItem('tazkarti_admin_auth', 'true');
        setIsAdminAuthenticated(true);
        setLoginPassword('');
      } else {
        setAuthError(
          isAr ? 'كلمة المرور غير صحيحة.' : 'Incorrect password.'
        );
      }
      setAuthLoading(false);
    }, 300);
  };

  const handleSignOut = () => {
    localStorage.removeItem('tazkarti_admin_auth');
    sessionStorage.removeItem('tazkarti_admin_auth');
    setIsAdminAuthenticated(false);
    setBookings([]);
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

  const scannerUrl = useMemo(() => {
    const basePath = window.location.pathname.replace(/\/admin\/?$/i, '').replace(/\/+$/, '');
    return `${basePath}/scanner`;
  }, []);

  const stats = useMemo(() => {
    const total = bookings.length;
    const confirmed = bookings.filter((b) => b.status === 'confirmed');
    const checkedIn = bookings.filter((b) => b.checkedIn);
    const pending = confirmed.filter((b) => !b.checkedIn);
    const percent = confirmed.length > 0 ? Math.round((checkedIn.length / confirmed.length) * 100) : 0;

    return {
      total,
      confirmedCount: confirmed.length,
      checkedInCount: checkedIn.length,
      pendingCount: pending.length,
      percent,
    };
  }, [bookings]);

  const filteredRegistrations = useMemo(() => {
    const ordered = sortBookingsByLatest(bookings);
    const raw = toEnglishDigits(listSearchQuery).trim().toLowerCase();
    if (!raw) return ordered;
    return ordered.filter(
      (b) =>
        b.bookingId.includes(raw) ||
        b.attendee.fullName.toLowerCase().includes(raw) ||
        b.attendee.phone.toLowerCase().includes(raw) ||
        (b.attendee.secondaryPhone || '').toLowerCase().includes(raw) ||
        (b.attendee.area || '').toLowerCase().includes(raw)
    );
  }, [bookings, listSearchQuery]);

  const handleExportExcel = useCallback(async () => {
    if (bookings.length === 0 || exportingType) return;
    setExportingType('excel');
    try {
      const allRecords =
        bookings.length >= 1000 ? await fetchAllBookingsForExport(event) : bookings;
      exportBookingsToExcel(allRecords, event, lang, siteConfig);
      showBanner(
        'success',
        isAr
          ? `تم حفظ كل الأسماء المسجلة بصيغة Excel (عدد المسجلين: ${allRecords.length})`
          : `Saved all registered names to Excel (${allRecords.length} total)`
      );
    } catch (err) {
      console.error(err);
      showBanner(
        'error',
        isAr ? 'تعذر إنشاء ملف Excel. حاول مرة تانية.' : 'Failed to generate Excel file.'
      );
    } finally {
      setExportingType(null);
    }
  }, [bookings, event, exportingType, isAr, lang, showBanner, siteConfig]);

  const handleExportPdf = useCallback(async () => {
    if (bookings.length === 0 || exportingType) return;
    setExportingType('pdf');
    try {
      const allRecords =
        bookings.length >= 1000 ? await fetchAllBookingsForExport(event) : bookings;
      await exportBookingsToPdf(allRecords, event, lang, false, siteConfig);
      showBanner(
        'success',
        isAr
          ? `تم حفظ كل الأسماء المسجلة بصيغة PDF (عدد المسجلين: ${allRecords.length})`
          : `Saved all registered names to PDF (${allRecords.length} total)`
      );
    } catch (err) {
      console.error(err);
      showBanner(
        'error',
        isAr ? 'تعذر إنشاء ملف PDF. حاول مرة تانية.' : 'Failed to generate PDF file.'
      );
    } finally {
      setExportingType(null);
    }
  }, [bookings, event, exportingType, isAr, lang, showBanner, siteConfig]);

  const eventDaySearchResults = useMemo(() => {
    const raw = toEnglishDigits(eventDaySubmittedQuery || eventDaySearchQuery).trim().toLowerCase();
    if (!raw) return [];
    return bookings.filter(
      (b) =>
        b.bookingId.includes(raw) ||
        b.attendee.fullName.toLowerCase().includes(raw) ||
        b.attendee.phone.toLowerCase().includes(raw)
    );
  }, [bookings, eventDaySubmittedQuery, eventDaySearchQuery]);

  const checkedInList = useMemo(() => {
    return bookings
      .filter((b) => b.checkedIn)
      .sort((a, b) => {
        const ta = a.checkedInAt ? new Date(a.checkedInAt).getTime() : 0;
        const tb = b.checkedInAt ? new Date(b.checkedInAt).getTime() : 0;
        return tb - ta;
      });
  }, [bookings]);

  const notCheckedInList = useMemo(() => {
    return bookings.filter((b) => !b.checkedIn && b.status !== 'cancelled');
  }, [bookings]);

  // Disabled by Developer Gate
  if (!adminCfg.enabled) {
    return (
      <div className="min-h-screen bg-[#EFECE6] flex flex-col items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-white border-2 border-[#111113] rounded-3xl shadow-[6px_6px_0px_#111113] p-6 sm:p-8 text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-100 border-2 border-[#111113] flex items-center justify-center">
            <Lock className="w-8 h-8 text-[#111113]" />
          </div>
          <h1 className="text-xl font-black text-[#111113]">
            {isAr ? 'لوحة التحكم متوقفة مؤقتاً' : 'Control Panel Paused'}
          </h1>
          <p className="text-sm font-semibold text-[#111113]/75 leading-relaxed">
            {isAr ? adminCfg.disabledMessageAr : adminCfg.disabledMessageEn}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="w-full py-3 px-5 rounded-xl bg-[#FACC15] hover:bg-[#FBE165] text-[#111113] font-black text-sm border-2 border-[#111113] cursor-pointer"
          >
            {isAr ? 'الرجوع للموقع' : 'Back to Website'}
          </button>
        </div>
      </div>
    );
  }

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
              {isAr ? adminCfg.panelTitleAr : adminCfg.panelTitleEn}
            </h1>
            <p className="text-sm font-semibold text-[#111113]/70 leading-relaxed">
              {isAr
                ? 'اكتب كلمة المرور للدخول إلى لوحة التحكم وإدارة الحجوزات.'
                : 'Enter password to access the control panel.'}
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
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#FACC15] text-[#111113] flex items-center justify-center font-black shrink-0">
              ✝
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-lg font-black leading-tight truncate">
                {isAr ? adminCfg.panelTitleAr : adminCfg.panelTitleEn}
              </h1>
              <p className="text-[11px] sm:text-xs font-semibold text-white/70 truncate">
                {isAr ? adminCfg.panelSubtitleAr : adminCfg.panelSubtitleEn}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyAdminLink}
              className="h-9 sm:h-auto px-2.5 sm:px-3 sm:py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              title={isAr ? 'نسخ لينك لوحة التحكم' : 'Copy admin link'}
            >
              {copiedLink ? (
                <Check className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-[#FACC15]" />
              ) : (
                <Link2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              )}
              <span className="hidden sm:inline">
                {copiedLink ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ اللينك' : 'Copy Link'}
              </span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="h-9 sm:h-auto px-2.5 sm:px-3 sm:py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              title={isAr ? 'الرجوع للموقع' : 'Back to Site'}
              aria-label={isAr ? 'الرجوع للموقع' : 'Back to Site'}
            >
              {isAr ? (
                <ArrowRight className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              ) : (
                <ArrowLeft className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              )}
              <span className="hidden sm:inline">{isAr ? 'الموقع' : 'Site'}</span>
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              className="w-9 h-9 sm:w-auto sm:h-auto sm:p-2 rounded-lg bg-white/10 hover:bg-red-500/80 text-white flex items-center justify-center transition-colors cursor-pointer"
              title={isAr ? 'قفل لوحة التحكم' : 'Lock Control Panel'}
              aria-label={isAr ? 'قفل لوحة التحكم' : 'Lock Control Panel'}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Separated Tabs: Registrations List vs Event Day vs Christmas Photos */}
        <div className="bg-[#1B1B1F] border-t border-white/10">
          <div className="max-w-7xl mx-auto px-3.5 sm:px-6 py-2 grid grid-cols-2 gap-2 sm:flex sm:items-center sm:gap-3">
            {adminCfg.showListTab && (
              <button
                type="button"
                onClick={() => setActiveTab('list')}
                className={`min-h-[44px] px-3 sm:px-5 py-2.5 sm:py-3 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 sm:gap-2.5 transition-all cursor-pointer ${
                  activeTab === 'list'
                    ? 'bg-[#FACC15] text-[#111113] shadow-[0_3px_0_#CA8A04]'
                    : 'bg-white/5 text-white/80 hover:bg-white/10'
                }`}
              >
                <Users className="w-4 h-4 shrink-0" />
                <span className="truncate">{isAr ? 'قائمة المسجلين' : 'Registrations List'}</span>
                <span
                  className={`px-2 py-0.5 rounded-md text-[11px] font-black tabular-nums shrink-0 ${
                    activeTab === 'list' ? 'bg-[#111113] text-[#FACC15]' : 'bg-white/15 text-white'
                  }`}
                >
                  {stats.total}
                </span>
              </button>
            )}

            {adminCfg.showEventDayTab && (
              <button
                type="button"
                onClick={() => setActiveTab('event-day')}
                className={`min-h-[44px] px-3 sm:px-5 py-2.5 sm:py-3 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 sm:gap-2.5 transition-all cursor-pointer ${
                  activeTab === 'event-day'
                    ? 'bg-emerald-500 text-white shadow-[0_3px_0_#15803D]'
                    : 'bg-white/5 text-white/80 hover:bg-white/10'
                }`}
              >
                <QrCode className="w-4 h-4 shrink-0" />
                <span className="truncate">{isAr ? 'يوم الحفلة' : 'Event Day'}</span>
                <span
                  className={`px-2 py-0.5 rounded-md text-[11px] font-black tabular-nums shrink-0 ${
                    activeTab === 'event-day'
                      ? 'bg-white text-emerald-700'
                      : 'bg-emerald-500/25 text-emerald-300'
                  }`}
                >
                  {stats.checkedInCount}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('christmas-photos')}
              className={`col-span-2 sm:col-span-1 min-h-[44px] px-3 sm:px-5 py-2.5 sm:py-3 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 sm:gap-2.5 transition-all cursor-pointer ${
                activeTab === 'christmas-photos'
                  ? 'bg-[#0E2C23] text-[#FACC15] border border-[#FACC15]/50 shadow-[0_3px_0_#071813]'
                  : 'bg-white/5 text-white/80 hover:bg-white/10'
              }`}
            >
              <ImageIcon className="w-4 h-4 shrink-0" />
              <span className="truncate">{isAr ? 'صور الكريسماس' : 'Christmas Photos'}</span>
              <span
                className={`px-2 py-0.5 rounded-md text-[11px] font-black tabular-nums shrink-0 ${
                  activeTab === 'christmas-photos'
                    ? 'bg-[#FACC15] text-[#111113]'
                    : 'bg-white/15 text-white'
                }`}
              >
                {christmasPhotosCount}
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
      <main className="flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 py-4 sm:py-6 space-y-4 sm:space-y-6">
        {activeTab === 'list' ? (
          /* ================= PAGE 1: REGISTRATIONS LIST ONLY (TOTAL COUNT + EDIT & DELETE ONLY, NO CHECK-IN) ================= */
          <>
            {/* Single KPI Card: Full-width on mobile, compact on tablet/desktop */}
            <section className="w-full sm:max-w-sm">
              <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-[4px_4px_0px_#111113] p-4 sm:p-5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[#111113]/60">
                    {isAr ? 'إجمالي المسجلين' : 'Total Registered'}
                  </p>
                  <p className="text-3xl sm:text-4xl font-black tabular-nums mt-1 text-[#111113]">
                    {stats.total}
                  </p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-[#FACC15] border-2 border-[#111113] flex items-center justify-center shrink-0">
                  <Users className="w-6 h-6 text-[#111113]" />
                </div>
              </div>
            </section>

            {/* Search & Refresh Toolbar (Equal 44px+ controls, no overflow on small phones) */}
            <section className="bg-white border-2 border-[#111113] rounded-2xl p-3 sm:p-4 flex items-center gap-2.5 sm:gap-3 shadow-[3px_3px_0px_#111113]">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-[#111113]/45 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                <input
                  type="text"
                  value={listSearchQuery}
                  onChange={(e) => setListSearchQuery(e.target.value)}
                  placeholder={
                    isAr
                      ? 'ابحث بالاسم، الموبايل، المنطقة، أو الكود...'
                      : 'Search by name, phone, area, or code...'
                  }
                  className="w-full h-11 sm:h-12 ps-10 pe-3.5 rounded-xl bg-[#F8F7F4] border border-[#111113]/20 focus:border-[#111113] focus:outline-none text-xs sm:text-sm font-black text-[#111113]"
                />
              </div>

              <button
                type="button"
                onClick={() => void fetchAllBookings()}
                disabled={loadingList}
                className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-[#FACC15] hover:bg-[#FBE165] border-2 border-[#111113] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                title={isAr ? 'تحديث القائمة' : 'Refresh'}
                aria-label={isAr ? 'تحديث القائمة' : 'Refresh'}
              >
                <RefreshCw className={`w-4 h-4 ${loadingList ? 'animate-spin' : ''}`} />
              </button>
            </section>

            {/* New Dedicated Export Box directly above the Registered People List */}
            <section className="bg-[#EFECE6] border-2 border-[#111113] rounded-2xl shadow-[4px_4px_0px_#111113] overflow-hidden">
              {/* Distinctive Radiant Top Header Strip: إضافة جديدة */}
              <div className="bg-[#111113] text-white px-4 sm:px-5 py-3 border-b-2 border-[#111113] flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="new-feature-badge inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-lg border border-[#FEF08A] text-[#111113] font-black text-[11px] sm:text-[13px] tracking-tight whitespace-nowrap shrink-0 select-none">
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 12 12"
                      className="w-3 h-3 text-[#111113] footer-star shrink-0 relative z-10"
                      fill="currentColor"
                    >
                      <path d="M6 0L7.35 4.65L12 6L7.35 7.35L6 12L4.65 7.35L0 6L4.65 4.65L6 0Z" />
                    </svg>
                    <span className="relative z-10">
                      {isAr ? 'إضافة جديدة' : 'New Feature'}
                    </span>
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 12 12"
                      className="w-2.5 h-2.5 text-[#111113]/80 footer-star-delayed shrink-0 relative z-10"
                      fill="currentColor"
                    >
                      <path d="M6 0L7.35 4.65L12 6L7.35 7.35L6 12L4.65 7.35L0 6L4.65 4.65L6 0Z" />
                    </svg>
                  </span>

                  <span className="hidden sm:inline text-xs font-bold text-white/80 truncate">
                    {isAr ? 'تصدير وحفظ كشف المسجلين' : 'Export & Save Registrations'}
                  </span>
                </div>

                <span className="text-[11px] sm:text-xs font-mono font-black text-[#FEF08A] tabular-nums whitespace-nowrap shrink-0">
                  {isAr ? `عدد المسجلين: ${bookings.length}` : `Registered: ${bookings.length}`}
                </span>
              </div>

              <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
                  <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-[#FACC15] border-2 border-[#111113] shadow-[2px_2px_0px_#111113] flex items-center justify-center shrink-0">
                    <FileDown className="w-5 h-5 text-[#111113]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-sm sm:text-base font-black text-[#111113] leading-snug">
                      {isAr ? 'تحميل قائمة المسجلين (PDF أو Excel)' : 'Download Registrations List (PDF or Excel)'}
                    </h2>
                    <p className="text-xs font-bold text-[#111113]/70 mt-0.5 leading-relaxed tabular-nums">
                      {isAr
                        ? `احفظ كل الأسماء اللي سجلت (${bookings.length} شخص) كاملة في ملف PDF أو Excel بضغطة واحدة.`
                        : `Save all registered attendees (${bookings.length} people) into a complete PDF or Excel file.`}
                    </p>
                  </div>
                </div>

                {/* Symmetrical Action Controls: Full-width stacked counter + Equal 50/50 2-column buttons on mobile; clean inline row on desktop */}
                <div className="w-full lg:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
                  <div className="w-full sm:w-auto h-11 sm:h-12 px-3.5 rounded-xl bg-white border-2 border-[#111113] flex items-center justify-between sm:justify-center gap-2 whitespace-nowrap shrink-0">
                    <span className="inline-flex items-center gap-2 text-xs font-extrabold text-[#111113]/80">
                      <Users className="w-4 h-4 text-[#111113]/70 shrink-0" />
                      <span>{isAr ? 'عدد المسجلين' : 'Total Registered'}</span>
                    </span>
                    <span className="px-2.5 py-0.5 rounded-md bg-[#111113] text-[#FACC15] text-xs sm:text-sm font-black tabular-nums">
                      {bookings.length}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 w-full sm:w-auto sm:flex sm:items-center">
                    <button
                      type="button"
                      onClick={() => void handleExportExcel()}
                      disabled={bookings.length === 0 || exportingType !== null}
                      className="btn-brutal w-full sm:w-auto sm:min-w-[144px] h-12 px-3 sm:px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs sm:text-sm border-2 border-[#111113] shadow-[3px_3px_0px_#111113] flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {exportingType === 'excel' ? (
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      ) : (
                        <FileSpreadsheet className="w-4 h-4 shrink-0" />
                      )}
                      <span>{isAr ? 'تحميل Excel' : 'Download Excel'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleExportPdf()}
                      disabled={bookings.length === 0 || exportingType !== null}
                      className="btn-brutal w-full sm:w-auto sm:min-w-[144px] h-12 px-3 sm:px-5 rounded-xl bg-[#FACC15] hover:bg-[#FBE165] text-[#111113] font-black text-xs sm:text-sm border-2 border-[#111113] shadow-[3px_3px_0px_#111113] flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {exportingType === 'pdf' ? (
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      ) : (
                        <FileText className="w-4 h-4 shrink-0" />
                      )}
                      <span>{isAr ? 'تحميل PDF' : 'Download PDF'}</span>
                    </button>
                  </div>
                </div>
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
                  {isAr ? 'جاري تحميل قائمة المسجلين...' : 'Loading registrations...'}
                </p>
              </div>
            ) : filteredRegistrations.length === 0 ? (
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
                {/* Desktop Table (No check-in column or check-in buttons) */}
                <div className="hidden lg:block bg-white border-2 border-[#111113] rounded-2xl shadow-[4px_4px_0px_#111113] overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-start border-collapse">
                      <thead>
                        <tr className="bg-[#111113] text-[#FACC15] text-xs font-black">
                          <th className="py-3 px-4 text-start">#</th>
                          <th className="py-3 px-4 text-start">{isAr ? 'الكود' : 'Code'}</th>
                          <th className="py-3 px-4 text-start">{isAr ? 'الاسم بالكامل' : 'Full Name'}</th>
                          <th className="py-3 px-4 text-start">{isAr ? 'حجز إمتى' : 'Booked At'}</th>
                          <th className="py-3 px-4 text-start">{isAr ? 'الموبايل' : 'Phone'}</th>
                          <th className="py-3 px-4 text-start">{isAr ? 'النوع / شماس' : 'Gender'}</th>
                          <th className="py-3 px-4 text-start">{isAr ? 'السن' : 'Age'}</th>
                          <th className="py-3 px-4 text-start">{isAr ? 'المنطقة والعنوان' : 'Area & Address'}</th>
                          <th className="py-3 px-4 text-start">{isAr ? 'الحالة' : 'Type'}</th>
                          <th className="py-3 px-4 text-center">{isAr ? 'تعديل أو حذف' : 'Edit / Delete'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#111113]/10 text-sm">
                        {filteredRegistrations.map((b, idx) => {
                          const isBusy = busyCode === b.bookingId;
                          return (
                            <tr key={b.bookingId} className="hover:bg-[#F8F7F4] transition-colors">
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
                              <td className="py-3 px-4 text-xs font-bold text-[#111113]/75 whitespace-nowrap tabular-nums">
                                {formatBookedAtDisplay(b.bookedAt, isAr)}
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
                              <td className="py-3 px-4 text-center">
                                <div className="flex items-center justify-center gap-1.5">
                                  {adminCfg.allowEdit && (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => handleOpenEdit(b)}
                                      className="p-2 rounded-lg bg-blue-50 hover:bg-blue-600 text-blue-600 hover:text-white border border-blue-200 hover:border-blue-600 transition-colors cursor-pointer disabled:opacity-50"
                                      title={isAr ? 'تعديل البيانات' : 'Edit'}
                                    >
                                      <Edit3 className="w-4 h-4" />
                                    </button>
                                  )}

                                  {adminCfg.allowDelete && (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => setPendingDelete(b)}
                                      className="p-2 rounded-lg bg-red-50 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 hover:border-red-600 transition-colors cursor-pointer disabled:opacity-50"
                                      title={isAr ? 'حذف الحجز' : 'Delete'}
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  )}

                                  {!adminCfg.allowEdit && !adminCfg.allowDelete && (
                                    <span className="text-[11px] text-[#111113]/40 font-bold">—</span>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Mobile Card List (Edit & Delete only, no check-in) */}
                <div className="lg:hidden space-y-3">
                  {filteredRegistrations.map((b) => {
                    const isBusy = busyCode === b.bookingId;
                    return (
                      <div
                        key={b.bookingId}
                        className="bg-white border-2 border-[#111113] rounded-2xl p-4 shadow-[3px_3px_0px_#111113] space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            dir="ltr"
                            className="px-2.5 py-1 rounded-lg bg-[#FACC15] border border-[#111113] font-mono font-black text-xs text-[#111113]"
                          >
                            {b.bookingId}
                          </span>
                          {b.status === 'cancelled' && (
                            <span className="px-2 py-0.5 rounded bg-red-100 text-red-700 text-[10px] font-black">
                              {isAr ? 'ملغي' : 'Cancelled'}
                            </span>
                          )}
                        </div>

                        <div>
                          <h3 className="font-black text-base text-[#111113]">{b.attendee.fullName}</h3>
                          <p className="text-xs font-bold text-[#111113]/70">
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
                            · {b.attendee.age} {isAr ? 'سنة' : 'yrs'} · {b.attendee.area}
                          </p>
                          <p className="text-[11px] font-bold text-[#111113]/55 mt-0.5 tabular-nums">
                            {isAr ? 'حجز:' : 'Booked:'} {formatBookedAtDisplay(b.bookedAt, isAr)}
                          </p>
                        </div>

                        <div className="flex items-center justify-between pt-2.5 border-t border-[#111113]/10 gap-2">
                          <a
                            href={`tel:${b.attendee.phone}`}
                            dir="ltr"
                            className="min-h-[40px] inline-flex items-center text-xs font-bold text-blue-700 underline tabular-nums"
                          >
                            {b.attendee.phone}
                          </a>

                          <div className="flex items-center gap-2">
                            {adminCfg.allowEdit && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleOpenEdit(b)}
                                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-black cursor-pointer"
                              >
                                {isAr ? 'تعديل' : 'Edit'}
                              </button>
                            )}
                            {adminCfg.allowDelete && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setPendingDelete(b)}
                                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-xs font-black cursor-pointer"
                              >
                                {isAr ? 'حذف' : 'Delete'}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </>
        ) : activeTab === 'event-day' ? (
          /* ================= PAGE 2: EVENT DAY, STANDALONE SCANNER LINK, IN-PAGE SEARCH & ATTENDANCE STATS ================= */
          <div className="space-y-6">
            {/* Professional Event Day Hero Banner with Top-Left Standalone Scanner Exit Link */}
            <div className="relative bg-gradient-to-br from-amber-50 via-[#FFFBEB] to-amber-100 border-2 border-[#111113] rounded-3xl p-6 sm:p-8 shadow-[6px_6px_0px_#111113]">
              {/* Top-left External Exit/Launch Icon Button to Standalone Scanner Page */}
              <a
                href={scannerUrl}
                target="_blank"
                rel="noopener noreferrer"
                title={isAr ? 'فتح صفحة ماسح الـ QR المستقلة في نافذة خاصة' : 'Open Standalone QR Scanner Page'}
                className="absolute top-4 left-4 sm:top-5 sm:left-5 inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#111113] hover:bg-black text-[#FACC15] font-black text-xs border-2 border-[#111113] shadow-[3px_3px_0px_#CA8A04] active:translate-x-[1px] active:translate-y-[1px] transition-all"
              >
                <ExternalLink className="w-4 h-4" />
                <span>{isAr ? 'صفحة الماسح' : 'Scanner Page'}</span>
              </a>

              <div className="max-w-2xl mx-auto text-center space-y-3 pt-12 sm:pt-2">
                <div className="w-14 h-14 rounded-2xl bg-[#FACC15] border-2 border-[#111113] shadow-[3px_3px_0px_#111113] flex items-center justify-center mx-auto text-2xl">
                  📅
                </div>
                <span className="inline-block font-mono text-[11px] font-black text-amber-900 uppercase tracking-widest bg-amber-300/60 px-3 py-1 rounded-full">
                  {isAr ? adminCfg.eventDayBadgeAr : adminCfg.eventDayBadgeEn}
                </span>
                <h2 className="text-xl sm:text-3xl font-black text-[#111113] leading-snug">
                  {isAr ? adminCfg.eventDayHeadlineAr : adminCfg.eventDayHeadlineEn}
                </h2>
                <p className="text-xs sm:text-sm font-bold text-[#111113]/65">
                  {isAr ? adminCfg.eventDaySubtextAr : adminCfg.eventDaySubtextEn}
                </p>
              </div>
            </div>

            {/* In-Page Search Bar by Name or Code + Explicit Search Button for Direct Check-In */}
            <section className="bg-white border-2 border-[#111113] rounded-2xl p-3 sm:p-4 space-y-4 shadow-[4px_4px_0px_#111113]">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setEventDaySubmittedQuery(eventDaySearchQuery.trim());
                }}
                className="flex items-center gap-2 sm:gap-3"
              >
                <div className="relative flex-1 min-w-0">
                  <Search className="w-4 h-4 sm:w-5 sm:h-5 text-[#111113]/50 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                  <input
                    type="text"
                    value={eventDaySearchQuery}
                    onChange={(e) => {
                      setEventDaySearchQuery(e.target.value);
                      if (!e.target.value.trim()) setEventDaySubmittedQuery('');
                    }}
                    placeholder={
                      isAr
                        ? 'اكتب الكود أو الاسم للبحث...'
                        : 'Enter 4-digit code or name...'
                    }
                    className="w-full h-11 sm:h-12 ps-10 sm:ps-11 pe-9 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]/20 focus:border-[#111113] focus:outline-none text-xs sm:text-base font-black text-[#111113]"
                  />
                  {eventDaySearchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setEventDaySearchQuery('');
                        setEventDaySubmittedQuery('');
                      }}
                      className="absolute top-1/2 -translate-y-1/2 end-2.5 p-1 rounded-lg hover:bg-black/10 text-[#111113]/60 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Explicit Search Button next to the input */}
                <button
                  type="submit"
                  className="h-11 sm:h-12 px-3.5 sm:px-6 rounded-xl bg-[#111113] hover:bg-black text-[#FACC15] font-black text-xs sm:text-sm border-2 border-[#111113] shadow-[3px_3px_0px_#CA8A04] active:translate-x-[1px] active:translate-y-[1px] transition-all flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer shrink-0"
                >
                  <Search className="w-4 h-4 shrink-0" />
                  <span>{isAr ? 'بحث' : 'Search'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void fetchAllBookings()}
                  disabled={loadingList}
                  className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-[#FACC15] hover:bg-[#FBE165] border-2 border-[#111113] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                  title={isAr ? 'تحديث البيانات' : 'Refresh'}
                >
                  <RefreshCw className={`w-4 h-4 ${loadingList ? 'animate-spin' : ''}`} />
                </button>
              </form>

              {/* Highlighted Search Results Card right below Search Bar */}
              {(eventDaySearchQuery.trim() || eventDaySubmittedQuery.trim()) && (
                <div className="pt-2 border-t-2 border-[#111113]/10 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-black text-[#111113]/70">
                    <span>
                      {isAr
                        ? `نتائج البحث (${eventDaySearchResults.length})`
                        : `Search Results (${eventDaySearchResults.length})`}
                    </span>
                  </div>

                  {eventDaySearchResults.length === 0 ? (
                    <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold text-center">
                      {isAr
                        ? 'مفيش شخص مسجل مطابق للاسم أو الكود ده.'
                        : 'No matching attendee found.'}
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-72 overflow-y-auto">
                      {eventDaySearchResults.map((b) => {
                        const isBusy = busyCode === b.bookingId;
                        return (
                          <div
                            key={b.bookingId}
                            className={`p-3.5 rounded-2xl border-2 flex items-center justify-between gap-3 ${
                              b.checkedIn
                                ? 'bg-emerald-50 border-emerald-600'
                                : 'bg-[#FFFBEB] border-[#111113]'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span
                                  dir="ltr"
                                  className="px-2.5 py-0.5 rounded-lg bg-[#FACC15] border border-[#111113] font-mono font-black text-xs text-[#111113]"
                                >
                                  {b.bookingId}
                                </span>
                                <h4 className="font-black text-sm sm:text-base text-[#111113]">
                                  {b.attendee.fullName}
                                </h4>
                                {b.checkedIn && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[11px] font-black">
                                    <Check className="w-3 h-3" />
                                    {isAr ? 'تم تسجيل حضوره' : 'Checked In'}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs font-bold text-[#111113]/65 mt-0.5">
                                {b.attendee.area} · <span dir="ltr">{b.attendee.phone}</span>
                              </p>
                            </div>

                            {adminCfg.allowCheckIn &&
                              (!b.checkedIn ? (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleToggleCheckIn(b, true)}
                                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs sm:text-sm border-2 border-emerald-800 shadow-[2px_2px_0px_#064E3B] shrink-0 cursor-pointer disabled:opacity-50"
                                >
                                  {isAr ? 'تسجيل حضور ✓' : 'Check In ✓'}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleToggleCheckIn(b, false)}
                                  className="px-3.5 py-2 rounded-xl bg-white hover:bg-red-50 text-red-700 font-black text-xs border border-red-300 shrink-0 cursor-pointer disabled:opacity-50"
                                >
                                  {isAr ? 'إلغاء الحضور' : 'Undo'}
                                </button>
                              ))}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Attendance Statistics Cards */}
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white border-2 border-[#111113] rounded-3xl p-5 shadow-[4px_4px_0px_#111113] space-y-1.5">
                <div className="flex items-center justify-between text-[#111113]/60 text-xs font-black">
                  <span>{isAr ? 'إجمالي الحجوزات' : 'Total Confirmed'}</span>
                  <Users className="w-4 h-4 text-[#CA8A04]" />
                </div>
                <p className="text-3xl sm:text-4xl font-black text-[#111113] tabular-nums">
                  {stats.confirmedCount}
                </p>
              </div>

              <div className="bg-emerald-50 border-2 border-emerald-700 rounded-3xl p-5 shadow-[4px_4px_0px_#047857] space-y-1.5">
                <div className="flex items-center justify-between text-emerald-900 text-xs font-black">
                  <span>{isAr ? 'الناس اللي حضروا' : 'Arrived (Checked In)'}</span>
                  <UserCheck className="w-4 h-4 text-emerald-700" />
                </div>
                <div className="flex items-baseline gap-2">
                  <p className="text-3xl sm:text-4xl font-black text-emerald-900 tabular-nums">
                    {stats.checkedInCount}
                  </p>
                  <span className="text-sm font-extrabold text-emerald-700">({stats.percent}%)</span>
                </div>
              </div>

              <div className="bg-amber-50 border-2 border-amber-600 rounded-3xl p-5 shadow-[4px_4px_0px_#D97706] space-y-1.5">
                <div className="flex items-center justify-between text-amber-900 text-xs font-black">
                  <span>{isAr ? 'الناس اللي محضروش' : 'Not Yet Arrived'}</span>
                  <UserX className="w-4 h-4 text-amber-600" />
                </div>
                <p className="text-3xl sm:text-4xl font-black text-amber-950 tabular-nums">
                  {stats.pendingCount}
                </p>
              </div>
            </section>

            {/* Two Lists: Arrived Attendees vs Not Yet Arrived Attendees */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* List 1: Arrived People (الناس اللي جوم) */}
              <div className="bg-white border-2 border-[#111113] rounded-3xl p-5 sm:p-6 shadow-[6px_6px_0px_#111113] space-y-4">
                <div className="flex items-center justify-between pb-3 border-b-2 border-emerald-600">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-emerald-600 animate-pulse" />
                    <h3 className="font-black text-base sm:text-lg text-[#111113]">
                      {isAr
                        ? `قائمة الحاضرين (${checkedInList.length})`
                        : `Arrived List (${checkedInList.length})`}
                    </h3>
                  </div>
                  <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg">
                    {isAr ? 'الناس اللي جوم' : 'Checked In'}
                  </span>
                </div>

                {checkedInList.length === 0 ? (
                  <div className="py-12 text-center text-[#111113]/45 text-xs font-bold">
                    {isAr ? 'لسه مفيش حد حضر لحد دلوقتي' : 'No attendees checked in yet'}
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[460px] overflow-y-auto pe-1">
                    {checkedInList.map((b) => {
                      const isBusy = busyCode === b.bookingId;
                      return (
                        <div
                          key={b.bookingId}
                          className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-300 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                dir="ltr"
                                className="px-2 py-0.5 rounded bg-emerald-600 text-white font-mono font-bold text-[11px]"
                              >
                                {b.bookingId}
                              </span>
                              <h4 className="font-black text-sm text-[#111113] truncate">
                                {b.attendee.fullName}
                              </h4>
                            </div>
                            <p className="text-[11px] font-semibold text-[#111113]/60 mt-0.5">
                              {b.attendee.area} · <span dir="ltr">{b.attendee.phone}</span>
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[10px] font-extrabold text-emerald-800 bg-white px-2 py-1 rounded border border-emerald-200">
                              {formatTime(b.checkedInAt, isAr)}
                            </span>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleToggleCheckIn(b, false)}
                              className="p-1.5 rounded-lg bg-white hover:bg-red-50 text-red-600 border border-red-200 text-xs font-bold cursor-pointer disabled:opacity-50"
                              title={isAr ? 'إلغاء الحضور' : 'Undo check-in'}
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* List 2: Not Yet Arrived People (الناس اللي محضرتش بأسمائهم تحت الإحصائية) */}
              <div className="bg-white border-2 border-[#111113] rounded-3xl p-5 sm:p-6 shadow-[6px_6px_0px_#111113] space-y-4">
                <div className="flex items-center justify-between pb-3 border-b-2 border-amber-500">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-amber-500" />
                    <h3 className="font-black text-base sm:text-lg text-[#111113]">
                      {isAr
                        ? `الناس اللي محضرتش (${notCheckedInList.length})`
                        : `Not Yet Arrived (${notCheckedInList.length})`}
                    </h3>
                  </div>
                  <span className="text-xs font-bold text-amber-800 bg-amber-50 px-2.5 py-1 rounded-lg">
                    {isAr ? 'في الانتظار' : 'Pending'}
                  </span>
                </div>

                {notCheckedInList.length === 0 ? (
                  <div className="py-12 text-center text-[#111113]/45 text-xs font-bold">
                    {isAr ? 'كل المسجلين حضروا الحفلة!' : 'All registered attendees have arrived!'}
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[460px] overflow-y-auto pe-1">
                    {notCheckedInList.map((b) => {
                      const isBusy = busyCode === b.bookingId;
                      return (
                        <div
                          key={b.bookingId}
                          className="p-3.5 rounded-2xl bg-[#F8F7F4] border border-[#111113]/15 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                dir="ltr"
                                className="px-2 py-0.5 rounded bg-[#FACC15] text-[#111113] font-mono font-bold text-[11px] border border-[#111113]/30"
                              >
                                {b.bookingId}
                              </span>
                              <h4 className="font-black text-sm text-[#111113] truncate">
                                {b.attendee.fullName}
                              </h4>
                            </div>
                            <p className="text-[11px] font-semibold text-[#111113]/60 mt-0.5">
                              {b.attendee.area} · <span dir="ltr">{b.attendee.phone}</span>
                            </p>
                          </div>

                          {adminCfg.allowCheckIn && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleToggleCheckIn(b, true)}
                              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs border border-emerald-800 shadow-[2px_2px_0px_#064E3B] shrink-0 cursor-pointer disabled:opacity-50"
                            >
                              {isAr ? 'تسجيل حضور ✝' : 'Check In'}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* ================= PAGE 3: CHRISTMAS PHOTOS ARCHIVE ================= */
          <ChristmasPhotosManager
            lang={lang}
            onCountChange={setChristmasPhotosCount}
            onNotify={showBanner}
          />
        )}
      </main>

      {/* ================= EDIT BOOKING MODAL ================= */}
      {editingBooking && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border-2 border-[#111113] rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-[8px_8px_0px_#111113] space-y-6 my-8">
            <div className="flex items-center justify-between pb-4 border-b border-[#111113]/15">
              <div>
                <h3 className="text-lg font-black text-[#111113]">
                  {isAr
                    ? `تعديل بيانات الحجز (${editingBooking.bookingId})`
                    : `Edit Booking (${editingBooking.bookingId})`}
                </h3>
                <p className="text-xs font-semibold text-[#111113]/60">
                  {editingBooking.attendee.fullName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingBooking(null)}
                className="p-2 rounded-xl bg-[#F8F7F4] hover:bg-[#EFECE6] text-[#111113] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4 text-start">
              <div>
                <label className="block text-xs font-black text-[#111113] mb-1">
                  {isAr ? 'الاسم بالكامل' : 'Full Name'}
                </label>
                <input
                  type="text"
                  required
                  value={editForm.fullName}
                  onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#111113]/20 focus:border-[#111113] focus:outline-none text-sm font-bold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-black text-[#111113] mb-1">
                    {isAr ? 'رقم الموبايل' : 'Phone'}
                  </label>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={editForm.phone}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#111113]/20 focus:border-[#111113] focus:outline-none text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black text-[#111113] mb-1">
                    {isAr ? 'السن' : 'Age'}
                  </label>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={editForm.age}
                    onChange={(e) => setEditForm({ ...editForm, age: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#111113]/20 focus:border-[#111113] focus:outline-none text-sm font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-black text-[#111113] mb-1">
                    {isAr ? 'النوع' : 'Gender'}
                  </label>
                  <select
                    value={editForm.gender}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        gender: e.target.value as 'male' | 'female',
                        isDeacon: e.target.value === 'female' ? false : editForm.isDeacon,
                      })
                    }
                    className="w-full px-4 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#111113]/20 focus:border-[#111113] focus:outline-none text-sm font-bold"
                  >
                    <option value="male">{isAr ? 'ولد' : 'Male'}</option>
                    <option value="female">{isAr ? 'بنت' : 'Female'}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-black text-[#111113] mb-1">
                    {isAr ? 'الحالة' : 'Status Type'}
                  </label>
                  <select
                    value={editForm.statusType}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        statusType: e.target.value as 'student' | 'graduate',
                      })
                    }
                    className="w-full px-4 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#111113]/20 focus:border-[#111113] focus:outline-none text-sm font-bold"
                  >
                    <option value="student">{isAr ? 'طالب جامعي' : 'Student'}</option>
                    <option value="graduate">{isAr ? 'خريج' : 'Graduate'}</option>
                  </select>
                </div>
              </div>

              {editForm.gender === 'male' && (
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    id="edit-isDeacon"
                    checked={editForm.isDeacon}
                    onChange={(e) => setEditForm({ ...editForm, isDeacon: e.target.checked })}
                    className="w-4 h-4 accent-[#111113]"
                  />
                  <label htmlFor="edit-isDeacon" className="text-xs font-black text-[#111113]">
                    {isAr ? 'شماس مرسام' : 'Deacon'}
                  </label>
                </div>
              )}

              <div>
                <label className="block text-xs font-black text-[#111113] mb-1">
                  {isAr ? 'المنطقة' : 'Area'}
                </label>
                <select
                  value={editForm.area}
                  onChange={(e) => setEditForm({ ...editForm, area: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#111113]/20 focus:border-[#111113] focus:outline-none text-sm font-bold"
                >
                  {areaList.map((a) => (
                    <option key={a.value} value={a.value}>
                      {isAr ? a.labelAr : a.labelEn}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-black text-[#111113] mb-1">
                  {isAr ? 'العنوان بالتفصيل' : 'Detailed Address'}
                </label>
                <input
                  type="text"
                  value={editForm.address}
                  onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#111113]/20 focus:border-[#111113] focus:outline-none text-sm font-bold"
                />
              </div>

              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingBooking(null)}
                  className="flex-1 py-3 rounded-xl bg-[#F8F7F4] hover:bg-[#EFECE6] text-[#111113] font-black text-xs border border-[#111113]/20 cursor-pointer"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={editBusy}
                  className="flex-1 py-3 rounded-xl bg-[#FACC15] hover:bg-[#FBE165] text-[#111113] font-black text-xs border-2 border-[#111113] shadow-[3px_3px_0px_#111113] cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {editBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{isAr ? 'حفظ التعديلات' : 'Save Changes'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= DELETE CONFIRMATION MODAL ================= */}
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
