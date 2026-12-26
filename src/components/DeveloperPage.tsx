import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Database,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileJson,
  Globe,
  KeyRound,
  LayoutGrid,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  Palette,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Settings2,
  Shield,
  Sliders,
  Sparkles,
  Terminal,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';
import { Booking, EventItem, Language } from '../types';
import { SiteConfig, SiteThemePreset } from '../types/siteConfig';
import { DEFAULT_SITE_CONFIG } from '../data/defaultSiteConfig';
import {
  measureFirestorePing,
  resetSiteConfigInDb,
  saveSiteConfigInDb,
} from '../services/siteConfigDb';
import {
  bulkDeleteAllBookingsInDb,
  bulkDeleteCancelledInDb,
  bulkResetCheckInsInDb,
  createBookingWithOptionalCodeInDb,
  deleteBookingInDb,
  devUpdateFullBookingInDb,
  importBookingsInDb,
  setBookingCheckInInDb,
  subscribeToAllBookingsForAdmin,
} from '../services/bookingsDb';

const DEV_AUTH_KEY = 'tazkarti_dev_auth';

type DevSection =
  | 'overview'
  | 'booking-site'
  | 'program-form'
  | 'admin-scanner'
  | 'bookings-master'
  | 'themes'
  | 'diagnostics';

interface DeveloperPageProps {
  event: EventItem;
  siteConfig: SiteConfig;
  lang: Language;
  onExitToSite: () => void;
}

function toEnglishDigits(input: string): string {
  return input
    .replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (c) => String(c.charCodeAt(0) - 0x06f0));
}

function csvCell(value: unknown): string {
  const s = String(value ?? '').replace(/"/g, '""');
  return `"${s}"`;
}

export const DeveloperPage: React.FC<DeveloperPageProps> = ({
  event,
  siteConfig,
  lang,
  onExitToSite,
}) => {
  const isAr = lang === 'ar';
  const expectedDevPassword = siteConfig.security.devPassword || DEFAULT_SITE_CONFIG.security.devPassword;

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return (
      localStorage.getItem(DEV_AUTH_KEY) === 'true' ||
      sessionStorage.getItem(DEV_AUTH_KEY) === 'true'
    );
  });
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [authError, setAuthError] = useState('');

  const [activeSection, setActiveSection] = useState<DevSection>('overview');
  const [draft, setDraft] = useState<SiteConfig>(siteConfig);
  const [hasUnsaved, setHasUnsaved] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);

  // Sync remote config updates when not actively editing unsaved changes
  useEffect(() => {
    if (!hasUnsaved) {
      setDraft(siteConfig);
    }
  }, [siteConfig, hasUnsaved]);

  // Bookings real-time stream
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [bookingsError, setBookingsError] = useState('');

  // Inline feedback banner
  const [banner, setBanner] = useState<{ type: 'success' | 'warning' | 'error'; text: string } | null>(null);
  const bannerTimerRef = useRef<number | null>(null);

  const showBanner = useCallback((type: 'success' | 'warning' | 'error', text: string) => {
    setBanner({ type, text });
    if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = window.setTimeout(() => setBanner(null), 4000);
  }, []);

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    setLoadingBookings(true);
    const unsub = subscribeToAllBookingsForAdmin(
      event,
      (rows) => {
        setBookings(rows);
        setLoadingBookings(false);
        setBookingsError('');
      },
      (err) => {
        console.error(err);
        setBookingsError(isAr ? 'تعذر تحميل الحجوزات من قاعدة البيانات.' : 'Failed to load bookings.');
        setLoadingBookings(false);
      },
      1000
    );
    return () => unsub();
  }, [isAuthenticated, event, isAr]);

  const updateDraft = useCallback((updater: (prev: SiteConfig) => SiteConfig) => {
    setDraft((prev) => updater(prev));
    setHasUnsaved(true);
  }, []);

  const handleSaveConfig = async (customConfig?: SiteConfig) => {
    const target = customConfig || draft;
    setSavingConfig(true);
    try {
      await saveSiteConfigInDb(target);
      setHasUnsaved(false);
      showBanner('success', isAr ? 'تم حفظ ونشر التغييرات على كل الموقع فوراً ✓' : 'Configuration saved & published live ✓');
    } catch (err) {
      console.error(err);
      showBanner('error', isAr ? 'فشل حفظ الإعدادات في قاعدة البيانات.' : 'Failed to save configuration.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleResetDefaults = async () => {
    setSavingConfig(true);
    try {
      await resetSiteConfigInDb();
      setDraft(DEFAULT_SITE_CONFIG);
      setHasUnsaved(false);
      showBanner('warning', isAr ? 'تم استعادة كل الإعدادات للوضع الافتراضي' : 'Reset all settings to defaults');
    } catch (err) {
      console.error(err);
      showBanner('error', isAr ? 'تعذر استعادة الإعدادات الافتراضية' : 'Failed to reset defaults');
    } finally {
      setSavingConfig(false);
      setConfirmResetOpen(false);
    }
  };

  // Password login handler
  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (loginPassword.trim() === expectedDevPassword) {
      localStorage.setItem(DEV_AUTH_KEY, 'true');
      sessionStorage.setItem(DEV_AUTH_KEY, 'true');
      setIsAuthenticated(true);
      setLoginPassword('');
    } else {
      setAuthError(isAr ? 'كلمة مرور المبرمج غير صحيحة.' : 'Incorrect developer password.');
    }
  };

  const handleLock = () => {
    localStorage.removeItem(DEV_AUTH_KEY);
    sessionStorage.removeItem(DEV_AUTH_KEY);
    setIsAuthenticated(false);
  };

  // Quick URLs
  const originUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const urls = useMemo(
    () => [
      { id: 'home', labelAr: 'موقع الحجز العام', labelEn: 'Public Booking Site', path: '/', url: `${originUrl}/` },
      { id: 'admin', labelAr: 'لوحة التحكم الإدارية', labelEn: 'Admin Panel', path: '/admin', url: `${originUrl}/admin` },
      { id: 'scanner', labelAr: 'صفحة ماسح الـ QR', labelEn: 'QR Scanner', path: '/scanner', url: `${originUrl}/scanner` },
      { id: 'dev', labelAr: 'بوابة المبرمج الشاملة', labelEn: 'Developer Portal', path: '/dev', url: `${originUrl}/dev` },
    ],
    [originUrl]
  );

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyText = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
      showBanner('success', isAr ? 'تم نسخ الرابط' : 'Link copied');
    } catch {
      showBanner('warning', text);
    }
  };

  // Analytics derived strictly from live bookings
  const analytics = useMemo(() => {
    const total = bookings.length;
    const confirmed = bookings.filter((b) => b.status === 'confirmed');
    const cancelled = bookings.filter((b) => b.status === 'cancelled');
    const checkedIn = bookings.filter((b) => b.checkedIn);
    const pending = confirmed.filter((b) => !b.checkedIn);
    const males = confirmed.filter((b) => b.attendee.gender === 'male');
    const females = confirmed.filter((b) => b.attendee.gender === 'female');
    const deacons = confirmed.filter((b) => b.attendee.gender === 'male' && b.attendee.isDeacon);
    const students = confirmed.filter((b) => b.attendee.statusType === 'student');
    const graduates = confirmed.filter((b) => b.attendee.statusType === 'graduate');

    const areaMap = new Map<string, number>();
    confirmed.forEach((b) => {
      const a = b.attendee.area || 'غير محدد';
      areaMap.set(a, (areaMap.get(a) || 0) + 1);
    });
    const areaBreakdown = Array.from(areaMap.entries()).sort((a, b) => b[1] - a[1]);

    const cap = Number(draft.site.maxCapacity) || 0;
    const remaining = cap > 0 ? Math.max(0, cap - confirmed.length) : null;
    const checkInRate = confirmed.length > 0 ? Math.round((checkedIn.length / confirmed.length) * 100) : 0;

    return {
      total,
      confirmedCount: confirmed.length,
      cancelledCount: cancelled.length,
      checkedInCount: checkedIn.length,
      pendingCount: pending.length,
      malesCount: males.length,
      femalesCount: females.length,
      deaconsCount: deacons.length,
      studentsCount: students.length,
      graduatesCount: graduates.length,
      areaBreakdown,
      remaining,
      checkInRate,
    };
  }, [bookings, draft.site.maxCapacity]);

  // Bookings Master section states
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingFilter, setBookingFilter] = useState<'all' | 'confirmed' | 'cancelled' | 'checked-in' | 'pending'>('all');
  const [busyBookingCode, setBusyBookingCode] = useState<string | null>(null);

  const filteredMasterBookings = useMemo(() => {
    const q = toEnglishDigits(bookingSearch).trim().toLowerCase();
    return bookings.filter((b) => {
      if (bookingFilter === 'confirmed' && b.status !== 'confirmed') return false;
      if (bookingFilter === 'cancelled' && b.status !== 'cancelled') return false;
      if (bookingFilter === 'checked-in' && !b.checkedIn) return false;
      if (bookingFilter === 'pending' && (b.checkedIn || b.status !== 'confirmed')) return false;
      if (!q) return true;
      return (
        b.bookingId.includes(q) ||
        b.attendee.fullName.toLowerCase().includes(q) ||
        b.attendee.phone.toLowerCase().includes(q) ||
        (b.attendee.area || '').toLowerCase().includes(q)
      );
    });
  }, [bookings, bookingSearch, bookingFilter]);

  // Add/Edit Booking Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addForm, setAddForm] = useState({
    customCode: '',
    fullName: '',
    phone: '',
    secondaryPhone: '',
    gender: 'male' as 'male' | 'female',
    isDeacon: false,
    area: siteConfig.form.areas[0]?.value || 'الملكة',
    address: '',
    age: '22',
    statusType: 'student' as 'student' | 'graduate',
    status: 'confirmed' as 'confirmed' | 'cancelled',
    checkedIn: false,
  });
  const [addBusy, setAddBusy] = useState(false);

  const [editingMasterBooking, setEditingMasterBooking] = useState<Booking | null>(null);
  const [editMasterForm, setEditMasterForm] = useState({
    fullName: '',
    phone: '',
    secondaryPhone: '',
    gender: 'male' as 'male' | 'female',
    isDeacon: false,
    area: siteConfig.form.areas[0]?.value || 'الملكة',
    address: '',
    age: '22',
    statusType: 'student' as 'student' | 'graduate',
    status: 'confirmed' as 'confirmed' | 'cancelled',
    checkedIn: false,
  });
  const [editMasterBusy, setEditMasterBusy] = useState(false);

  // Confirm modals for destructive bulk operations
  const [bulkActionModal, setBulkActionModal] = useState<null | 'reset-checkins' | 'delete-cancelled' | 'wipe-all'>(null);
  const [wipeConfirmWord, setWipeConfirmWord] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  // Password visibility toggles in Admin & Scanner section
  const [showPasswords, setShowPasswords] = useState({ dev: false, admin: false, scanner: false });

  // Diagnostics states
  const [pingResult, setPingResult] = useState<{ ok: boolean; latencyMs: number; error?: string } | null>(null);
  const [pingBusy, setPingBusy] = useState(false);
  const [rawJsonDraft, setRawJsonDraft] = useState('');
  const [jsonError, setJsonError] = useState('');

  useEffect(() => {
    setRawJsonDraft(JSON.stringify(draft, null, 2));
  }, [draft]);

  const jsonImportRef = useRef<HTMLInputElement | null>(null);

  const handleExportCSV = () => {
    const headers = [
      'الكود',
      'الاسم بالكامل',
      'الموبايل',
      'موبايل إضافي',
      'النوع',
      'شماس',
      'السن',
      'المنطقة',
      'العنوان',
      'الصفة',
      'الحالة',
      'حضر الحفلة',
      'وقت التسجيل',
    ];
    const rows = bookings.map((b) => [
      b.bookingId,
      b.attendee.fullName,
      b.attendee.phone,
      b.attendee.secondaryPhone || '',
      b.attendee.gender === 'female' ? 'بنت' : 'ولد',
      b.attendee.gender === 'male' ? (b.attendee.isDeacon ? 'نعم' : 'لا') : 'لا',
      b.attendee.age || '',
      b.attendee.area || '',
      b.attendee.address || '',
      b.attendee.statusType === 'graduate' ? 'خريج' : 'طالب جامعي',
      b.status === 'cancelled' ? 'ملغي' : 'مؤكد',
      b.checkedIn ? 'حضر' : 'لم يحضر',
      b.bookedAt,
    ]);
    const csvContent =
      '\uFEFF' +
      [headers.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bookings-export-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showBanner('success', isAr ? 'تم تصدير ملف Excel (CSV) بنجاح' : 'CSV exported');
  };

  const handleExportBookingsJSON = () => {
    const blob = new Blob([JSON.stringify(bookings, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bookings-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showBanner('success', isAr ? 'تم تحميل النسخة الاحتياطية JSON' : 'JSON backup downloaded');
  };

  const handleImportBookingsJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed)) {
        showBanner('error', isAr ? 'الملف غير صالح (يجب أن يكون مصفوفة JSON)' : 'Invalid JSON backup array');
        return;
      }
      setBulkBusy(true);
      const count = await importBookingsInDb(event, parsed);
      showBanner('success', isAr ? `تم استيراد ${count} حجز بنجاح` : `Imported ${count} bookings`);
    } catch (err) {
      console.error(err);
      showBanner('error', isAr ? 'تعذر قراءة أو استيراد الملف' : 'Failed to import JSON backup');
    } finally {
      setBulkBusy(false);
      e.target.value = '';
    }
  };

  const handleCreateMasterBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addForm.fullName.trim() || !addForm.phone.trim()) return;
    setAddBusy(true);
    try {
      const created = await createBookingWithOptionalCodeInDb(event, {
        customCode: addForm.customCode.trim() || undefined,
        fullName: addForm.fullName,
        phone: addForm.phone,
        secondaryPhone: addForm.secondaryPhone,
        gender: addForm.gender,
        isDeacon: addForm.isDeacon,
        area: addForm.area,
        address: addForm.address || 'غير محدد',
        age: addForm.age || '20',
        statusType: addForm.statusType,
        status: addForm.status,
        checkedIn: addForm.checkedIn,
      });
      setIsAddModalOpen(false);
      setAddForm((prev) => ({ ...prev, customCode: '', fullName: '', phone: '', secondaryPhone: '', address: '' }));
      showBanner('success', isAr ? `تم إضافة الحجز بنجاح بالكود #${created.bookingId}` : `Created booking #${created.bookingId}`);
    } catch (err) {
      showBanner('error', err instanceof Error ? err.message : isAr ? 'فشل إضافة الحجز' : 'Create failed');
    } finally {
      setAddBusy(false);
    }
  };

  const handleOpenMasterEdit = (b: Booking) => {
    setEditingMasterBooking(b);
    setEditMasterForm({
      fullName: b.attendee.fullName,
      phone: b.attendee.phone,
      secondaryPhone: b.attendee.secondaryPhone || '',
      gender: b.attendee.gender === 'female' ? 'female' : 'male',
      isDeacon: Boolean(b.attendee.isDeacon),
      area: b.attendee.area || draft.form.areas[0]?.value || 'الملكة',
      address: b.attendee.address || '',
      age: b.attendee.age || '20',
      statusType: b.attendee.statusType === 'graduate' ? 'graduate' : 'student',
      status: b.status,
      checkedIn: Boolean(b.checkedIn),
    });
  };

  const handleSaveMasterEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMasterBooking) return;
    setEditMasterBusy(true);
    try {
      const updated: Booking = {
        ...editingMasterBooking,
        status: editMasterForm.status,
        checkedIn: editMasterForm.checkedIn,
        attendee: {
          ...editingMasterBooking.attendee,
          fullName: editMasterForm.fullName,
          phone: editMasterForm.phone,
          secondaryPhone: editMasterForm.secondaryPhone,
          gender: editMasterForm.gender,
          isDeacon: editMasterForm.gender === 'male' ? editMasterForm.isDeacon : false,
          area: editMasterForm.area,
          address: editMasterForm.address,
          age: editMasterForm.age,
          statusType: editMasterForm.statusType,
        },
      };
      await devUpdateFullBookingInDb(updated);
      setEditingMasterBooking(null);
      showBanner('success', isAr ? `تم تحديث الحجز #${updated.bookingId}` : `Updated #${updated.bookingId}`);
    } catch (err) {
      console.error(err);
      showBanner('error', isAr ? 'تعذر حفظ التعديلات' : 'Failed to save edit');
    } finally {
      setEditMasterBusy(false);
    }
  };

  const handleExecuteBulkAction = async () => {
    if (!bulkActionModal) return;
    setBulkBusy(true);
    try {
      if (bulkActionModal === 'reset-checkins') {
        const count = await bulkResetCheckInsInDb(bookings);
        showBanner('warning', isAr ? `تم تصفير حضور ${count} شخص بنجاح` : `Reset ${count} check-ins`);
      } else if (bulkActionModal === 'delete-cancelled') {
        const count = await bulkDeleteCancelledInDb(bookings);
        showBanner('warning', isAr ? `تم حذف ${count} حجز ملغي نهائياً` : `Deleted ${count} cancelled bookings`);
      } else if (bulkActionModal === 'wipe-all') {
        if (wipeConfirmWord.trim().toUpperCase() !== 'DELETE') {
          setBulkBusy(false);
          return;
        }
        const count = await bulkDeleteAllBookingsInDb(bookings);
        showBanner('error', isAr ? `تم مسح جميع الحجوزات (${count})` : `Wiped ${count} bookings`);
      }
      setBulkActionModal(null);
      setWipeConfirmWord('');
    } catch (err) {
      console.error(err);
      showBanner('error', isAr ? 'تعذر تنفيذ العملية الجماعية' : 'Bulk action failed');
    } finally {
      setBulkBusy(false);
    }
  };

  // Developer Auth Screen
  if (!isAuthenticated) {
    return (
      <div
        className="min-h-screen bg-[#0F172A] text-slate-100 flex flex-col items-center justify-center p-4 sm:p-6"
        dir={isAr ? 'rtl' : 'ltr'}
      >
        <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl p-6 sm:p-8 space-y-6 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
              <Terminal className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-black text-white leading-tight">
                {isAr ? 'بوابة المبرمج الشاملة' : 'Developer Master Portal'}
              </h1>
              <p className="text-xs font-medium text-slate-400">
                {isAr ? 'تحكم كامل في موقع الحجز ولوحة التحكم والماسح' : 'Full System & Site Control Center'}
              </p>
            </div>
          </div>

          {authError && (
            <div className="p-3 rounded-xl bg-red-950/70 border border-red-700 text-red-200 text-xs font-bold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                {isAr ? 'كلمة مرور المبرمج (Developer Key)' : 'Developer Password'}
              </label>
              <div className="relative">
                <input
                  type={showLoginPass ? 'text' : 'password'}
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  dir="ltr"
                  autoFocus
                  className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-base font-mono font-bold text-white text-center tracking-widest"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPass((v) => !v)}
                  className="absolute top-1/2 -translate-y-1/2 end-3 p-1 text-slate-400 hover:text-white cursor-pointer"
                  aria-label="Toggle visibility"
                >
                  {showLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              <span>{isAr ? 'دخول بوابة المبرمج' : 'Unlock Developer Portal'}</span>
            </button>
          </form>

          <button
            type="button"
            onClick={onExitToSite}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs border border-slate-700 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {isAr ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
            <span>{isAr ? 'العودة لموقع الحجز' : 'Back to Public Site'}</span>
          </button>
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: DevSection; labelAr: string; labelEn: string; icon: React.ReactNode }> = [
    { id: 'overview', labelAr: 'نظرة عامة والروابط', labelEn: 'Overview & Links', icon: <LayoutGrid className="w-4 h-4 shrink-0" /> },
    { id: 'booking-site', labelAr: 'إعدادات موقع الحجز', labelEn: 'Booking Site Copy', icon: <Globe className="w-4 h-4 shrink-0" /> },
    { id: 'program-form', labelAr: 'البرنامج والمناطق والاستمارة', labelEn: 'Program & Form', icon: <Sliders className="w-4 h-4 shrink-0" /> },
    { id: 'admin-scanner', labelAr: 'لوحة التحكم والماسح والأمان', labelEn: 'Admin, Scanner & Auth', icon: <Shield className="w-4 h-4 shrink-0" /> },
    { id: 'bookings-master', labelAr: 'إدارة الحجوزات الشاملة', labelEn: 'Master Bookings', icon: <Database className="w-4 h-4 shrink-0" /> },
    { id: 'themes', labelAr: 'المظهر والألوان', labelEn: 'Themes & Visuals', icon: <Palette className="w-4 h-4 shrink-0" /> },
    { id: 'diagnostics', labelAr: 'تشخيص النظام و JSON', labelEn: 'System & JSON', icon: <Code2 className="w-4 h-4 shrink-0" /> },
  ];

  const themeOptions: Array<{
    id: SiteThemePreset;
    nameAr: string;
    nameEn: string;
    descAr: string;
    primaryHex: string;
    bgHex: string;
    inkHex: string;
  }> = [
    { id: 'default', nameAr: 'الذهبي الاحتفالي (الافتراضي)', nameEn: 'Festive Gold (Default)', descAr: 'التصميم الأصلي بالكريمي الفاتح والأصفر الذهبي', primaryHex: '#FACC15', bgHex: '#F8F7F4', inkHex: '#111113' },
    { id: 'royal', nameAr: 'الأزرق الملكي', nameEn: 'Royal Sapphire', descAr: 'أزرق احترافي عالي التباين مع خلفية هادئة', primaryHex: '#2563EB', bgHex: '#F3F6FA', inkHex: '#0F172A' },
    { id: 'emerald', nameAr: 'الزمردي الحديث', nameEn: 'Modern Emerald', descAr: 'أخضر زمردي مشرق يناسب احتفالات الشباب', primaryHex: '#10B981', bgHex: '#F2FAF6', inkHex: '#062E22' },
    { id: 'crimson', nameAr: 'القرمزي الاحتفالي', nameEn: 'Festive Crimson', descAr: 'لون قرمزي ملكي مع أزرار واضحة', primaryHex: '#E11D48', bgHex: '#FDF5F5', inkHex: '#111113' },
    { id: 'midnight', nameAr: 'الداكن العصري', nameEn: 'Midnight Accent', descAr: 'أزرار داكنة فخمة تنعكس للذهبي عند التمرير', primaryHex: '#18181B', bgHex: '#F4F4F5', inkHex: '#111113' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col" dir={isAr ? 'rtl' : 'ltr'}>
      {/* Enterprise Top Bar */}
      <header className="sticky top-0 z-40 bg-slate-950 text-white border-b border-slate-800">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
              <Terminal className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-black text-white whitespace-nowrap truncate">
                {isAr ? 'بوابة المبرمج الشاملة' : 'Developer Master Console'}
              </h1>
              <p className="text-[11px] text-slate-400 whitespace-nowrap truncate">
                {isAr ? 'كنيسة الملاك روفائيل · تحكم كامل في الحجز والإدارة' : 'Full Booking & Admin Control'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {hasUnsaved && (
              <button
                type="button"
                onClick={() => void handleSaveConfig()}
                disabled={savingConfig}
                className="px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                {savingConfig ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>{isAr ? 'حفظ ونشر الآن' : 'Save & Publish'}</span>
              </button>
            )}

            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5 text-amber-400" />
              <span>{isAr ? 'موقع الحجز' : 'Booking Site'}</span>
            </a>

            <a
              href="/admin"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold whitespace-nowrap"
            >
              <Shield className="w-3.5 h-3.5 text-emerald-400" />
              <span>{isAr ? 'لوحة التحكم' : 'Admin'}</span>
            </a>

            <button
              type="button"
              onClick={onExitToSite}
              className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              {isAr ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{isAr ? 'خروج' : 'Exit'}</span>
            </button>

            <button
              type="button"
              onClick={handleLock}
              className="p-2 rounded-lg bg-slate-800 hover:bg-red-600 text-slate-200 hover:text-white transition-colors cursor-pointer"
              title={isAr ? 'قفل بوابة المبرمج' : 'Lock Portal'}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Unsaved Sticky Prompt Bar */}
      {hasUnsaved && (
        <div className="bg-amber-50 border-b border-amber-300 px-4 sm:px-6 py-2.5">
          <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-amber-950">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                {isAr
                  ? 'يوجد تعديلات غير محفوظة. اضغط "حفظ ونشر التغييرات" لتطبيقها على كل الموقع فوراً.'
                  : 'You have unsaved changes. Click Save & Publish to push them live.'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setDraft(siteConfig);
                  setHasUnsaved(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-100 cursor-pointer"
              >
                {isAr ? 'تراجع' : 'Discard'}
              </button>
              <button
                type="button"
                onClick={() => void handleSaveConfig()}
                disabled={savingConfig}
                className="px-4 py-1.5 rounded-lg bg-slate-900 hover:bg-black text-amber-400 text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {savingConfig ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>{isAr ? 'حفظ ونشر التغييرات' : 'Save & Publish'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Feedback Banner */}
      {banner && (
        <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 pt-4">
          <div
            className={`px-4 py-3 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-between gap-3 ${
              banner.type === 'success'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : banner.type === 'warning'
                ? 'bg-amber-50 border-amber-300 text-amber-900'
                : 'bg-red-50 border-red-300 text-red-900'
            }`}
          >
            <div className="flex items-center gap-2">
              {banner.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              )}
              <span>{banner.text}</span>
            </div>
            <button type="button" onClick={() => setBanner(null)} className="p-1 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Workspace Container: Sidebar + Main Viewport */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto flex flex-col lg:flex-row gap-6 px-4 sm:px-6 py-6">
        {/* Sidebar Navigation */}
        <aside className="lg:w-[260px] shrink-0">
          <nav className="bg-white border border-slate-200 rounded-2xl p-2 flex lg:flex-col gap-1 overflow-x-auto">
            {navItems.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-slate-900 text-amber-400'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {item.icon}
                  <span>{isAr ? item.labelAr : item.labelEn}</span>
                </button>
              );
            })}
          </nav>

          {/* Compact Save Box in Sidebar */}
          <div className="hidden lg:block mt-4 bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <p className="text-xs font-bold text-slate-500">
              {isAr ? 'نشر الإعدادات المباشر' : 'Live Publish'}
            </p>
            <button
              type="button"
              onClick={() => void handleSaveConfig()}
              disabled={savingConfig}
              className="w-full py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {savingConfig ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{isAr ? 'حفظ كل الإعدادات' : 'Save All Settings'}</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="w-full py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isAr ? 'استعادة الافتراضي' : 'Reset Defaults'}</span>
            </button>
          </div>
        </aside>

        {/* Main Content Viewport */}
        <main className="flex-1 min-w-0 space-y-6">
          {/* ==================== 1. OVERVIEW & LINKS ==================== */}
          {activeSection === 'overview' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-black text-slate-900">
                  {isAr ? 'نظرة عامة والتحكم السريع' : 'Overview & Quick Controls'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  {isAr ? 'إحصائيات مباشرة من قاعدة البيانات وروابط الوصول السريع لكل أقسام النظام' : 'Live Firestore metrics and instant master controls'}
                </p>
              </div>

              {/* Quick Portal Links */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                {urls.map((u) => (
                  <div key={u.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                    <div>
                      <p className="text-xs font-black text-slate-900">{isAr ? u.labelAr : u.labelEn}</p>
                      <p dir="ltr" className="text-xs font-mono text-slate-500 mt-0.5 text-start truncate">
                        {u.path}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void copyText(u.url, u.id)}
                        className="flex-1 py-1.5 px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {copiedId === u.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedId === u.id ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ' : 'Copy'}</span>
                      </button>
                      <a
                        href={u.path}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="py-1.5 px-2.5 rounded-lg bg-slate-900 hover:bg-black text-amber-400 text-xs font-bold flex items-center gap-1"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>{isAr ? 'فتح' : 'Open'}</span>
                      </a>
                    </div>
                  </div>
                ))}
              </div>

              {/* Master Instant Switches */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-amber-500" />
                    <span>{isAr ? 'مفاتيح التحكم الفورية في النظام' : 'Master System Switches'}</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => void handleSaveConfig()}
                    disabled={savingConfig || !hasUnsaved}
                    className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-black text-amber-400 text-xs font-black disabled:opacity-40 cursor-pointer"
                  >
                    {savingConfig ? <Loader2 className="w-3.5 h-3.5 animate-spin inline me-1" /> : null}
                    {isAr ? 'حفظ التبديلات' : 'Apply Switches'}
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  <SwitchTile
                    title={isAr ? 'استقبال حجوزات جديدة' : 'Booking Open'}
                    desc={isAr ? 'فتح أو إغلاق زر التسجيل للجمهور' : 'Allow new reservations'}
                    checked={draft.site.isBookingOpen}
                    onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, isBookingOpen: v } }))}
                  />
                  <SwitchTile
                    title={isAr ? 'وضع الصيانة الشامل' : 'Maintenance Mode'}
                    desc={isAr ? 'إظهار صفحة صيانة بدلاً من موقع الحجز' : 'Show maintenance page to visitors'}
                    checked={draft.site.isMaintenanceMode}
                    dangerIfOn
                    onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, isMaintenanceMode: v } }))}
                  />
                  <SwitchTile
                    title={isAr ? 'صفحة كود التعريف' : 'Lookup Code Page'}
                    desc={isAr ? 'السماح بالبحث عن التذكرة بالكود' : 'Enable code lookup access'}
                    checked={draft.site.lookupEnabled}
                    onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, lookupEnabled: v } }))}
                  />
                  <SwitchTile
                    title={isAr ? 'لوحة التحكم (/admin)' : 'Admin Panel (/admin)'}
                    desc={isAr ? 'تشغيل أو إيقاف دخول المشرفين' : 'Enable or pause admin panel'}
                    checked={draft.adminControl.enabled}
                    onChange={(v) => updateDraft((c) => ({ ...c, adminControl: { ...c.adminControl, enabled: v } }))}
                  />
                  <SwitchTile
                    title={isAr ? 'ماسح التذاكر (/scanner)' : 'QR Scanner (/scanner)'}
                    desc={isAr ? 'تشغيل أو إيقاف كاميرا الفحص' : 'Enable standalone QR scanner'}
                    checked={draft.scannerControl.enabled}
                    onChange={(v) => updateDraft((c) => ({ ...c, scannerControl: { ...c.scannerControl, enabled: v } }))}
                  />
                  <SwitchTile
                    title={isAr ? 'قسم برنامج الحفلة' : 'Program Banner'}
                    desc={isAr ? 'إظهار فقرات الحفلة بالصفحة الرئيسية' : 'Show event program section'}
                    checked={draft.program.showProgramSection}
                    onChange={(v) => updateDraft((c) => ({ ...c, program: { ...c.program, showProgramSection: v } }))}
                  />
                </div>
              </div>

              {/* Real-time Stats Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <StatCard label={isAr ? 'إجمالي الحجوزات' : 'Total'} value={analytics.total} />
                <StatCard label={isAr ? 'المؤكدة' : 'Confirmed'} value={analytics.confirmedCount} tone="emerald" />
                <StatCard label={isAr ? 'الملغاة' : 'Cancelled'} value={analytics.cancelledCount} tone="red" />
                <StatCard label={isAr ? 'حضروا الحفلة' : 'Checked In'} value={analytics.checkedInCount} sub={`${analytics.checkInRate}%`} tone="emerald" />
                <StatCard label={isAr ? 'لم يحضروا بعد' : 'Pending'} value={analytics.pendingCount} tone="amber" />
                <StatCard
                  label={isAr ? 'المتبقي من السعة' : 'Remaining'}
                  value={analytics.remaining !== null ? analytics.remaining : '∞'}
                  sub={draft.site.maxCapacity > 0 ? `/ ${draft.site.maxCapacity}` : isAr ? 'مفتوح' : 'Unlimited'}
                />
              </div>

              {/* Breakdown Analytics */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                  <h3 className="text-sm font-black text-slate-900">
                    {isAr ? 'التوزيع الديموغرافي للحضور المؤكدين' : 'Confirmed Demographics'}
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <p className="text-xs text-slate-500 font-bold">{isAr ? 'شباب (أولاد)' : 'Males'}</p>
                      <p className="text-xl font-black tabular-nums text-slate-900 mt-1">{analytics.malesCount}</p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <p className="text-xs text-slate-500 font-bold">{isAr ? 'بنات' : 'Females'}</p>
                      <p className="text-xl font-black tabular-nums text-slate-900 mt-1">{analytics.femalesCount}</p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <p className="text-xs text-slate-500 font-bold">{isAr ? 'شمامسة' : 'Deacons'}</p>
                      <p className="text-xl font-black tabular-nums text-amber-600 mt-1">{analytics.deaconsCount}</p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <p className="text-xs text-slate-500 font-bold">{isAr ? 'طلبة / خريجين' : 'Stud / Grad'}</p>
                      <p className="text-xl font-black tabular-nums text-slate-900 mt-1">
                        {analytics.studentsCount} / {analytics.graduatesCount}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                  <h3 className="text-sm font-black text-slate-900">
                    {isAr ? 'توزيع المناطق الجغرافية' : 'Registrations by Area'}
                  </h3>
                  {analytics.areaBreakdown.length === 0 ? (
                    <p className="text-xs text-slate-400 py-4 text-center">
                      {isAr ? 'لا توجد حجوزات بعد' : 'No data yet'}
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {analytics.areaBreakdown.map(([areaName, count]) => {
                        const pct = analytics.confirmedCount > 0 ? Math.round((count / analytics.confirmedCount) * 100) : 0;
                        return (
                          <div key={areaName} className="space-y-1">
                            <div className="flex items-center justify-between text-xs font-bold">
                              <span className="text-slate-800">{areaName}</span>
                              <span className="font-mono tabular-nums text-slate-600">
                                {count} ({pct}%)
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                              <div className="h-full bg-amber-400 rounded-full" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ==================== 2. BOOKING SITE COPY & SETTINGS ==================== */}
          {activeSection === 'booking-site' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-black text-slate-900">
                    {isAr ? 'التحكم الكامل في موقع الحجز' : 'Booking Site Content & Rules'}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                    {isAr ? 'تعديل كل النصوص والمواعيد وسعة الحجز ووضع الصيانة والتنبيهات والفوتر' : 'Edit all text, schedule, capacity limits, notices, and footer'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSaveConfig()}
                  disabled={savingConfig}
                  className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-black text-amber-400 font-black text-xs flex items-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{isAr ? 'حفظ ونشر التعديلات' : 'Save Changes'}</span>
                </button>
              </div>

              {/* Status, Capacity & Maintenance */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <h3 className="text-sm font-black text-slate-900 border-b border-slate-100 pb-2.5">
                  {isAr ? '1. حالة الحجز، السعة القصوى، ووضع الصيانة' : '1. Booking Status, Capacity & Maintenance'}
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <FieldInput
                    label={isAr ? 'الحد الأقصى للتذاكر (0 = مفتوح بلا حد)' : 'Max Capacity (0 = Unlimited)'}
                    type="number"
                    dir="ltr"
                    value={String(draft.site.maxCapacity)}
                    onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, maxCapacity: Math.max(0, Number(v) || 0) } }))}
                  />
                  <FieldInput
                    label={isAr ? 'شارة الحالة أعلى الكارت (عربي)' : 'Status Badge (AR)'}
                    value={draft.site.statusBadgeAr}
                    onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, statusBadgeAr: v } }))}
                  />
                  <FieldInput
                    label={isAr ? 'شارة الحالة أعلى الكارت (إنجليزي)' : 'Status Badge (EN)'}
                    dir="ltr"
                    value={draft.site.statusBadgeEn}
                    onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, statusBadgeEn: v } }))}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  <FieldInput
                    label={isAr ? 'عنوان رسالة إغلاق الحجز (عربي)' : 'Booking Closed Title (AR)'}
                    value={draft.site.bookingClosedTitleAr}
                    onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, bookingClosedTitleAr: v } }))}
                  />
                  <FieldInput
                    label={isAr ? 'تفاصيل رسالة إغلاق الحجز (عربي)' : 'Booking Closed Message (AR)'}
                    value={draft.site.bookingClosedMessageAr}
                    onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, bookingClosedMessageAr: v } }))}
                  />
                  <FieldInput
                    label={isAr ? 'عنوان وضع الصيانة (عربي)' : 'Maintenance Title (AR)'}
                    value={draft.site.maintenanceTitleAr}
                    onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, maintenanceTitleAr: v } }))}
                  />
                  <FieldInput
                    label={isAr ? 'نص وضع الصيانة (عربي)' : 'Maintenance Message (AR)'}
                    value={draft.site.maintenanceMessageAr}
                    onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, maintenanceMessageAr: v } }))}
                  />
                </div>
              </div>

              {/* Hero & Welcome */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <h3 className="text-sm font-black text-slate-900 border-b border-slate-100 pb-2.5">
                  {isAr ? '2. الواجهة الرئيسية ونص الترحيب' : '2. Hero Headline & Welcome Banner'}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FieldInput label={isAr ? 'اسم الكنيسة (عربي)' : 'Church Name (AR)'} value={draft.site.churchNameAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, churchNameAr: v } }))} />
                  <FieldInput label={isAr ? 'اسم الكنيسة (إنجليزي)' : 'Church Name (EN)'} dir="ltr" value={draft.site.churchNameEn} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, churchNameEn: v } }))} />
                  <FieldInput label={isAr ? 'العنوان الرئيسي (عربي)' : 'Hero Title (AR)'} value={draft.site.heroTitleAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, heroTitleAr: v } }))} />
                  <FieldInput label={isAr ? 'العنوان الفرعي / الاجتماع (عربي)' : 'Hero Subtitle (AR)'} value={draft.site.heroSubtitleAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, heroSubtitleAr: v } }))} />
                  <FieldInput label={isAr ? 'العنوان الرئيسي (إنجليزي)' : 'Hero Title (EN)'} dir="ltr" value={draft.site.heroTitleEn} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, heroTitleEn: v } }))} />
                  <FieldInput label={isAr ? 'العنوان الفرعي (إنجليزي)' : 'Hero Subtitle (EN)'} dir="ltr" value={draft.site.heroSubtitleEn} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, heroSubtitleEn: v } }))} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                  <FieldInput label={isAr ? 'بداية نص الترحيب (عربي)' : 'Welcome Lead (AR)'} value={draft.site.welcomeTitleAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, welcomeTitleAr: v } }))} />
                  <FieldInput label={isAr ? 'الكلمة المظللة بالأصفر (عربي)' : 'Highlighted Word (AR)'} value={draft.site.welcomeHighlightAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, welcomeHighlightAr: v } }))} />
                  <FieldInput label={isAr ? 'وصف الترحيب (عربي)' : 'Welcome Desc (AR)'} value={draft.site.welcomeDescAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, welcomeDescAr: v } }))} />
                </div>
              </div>

              {/* Date, Time, Venue & Countdown */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <h3 className="text-sm font-black text-slate-900 border-b border-slate-100 pb-2.5">
                  {isAr ? '3. الموعد والمكان والعد التنازلي' : '3. Event Schedule, Venue & Countdown'}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <FieldInput label={isAr ? 'تاريخ الحفلة (عربي)' : 'Date (AR)'} value={draft.site.eventDateAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, eventDateAr: v } }))} />
                  <FieldInput label={isAr ? 'التاريخ بالأرقام' : 'Numeric Date'} dir="ltr" value={draft.site.eventDateNumeric} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, eventDateNumeric: v } }))} />
                  <FieldInput label={isAr ? 'تاريخ الحفلة (إنجليزي)' : 'Date (EN)'} dir="ltr" value={draft.site.eventDateEn} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, eventDateEn: v } }))} />
                  <FieldInput label={isAr ? 'وقت البداية (عربي)' : 'Start Time (AR)'} value={draft.site.eventTimeAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, eventTimeAr: v } }))} />
                  <FieldInput label={isAr ? 'وقت فتح الأبواب (عربي)' : 'Doors Open (AR)'} value={draft.site.doorsTimeAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, doorsTimeAr: v } }))} />
                  <FieldInput label={isAr ? 'رسوم الدخول (عربي)' : 'Admission Text (AR)'} value={draft.site.admissionValueAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, admissionValueAr: v } }))} />
                  <FieldInput label={isAr ? 'المكان المختصر (عربي)' : 'Venue Short (AR)'} value={draft.site.venueShortAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, venueShortAr: v } }))} />
                  <FieldInput label={isAr ? 'المكان بالتفصيل (عربي)' : 'Venue Full (AR)'} value={draft.site.venueFullAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, venueFullAr: v } }))} />
                  <FieldInput label={isAr ? 'موعد العد التنازلي (ISO Date)' : 'Countdown Target ISO'} dir="ltr" value={draft.site.countdownTargetIso} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, countdownTargetIso: v } }))} />
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-4">
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.site.showCountdown}
                      onChange={(e) => updateDraft((c) => ({ ...c, site: { ...c.site, showCountdown: e.target.checked } }))}
                      className="w-4 h-4 accent-slate-900"
                    />
                    <span>{isAr ? 'إظهار العد التنازلي في الرئيسية' : 'Show live countdown timer'}</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.site.showAttentionNotice}
                      onChange={(e) => updateDraft((c) => ({ ...c, site: { ...c.site, showAttentionNotice: e.target.checked } }))}
                      className="w-4 h-4 accent-slate-900"
                    />
                    <span>{isAr ? 'إظهار شريط التنبيه المهم' : 'Show attention notice banner'}</span>
                  </label>
                </div>
              </div>

              {/* Attention Notice & Footer */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <h3 className="text-sm font-black text-slate-900 border-b border-slate-100 pb-2.5">
                  {isAr ? '4. شريط التنبيه والفوتر' : '4. Attention Notice & Footer'}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <FieldInput label={isAr ? 'وسم التنبيه (عربي)' : 'Notice Tag (AR)'} value={draft.site.attentionTagAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, attentionTagAr: v } }))} />
                  <FieldInput label={isAr ? 'عنوان التنبيه (عربي)' : 'Notice Title (AR)'} value={draft.site.attentionTitleAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, attentionTitleAr: v } }))} />
                  <FieldInput label={isAr ? 'وصف التنبيه (عربي)' : 'Notice Desc (AR)'} value={draft.site.attentionDescAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, attentionDescAr: v } }))} />
                  <FieldInput label={isAr ? 'نص الحقوق في الفوتر (عربي)' : 'Footer Copyright (AR)'} value={draft.site.copyrightTextAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, copyrightTextAr: v } }))} />
                  <FieldInput label={isAr ? 'اسم المطور في الفوتر (عربي)' : 'Developer Credit (AR)'} value={draft.site.developerCreditNameAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, developerCreditNameAr: v } }))} />
                  <FieldInput label={isAr ? 'رابط حساب المطور' : 'Developer Credit URL'} dir="ltr" value={draft.site.developerCreditUrl} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, developerCreditUrl: v } }))} />
                </div>
              </div>
            </div>
          )}

          {/* ==================== 3. PROGRAM, AREAS & FORM CONTROL ==================== */}
          {activeSection === 'program-form' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-black text-slate-900">
                    {isAr ? 'إدارة البرنامج والمناطق واستمارة الحجز' : 'Program, Areas & Registration Form'}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                    {isAr ? 'تحكم في فقرات الحفل، المناطق المتاحة في الحجز، والحقول المطلوبة' : 'Manage event segments, areas list, and form rules'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSaveConfig()}
                  disabled={savingConfig}
                  className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-black text-amber-400 font-black text-xs flex items-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{isAr ? 'حفظ التعديلات' : 'Save Changes'}</span>
                </button>
              </div>

              {/* Form Fields Toggle Controls */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <h3 className="text-sm font-black text-slate-900 border-b border-slate-100 pb-2.5">
                  {isAr ? 'حقول استمارة الحجز وصلاحيات التعديل' : 'Form Fields & User Permissions'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <SwitchTile
                    title={isAr ? 'الموبايل الثاني / واتساب' : 'Secondary Phone'}
                    desc={isAr ? 'إظهار خانة الموبايل الإضافي' : 'Show secondary phone field'}
                    checked={draft.form.showSecondaryPhone}
                    onChange={(v) => updateDraft((c) => ({ ...c, form: { ...c.form, showSecondaryPhone: v } }))}
                  />
                  <SwitchTile
                    title={isAr ? 'سؤال: هل أنت شماس؟' : 'Deacon Question'}
                    desc={isAr ? 'يظهر عند اختيار (ولد)' : 'Shown for male attendees'}
                    checked={draft.form.showDeaconQuestion}
                    onChange={(v) => updateDraft((c) => ({ ...c, form: { ...c.form, showDeaconQuestion: v } }))}
                  />
                  <SwitchTile
                    title={isAr ? 'خانة السن' : 'Age Field'}
                    desc={isAr ? 'إظهار وإلزام خانة العمر' : 'Show age field'}
                    checked={draft.form.showAgeField}
                    onChange={(v) => updateDraft((c) => ({ ...c, form: { ...c.form, showAgeField: v } }))}
                  />
                  <SwitchTile
                    title={isAr ? 'خانة العنوان بالتفصيل' : 'Address Field'}
                    desc={isAr ? 'إظهار خانة الشارع والعمارة' : 'Show detailed address field'}
                    checked={draft.form.showAddressField}
                    onChange={(v) => updateDraft((c) => ({ ...c, form: { ...c.form, showAddressField: v } }))}
                  />
                  <SwitchTile
                    title={isAr ? 'طالب جامعي أم خريج؟' : 'Student / Graduate'}
                    desc={isAr ? 'إظهار الاختيار في الاستمارة' : 'Show status type toggle'}
                    checked={draft.form.showStatusTypeField}
                    onChange={(v) => updateDraft((c) => ({ ...c, form: { ...c.form, showStatusTypeField: v } }))}
                  />
                  <SwitchTile
                    title={isAr ? 'السماح للمستخدم بتعديل بياناته' : 'Allow User Edit'}
                    desc={isAr ? 'من داخل صفحة كود التعريف' : 'Allow editing via Lookup Code'}
                    checked={draft.form.allowUserEditBooking}
                    onChange={(v) => updateDraft((c) => ({ ...c, form: { ...c.form, allowUserEditBooking: v } }))}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <FieldInput
                    label={isAr ? 'أقل سن مسموح به' : 'Min Age'}
                    type="number"
                    dir="ltr"
                    value={String(draft.form.minAge)}
                    onChange={(v) => updateDraft((c) => ({ ...c, form: { ...c.form, minAge: Math.max(5, Number(v) || 10) } }))}
                  />
                  <FieldInput
                    label={isAr ? 'أقصى سن مسموح به' : 'Max Age'}
                    type="number"
                    dir="ltr"
                    value={String(draft.form.maxAge)}
                    onChange={(v) => updateDraft((c) => ({ ...c, form: { ...c.form, maxAge: Math.min(99, Number(v) || 99) } }))}
                  />
                </div>
              </div>

              {/* Areas Dynamic Manager */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-amber-500" />
                    <span>{isAr ? 'المناطق السكنية في الاستمارة' : 'Neighborhood Areas'}</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      updateDraft((c) => ({
                        ...c,
                        form: {
                          ...c.form,
                          areas: [
                            ...c.form.areas,
                            { value: `منطقة جديدة ${c.form.areas.length + 1}`, labelAr: 'منطقة جديدة', labelEn: 'New Area' },
                          ],
                        },
                      }))
                    }
                    className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-black text-amber-400 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isAr ? 'إضافة منطقة' : 'Add Area'}</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {draft.form.areas.map((areaItem, index) => (
                    <div key={`${areaItem.value}-${index}`} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                      <div className="md:col-span-5">
                        <input
                          type="text"
                          value={areaItem.labelAr}
                          onChange={(e) => {
                            const val = e.target.value;
                            updateDraft((c) => {
                              const next = [...c.form.areas];
                              next[index] = { ...next[index], labelAr: val, value: val };
                              return { ...c, form: { ...c.form, areas: next } };
                            });
                          }}
                          placeholder={isAr ? 'الاسم بالعربي' : 'Arabic Name'}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs font-bold"
                        />
                      </div>
                      <div className="md:col-span-5">
                        <input
                          type="text"
                          dir="ltr"
                          value={areaItem.labelEn}
                          onChange={(e) => {
                            const val = e.target.value;
                            updateDraft((c) => {
                              const next = [...c.form.areas];
                              next[index] = { ...next[index], labelEn: val };
                              return { ...c, form: { ...c.form, areas: next } };
                            });
                          }}
                          placeholder="English Name"
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs font-bold"
                        />
                      </div>
                      <div className="md:col-span-2 flex items-center justify-end gap-1">
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() =>
                            updateDraft((c) => {
                              const next = [...c.form.areas];
                              [next[index - 1], next[index]] = [next[index], next[index - 1]];
                              return { ...c, form: { ...c.form, areas: next } };
                            })
                          }
                          className="p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={index === draft.form.areas.length - 1}
                          onClick={() =>
                            updateDraft((c) => {
                              const next = [...c.form.areas];
                              [next[index + 1], next[index]] = [next[index], next[index + 1]];
                              return { ...c, form: { ...c.form, areas: next } };
                            })
                          }
                          className="p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={draft.form.areas.length <= 1}
                          onClick={() =>
                            updateDraft((c) => ({
                              ...c,
                              form: { ...c.form, areas: c.form.areas.filter((_, i) => i !== index) },
                            }))
                          }
                          className="p-1.5 rounded-lg bg-red-50 border border-red-200 text-red-600 hover:bg-red-600 hover:text-white disabled:opacity-40 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Program Segments Manager */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <h3 className="text-sm font-black text-slate-900">
                    {isAr ? 'فقرات برنامج الحفلة (Program Banner)' : 'Event Program Segments'}
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      updateDraft((c) => {
                        const num = String(c.program.segments.length + 1).padStart(2, '0');
                        return {
                          ...c,
                          program: {
                            ...c.program,
                            segments: [
                              ...c.program.segments,
                              {
                                id: `seg-${Date.now()}`,
                                number: num,
                                titleAr: 'فقرة جديدة',
                                titleEn: 'New Segment',
                                kickerAr: 'فقرة مميزة',
                                kickerEn: 'Special Segment',
                                descAr: 'وصف مختصر للفقرة الجديدة.',
                                descEn: 'Short description for this segment.',
                                visualType: 'spiritual',
                              },
                            ],
                          },
                        };
                      })
                    }
                    className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-black text-amber-400 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isAr ? 'إضافة فقرة' : 'Add Segment'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FieldInput
                    label={isAr ? 'العنوان المصغر للبرنامج (عربي)' : 'Program Kicker (AR)'}
                    value={draft.program.sectionKickerAr}
                    onChange={(v) => updateDraft((c) => ({ ...c, program: { ...c.program, sectionKickerAr: v } }))}
                  />
                  <FieldInput
                    label={isAr ? 'عنوان قسم البرنامج (عربي)' : 'Program Title (AR)'}
                    value={draft.program.sectionTitleAr}
                    onChange={(v) => updateDraft((c) => ({ ...c, program: { ...c.program, sectionTitleAr: v } }))}
                  />
                </div>

                <div className="space-y-3">
                  {draft.program.segments.map((seg, idx) => (
                    <div key={seg.id} className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-black text-amber-700 bg-amber-100 px-2 py-0.5 rounded">
                          #{seg.number}
                        </span>
                        <div className="flex items-center gap-2">
                          <select
                            value={seg.visualType}
                            onChange={(e) => {
                              const vt = e.target.value as 'blacklight' | 'sketch' | 'spiritual';
                              updateDraft((c) => {
                                const next = [...c.program.segments];
                                next[idx] = { ...next[idx], visualType: vt };
                                return { ...c, program: { ...c.program, segments: next } };
                              });
                            }}
                            className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold"
                          >
                            <option value="blacklight">{isAr ? 'تصميم مسرح أسود' : 'Blacklight Stage'}</option>
                            <option value="sketch">{isAr ? 'تصميم سكتش وألعاب' : 'Sketch & Games'}</option>
                            <option value="spiritual">{isAr ? 'تصميم كلمة روحية' : 'Spiritual Visual'}</option>
                          </select>
                          <button
                            type="button"
                            disabled={draft.program.segments.length <= 1}
                            onClick={() =>
                              updateDraft((c) => ({
                                ...c,
                                program: {
                                  ...c.program,
                                  segments: c.program.segments
                                    .filter((_, i) => i !== idx)
                                    .map((s, i) => ({ ...s, number: String(i + 1).padStart(2, '0') })),
                                },
                              }))
                            }
                            className="p-1.5 rounded-lg bg-red-50 border border-red-200 text-red-600 hover:bg-red-600 hover:text-white disabled:opacity-40 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <FieldInput
                          label={isAr ? 'اسم الفقرة (عربي)' : 'Title (AR)'}
                          value={seg.titleAr}
                          onChange={(v) =>
                            updateDraft((c) => {
                              const next = [...c.program.segments];
                              next[idx] = { ...next[idx], titleAr: v };
                              return { ...c, program: { ...c.program, segments: next } };
                            })
                          }
                        />
                        <FieldInput
                          label={isAr ? 'اسم الفقرة (إنجليزي)' : 'Title (EN)'}
                          dir="ltr"
                          value={seg.titleEn}
                          onChange={(v) =>
                            updateDraft((c) => {
                              const next = [...c.program.segments];
                              next[idx] = { ...next[idx], titleEn: v };
                              return { ...c, program: { ...c.program, segments: next } };
                            })
                          }
                        />
                        <FieldInput
                          label={isAr ? 'التفصيلة أسفل الرسمة (عربي)' : 'Caption (AR)'}
                          value={seg.kickerAr}
                          onChange={(v) =>
                            updateDraft((c) => {
                              const next = [...c.program.segments];
                              next[idx] = { ...next[idx], kickerAr: v };
                              return { ...c, program: { ...c.program, segments: next } };
                            })
                          }
                        />
                        <FieldInput
                          label={isAr ? 'الوصف (عربي)' : 'Description (AR)'}
                          value={seg.descAr}
                          onChange={(v) =>
                            updateDraft((c) => {
                              const next = [...c.program.segments];
                              next[idx] = { ...next[idx], descAr: v };
                              return { ...c, program: { ...c.program, segments: next } };
                            })
                          }
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ==================== 4. ADMIN & SCANNER CONTROL ==================== */}
          {activeSection === 'admin-scanner' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-black text-slate-900">
                    {isAr ? 'التحكم في لوحة الإدارة والماسح وكلمات المرور' : 'Admin, Scanner & Security Control'}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                    {isAr ? 'تغيير باسوردات الدخول وتحديد صلاحيات المشرفين وإعدادات يوم الحفلة والماسح' : 'Configure passwords, admin permissions, event day banner, and QR scanner options'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSaveConfig()}
                  disabled={savingConfig}
                  className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-black text-amber-400 font-black text-xs flex items-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{isAr ? 'حفظ التعديلات' : 'Save Changes'}</span>
                </button>
              </div>

              {/* Passwords */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-2.5">
                  <KeyRound className="w-4 h-4 text-amber-500" />
                  <span>{isAr ? 'كلمات المرور (Passwords)' : 'Portal Access Passwords'}</span>
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <PasswordInput
                    label={isAr ? 'كلمة مرور المبرمج (/dev)' : 'Developer Password (/dev)'}
                    value={draft.security.devPassword}
                    show={showPasswords.dev}
                    onToggle={() => setShowPasswords((p) => ({ ...p, dev: !p.dev }))}
                    onChange={(v) => updateDraft((c) => ({ ...c, security: { ...c.security, devPassword: v } }))}
                  />
                  <PasswordInput
                    label={isAr ? 'كلمة مرور لوحة التحكم (/admin)' : 'Admin Password (/admin)'}
                    value={draft.security.adminPassword}
                    show={showPasswords.admin}
                    onToggle={() => setShowPasswords((p) => ({ ...p, admin: !p.admin }))}
                    onChange={(v) => updateDraft((c) => ({ ...c, security: { ...c.security, adminPassword: v } }))}
                  />
                  <PasswordInput
                    label={isAr ? 'كلمة مرور الماسح (/scanner)' : 'Scanner Password (/scanner)'}
                    value={draft.scannerControl ? draft.security.scannerPassword : ''}
                    show={showPasswords.scanner}
                    onToggle={() => setShowPasswords((p) => ({ ...p, scanner: !p.scanner }))}
                    onChange={(v) => updateDraft((c) => ({ ...c, security: { ...c.security, scannerPassword: v } }))}
                  />
                </div>
              </div>

              {/* Admin Panel Settings */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <h3 className="text-sm font-black text-slate-900 border-b border-slate-100 pb-2.5">
                  {isAr ? 'إعدادات وصلاحيات لوحة التحكم (/admin)' : 'Admin Dashboard Settings'}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <SwitchTile
                    title={isAr ? 'تبويب قائمة المسجلين' : 'Registrations Tab'}
                    desc={isAr ? 'إظهار تبويب القائمة الأولى' : 'Show Registrations tab'}
                    checked={draft.adminControl.showListTab}
                    onChange={(v) => updateDraft((c) => ({ ...c, adminControl: { ...c.adminControl, showListTab: v } }))}
                  />
                  <SwitchTile
                    title={isAr ? 'تبويب يوم الحفلة' : 'Event Day Tab'}
                    desc={isAr ? 'إظهار تبويب الحضور والماسح' : 'Show Event Day tab'}
                    checked={draft.adminControl.showEventDayTab}
                    onChange={(v) => updateDraft((c) => ({ ...c, adminControl: { ...c.adminControl, showEventDayTab: v } }))}
                  />
                  <SwitchTile
                    title={isAr ? 'سماح المشرف بالتعديل' : 'Allow Edit'}
                    desc={isAr ? 'تفعيل زر تعديل البيانات في /admin' : 'Enable Edit action in /admin'}
                    checked={draft.adminControl.allowEdit}
                    onChange={(v) => updateDraft((c) => ({ ...c, adminControl: { ...c.adminControl, allowEdit: v } }))}
                  />
                  <SwitchTile
                    title={isAr ? 'سماح المشرف بالحذف' : 'Allow Delete'}
                    desc={isAr ? 'تفعيل زر حذف المسجل في /admin' : 'Enable Delete action in /admin'}
                    checked={draft.adminControl.allowDelete}
                    onChange={(v) => updateDraft((c) => ({ ...c, adminControl: { ...c.adminControl, allowDelete: v } }))}
                  />
                  <SwitchTile
                    title={isAr ? 'سماح المشرف بالتحضير اليدوي' : 'Allow Check-in'}
                    desc={isAr ? 'تفعيل أزرار تسجيل الحضور في /admin' : 'Enable Check-in toggle in /admin'}
                    checked={draft.adminControl.allowCheckIn}
                    onChange={(v) => updateDraft((c) => ({ ...c, adminControl: { ...c.adminControl, allowCheckIn: v } }))}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  <FieldInput
                    label={isAr ? 'عنوان لوحة التحكم (عربي)' : 'Admin Header Title (AR)'}
                    value={draft.adminControl.panelTitleAr}
                    onChange={(v) => updateDraft((c) => ({ ...c, adminControl: { ...c.adminControl, panelTitleAr: v } }))}
                  />
                  <FieldInput
                    label={isAr ? 'النص الفرعي بالهيدر (عربي)' : 'Admin Subtitle (AR)'}
                    value={draft.adminControl.panelSubtitleAr}
                    onChange={(v) => updateDraft((c) => ({ ...c, adminControl: { ...c.adminControl, panelSubtitleAr: v } }))}
                  />
                  <FieldInput
                    label={isAr ? 'عنوان بانر يوم الحفلة (عربي)' : 'Event Day Headline (AR)'}
                    value={draft.adminControl.eventDayHeadlineAr}
                    onChange={(v) => updateDraft((c) => ({ ...c, adminControl: { ...c.adminControl, eventDayHeadlineAr: v } }))}
                  />
                  <FieldInput
                    label={isAr ? 'وصف بانر يوم الحفلة (عربي)' : 'Event Day Subtext (AR)'}
                    value={draft.adminControl.eventDaySubtextAr}
                    onChange={(v) => updateDraft((c) => ({ ...c, adminControl: { ...c.adminControl, eventDaySubtextAr: v } }))}
                  />
                  <FieldInput
                    label={isAr ? 'رسالة إيقاف لوحة التحكم عند الإغلاق' : 'Disabled Message (AR)'}
                    value={draft.adminControl.disabledMessageAr}
                    onChange={(v) => updateDraft((c) => ({ ...c, adminControl: { ...c.adminControl, disabledMessageAr: v } }))}
                  />
                </div>
              </div>

              {/* Standalone Scanner Settings */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-2.5">
                  <QrCode className="w-4 h-4 text-emerald-600" />
                  <span>{isAr ? 'إعدادات صفحة الماسح المستقل (/scanner)' : 'QR Scanner Page Settings'}</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <SwitchTile
                    title={isAr ? 'إدخال الكود يدوياً' : 'Manual 4-Digit Input'}
                    desc={isAr ? 'السماح بكتابة الكود بجانب الكاميرا' : 'Allow manual code entry'}
                    checked={draft.scannerControl.allowManualCode}
                    onChange={(v) => updateDraft((c) => ({ ...c, scannerControl: { ...c.scannerControl, allowManualCode: v } }))}
                  />
                  <SwitchTile
                    title={isAr ? 'زر التراجع بعد المسح' : 'Allow Undo Check-in'}
                    desc={isAr ? 'إظهار زر تراجع بعد التحضير' : 'Show Undo button'}
                    checked={draft.scannerControl.allowUndo}
                    onChange={(v) => updateDraft((c) => ({ ...c, scannerControl: { ...c.scannerControl, allowUndo: v } }))}
                  />
                  <SwitchTile
                    title={isAr ? 'تأثير الاحتفال (Confetti)' : 'Confetti Effect'}
                    desc={isAr ? 'تشغيل الكونفيتي عند مسح التذكرة' : 'Play confetti on scan'}
                    checked={draft.scannerControl.celebrateConfetti}
                    onChange={(v) => updateDraft((c) => ({ ...c, scannerControl: { ...c.scannerControl, celebrateConfetti: v } }))}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  <FieldInput
                    label={isAr ? 'عنوان صفحة الماسح (عربي)' : 'Scanner Title (AR)'}
                    value={draft.scannerControl.scannerTitleAr}
                    onChange={(v) => updateDraft((c) => ({ ...c, scannerControl: { ...c.scannerControl, scannerTitleAr: v } }))}
                  />
                  <FieldInput
                    label={isAr ? 'رسالة إيقاف الماسح عند الإغلاق' : 'Scanner Disabled Message'}
                    value={draft.scannerControl.disabledMessageAr}
                    onChange={(v) => updateDraft((c) => ({ ...c, scannerControl: { ...c.scannerControl, disabledMessageAr: v } }))}
                  />
                </div>
              </div>
            </div>
          )}

          {/* ==================== 5. BOOKINGS MASTER CONTROL ==================== */}
          {activeSection === 'bookings-master' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-black text-slate-900">
                    {isAr ? 'الإدارة الشاملة للحجوزات والعمليات الجماعية' : 'Master Bookings & Bulk Operations'}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                    {isAr ? 'إضافة يدوية بكود مخصص، تعديل شامل، تصدير Excel/JSON، واستيراد ونسخ احتياطي' : 'Manual create, full override edit, CSV/JSON export & restore, bulk reset'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(true)}
                    className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{isAr ? 'إضافة حجز يدوي' : 'Add Booking'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportCSV}
                    className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{isAr ? 'تصدير Excel CSV' : 'Export CSV'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportBookingsJSON}
                    className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileJson className="w-3.5 h-3.5 text-blue-600" />
                    <span>{isAr ? 'نسخ احتياطي JSON' : 'Backup JSON'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => jsonImportRef.current?.click()}
                    className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-slate-600" />
                    <span>{isAr ? 'استيراد JSON' : 'Import JSON'}</span>
                  </button>
                  <input
                    ref={jsonImportRef}
                    type="file"
                    accept="application/json"
                    onChange={(e) => void handleImportBookingsJSON(e)}
                    className="hidden"
                  />
                </div>
              </div>

              {/* Search & Segmented Filters */}
              <div className="bg-white border border-slate-200 rounded-2xl p-3 sm:p-4 flex flex-col md:flex-row items-stretch md:items-center gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                  <input
                    type="text"
                    value={bookingSearch}
                    onChange={(e) => setBookingSearch(e.target.value)}
                    placeholder={isAr ? 'ابحث بالكود (4 أرقام)، الاسم، الموبايل، أو المنطقة...' : 'Search by code, name, phone, area...'}
                    className="w-full ps-10 pe-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:border-slate-900 focus:outline-none text-xs sm:text-sm font-bold"
                  />
                </div>
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto">
                  {(
                    [
                      ['all', isAr ? 'الكل' : 'All'],
                      ['confirmed', isAr ? 'مؤكد' : 'Confirmed'],
                      ['checked-in', isAr ? 'حضر' : 'Checked In'],
                      ['pending', isAr ? 'لم يحضر' : 'Pending'],
                      ['cancelled', isAr ? 'ملغي' : 'Cancelled'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setBookingFilter(key)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                        bookingFilter === key
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {bookingsError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-300 text-red-800 text-xs font-bold">
                  {bookingsError}
                </div>
              )}

              {/* Data Table */}
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-start border-collapse">
                    <thead>
                      <tr className="bg-slate-900 text-slate-200 text-xs font-bold">
                        <th className="py-3 px-4 text-start">{isAr ? 'الكود' : 'Code'}</th>
                        <th className="py-3 px-4 text-start">{isAr ? 'الاسم' : 'Name'}</th>
                        <th className="py-3 px-4 text-start">{isAr ? 'الموبايل' : 'Phone'}</th>
                        <th className="py-3 px-4 text-start">{isAr ? 'المنطقة' : 'Area'}</th>
                        <th className="py-3 px-4 text-start">{isAr ? 'الحالة' : 'Status'}</th>
                        <th className="py-3 px-4 text-center">{isAr ? 'الحضور' : 'Check-in'}</th>
                        <th className="py-3 px-4 text-center">{isAr ? 'إدارة' : 'Manage'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                      {loadingBookings && bookings.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-slate-500">
                            <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
                            <span>{isAr ? 'جاري التحميل...' : 'Loading...'}</span>
                          </td>
                        </tr>
                      ) : filteredMasterBookings.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-slate-500 font-bold">
                            {isAr ? 'لا توجد حجوزات مطابقة' : 'No matching bookings'}
                          </td>
                        </tr>
                      ) : (
                        filteredMasterBookings.map((b) => {
                          const isBusy = busyBookingCode === b.bookingId;
                          return (
                            <tr key={b.bookingId} className="hover:bg-slate-50">
                              <td className="py-2.5 px-4 font-mono font-black tabular-nums" dir="ltr">
                                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300">
                                  #{b.bookingId}
                                </span>
                              </td>
                              <td className="py-2.5 px-4 font-bold text-slate-900">
                                <div>{b.attendee.fullName}</div>
                                <div className="text-[11px] text-slate-500 font-medium">
                                  {b.attendee.gender === 'male' ? (b.attendee.isDeacon ? (isAr ? 'ولد · شماس' : 'Male · Deacon') : isAr ? 'ولد' : 'Male') : isAr ? 'بنت' : 'Female'}{' '}
                                  · {b.attendee.age} · {b.attendee.statusType === 'graduate' ? (isAr ? 'خريج' : 'Grad') : isAr ? 'طالب' : 'Student'}
                                </div>
                              </td>
                              <td className="py-2.5 px-4 font-mono tabular-nums text-xs" dir="ltr">
                                {b.attendee.phone}
                              </td>
                              <td className="py-2.5 px-4 text-xs font-semibold text-slate-700">
                                {b.attendee.area}
                              </td>
                              <td className="py-2.5 px-4">
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold ${
                                    b.status === 'cancelled'
                                      ? 'bg-red-50 text-red-700 border border-red-200'
                                      : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  }`}
                                >
                                  {b.status === 'cancelled' ? (isAr ? 'ملغي' : 'Cancelled') : isAr ? 'مؤكد' : 'Confirmed'}
                                </span>
                              </td>
                              <td className="py-2.5 px-4 text-center">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={async () => {
                                    setBusyBookingCode(b.bookingId);
                                    try {
                                      await setBookingCheckInInDb(b.bookingId, !b.checkedIn);
                                    } finally {
                                      setBusyBookingCode(null);
                                    }
                                  }}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                                    b.checkedIn
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                                  }`}
                                >
                                  <UserCheck className="w-3.5 h-3.5" />
                                  <span>{b.checkedIn ? (isAr ? 'حضر' : 'Checked In') : isAr ? 'تحضير' : 'Check In'}</span>
                                </button>
                              </td>
                              <td className="py-2.5 px-4 text-center">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleOpenMasterEdit(b)}
                                    className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-600 text-blue-600 hover:text-white border border-blue-200 cursor-pointer"
                                    title={isAr ? 'تعديل شامل' : 'Full Edit'}
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={async () => {
                                      setBusyBookingCode(b.bookingId);
                                      try {
                                        await deleteBookingInDb(b.bookingId);
                                        showBanner('warning', isAr ? `تم حذف #${b.bookingId}` : `Deleted #${b.bookingId}`);
                                      } finally {
                                        setBusyBookingCode(null);
                                      }
                                    }}
                                    className="p-1.5 rounded-lg bg-red-50 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 cursor-pointer"
                                    title={isAr ? 'حذف' : 'Delete'}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Bulk Operations & Danger Zone */}
              <div className="bg-white border border-red-200 rounded-2xl p-5 space-y-4">
                <h3 className="text-sm font-black text-red-700 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  <span>{isAr ? 'عمليات جماعية وقاعدة البيانات (Danger Zone)' : 'Bulk Operations & Danger Zone'}</span>
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => setBulkActionModal('reset-checkins')}
                    className="p-3.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-start space-y-1 cursor-pointer"
                  >
                    <p className="text-xs font-black text-amber-950">{isAr ? 'تصفير حضور الكل' : 'Reset All Check-ins'}</p>
                    <p className="text-[11px] text-amber-800">
                      {isAr ? 'إعادة حالة الحضور لـ "لم يحضر" بعد التجارب' : 'Clear checked-in flag for everyone'}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setBulkActionModal('delete-cancelled')}
                    className="p-3.5 rounded-xl bg-orange-50 hover:bg-orange-100 border border-orange-300 text-start space-y-1 cursor-pointer"
                  >
                    <p className="text-xs font-black text-orange-950">{isAr ? 'حذف الحجوزات الملغاة فقط' : 'Delete Cancelled Only'}</p>
                    <p className="text-[11px] text-orange-800">
                      {isAr ? 'تنظيف الحجوزات الملغاة نهائياً من القاعدة' : 'Remove cancelled bookings'}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setWipeConfirmWord('');
                      setBulkActionModal('wipe-all');
                    }}
                    className="p-3.5 rounded-xl bg-red-50 hover:bg-red-100 border border-red-300 text-start space-y-1 cursor-pointer"
                  >
                    <p className="text-xs font-black text-red-900">{isAr ? 'مسح جميع الحجوزات بالكامل' : 'Wipe All Bookings'}</p>
                    <p className="text-[11px] text-red-700">
                      {isAr ? 'حذف كل سجل الحجوزات (يتطلب كلمة تأكيد)' : 'Delete entire bookings collection'}
                    </p>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ==================== 6. THEMES & VISUALS ==================== */}
          {activeSection === 'themes' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-black text-slate-900">
                    {isAr ? 'المظهر وألوان الموقع بالكامل' : 'Theme & Visual Controls'}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                    {isAr ? 'اختر هوية الألوان للموقع واضغط حفظ لتطبيقها فوراً عند جميع الزوار' : 'Select a color preset to apply across the booking and control portals'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSaveConfig()}
                  disabled={savingConfig}
                  className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-black text-amber-400 font-black text-xs flex items-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{isAr ? 'حفظ المظهر' : 'Save Theme'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {themeOptions.map((opt) => {
                  const selected = draft.theme.preset === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateDraft((c) => ({ ...c, theme: { ...c.theme, preset: opt.id } }))}
                      className={`p-4 rounded-2xl border text-start transition-all space-y-3 cursor-pointer ${
                        selected
                          ? 'bg-slate-900 text-white border-slate-900 ring-2 ring-amber-400'
                          : 'bg-white text-slate-900 border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-lg border border-black/20" style={{ backgroundColor: opt.primaryHex }} />
                          <span className="w-6 h-6 rounded-lg border border-black/20" style={{ backgroundColor: opt.bgHex }} />
                          <span className="w-6 h-6 rounded-lg border border-black/20" style={{ backgroundColor: opt.inkHex }} />
                        </div>
                        {selected && <CheckCircle2 className="w-5 h-5 text-amber-400" />}
                      </div>
                      <div>
                        <p className="text-sm font-black">{isAr ? opt.nameAr : opt.nameEn}</p>
                        <p className={`text-xs mt-0.5 ${selected ? 'text-slate-300' : 'text-slate-500'}`}>
                          {opt.descAr}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ==================== 7. DIAGNOSTICS & JSON CONFIG ==================== */}
          {activeSection === 'diagnostics' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-black text-slate-900">
                  {isAr ? 'تشخيص قاعدة البيانات وإعدادات JSON' : 'System Diagnostics & JSON Config'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  {isAr ? 'اختبار سرعة اتصال Firebase المباشر وعرض وتصدير ملف الإعدادات بالكامل' : 'Live Firestore ping test and raw JSON configuration management'}
                </p>
              </div>

              {/* Connection Diagnostics */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Activity className="w-5 h-5 text-emerald-600" />
                    <h3 className="text-sm font-black text-slate-900">
                      {isAr ? 'فحص اتصال قاعدة البيانات (Firebase Firestore)' : 'Firestore Connection Test'}
                    </h3>
                  </div>

                  <button
                    type="button"
                    disabled={pingBusy}
                    onClick={async () => {
                      setPingBusy(true);
                      const res = await measureFirestorePing();
                      setPingResult(res);
                      setPingBusy(false);
                    }}
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-black text-amber-400 text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {pingBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                    <span>{isAr ? 'اختبار السرعة الآن' : 'Run Ping Test'}</span>
                  </button>
                </div>

                {pingResult && (
                  <div
                    className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-between ${
                      pingResult.ok
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-red-50 border-red-200 text-red-900'
                    }`}
                  >
                    <span>
                      {pingResult.ok
                        ? isAr
                          ? 'الاتصال بالسيرفر سليم وشغال بنجاح ✓'
                          : 'Connected to Firestore Server ✓'
                        : `${isAr ? 'خطأ:' : 'Error:'} ${pingResult.error}`}
                    </span>
                    <span className="font-mono tabular-nums">{pingResult.latencyMs} ms</span>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <span className="text-slate-500 font-bold block">Firebase Project ID</span>
                    <span dir="ltr" className="font-mono font-bold text-slate-900 block truncate">
                      {firebaseConfig.projectId}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <span className="text-slate-500 font-bold block">Firestore Database ID</span>
                    <span dir="ltr" className="font-mono font-bold text-slate-900 block truncate">
                      {firebaseConfig.firestoreDatabaseId}
                    </span>
                  </div>
                </div>
              </div>

              {/* Raw JSON Editor */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-black text-slate-900">
                    {isAr ? 'محرر الإعدادات المتقدم (JSON Config)' : 'Advanced JSON Config Editor'}
                  </h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void copyText(rawJsonDraft, 'json')}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold cursor-pointer"
                    >
                      {isAr ? 'نسخ JSON' : 'Copy JSON'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setJsonError('');
                        try {
                          const parsed = JSON.parse(rawJsonDraft) as Partial<SiteConfig>;
                          const merged: SiteConfig = {
                            ...DEFAULT_SITE_CONFIG,
                            ...parsed,
                            site: { ...DEFAULT_SITE_CONFIG.site, ...(parsed.site || {}) },
                            form: { ...DEFAULT_SITE_CONFIG.form, ...(parsed.form || {}) },
                            program: { ...DEFAULT_SITE_CONFIG.program, ...(parsed.program || {}) },
                            adminControl: { ...DEFAULT_SITE_CONFIG.adminControl, ...(parsed.adminControl || {}) },
                            scannerControl: { ...DEFAULT_SITE_CONFIG.scannerControl, ...(parsed.scannerControl || {}) },
                            security: { ...DEFAULT_SITE_CONFIG.security, ...(parsed.security || {}) },
                            theme: { ...DEFAULT_SITE_CONFIG.theme, ...(parsed.theme || {}) },
                          };
                          setDraft(merged);
                          void handleSaveConfig(merged);
                        } catch {
                          setJsonError(isAr ? 'صيغة الـ JSON غير صحيحة، راجع الأقواس والفواصل.' : 'Invalid JSON syntax');
                        }
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-black text-amber-400 text-xs font-black cursor-pointer"
                    >
                      {isAr ? 'تطبيق وحفظ JSON' : 'Apply & Save JSON'}
                    </button>
                  </div>
                </div>

                {jsonError && (
                  <p className="text-xs font-bold text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {jsonError}
                  </p>
                )}

                <textarea
                  dir="ltr"
                  rows={16}
                  value={rawJsonDraft}
                  onChange={(e) => setRawJsonDraft(e.target.value)}
                  className="w-full p-3 rounded-xl bg-slate-950 text-emerald-300 font-mono text-xs border border-slate-800 focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Add Manual Booking Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-2xl my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-black text-slate-900">
                {isAr ? 'إضافة حجز جديد (صلاحية المبرمج)' : 'Create Booking Manually'}
              </h3>
              <button type="button" onClick={() => setIsAddModalOpen(false)} className="p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateMasterBooking} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {isAr ? 'كود مخصص (اختياري)' : 'Custom 4-Digit Code'}
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    dir="ltr"
                    value={addForm.customCode}
                    onChange={(e) => setAddForm({ ...addForm, customCode: toEnglishDigits(e.target.value).replace(/\D/g, '').slice(0, 4) })}
                    placeholder="تلقائي"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono font-bold text-center"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {isAr ? 'الاسم بالكامل *' : 'Full Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={addForm.fullName}
                    onChange={(e) => setAddForm({ ...addForm, fullName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FieldInput label={isAr ? 'رقم الموبايل *' : 'Phone *'} dir="ltr" value={addForm.phone} onChange={(v) => setAddForm({ ...addForm, phone: v })} />
                <FieldInput label={isAr ? 'السن' : 'Age'} type="number" dir="ltr" value={addForm.age} onChange={(v) => setAddForm({ ...addForm, age: v })} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">{isAr ? 'النوع' : 'Gender'}</label>
                  <select
                    value={addForm.gender}
                    onChange={(e) => setAddForm({ ...addForm, gender: e.target.value as 'male' | 'female' })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold"
                  >
                    <option value="male">{isAr ? 'ولد' : 'Male'}</option>
                    <option value="female">{isAr ? 'بنت' : 'Female'}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">{isAr ? 'المنطقة' : 'Area'}</label>
                  <select
                    value={addForm.area}
                    onChange={(e) => setAddForm({ ...addForm, area: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold"
                  >
                    {draft.form.areas.map((a) => (
                      <option key={a.value} value={a.value}>
                        {isAr ? a.labelAr : a.labelEn}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <FieldInput label={isAr ? 'العنوان' : 'Address'} value={addForm.address} onChange={(v) => setAddForm({ ...addForm, address: v })} />

              <div className="flex flex-wrap items-center gap-4 pt-1">
                {addForm.gender === 'male' && (
                  <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={addForm.isDeacon}
                      onChange={(e) => setAddForm({ ...addForm, isDeacon: e.target.checked })}
                    />
                    <span>{isAr ? 'شماس' : 'Deacon'}</span>
                  </label>
                )}
                <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={addForm.checkedIn}
                    onChange={(e) => setAddForm({ ...addForm, checkedIn: e.target.checked })}
                  />
                  <span>{isAr ? 'تسجيل حضوره فوراً' : 'Mark checked in'}</span>
                </label>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={addBusy}
                  className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-black text-amber-400 font-black text-xs cursor-pointer disabled:opacity-60"
                >
                  {addBusy ? <Loader2 className="w-4 h-4 animate-spin inline me-1" /> : null}
                  {isAr ? 'إضافة وحفظ' : 'Create Booking'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs cursor-pointer"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Full Override Edit Modal */}
      {editingMasterBooking && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-2xl my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-black text-slate-900">
                {isAr ? `تعديل شامل للحجز #${editingMasterBooking.bookingId}` : `Edit #${editingMasterBooking.bookingId}`}
              </h3>
              <button type="button" onClick={() => setEditingMasterBooking(null)} className="p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMasterEdit} className="space-y-3">
              <FieldInput label={isAr ? 'الاسم بالكامل' : 'Full Name'} value={editMasterForm.fullName} onChange={(v) => setEditMasterForm({ ...editMasterForm, fullName: v })} />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FieldInput label={isAr ? 'الموبايل' : 'Phone'} dir="ltr" value={editMasterForm.phone} onChange={(v) => setEditMasterForm({ ...editMasterForm, phone: v })} />
                <FieldInput label={isAr ? 'السن' : 'Age'} type="number" dir="ltr" value={editMasterForm.age} onChange={(v) => setEditMasterForm({ ...editMasterForm, age: v })} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">{isAr ? 'النوع' : 'Gender'}</label>
                  <select
                    value={editMasterForm.gender}
                    onChange={(e) => setEditMasterForm({ ...editMasterForm, gender: e.target.value as 'male' | 'female' })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold"
                  >
                    <option value="male">{isAr ? 'ولد' : 'Male'}</option>
                    <option value="female">{isAr ? 'بنت' : 'Female'}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">{isAr ? 'الصفة' : 'Type'}</label>
                  <select
                    value={editMasterForm.statusType}
                    onChange={(e) => setEditMasterForm({ ...editMasterForm, statusType: e.target.value as 'student' | 'graduate' })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold"
                  >
                    <option value="student">{isAr ? 'طالب جامعي' : 'Student'}</option>
                    <option value="graduate">{isAr ? 'خريج' : 'Graduate'}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">{isAr ? 'حالة التذكرة' : 'Status'}</label>
                  <select
                    value={editMasterForm.status}
                    onChange={(e) => setEditMasterForm({ ...editMasterForm, status: e.target.value as 'confirmed' | 'cancelled' })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold"
                  >
                    <option value="confirmed">{isAr ? 'مؤكد' : 'Confirmed'}</option>
                    <option value="cancelled">{isAr ? 'ملغي' : 'Cancelled'}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">{isAr ? 'المنطقة' : 'Area'}</label>
                <select
                  value={editMasterForm.area}
                  onChange={(e) => setEditMasterForm({ ...editMasterForm, area: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold"
                >
                  {draft.form.areas.map((a) => (
                    <option key={a.value} value={a.value}>
                      {isAr ? a.labelAr : a.labelEn}
                    </option>
                  ))}
                </select>
              </div>

              <FieldInput label={isAr ? 'العنوان' : 'Address'} value={editMasterForm.address} onChange={(v) => setEditMasterForm({ ...editMasterForm, address: v })} />

              <div className="flex flex-wrap items-center gap-4 pt-1">
                {editMasterForm.gender === 'male' && (
                  <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editMasterForm.isDeacon}
                      onChange={(e) => setEditMasterForm({ ...editMasterForm, isDeacon: e.target.checked })}
                    />
                    <span>{isAr ? 'شماس' : 'Deacon'}</span>
                  </label>
                )}
                <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editMasterForm.checkedIn}
                    onChange={(e) => setEditMasterForm({ ...editMasterForm, checkedIn: e.target.checked })}
                  />
                  <span>{isAr ? 'حضر الحفلة (Checked In)' : 'Checked In'}</span>
                </label>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={editMasterBusy}
                  className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-black text-amber-400 font-black text-xs cursor-pointer disabled:opacity-60"
                >
                  {editMasterBusy ? <Loader2 className="w-4 h-4 animate-spin inline me-1" /> : null}
                  {isAr ? 'حفظ التعديلات' : 'Save Changes'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingMasterBooking(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs cursor-pointer"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Bulk Action Modal */}
      {bulkActionModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-2xl">
            <h3 className="text-base font-black text-red-700 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5" />
              <span>
                {bulkActionModal === 'reset-checkins'
                  ? isAr ? 'تأكيد تصفير حضور الكل' : 'Confirm Reset Check-ins'
                  : bulkActionModal === 'delete-cancelled'
                  ? isAr ? 'تأكيد حذف الحجوزات الملغاة' : 'Confirm Delete Cancelled'
                  : isAr ? 'تحذير: مسح قاعدة الحجوزات بالكامل!' : 'Warning: Wipe All Bookings!'}
              </span>
            </h3>

            {bulkActionModal === 'wipe-all' ? (
              <div className="space-y-3">
                <p className="text-xs font-bold text-slate-600">
                  {isAr ? 'سيتم حذف جميع بيانات المسجلين نهائياً! اكتب كلمة DELETE للتأكيد:' : 'Type DELETE to confirm wiping all bookings:'}
                </p>
                <input
                  type="text"
                  dir="ltr"
                  value={wipeConfirmWord}
                  onChange={(e) => setWipeConfirmWord(e.target.value)}
                  placeholder="DELETE"
                  className="w-full px-3 py-2.5 rounded-xl bg-red-50 border border-red-300 text-center font-mono font-black text-sm text-red-800"
                />
              </div>
            ) : (
              <p className="text-xs font-bold text-slate-600">
                {bulkActionModal === 'reset-checkins'
                  ? isAr ? 'سيتم إعادة ضبط حالة الحضور للجميع إلى "لم يحضر".' : 'All checked-in flags will be cleared.'
                  : isAr ? 'سيتم حذف كل الحجوزات الملغاة نهائياً.' : 'Cancelled bookings will be permanently deleted.'}
              </p>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                disabled={bulkBusy || (bulkActionModal === 'wipe-all' && wipeConfirmWord.trim().toUpperCase() !== 'DELETE')}
                onClick={() => void handleExecuteBulkAction()}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black text-xs cursor-pointer disabled:opacity-40"
              >
                {bulkBusy ? <Loader2 className="w-4 h-4 animate-spin inline me-1" /> : null}
                {isAr ? 'تأكيد التنفيذ' : 'Confirm'}
              </button>
              <button
                type="button"
                onClick={() => setBulkActionModal(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Reset Config Defaults Modal */}
      {confirmResetOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-2xl">
            <h3 className="text-base font-black text-slate-900">
              {isAr ? 'استعادة الإعدادات الافتراضية؟' : 'Reset All Settings to Defaults?'}
            </h3>
            <p className="text-xs font-bold text-slate-600">
              {isAr ? 'سيعود كل النص والألوان وإعدادات الماسح للوضع الافتراضي.' : 'All site texts, theme, and portal controls will be reset.'}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={savingConfig}
                onClick={() => void handleResetDefaults()}
                className="flex-1 py-2.5 rounded-xl bg-slate-900 text-amber-400 font-black text-xs cursor-pointer"
              >
                {isAr ? 'استعادة الآن' : 'Reset Now'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs cursor-pointer"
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

/* Clean Reusable Developer Console Subcomponents */
const StatCard: React.FC<{
  label: string;
  value: number | string;
  sub?: string;
  tone?: 'default' | 'emerald' | 'amber' | 'red';
}> = ({ label, value, sub, tone = 'default' }) => {
  const toneClass =
    tone === 'emerald'
      ? 'text-emerald-700'
      : tone === 'amber'
      ? 'text-amber-700'
      : tone === 'red'
      ? 'text-red-700'
      : 'text-slate-900';
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-1">
      <p className="text-[11px] font-bold text-slate-500 truncate">{label}</p>
      <div className="flex items-baseline gap-1.5">
        <span className={`text-2xl font-black tabular-nums ${toneClass}`}>{value}</span>
        {sub && <span className="text-[11px] font-bold text-slate-400 tabular-nums">{sub}</span>}
      </div>
    </div>
  );
};

const SwitchTile: React.FC<{
  title: string;
  desc: string;
  checked: boolean;
  dangerIfOn?: boolean;
  onChange: (next: boolean) => void;
}> = ({ title, desc, checked, dangerIfOn, onChange }) => (
  <button
    type="button"
    onClick={() => onChange(!checked)}
    className={`p-3.5 rounded-xl border text-start flex items-center justify-between gap-3 transition-colors cursor-pointer ${
      checked
        ? dangerIfOn
          ? 'bg-red-50 border-red-300'
          : 'bg-emerald-50/70 border-emerald-300'
        : 'bg-slate-50 border-slate-200'
    }`}
  >
    <div className="min-w-0">
      <p className="text-xs font-black text-slate-900 truncate">{title}</p>
      <p className="text-[11px] text-slate-500 truncate mt-0.5">{desc}</p>
    </div>
    <span
      className={`w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
        checked ? (dangerIfOn ? 'bg-red-600 justify-end' : 'bg-emerald-600 justify-end') : 'bg-slate-300 justify-start'
      }`}
    >
      <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
    </span>
  </button>
);

const FieldInput: React.FC<{
  label: string;
  value: string;
  onChange: (val: string) => void;
  dir?: 'rtl' | 'ltr';
  type?: string;
}> = ({ label, value, onChange, dir, type = 'text' }) => (
  <div>
    <label className="block text-xs font-bold text-slate-700 mb-1">{label}</label>
    <input
      type={type}
      dir={dir}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:border-slate-900 focus:bg-white focus:outline-none text-xs sm:text-sm font-semibold text-slate-900"
    />
  </div>
);

const PasswordInput: React.FC<{
  label: string;
  value: string;
  show: boolean;
  onToggle: () => void;
  onChange: (val: string) => void;
}> = ({ label, value, show, onToggle, onChange }) => (
  <div>
    <label className="block text-xs font-bold text-slate-700 mb-1">{label}</label>
    <div className="relative">
      <input
        type={show ? 'text' : 'password'}
        dir="ltr"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full ps-3 pe-9 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:border-slate-900 focus:bg-white focus:outline-none text-sm font-mono font-bold text-slate-900"
      />
      <button
        type="button"
        onClick={onToggle}
        className="absolute top-1/2 -translate-y-1/2 end-2.5 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
      >
        {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  </div>
);
