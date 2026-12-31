import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  Check,
  CheckCircle2,
  CheckSquare,
  Code2,
  Copy,
  Database,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileJson,
  FileSpreadsheet,
  Globe,
  HardDrive,
  History,
  KeyRound,
  LayoutGrid,
  Loader2,
  LogOut,
  MapPin,
  Monitor,
  Palette,
  Plus,
  QrCode,
  Quote,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Shield,
  Sliders,
  Sparkles,
  Terminal,
  Trash2,
  Upload,
  UserCheck,
  Wrench,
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
  bulkDeleteByIdsInDb,
  bulkDeleteCancelledInDb,
  bulkResetCheckInsInDb,
  bulkSetCheckInForIdsInDb,
  bulkSetStatusForIdsInDb,
  createBookingWithOptionalCodeInDb,
  deleteBookingInDb,
  devUpdateFullBookingInDb,
  importBookingsInDb,
  setBookingCheckInInDb,
  subscribeToAllBookingsForAdmin,
} from '../services/bookingsDb';
import { downloadStandaloneWebsiteHtml } from '../utils/exportStandaloneHtml';
import { formatBookedAtDisplay, sortBookingsByLatest } from '../utils/exportBookings';
import { getChristmasPhotosCount } from '../services/christmasPhotosDb';
import { ChristmasPhotosManager } from './ChristmasPhotosManager';
import { NewYearCelebrationOverlay } from './NewYearCelebrationOverlay';
import { ChristmasPromoModal } from './ChristmasPromoModal';
import { NEW_YEAR_TARGET_MS } from './NewYearCountdownBanner';
import { DevLoginScreen } from './dev/DevLoginScreen';
import { DevExportsTab } from './dev/DevExportsTab';
import { ConfigSnapshot, DevBackupsTab } from './dev/DevBackupsTab';
import {
  CommandItem,
  CommandPaletteModal,
  InspectTicketModal,
  LivePreviewModal,
  ShareQrModal,
} from './dev/DevModals';

const DEV_AUTH_KEY = 'tazkarti_dev_auth';
const SNAPSHOTS_KEY = 'tazkarti_dev_config_snapshots_v1';

type DevSection =
  | 'overview'
  | 'booking-site'
  | 'program-form'
  | 'admin-scanner'
  | 'bookings-master'
  | 'christmas-photos'
  | 'exports-tools'
  | 'themes'
  | 'festive'
  | 'backups'
  | 'diagnostics';

interface DeveloperPageProps {
  event: EventItem;
  siteConfig: SiteConfig;
  lang: Language;
  onToggleLang: () => void;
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

function isoToDatetimeLocal(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch {
    return '';
  }
}

export const DeveloperPage: React.FC<DeveloperPageProps> = ({
  event,
  siteConfig,
  lang,
  onToggleLang,
  onExitToSite,
}) => {
  const isAr = lang === 'ar';
  const expectedDevPassword =
    siteConfig.security.devPassword || DEFAULT_SITE_CONFIG.security.devPassword;

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return (
      localStorage.getItem(DEV_AUTH_KEY) === 'true' ||
      sessionStorage.getItem(DEV_AUTH_KEY) === 'true'
    );
  });

  const [activeSection, setActiveSection] = useState<DevSection>('overview');
  const [christmasPhotosCount, setChristmasPhotosCount] = useState<number>(0);
  const [draft, setDraft] = useState<SiteConfig>(siteConfig);
  const [hasUnsaved, setHasUnsaved] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);

  // Sub-tabs & helpers
  const [copyLangTab, setCopyLangTab] = useState<'ar' | 'en' | 'both'>('ar');
  const [bulkAreasInput, setBulkAreasInput] = useState('');

  // Quick Command Palette, Live Preview, Share QR, Ticket Inspector
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isDevCelebrationPreviewOpen, setIsDevCelebrationPreviewOpen] = useState(false);
  const [isDevPromoPreviewOpen, setIsDevPromoPreviewOpen] = useState(false);
  const [shareQrTarget, setShareQrTarget] = useState<{ title: string; url: string } | null>(null);
  const [inspectedBooking, setInspectedBooking] = useState<Booking | null>(null);

  // Local Config Snapshot History
  const [snapshots, setSnapshots] = useState<ConfigSnapshot[]>(() => {
    try {
      const raw = localStorage.getItem(SNAPSHOTS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const saveSnapshot = useCallback((cfg: SiteConfig, note: string) => {
    const entry: ConfigSnapshot = {
      id: `snap-${Date.now()}`,
      savedAt: new Date().toISOString(),
      note,
      config: JSON.parse(JSON.stringify(cfg)) as SiteConfig,
    };
    setSnapshots((prev) => {
      const next = [entry, ...prev].slice(0, 15);
      try {
        localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota issues
      }
      return next;
    });
  }, []);

  // Keyboard shortcut Ctrl+K / Cmd+K
  useEffect(() => {
    if (!isAuthenticated) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAuthenticated]);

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
        setBookingsError(isAr ? 'معرفتش أحمّل الحجوزات من القاعدة.' : 'Could not load bookings.');
        setLoadingBookings(false);
      },
      1000
    );
    return () => unsub();
  }, [isAuthenticated, event, isAr]);

  useEffect(() => {
    if (!isAuthenticated) return;
    void getChristmasPhotosCount().then(setChristmasPhotosCount);
  }, [isAuthenticated]);

  const updateDraft = useCallback((updater: (prev: SiteConfig) => SiteConfig) => {
    setDraft((prev) => updater(prev));
    setHasUnsaved(true);
  }, []);

  const handleSaveConfig = async (customConfig?: SiteConfig, snapshotLabel?: string) => {
    const target = customConfig || draft;
    setSavingConfig(true);
    try {
      await saveSiteConfigInDb(target);
      saveSnapshot(target, snapshotLabel || (isAr ? 'حفظ تلقائي عند التحديث' : 'Saved configuration'));
      setHasUnsaved(false);
      showBanner('success', isAr ? 'تم الحفظ وتحديث الموقع ✓' : 'Saved & updated live ✓');
    } catch (err) {
      console.error(err);
      showBanner('error', isAr ? 'حصلت مشكلة أثناء الحفظ.' : 'Could not save settings.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleResetDefaults = async () => {
    setSavingConfig(true);
    try {
      await resetSiteConfigInDb();
      setDraft(DEFAULT_SITE_CONFIG);
      saveSnapshot(DEFAULT_SITE_CONFIG, isAr ? 'استرجاع الوضع الأساسي' : 'Reset to defaults');
      setHasUnsaved(false);
      showBanner('warning', isAr ? 'رجعت الإعدادات كلها للوضع الأساسي' : 'Settings reset to defaults');
    } catch (err) {
      console.error(err);
      showBanner('error', isAr ? 'مقدرتش أرجع الإعدادات للوضع الأساسي' : 'Failed to reset settings');
    } finally {
      setSavingConfig(false);
      setConfirmResetOpen(false);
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
      { id: 'home', labelAr: 'صفحة الحجز', labelEn: 'Booking Site', path: '/', url: `${originUrl}/` },
      { id: 'admin', labelAr: 'لوحة الإدارة', labelEn: 'Admin Panel', path: '/admin', url: `${originUrl}/admin` },
      { id: 'scanner', labelAr: 'ماسح الـ QR', labelEn: 'QR Scanner', path: '/scanner', url: `${originUrl}/scanner` },
      { id: 'dev', labelAr: 'صفحة المطور', labelEn: 'Developer Page', path: '/dev', url: `${originUrl}/dev` },
    ],
    [originUrl]
  );

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyText = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
      showBanner('success', isAr ? 'اتنسخ الرابط' : 'Copied');
    } catch {
      showBanner('warning', text);
    }
  };

  // Duplicate Phones Set (shared by Analytics Data Audit & Bookings Master Table)
  const duplicatePhones = useMemo(() => {
    const counts = new Map<string, number>();
    bookings.forEach((b) => {
      if (b.status === 'cancelled') return;
      const clean = b.attendee.phone.trim();
      if (clean) counts.set(clean, (counts.get(clean) || 0) + 1);
    });
    const dupSet = new Set<string>();
    counts.forEach((cnt, phone) => {
      if (cnt > 1) dupSet.add(phone);
    });
    return dupSet;
  }, [bookings]);

  // Analytics derived strictly from live bookings
  const analytics = useMemo(() => {
    const total = bookings.length;
    const confirmed = bookings.filter((b) => b.status === 'confirmed');
    const cancelled = bookings.filter((b) => b.status === 'cancelled');
    const checkedIn = bookings.filter((b) => b.checkedIn && b.status === 'confirmed');
    const pending = confirmed.filter((b) => !b.checkedIn);
    const males = confirmed.filter((b) => b.attendee.gender === 'male');
    const females = confirmed.filter((b) => b.attendee.gender === 'female');
    const deacons = confirmed.filter((b) => b.attendee.gender === 'male' && b.attendee.isDeacon);
    const students = confirmed.filter((b) => b.attendee.statusType === 'student');
    const graduates = confirmed.filter((b) => b.attendee.statusType === 'graduate');

    const areaStats = new Map<string, { total: number; checkedIn: number }>();
    confirmed.forEach((b) => {
      const a = b.attendee.area || 'غير محدد';
      const cur = areaStats.get(a) || { total: 0, checkedIn: 0 };
      cur.total += 1;
      if (b.checkedIn) cur.checkedIn += 1;
      areaStats.set(a, cur);
    });
    const areaBreakdown = Array.from(areaStats.entries()).sort((a, b) => b[1].total - a[1].total);

    // Age brackets
    let under18 = 0;
    let age18to22 = 0;
    let age23to28 = 0;
    let over28 = 0;
    let ageSum = 0;
    let ageCount = 0;

    confirmed.forEach((b) => {
      const n = Number(b.attendee.age);
      if (Number.isFinite(n) && n > 0) {
        ageSum += n;
        ageCount += 1;
        if (n < 18) under18 += 1;
        else if (n <= 22) age18to22 += 1;
        else if (n <= 28) age23to28 += 1;
        else over28 += 1;
      }
    });
    const avgAge = ageCount > 0 ? (ageSum / ageCount).toFixed(1) : '—';

    // Data quality checks
    const duplicateCount = confirmed.filter((b) => duplicatePhones.has(b.attendee.phone.trim())).length;
    const missingAddressCount = confirmed.filter(
      (b) => !b.attendee.address || b.attendee.address.trim() === 'غير محدد' || b.attendee.address.trim().length < 3
    ).length;

    const cap = Number(draft.site.maxCapacity) || 0;
    const remaining = cap > 0 ? Math.max(0, cap - confirmed.length) : null;
    const capacityRate = cap > 0 ? Math.min(100, Math.round((confirmed.length / cap) * 100)) : 0;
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
      ageBrackets: [
        { labelAr: 'أقل من 18', labelEn: '< 18', count: under18 },
        { labelAr: '18 – 22', labelEn: '18–22', count: age18to22 },
        { labelAr: '23 – 28', labelEn: '23–28', count: age23to28 },
        { labelAr: 'أكبر من 28', labelEn: '> 28', count: over28 },
      ],
      avgAge,
      duplicateCount,
      missingAddressCount,
      remaining,
      capacityRate,
      checkInRate,
    };
  }, [bookings, draft.site.maxCapacity, duplicatePhones]);

  // Bookings Master section states
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingFilter, setBookingFilter] = useState<
    'all' | 'confirmed' | 'cancelled' | 'checked-in' | 'pending' | 'duplicates'
  >('all');
  const [genderFilter, setGenderFilter] = useState<'all' | 'male' | 'female' | 'deacon'>('all');
  const [areaFilter, setAreaFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'code' | 'name' | 'age'>('newest');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [busyBookingCode, setBusyBookingCode] = useState<string | null>(null);
  const [selectionBusy, setSelectionBusy] = useState(false);

  const masterAreaList = useMemo(() => {
    const s = new Set<string>();
    draft.form.areas.forEach((a) => s.add(a.value));
    bookings.forEach((b) => {
      if (b.attendee.area) s.add(b.attendee.area);
    });
    return Array.from(s);
  }, [draft.form.areas, bookings]);

  const filteredMasterBookings = useMemo(() => {
    const q = toEnglishDigits(bookingSearch).trim().toLowerCase();
    const list = bookings.filter((b) => {
      if (bookingFilter === 'confirmed' && b.status !== 'confirmed') return false;
      if (bookingFilter === 'cancelled' && b.status !== 'cancelled') return false;
      if (bookingFilter === 'checked-in' && !b.checkedIn) return false;
      if (bookingFilter === 'pending' && (b.checkedIn || b.status !== 'confirmed')) return false;
      if (bookingFilter === 'duplicates' && !duplicatePhones.has(b.attendee.phone.trim())) return false;

      if (genderFilter === 'male' && b.attendee.gender !== 'male') return false;
      if (genderFilter === 'female' && b.attendee.gender !== 'female') return false;
      if (genderFilter === 'deacon' && (b.attendee.gender !== 'male' || !b.attendee.isDeacon)) return false;

      if (areaFilter !== 'all' && b.attendee.area !== areaFilter) return false;

      if (!q) return true;
      return (
        b.bookingId.includes(q) ||
        b.attendee.fullName.toLowerCase().includes(q) ||
        b.attendee.phone.toLowerCase().includes(q) ||
        (b.attendee.area || '').toLowerCase().includes(q)
      );
    });

    const sorted = sortBookingsByLatest(list);
    if (sortBy === 'oldest') sorted.reverse();
    else if (sortBy === 'code') sorted.sort((a, b) => a.bookingId.localeCompare(b.bookingId));
    else if (sortBy === 'name') sorted.sort((a, b) => a.attendee.fullName.localeCompare(b.attendee.fullName, 'ar'));
    else if (sortBy === 'age') sorted.sort((a, b) => (Number(a.attendee.age) || 0) - (Number(b.attendee.age) || 0));
    return sorted;
  }, [bookings, bookingSearch, bookingFilter, genderFilter, areaFilter, sortBy, duplicatePhones]);

  const toggleSelectId = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAllFiltered = () => {
    const visibleIds = filteredMasterBookings.map((b) => b.bookingId);
    const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds(Array.from(new Set([...selectedIds, ...visibleIds])));
    }
  };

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
  const [pingHistory, setPingHistory] = useState<Array<{ time: string; ok: boolean; latencyMs: number }>>([]);
  const [pingBusy, setPingBusy] = useState(false);
  const [seedBusy, setSeedBusy] = useState(false);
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
      'حجز إمتى',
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
    ];
    const rows = sortBookingsByLatest(bookings).map((b) => [
      b.bookingId,
      b.attendee.fullName,
      formatBookedAtDisplay(b.bookedAt, isAr),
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
    showBanner('success', isAr ? 'نزل ملف الإكسيل (CSV)' : 'CSV downloaded');
  };

  const handleExportBookingsJSON = () => {
    const blob = new Blob([JSON.stringify(bookings, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bookings-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showBanner('success', isAr ? 'نزلت نسخة الحجوزات JSON' : 'JSON backup downloaded');
  };

  const handleImportBookingsJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed)) {
        showBanner('error', isAr ? 'الملف ده مش مظبوط، لازم يكون JSON' : 'Invalid JSON file');
        return;
      }
      setBulkBusy(true);
      const count = await importBookingsInDb(event, parsed);
      showBanner('success', isAr ? `تمت إضافة ${count} حجز من الملف` : `Imported ${count} bookings`);
    } catch (err) {
      console.error(err);
      showBanner('error', isAr ? 'معرفتش أقرأ الملف ده' : 'Failed to import JSON');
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
      setAddForm((prev) => ({
        ...prev,
        customCode: '',
        fullName: '',
        phone: '',
        secondaryPhone: '',
        address: '',
      }));
      showBanner('success', isAr ? `اتسجل الحجز بكود #${created.bookingId}` : `Created #${created.bookingId}`);
    } catch (err) {
      showBanner('error', err instanceof Error ? err.message : isAr ? 'مقدرتش أسجل الحجز' : 'Create failed');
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
      showBanner('success', isAr ? `اتعدّل الحجز #${updated.bookingId}` : `Updated #${updated.bookingId}`);
    } catch (err) {
      console.error(err);
      showBanner('error', isAr ? 'حصلت مشكلة في حفظ التعديل' : 'Failed to save');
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
        showBanner('warning', isAr ? `اتصفر حضور ${count} شخص` : `Reset ${count} check-ins`);
      } else if (bulkActionModal === 'delete-cancelled') {
        const count = await bulkDeleteCancelledInDb(bookings);
        showBanner('warning', isAr ? `اتمسح ${count} حجز ملغي` : `Deleted ${count} cancelled`);
      } else if (bulkActionModal === 'wipe-all') {
        if (wipeConfirmWord.trim().toUpperCase() !== 'DELETE') {
          setBulkBusy(false);
          return;
        }
        const count = await bulkDeleteAllBookingsInDb(bookings);
        showBanner('error', isAr ? `اتمسحت كل الحجوزات (${count})` : `Deleted ${count} bookings`);
      }
      setBulkActionModal(null);
      setWipeConfirmWord('');
    } catch (err) {
      console.error(err);
      showBanner('error', isAr ? 'العملية مكملتش' : 'Action failed');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleSelectedBatch = async (
    action: 'checkin' | 'uncheck' | 'cancel' | 'confirm' | 'delete'
  ) => {
    if (selectedIds.length === 0) return;
    setSelectionBusy(true);
    try {
      let count = 0;
      if (action === 'checkin') count = await bulkSetCheckInForIdsInDb(selectedIds, true);
      else if (action === 'uncheck') count = await bulkSetCheckInForIdsInDb(selectedIds, false);
      else if (action === 'cancel') count = await bulkSetStatusForIdsInDb(selectedIds, 'cancelled');
      else if (action === 'confirm') count = await bulkSetStatusForIdsInDb(selectedIds, 'confirmed');
      else if (action === 'delete') count = await bulkDeleteByIdsInDb(selectedIds);
      setSelectedIds([]);
      showBanner(
        action === 'delete' ? 'warning' : 'success',
        isAr ? `اتنفذت العملية على ${count} حجز` : `Updated ${count} bookings`
      );
    } catch {
      showBanner('error', isAr ? 'معرفتش أنفذ العملية على المحددين' : 'Batch operation failed');
    } finally {
      setSelectionBusy(false);
    }
  };

  // Developer Auth Screen
  if (!isAuthenticated) {
    return (
      <DevLoginScreen
        lang={lang}
        expectedPassword={expectedDevPassword}
        onToggleLang={onToggleLang}
        onExitToSite={onExitToSite}
        onSuccessLogin={(rememberMe) => {
          sessionStorage.setItem(DEV_AUTH_KEY, 'true');
          if (rememberMe) {
            localStorage.setItem(DEV_AUTH_KEY, 'true');
          } else {
            localStorage.removeItem(DEV_AUTH_KEY);
          }
          setIsAuthenticated(true);
        }}
      />
    );
  }

  const navGroups: Array<{
    groupAr: string;
    groupEn: string;
    items: Array<{ id: DevSection; labelAr: string; labelEn: string; icon: React.ReactNode; badge?: string | number }>;
  }> = [
    {
      groupAr: 'الأساسيات',
      groupEn: 'Core',
      items: [
        { id: 'overview', labelAr: 'الملخص والتحليلات', labelEn: 'Overview', icon: <LayoutGrid className="w-4 h-4 shrink-0" /> },
        { id: 'bookings-master', labelAr: 'كل الحجوزات', labelEn: 'All Bookings', icon: <Database className="w-4 h-4 shrink-0" />, badge: bookings.length },
        { id: 'christmas-photos', labelAr: 'صور الكريسماس', labelEn: 'Christmas Photos', icon: <Camera className="w-4 h-4 shrink-0" />, badge: christmasPhotosCount },
      ],
    },
    {
      groupAr: 'التحكم في الموقع',
      groupEn: 'Site Setup',
      items: [
        { id: 'booking-site', labelAr: 'كلام ومواعيد الموقع', labelEn: 'Site Text & Dates', icon: <Globe className="w-4 h-4 shrink-0" /> },
        { id: 'program-form', labelAr: 'الفقرات والاستمارة', labelEn: 'Program & Form', icon: <Sliders className="w-4 h-4 shrink-0" /> },
        { id: 'festive', labelAr: 'الأجواء الاحتفالية', labelEn: 'Festive Controls', icon: <Sparkles className="w-4 h-4 shrink-0" /> },
        { id: 'themes', labelAr: 'الألوان والشكل', labelEn: 'Colors & Theme', icon: <Palette className="w-4 h-4 shrink-0" /> },
      ],
    },
    {
      groupAr: 'الإدارة والأدوات',
      groupEn: 'Admin & Tools',
      items: [
        { id: 'admin-scanner', labelAr: 'الإدارة والماسح والأمان', labelEn: 'Admin & Security', icon: <Shield className="w-4 h-4 shrink-0" /> },
        { id: 'exports-tools', labelAr: 'تصدير البيانات والملفات', labelEn: 'Data Exports', icon: <FileSpreadsheet className="w-4 h-4 shrink-0" /> },
        { id: 'backups', labelAr: 'النسخ وسجل التعديل', labelEn: 'Backups & History', icon: <History className="w-4 h-4 shrink-0" />, badge: hasUnsaved ? '!' : undefined },
        { id: 'diagnostics', labelAr: 'فحص القاعدة و JSON', labelEn: 'Connection & JSON', icon: <Code2 className="w-4 h-4 shrink-0" /> },
      ],
    },
  ];

  const allCommands: CommandItem[] = [
    { id: 'go-overview', labelAr: 'افتح الملخص والتحليلات', labelEn: 'Open Overview', hintAr: 'قسم', hintEn: 'Tab', onRun: () => setActiveSection('overview') },
    { id: 'go-bookings', labelAr: 'افتح جدول كل الحجوزات', labelEn: 'Open All Bookings', hintAr: 'قسم', hintEn: 'Tab', onRun: () => setActiveSection('bookings-master') },
    { id: 'go-christmas-photos', labelAr: 'افتح أرشيف صور الكريسماس', labelEn: 'Open Christmas Photos', hintAr: 'قسم', hintEn: 'Tab', onRun: () => setActiveSection('christmas-photos') },
    { id: 'go-copy', labelAr: 'عدّل كلام ومواعيد الموقع', labelEn: 'Edit Site Text & Dates', hintAr: 'قسم', hintEn: 'Tab', onRun: () => setActiveSection('booking-site') },
    { id: 'go-form', labelAr: 'عدّل الفقرات والمناطق وخانات الحجز', labelEn: 'Edit Program & Areas', hintAr: 'قسم', hintEn: 'Tab', onRun: () => setActiveSection('program-form') },
    { id: 'go-admin', labelAr: 'الباسوردات وإعدادات الإدارة والماسح', labelEn: 'Passwords & Admin', hintAr: 'قسم', hintEn: 'Tab', onRun: () => setActiveSection('admin-scanner') },
    { id: 'go-exports', labelAr: 'تصدير Excel وكشف الحضور والملفات', labelEn: 'Excel & Attendance Exports', hintAr: 'أداة', hintEn: 'Tool', onRun: () => setActiveSection('exports-tools') },
    { id: 'go-themes', labelAr: 'تغيير ألوان الموقع', labelEn: 'Themes & Colors', hintAr: 'قسم', hintEn: 'Tab', onRun: () => setActiveSection('themes') },
    { id: 'go-festive', labelAr: 'التحكم في الأجواء الاحتفالية ومعاينتها', labelEn: 'Festive Controls & Preview', hintAr: 'قسم', hintEn: 'Tab', onRun: () => setActiveSection('festive') },
    { id: 'act-preview-celebration', labelAr: 'معاينة احتفالية 2027 (للمبرمج فقط)', labelEn: 'Preview 2027 Celebration', hintAr: 'أكشن', hintEn: 'Action', onRun: () => setIsDevCelebrationPreviewOpen(true) },
    { id: 'go-backups', labelAr: 'النسخ الاحتياطي وسجل التغييرات', labelEn: 'Backups & Diff', hintAr: 'أداة', hintEn: 'Tool', onRun: () => setActiveSection('backups') },
    { id: 'go-diag', labelAr: 'فحص Firebase وتعديل JSON', labelEn: 'Diagnostics & JSON', hintAr: 'أداة', hintEn: 'Tool', onRun: () => setActiveSection('diagnostics') },
    { id: 'act-preview', labelAr: 'معاينة شكل الموقع قبل الحفظ', labelEn: 'Open Live Preview', hintAr: 'أكشن', hintEn: 'Action', onRun: () => setIsPreviewOpen(true) },
    { id: 'act-add', labelAr: 'إضافة حجز جديد يدوياً', labelEn: 'Create New Booking', hintAr: 'أكشن', hintEn: 'Action', onRun: () => { setActiveSection('bookings-master'); setIsAddModalOpen(true); } },
    { id: 'act-html', labelAr: 'تنزيل الموقع ملف HTML واحد', labelEn: 'Download Standalone HTML', hintAr: 'أكشن', hintEn: 'Action', onRun: () => { downloadStandaloneWebsiteHtml(draft); showBanner('success', isAr ? 'نزل ملف الموقع HTML' : 'Downloaded HTML'); } },
  ];

  const themeOptions: Array<{
    id: SiteThemePreset;
    nameAr: string;
    nameEn: string;
    descAr: string;
    primaryHex: string;
    bgHex: string;
    inkHex: string;
    btnTextHex: string;
  }> = [
    { id: 'default', nameAr: 'الأصفر الأصلي', nameEn: 'Original Yellow', descAr: 'الألوان الأساسية بتاعة الموقع (كريمي وأصفر)', primaryHex: '#FACC15', bgHex: '#F8F7F4', inkHex: '#111113', btnTextHex: '#111113' },
    { id: 'royal', nameAr: 'أزرق', nameEn: 'Blue', descAr: 'لون أزرق واضح مع خلفية هادية', primaryHex: '#2563EB', bgHex: '#F3F6FA', inkHex: '#0F172A', btnTextHex: '#FFFFFF' },
    { id: 'emerald', nameAr: 'أخضر', nameEn: 'Green', descAr: 'درجة أخضر مريحة للعين', primaryHex: '#10B981', bgHex: '#F2FAF6', inkHex: '#062E22', btnTextHex: '#062E22' },
    { id: 'crimson', nameAr: 'أحمر', nameEn: 'Red', descAr: 'لون أحمر قوي وزراير واضحة', primaryHex: '#E11D48', bgHex: '#FDF5F5', inkHex: '#111113', btnTextHex: '#FFFFFF' },
    { id: 'midnight', nameAr: 'أسود وذهبي', nameEn: 'Dark & Gold', descAr: 'زراير سوداء بتقلب ذهبي عند الوقوف عليها', primaryHex: '#18181B', bgHex: '#F4F4F5', inkHex: '#111113', btnTextHex: '#FACC15' },
  ];

  const selectedThemeMeta = themeOptions.find((t) => t.id === draft.theme.preset) || themeOptions[0];

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#111113] flex flex-col" dir={isAr ? 'rtl' : 'ltr'}>
      {/* Sticky Single-Row Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b-2 border-[#111113] shadow-brutal-sm">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-2.5 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#FACC15] border-2 border-[#111113] shadow-brutal-sm text-[#111113] flex items-center justify-center shrink-0">
              <Terminal className="w-4 h-4 stroke-[2.5]" />
            </div>
            <h1 className="text-xs sm:text-sm font-black text-[#111113] whitespace-nowrap truncate">
              {isAr ? 'لوحة المطور' : 'Developer Panel'}
            </h1>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsCommandOpen(true)}
              className="btn-brutal px-2.5 sm:px-3 py-2 rounded-xl bg-[#F8F7F4] hover:bg-[#EFECE6] text-[#111113] border-2 border-[#111113] shadow-brutal-sm text-xs font-black flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              title="Ctrl + K"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isAr ? 'بحث سريع' : 'Search'}</span>
              <span className="hidden lg:inline font-mono text-[10px] text-[#111113]/55">Ctrl+K</span>
            </button>

            <button
              type="button"
              onClick={() => setIsPreviewOpen(true)}
              className="btn-brutal px-2.5 sm:px-3 py-2 rounded-xl bg-[#F8F7F4] hover:bg-[#EFECE6] text-[#111113] border-2 border-[#111113] shadow-brutal-sm text-xs font-black flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Monitor className="w-3.5 h-3.5 text-[#CA8A04]" />
              <span className="hidden md:inline">{isAr ? 'معاينة الموقع' : 'Preview'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleLang}
              className="btn-brutal px-2.5 py-2 rounded-xl bg-[#F8F7F4] hover:bg-[#EFECE6] text-[#111113] border-2 border-[#111113] shadow-brutal-sm text-xs font-black whitespace-nowrap cursor-pointer"
            >
              {isAr ? 'EN' : 'عربي'}
            </button>

            {hasUnsaved && (
              <button
                type="button"
                onClick={() => void handleSaveConfig()}
                disabled={savingConfig}
                className="btn-brutal px-3 py-2 rounded-xl bg-[#FACC15] text-[#111113] border-2 border-[#111113] shadow-brutal-sm font-black text-xs flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                {savingConfig ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>{isAr ? 'حفظ' : 'Save'}</span>
              </button>
            )}

            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-brutal hidden xl:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F8F7F4] hover:bg-[#EFECE6] text-[#111113] border-2 border-[#111113] shadow-brutal-sm text-xs font-black whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#CA8A04]" />
              <span>{isAr ? 'صفحة الحجز' : 'Site'}</span>
            </a>

            <button
              type="button"
              onClick={onExitToSite}
              className="btn-brutal px-2.5 sm:px-3 py-2 rounded-xl bg-[#F8F7F4] hover:bg-[#EFECE6] text-[#111113] border-2 border-[#111113] shadow-brutal-sm text-xs font-black flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              {isAr ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{isAr ? 'خروج' : 'Exit'}</span>
            </button>

            <button
              type="button"
              onClick={handleLock}
              className="btn-brutal p-2 rounded-xl bg-[#111113] hover:bg-red-600 text-[#FACC15] hover:text-white border-2 border-[#111113] shadow-brutal-sm transition-colors cursor-pointer"
              title={isAr ? 'قفل اللوحة' : 'Lock'}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Strip */}
      <section className="bg-[#EFECE6] border-b-2 border-[#111113] py-6 sm:py-7 px-4 sm:px-6 relative overflow-hidden">
        <div className="max-w-[1440px] mx-auto relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#111113]/65">
              <span>{isAr ? siteConfig.site.churchNameAr : siteConfig.site.churchNameEn}</span>
              <span aria-hidden="true">·</span>
              <span>{isAr ? 'متصل مباشر بالقاعدة' : 'Live Database Connected'}</span>
              {siteConfig.updatedAt && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {isAr ? 'آخر حفظ: ' : 'Saved: '}
                    {new Date(siteConfig.updatedAt).toLocaleTimeString(isAr ? 'ar-EG' : 'en-US', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </>
              )}
            </div>

            <h2 className="text-2xl sm:text-3xl font-black text-[#111113] tracking-tight leading-tight">
              {isAr ? 'مساحة تحكم ' : 'Developer '}
              <span className="relative inline-block isolate">
                <span className="relative z-10">{isAr ? 'المطور الشاملة' : 'Control Center'}</span>
                <span
                  aria-hidden="true"
                  className="anim-highlighter absolute inset-x-[-0.08em] bottom-[0.04em] h-[0.26em] bg-[#FBE165] z-0"
                />
              </span>
            </h2>
            <p className="text-xs sm:text-sm font-bold text-[#111113]/70">
              {isAr
                ? 'عدّل كلام الموقع والمواعيد والمناطق والفقرات والألوان وتابع الحجوزات والواتساب من مكان واحد.'
                : 'Edit texts, schedules, areas, themes, backups, WhatsApp lists, and live bookings in one place.'}
            </p>
          </div>

          {/* Live Status Card + Instant Panic Actions */}
          <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-4 lg:w-[410px] shrink-0 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Quote className="w-4 h-4 text-[#CA8A04] shrink-0" />
                <span className="text-xs font-bold text-[#111113]/65">
                  {isAr ? 'حالة الحجز دلوقتي' : 'Current Status'}
                </span>
              </div>
              <span className="font-mono text-xs font-black tabular-nums text-[#CA8A04]">
                {analytics.confirmedCount} {isAr ? 'مؤكد' : 'Conf.'} · {analytics.checkedInCount} {isAr ? 'حضر' : 'In'}
              </span>
            </div>

            <p className="text-sm font-black text-[#111113]">
              {draft.site.isMaintenanceMode
                ? isAr
                  ? 'الموقع في وضع الصيانة دلوقتي'
                  : 'Maintenance Mode Active'
                : draft.site.isBookingOpen
                ? isAr
                  ? 'الحجز شغال ومفتوح للناس'
                  : 'Booking Open'
                : isAr
                ? 'الحجز مقفول دلوقتي'
                : 'Booking Closed'}
            </p>

            <div className="flex flex-wrap gap-2 pt-0.5">
              <button
                type="button"
                disabled={savingConfig}
                onClick={() => {
                  const next: SiteConfig = {
                    ...draft,
                    site: { ...draft.site, isBookingOpen: !draft.site.isBookingOpen },
                  };
                  setDraft(next);
                  void handleSaveConfig(
                    next,
                    next.site.isBookingOpen ? 'فتح الحجز سريع' : 'قفل الحجز سريع'
                  );
                }}
                className={`btn-brutal flex-1 py-1.5 px-3 rounded-xl border-2 border-[#111113] shadow-brutal-sm text-xs font-black cursor-pointer whitespace-nowrap ${
                  draft.site.isBookingOpen ? 'bg-red-100 text-red-950' : 'bg-emerald-100 text-emerald-950'
                }`}
              >
                {draft.site.isBookingOpen
                  ? isAr
                    ? 'قفل الحجز فوراً'
                    : 'Close Booking'
                  : isAr
                  ? 'فتح الحجز فوراً'
                  : 'Open Booking'}
              </button>

              <button
                type="button"
                disabled={savingConfig}
                onClick={() => {
                  const next: SiteConfig = {
                    ...draft,
                    site: { ...draft.site, isMaintenanceMode: !draft.site.isMaintenanceMode },
                  };
                  setDraft(next);
                  void handleSaveConfig(
                    next,
                    next.site.isMaintenanceMode ? 'تشغيل الصيانة' : 'إلغاء الصيانة'
                  );
                }}
                className={`btn-brutal py-1.5 px-3 rounded-xl border-2 border-[#111113] shadow-brutal-sm text-xs font-black flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  draft.site.isMaintenanceMode ? 'bg-[#FACC15] text-[#111113]' : 'bg-[#F8F7F4] text-[#111113]'
                }`}
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>{draft.site.isMaintenanceMode ? (isAr ? 'اقفل الصيانة' : 'Exit Maint.') : isAr ? 'صيانة' : 'Maint.'}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Unsaved Sticky Prompt Bar */}
      {hasUnsaved && (
        <div className="bg-[#FACC15] border-b-2 border-[#111113] px-4 sm:px-6 py-2.5">
          <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-[#111113]">
              <AlertTriangle className="w-4 h-4 text-[#111113] shrink-0" />
              <span>
                {isAr
                  ? 'في تعديلات لسه متحفظتش — اضغط "حفظ التعديلات" عشان تنزل على الموقع.'
                  : 'Unsaved changes — click Save Changes to update the site.'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setDraft(siteConfig);
                  setHasUnsaved(false);
                }}
                className="btn-brutal px-3 py-1.5 rounded-xl bg-white border-2 border-[#111113] text-[#111113] text-xs font-black shadow-brutal-sm cursor-pointer"
              >
                {isAr ? 'تجاهل' : 'Discard'}
              </button>
              <button
                type="button"
                onClick={() => void handleSaveConfig()}
                disabled={savingConfig}
                className="btn-brutal px-4 py-1.5 rounded-xl bg-[#111113] text-[#FACC15] border-2 border-[#111113] shadow-brutal-sm text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {savingConfig ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>{isAr ? 'حفظ التعديلات' : 'Save Changes'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Feedback Banner */}
      {banner && (
        <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 pt-4 anim-fade-up">
          <div
            className={`px-4 py-3 rounded-2xl border-2 border-[#111113] shadow-brutal text-xs sm:text-sm font-black flex items-center justify-between gap-3 ${
              banner.type === 'success'
                ? 'bg-[#FACC15] text-[#111113]'
                : banner.type === 'warning'
                ? 'bg-[#EFECE6] text-[#111113]'
                : 'bg-red-100 text-red-900'
            }`}
          >
            <div className="flex items-center gap-2">
              {banner.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-[#111113] shrink-0" />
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

      {/* Workspace Container: Grouped Sidebar + Main Content */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto flex flex-col lg:flex-row gap-6 px-4 sm:px-6 py-6">
        <aside className="lg:w-[280px] shrink-0 space-y-4">
          <nav className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-2.5 flex lg:flex-col gap-2 overflow-x-auto">
            {navGroups.map((grp, gIdx) => (
              <div key={grp.groupEn} className={`flex lg:flex-col gap-1 shrink-0 ${gIdx > 0 ? 'lg:pt-2 lg:border-t lg:border-[#111113]/10' : ''}`}>
                <p className="hidden lg:block px-2.5 pb-0.5 text-[11px] font-black text-[#111113]/50">
                  {isAr ? grp.groupAr : grp.groupEn}
                </p>
                {grp.items.map((item) => {
                  const isActive = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveSection(item.id)}
                      className={`px-3 py-2.5 rounded-xl text-xs sm:text-sm font-black flex items-center justify-between gap-2 whitespace-nowrap shrink-0 transition-all cursor-pointer border-2 ${
                        isActive
                          ? 'bg-[#FACC15] text-[#111113] border-[#111113] shadow-brutal-sm'
                          : 'text-[#111113]/75 border-transparent hover:bg-[#EFECE6] hover:border-[#111113]/25'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        {item.icon}
                        <span>{isAr ? item.labelAr : item.labelEn}</span>
                      </span>
                      {item.badge !== undefined && (
                        <span className="font-mono text-[11px] font-black tabular-nums px-1.5 py-0.5 rounded-md bg-white/80 border border-[#111113]/30 text-[#111113]">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>

          {/* Compact Save Box */}
          <div className="hidden lg:block bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-4 space-y-2.5">
            <p className="text-xs font-black text-[#111113]/70">
              {isAr ? 'حفظ الشغل' : 'Save & Reset'}
            </p>
            <button
              type="button"
              onClick={() => void handleSaveConfig()}
              disabled={savingConfig}
              className="btn-editorial w-full py-2.5 px-4 rounded-xl font-black text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {savingConfig ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{isAr ? 'حفظ التعديلات' : 'Save Settings'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                saveSnapshot(draft, isAr ? 'لقطة يدوية' : 'Manual snapshot');
                showBanner('success', isAr ? 'اتحفظت لقطة سريعة في سجل النسخ' : 'Snapshot saved');
              }}
              className="btn-brutal w-full py-2 px-3 rounded-xl bg-[#EFECE6] hover:bg-[#FACC15]/40 text-[#111113] border-2 border-[#111113] shadow-brutal-sm font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{isAr ? 'حفظ نسخة احتياطية سريعة' : 'Quick Snapshot'}</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="btn-brutal w-full py-2 px-3 rounded-xl bg-[#F8F7F4] hover:bg-red-50 text-[#111113] border-2 border-[#111113] shadow-brutal-sm font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isAr ? 'ترجيع الوضع الأساسي' : 'Reset to Defaults'}</span>
            </button>
          </div>
        </aside>

        {/* Main Content Viewport */}
        <main className="flex-1 min-w-0 space-y-6">
          {/* ==================== 1. OVERVIEW & ANALYTICS ==================== */}
          {activeSection === 'overview' && (
            <div key="overview" className="anim-step-in space-y-6">
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-[#111113]">
                  {isAr ? 'الملخص والتحليلات' : 'Overview & Live Stats'}
                </h2>
                <p className="text-xs sm:text-sm font-semibold text-[#111113]/65 mt-0.5">
                  {isAr ? 'روابط الصفحات بالـ QR، أرقام المسجلين، وجودة البيانات' : 'Portal links with QR, live stats, and data checks'}
                </p>
              </div>

              {/* Portal Links + QR Share */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
                {urls.map((u) => (
                  <div
                    key={u.id}
                    className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-4 space-y-3"
                  >
                    <div>
                      <p className="text-xs sm:text-sm font-black text-[#111113]">{isAr ? u.labelAr : u.labelEn}</p>
                      <p dir="ltr" className="text-xs font-mono font-bold text-[#CA8A04] mt-0.5 text-start truncate">
                        {u.path}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void copyText(u.url, u.id)}
                        className="btn-brutal flex-1 py-1.5 px-2 rounded-xl bg-[#F8F7F4] hover:bg-[#EFECE6] text-[#111113] border-2 border-[#111113] shadow-brutal-sm text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
                      >
                        {copiedId === u.id ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedId === u.id ? (isAr ? 'اتنسخ' : 'Copied') : isAr ? 'نسخ' : 'Copy'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShareQrTarget({ title: isAr ? u.labelAr : u.labelEn, url: u.url })}
                        className="btn-brutal p-1.5 rounded-xl bg-[#EFECE6] hover:bg-[#FACC15] text-[#111113] border-2 border-[#111113] shadow-brutal-sm cursor-pointer"
                        title={isAr ? 'مشاركة QR' : 'Show QR'}
                      >
                        <QrCode className="w-4 h-4" />
                      </button>
                      <a
                        href={u.path}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-brutal py-1.5 px-2.5 rounded-xl bg-[#FACC15] text-[#111113] border-2 border-[#111113] shadow-brutal-sm text-xs font-black flex items-center gap-1"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>{isAr ? 'فتح' : 'Open'}</span>
                      </a>
                    </div>
                  </div>
                ))}
              </div>

              {/* Real-time Stats Grid + Capacity Bar */}
              <div className="space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  <StatCard label={isAr ? 'كل الحجوزات' : 'Total'} value={analytics.total} />
                  <StatCard label={isAr ? 'المؤكدة' : 'Confirmed'} value={analytics.confirmedCount} tone="emerald" />
                  <StatCard label={isAr ? 'الملغاة' : 'Cancelled'} value={analytics.cancelledCount} tone="red" />
                  <StatCard label={isAr ? 'حضروا' : 'Checked In'} value={analytics.checkedInCount} sub={`${analytics.checkInRate}%`} tone="emerald" />
                  <StatCard label={isAr ? 'لسه محضروش' : 'Pending'} value={analytics.pendingCount} tone="amber" />
                  <StatCard
                    label={isAr ? 'الأماكن الفاضلة' : 'Remaining'}
                    value={analytics.remaining !== null ? analytics.remaining : '∞'}
                    sub={draft.site.maxCapacity > 0 ? `/ ${draft.site.maxCapacity}` : isAr ? 'مفتوح' : 'Open'}
                  />
                </div>

                {draft.site.maxCapacity > 0 && (
                  <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal-sm p-4 space-y-2">
                    <div className="flex items-center justify-between text-xs font-black">
                      <span>{isAr ? 'نسبة امتلاء القاعة من الحد الأقصى' : 'Capacity Progress'}</span>
                      <span className="font-mono tabular-nums text-[#CA8A04]">
                        {analytics.confirmedCount} / {draft.site.maxCapacity} ({analytics.capacityRate}%)
                      </span>
                    </div>
                    <div className="h-3 rounded-full bg-[#EFECE6] border-2 border-[#111113] overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          analytics.capacityRate >= 90 ? 'bg-red-500' : 'bg-[#FACC15]'
                        }`}
                        style={{ width: `${analytics.capacityRate}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Master Instant Switches */}
              <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 pb-3 border-b-2 border-[#111113]/10">
                  <h3 className="text-sm sm:text-base font-black text-[#111113] flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-[#CA8A04]" />
                    <span>{isAr ? 'زراير التشغيل السريعة' : 'Quick Switches'}</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => void handleSaveConfig()}
                    disabled={savingConfig || !hasUnsaved}
                    className="btn-brutal px-4 py-1.5 rounded-xl bg-[#111113] text-[#FACC15] border-2 border-[#111113] shadow-brutal-sm text-xs font-black disabled:opacity-40 cursor-pointer"
                  >
                    {savingConfig ? <Loader2 className="w-3.5 h-3.5 animate-spin inline me-1" /> : null}
                    {isAr ? 'حفظ' : 'Save'}
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  <SwitchTile
                    title={isAr ? 'فتح الحجز' : 'Booking Open'}
                    desc={isAr ? 'تشغيل أو قفل الحجز للناس' : 'Open or close registration'}
                    checked={draft.site.isBookingOpen}
                    onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, isBookingOpen: v } }))}
                  />
                  <SwitchTile
                    title={isAr ? 'وضع الصيانة' : 'Maintenance Mode'}
                    desc={isAr ? 'عرض صفحة صيانة بدل الموقع' : 'Show maintenance screen'}
                    checked={draft.site.isMaintenanceMode}
                    dangerIfOn
                    onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, isMaintenanceMode: v } }))}
                  />
                  <SwitchTile
                    title={isAr ? 'صفحة كود التعريف' : 'Lookup Code'}
                    desc={isAr ? 'فتح البحث عن التذكرة بالكود' : 'Allow searching by code'}
                    checked={draft.site.lookupEnabled}
                    onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, lookupEnabled: v } }))}
                  />
                  <SwitchTile
                    title={isAr ? 'لوحة الإدارة (/admin)' : 'Admin Panel (/admin)'}
                    desc={isAr ? 'فتح أو إيقاف صفحة الإدارة' : 'Enable or pause admin'}
                    checked={draft.adminControl.enabled}
                    onChange={(v) => updateDraft((c) => ({ ...c, adminControl: { ...c.adminControl, enabled: v } }))}
                  />
                  <SwitchTile
                    title={isAr ? 'ماسح الـ QR (/scanner)' : 'QR Scanner (/scanner)'}
                    desc={isAr ? 'فتح أو إيقاف كاميرا الدخول' : 'Enable QR scanner'}
                    checked={draft.scannerControl.enabled}
                    onChange={(v) => updateDraft((c) => ({ ...c, scannerControl: { ...c.scannerControl, enabled: v } }))}
                  />
                  <SwitchTile
                    title={isAr ? 'فقرات الحفلة' : 'Program Section'}
                    desc={isAr ? 'إظهار برنامج الحفلة في الرئيسية' : 'Show program on home'}
                    checked={draft.program.showProgramSection}
                    onChange={(v) => updateDraft((c) => ({ ...c, program: { ...c.program, showProgramSection: v } }))}
                  />
                </div>
              </div>

              {/* Deep Analytics Row: Breakdown + Ages + Data Health */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Breakdown */}
                <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-4">
                  <h3 className="text-sm sm:text-base font-black text-[#111113]">
                    {isAr ? 'توزيع المسجلين المؤكدين' : 'Attendee Breakdown'}
                  </h3>
                  <div className="grid grid-cols-2 gap-2.5 text-center">
                    <div className="p-3 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]">
                      <p className="text-xs text-[#111113]/65 font-bold">{isAr ? 'أولاد' : 'Males'}</p>
                      <p className="text-xl font-black tabular-nums text-[#111113] mt-0.5">{analytics.malesCount}</p>
                    </div>
                    <div className="p-3 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]">
                      <p className="text-xs text-[#111113]/65 font-bold">{isAr ? 'بنات' : 'Females'}</p>
                      <p className="text-xl font-black tabular-nums text-[#111113] mt-0.5">{analytics.femalesCount}</p>
                    </div>
                    <div className="p-3 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]">
                      <p className="text-xs text-[#111113]/65 font-bold">{isAr ? 'شمامسة' : 'Deacons'}</p>
                      <p className="text-xl font-black tabular-nums text-[#CA8A04] mt-0.5">{analytics.deaconsCount}</p>
                    </div>
                    <div className="p-3 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]">
                      <p className="text-xs text-[#111113]/65 font-bold">{isAr ? 'طلبة / خريجين' : 'Stud / Grad'}</p>
                      <p className="text-lg font-black tabular-nums text-[#111113] mt-0.5">
                        {analytics.studentsCount} / {analytics.graduatesCount}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Age Brackets */}
                <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm sm:text-base font-black text-[#111113]">
                      {isAr ? 'الأعمار المسجلة' : 'Age Brackets'}
                    </h3>
                    <span className="text-xs font-mono font-black tabular-nums text-[#CA8A04]">
                      {isAr ? `متوسط ${analytics.avgAge}` : `Avg ${analytics.avgAge}`}
                    </span>
                  </div>
                  <div className="space-y-2.5 pt-1">
                    {analytics.ageBrackets.map((br) => {
                      const pct =
                        analytics.confirmedCount > 0
                          ? Math.round((br.count / analytics.confirmedCount) * 100)
                          : 0;
                      return (
                        <div key={br.labelEn} className="space-y-1">
                          <div className="flex items-center justify-between text-xs font-black">
                            <span>{isAr ? br.labelAr : br.labelEn}</span>
                            <span className="font-mono tabular-nums text-[#111113]/75">
                              {br.count} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-[#EFECE6] border border-[#111113] overflow-hidden">
                            <div className="h-full bg-[#111113]" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Data Health Audit & Quick Jump */}
                <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-3 flex flex-col justify-between">
                  <div className="space-y-3">
                    <h3 className="text-sm sm:text-base font-black text-[#111113]">
                      {isAr ? 'فحص جودة البيانات' : 'Data Audit'}
                    </h3>

                    <div className="p-3 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]/20 flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-black text-[#111113]">
                          {isAr ? 'أرقام موبايل متكررة' : 'Duplicate Phones'}
                        </p>
                        <p className="text-[11px] font-semibold text-[#111113]/60">
                          {isAr ? 'شخص مسجل أكتر من مرة بنفس الرقم' : 'Shared phone numbers'}
                        </p>
                      </div>
                      <span
                        className={`font-mono text-base font-black tabular-nums ${
                          analytics.duplicateCount > 0 ? 'text-amber-700' : 'text-emerald-700'
                        }`}
                      >
                        {analytics.duplicateCount}
                      </span>
                    </div>

                    <div className="p-3 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]/20 flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-black text-[#111113]">
                          {isAr ? 'عناوين غير مكتملة' : 'Short/Empty Addresses'}
                        </p>
                        <p className="text-[11px] font-semibold text-[#111113]/60">
                          {isAr ? 'حجوزات بدون عنوان واضح' : 'Missing full address'}
                        </p>
                      </div>
                      <span className="font-mono text-base font-black tabular-nums text-[#111113]">
                        {analytics.missingAddressCount}
                      </span>
                    </div>
                  </div>

                  {analytics.duplicateCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setBookingFilter('duplicates');
                        setActiveSection('bookings-master');
                      }}
                      className="btn-brutal w-full py-2 px-3 rounded-xl bg-[#FACC15] text-[#111113] border-2 border-[#111113] shadow-brutal-sm text-xs font-black cursor-pointer"
                    >
                      {isAr ? 'شوف الأرقام المكررة في الجدول' : 'Inspect Duplicates'}
                    </button>
                  )}
                </div>
              </div>

              {/* Area Breakdown + Latest Registrations */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-3">
                  <h3 className="text-sm sm:text-base font-black text-[#111113]">
                    {isAr ? 'عدد المسجلين في كل منطقة' : 'By Area'}
                  </h3>
                  {analytics.areaBreakdown.length === 0 ? (
                    <p className="text-xs font-bold text-[#111113]/45 py-4 text-center">
                      {isAr ? 'مفيش حجوزات لسه' : 'No data yet'}
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {analytics.areaBreakdown.map(([areaName, st]) => {
                        const pct =
                          analytics.confirmedCount > 0
                            ? Math.round((st.total / analytics.confirmedCount) * 100)
                            : 0;
                        return (
                          <div key={areaName} className="space-y-1">
                            <div className="flex items-center justify-between text-xs font-black">
                              <span className="text-[#111113]">{areaName}</span>
                              <span className="font-mono tabular-nums text-[#111113]/75">
                                {st.total} ({pct}%) · {isAr ? `حضر ${st.checkedIn}` : `${st.checkedIn} in`}
                              </span>
                            </div>
                            <div className="h-2.5 rounded-full bg-[#EFECE6] border border-[#111113] overflow-hidden">
                              <div className="h-full bg-[#FACC15] rounded-full" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Recent 6 Live Bookings */}
                <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm sm:text-base font-black text-[#111113]">
                      {isAr ? 'آخر ناس سجلوا' : 'Latest Registrations'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveSection('bookings-master')}
                      className="text-xs font-black text-[#CA8A04] hover:underline cursor-pointer"
                    >
                      {isAr ? 'عرض الكل' : 'View All'}
                    </button>
                  </div>
                  {bookings.length === 0 ? (
                    <p className="text-xs font-bold text-[#111113]/45 py-4 text-center">
                      {isAr ? 'مفيش حجوزات لسه' : 'No bookings yet'}
                    </p>
                  ) : (
                    <div className="divide-y divide-[#111113]/10">
                      {bookings.slice(0, 6).map((b) => (
                        <button
                          key={b.bookingId}
                          type="button"
                          onClick={() => setInspectedBooking(b)}
                          className="w-full py-2 flex items-center justify-between gap-2 text-start hover:bg-[#F8F7F4] px-2 rounded-lg cursor-pointer transition-colors"
                        >
                          <div className="min-w-0">
                            <span className="font-mono text-xs font-black text-[#CA8A04] me-2">
                              #{b.bookingId}
                            </span>
                            <span className="text-xs font-black text-[#111113]">
                              {b.attendee.fullName}
                            </span>
                          </div>
                          <span className="text-[11px] font-bold text-[#111113]/60 shrink-0">
                            {b.attendee.area} · {b.checkedIn ? (isAr ? 'حضر' : 'In') : isAr ? 'مسجل' : 'Booked'}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Standalone HTML quick banner */}
              <div className="bg-[#EFECE6] border-2 border-[#111113] rounded-2xl shadow-brutal p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                  <div className="w-12 h-12 rounded-2xl bg-[#FACC15] border-2 border-[#111113] shadow-brutal-sm flex items-center justify-center shrink-0">
                    <Code2 className="w-6 h-6 text-[#111113]" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm sm:text-base font-black text-[#111113]">
                      {isAr
                        ? 'تنزيل الموقع كملف HTML (لـ VS Code والمتصفح)'
                        : 'Download Site as HTML File'}
                    </h3>
                    <p className="text-xs font-bold text-[#111113]/70 mt-0.5 leading-relaxed">
                      {isAr
                        ? 'بينزل الموقع كله في ملف HTML واحد بكوده كامل تقدر تراجعه في VS Code أو تفتحه في المتصفح زي ما هو بالضبط.'
                        : 'Downloads a complete standalone HTML file ready for VS Code or browser preview.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    downloadStandaloneWebsiteHtml(draft);
                    showBanner(
                      'success',
                      isAr
                        ? 'نزل ملف الموقع (raphael-feast-2027-website.html)'
                        : 'Downloaded raphael-feast-2027-website.html'
                    );
                  }}
                  className="btn-editorial px-5 py-3 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>{isAr ? 'تنزيل ملف HTML' : 'Download HTML'}</span>
                </button>
              </div>
            </div>
          )}

          {/* ==================== 2. BOOKING SITE COPY & SETTINGS ==================== */}
          {activeSection === 'booking-site' && (
            <div key="booking-site" className="anim-step-in space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl sm:text-2xl font-black text-[#111113]">
                    {isAr ? 'كلام ومواعيد موقع الحجز' : 'Booking Site Text & Schedule'}
                  </h2>
                  <p className="text-xs sm:text-sm font-semibold text-[#111113]/65 mt-0.5">
                    {isAr ? 'عدّل الكلام العربي والإنجليزي والمواعيد ورسائل القفل والصيانة والفوتر' : 'Edit AR/EN texts, dates, capacity, notices, and footer'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 p-1 bg-[#EFECE6] border-2 border-[#111113] rounded-xl">
                    {(['ar', 'en', 'both'] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setCopyLangTab(tab)}
                        className={`px-3 py-1 rounded-lg text-xs font-black cursor-pointer ${
                          copyLangTab === tab ? 'bg-[#FACC15] text-[#111113] border border-[#111113]' : 'text-[#111113]/70'
                        }`}
                      >
                        {tab === 'ar' ? 'عربي' : tab === 'en' ? 'English' : isAr ? 'الاتنين' : 'Both'}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleSaveConfig()}
                    disabled={savingConfig}
                    className="btn-brutal px-4 py-2 rounded-xl bg-[#FACC15] text-[#111113] border-2 border-[#111113] shadow-brutal-sm font-black text-xs flex items-center gap-2 cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>{isAr ? 'حفظ التعديلات' : 'Save Changes'}</span>
                  </button>
                </div>
              </div>

              {/* 1. Status, Capacity & Maintenance */}
              <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-4">
                <h3 className="text-sm sm:text-base font-black text-[#111113] border-b-2 border-[#111113]/10 pb-2.5">
                  {isAr ? '1. حالة الحجز وعدد الأماكن والصيانة' : '1. Booking Status, Limit & Maintenance'}
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <FieldInput
                    label={isAr ? 'الحد الأقصى للتذاكر (0 = مفتوح)' : 'Max Capacity (0 = Unlimited)'}
                    type="number"
                    dir="ltr"
                    value={String(draft.site.maxCapacity)}
                    onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, maxCapacity: Math.max(0, Number(v) || 0) } }))}
                  />
                  {(copyLangTab === 'ar' || copyLangTab === 'both') && (
                    <FieldInput
                      label={isAr ? 'شارة الحالة أعلى الكارت (عربي)' : 'Status Badge (AR)'}
                      value={draft.site.statusBadgeAr}
                      onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, statusBadgeAr: v } }))}
                    />
                  )}
                  {(copyLangTab === 'en' || copyLangTab === 'both') && (
                    <FieldInput
                      label={isAr ? 'شارة الحالة أعلى الكارت (إنجليزي)' : 'Status Badge (EN)'}
                      dir="ltr"
                      value={draft.site.statusBadgeEn}
                      onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, statusBadgeEn: v } }))}
                    />
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  {(copyLangTab === 'ar' || copyLangTab === 'both') && (
                    <>
                      <FieldInput label={isAr ? 'عنوان رسالة قفل الحجز (عربي)' : 'Booking Closed Title (AR)'} value={draft.site.bookingClosedTitleAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, bookingClosedTitleAr: v } }))} />
                      <FieldInput label={isAr ? 'تفاصيل رسالة قفل الحجز (عربي)' : 'Booking Closed Message (AR)'} value={draft.site.bookingClosedMessageAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, bookingClosedMessageAr: v } }))} />
                      <FieldInput label={isAr ? 'عنوان وضع الصيانة (عربي)' : 'Maintenance Title (AR)'} value={draft.site.maintenanceTitleAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, maintenanceTitleAr: v } }))} />
                      <FieldInput label={isAr ? 'نص وضع الصيانة (عربي)' : 'Maintenance Message (AR)'} value={draft.site.maintenanceMessageAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, maintenanceMessageAr: v } }))} />
                    </>
                  )}
                  {(copyLangTab === 'en' || copyLangTab === 'both') && (
                    <>
                      <FieldInput label="Booking Closed Title (EN)" dir="ltr" value={draft.site.bookingClosedTitleEn} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, bookingClosedTitleEn: v } }))} />
                      <FieldInput label="Booking Closed Message (EN)" dir="ltr" value={draft.site.bookingClosedMessageEn} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, bookingClosedMessageEn: v } }))} />
                      <FieldInput label="Maintenance Title (EN)" dir="ltr" value={draft.site.maintenanceTitleEn} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, maintenanceTitleEn: v } }))} />
                      <FieldInput label="Maintenance Message (EN)" dir="ltr" value={draft.site.maintenanceMessageEn} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, maintenanceMessageEn: v } }))} />
                    </>
                  )}
                </div>
              </div>

              {/* 2. Hero & Welcome */}
              <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-4">
                <h3 className="text-sm sm:text-base font-black text-[#111113] border-b-2 border-[#111113]/10 pb-2.5">
                  {isAr ? '2. العناوين الرئيسية وكلام الترحيب' : '2. Main Titles & Welcome Text'}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(copyLangTab === 'ar' || copyLangTab === 'both') && (
                    <>
                      <FieldInput label={isAr ? 'اسم الكنيسة (عربي)' : 'Church Name (AR)'} value={draft.site.churchNameAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, churchNameAr: v } }))} />
                      <FieldInput label={isAr ? 'العنوان الرئيسي (عربي)' : 'Hero Title (AR)'} value={draft.site.heroTitleAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, heroTitleAr: v } }))} />
                      <FieldInput label={isAr ? 'العنوان الفرعي (عربي)' : 'Hero Subtitle (AR)'} value={draft.site.heroSubtitleAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, heroSubtitleAr: v } }))} />
                      <FieldInput label={isAr ? 'بداية نص الترحيب (عربي)' : 'Welcome Lead (AR)'} value={draft.site.welcomeTitleAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, welcomeTitleAr: v } }))} />
                      <FieldInput label={isAr ? 'الكلمة المظللة بالأصفر (عربي)' : 'Highlighted Word (AR)'} value={draft.site.welcomeHighlightAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, welcomeHighlightAr: v } }))} />
                      <FieldInput label={isAr ? 'وصف الترحيب (عربي)' : 'Welcome Desc (AR)'} value={draft.site.welcomeDescAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, welcomeDescAr: v } }))} />
                    </>
                  )}
                  {(copyLangTab === 'en' || copyLangTab === 'both') && (
                    <>
                      <FieldInput label="Church Name (EN)" dir="ltr" value={draft.site.churchNameEn} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, churchNameEn: v } }))} />
                      <FieldInput label="Hero Title (EN)" dir="ltr" value={draft.site.heroTitleEn} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, heroTitleEn: v } }))} />
                      <FieldInput label="Hero Subtitle (EN)" dir="ltr" value={draft.site.heroSubtitleEn} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, heroSubtitleEn: v } }))} />
                      <FieldInput label="Welcome Lead (EN)" dir="ltr" value={draft.site.welcomeTitleEn} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, welcomeTitleEn: v } }))} />
                      <FieldInput label="Highlighted Word (EN)" dir="ltr" value={draft.site.welcomeHighlightEn} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, welcomeHighlightEn: v } }))} />
                      <FieldInput label="Welcome Desc (EN)" dir="ltr" value={draft.site.welcomeDescEn} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, welcomeDescEn: v } }))} />
                    </>
                  )}
                </div>
              </div>

              {/* 3. Date, Time, Venue & Countdown */}
              <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-4">
                <h3 className="text-sm sm:text-base font-black text-[#111113] border-b-2 border-[#111113]/10 pb-2.5">
                  {isAr ? '3. الموعد والمكان والعد التنازلي' : '3. Event Schedule, Venue & Countdown'}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <FieldInput label={isAr ? 'التاريخ بالأرقام' : 'Numeric Date'} dir="ltr" value={draft.site.eventDateNumeric} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, eventDateNumeric: v } }))} />
                  <div>
                    <label className="block text-xs font-black text-[#111113]/80 mb-1.5">
                      {isAr ? 'اختيار موعد العد التنازلي من النتيجة' : 'Pick Countdown Date/Time'}
                    </label>
                    <input
                      type="datetime-local"
                      dir="ltr"
                      value={isoToDatetimeLocal(draft.site.countdownTargetIso)}
                      onChange={(e) => {
                        if (!e.target.value) return;
                        const iso = new Date(e.target.value).toISOString();
                        updateDraft((c) => ({ ...c, site: { ...c.site, countdownTargetIso: iso } }));
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]/30 focus:border-[#111113] focus:bg-white focus:outline-none text-xs font-mono font-bold text-[#111113]"
                    />
                  </div>
                  <FieldInput label={isAr ? 'كود الموعد (ISO Date)' : 'Countdown ISO'} dir="ltr" value={draft.site.countdownTargetIso} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, countdownTargetIso: v } }))} />

                  {(copyLangTab === 'ar' || copyLangTab === 'both') && (
                    <>
                      <FieldInput label={isAr ? 'تاريخ الحفلة (عربي)' : 'Date (AR)'} value={draft.site.eventDateAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, eventDateAr: v } }))} />
                      <FieldInput label={isAr ? 'وقت البداية (عربي)' : 'Start Time (AR)'} value={draft.site.eventTimeAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, eventTimeAr: v } }))} />
                      <FieldInput label={isAr ? 'وقت فتح الأبواب (عربي)' : 'Doors Open (AR)'} value={draft.site.doorsTimeAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, doorsTimeAr: v } }))} />
                      <FieldInput label={isAr ? 'رسوم الدخول (عربي)' : 'Admission (AR)'} value={draft.site.admissionValueAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, admissionValueAr: v } }))} />
                      <FieldInput label={isAr ? 'المكان المختصر (عربي)' : 'Venue Short (AR)'} value={draft.site.venueShortAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, venueShortAr: v } }))} />
                      <FieldInput label={isAr ? 'المكان بالتفصيل (عربي)' : 'Venue Full (AR)'} value={draft.site.venueFullAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, venueFullAr: v } }))} />
                      <FieldInput label={isAr ? 'عنوان العد التنازلي (عربي)' : 'Countdown Label (AR)'} value={draft.site.countdownLabelAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, countdownLabelAr: v } }))} />
                    </>
                  )}
                  {(copyLangTab === 'en' || copyLangTab === 'both') && (
                    <>
                      <FieldInput label="Date (EN)" dir="ltr" value={draft.site.eventDateEn} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, eventDateEn: v } }))} />
                      <FieldInput label="Start Time (EN)" dir="ltr" value={draft.site.eventTimeEn} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, eventTimeEn: v } }))} />
                      <FieldInput label="Doors Open (EN)" dir="ltr" value={draft.site.doorsTimeEn} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, doorsTimeEn: v } }))} />
                      <FieldInput label="Admission (EN)" dir="ltr" value={draft.site.admissionValueEn} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, admissionValueEn: v } }))} />
                      <FieldInput label="Venue Short (EN)" dir="ltr" value={draft.site.venueShortEn} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, venueShortEn: v } }))} />
                      <FieldInput label="Venue Full (EN)" dir="ltr" value={draft.site.venueFullEn} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, venueFullEn: v } }))} />
                      <FieldInput label="Countdown Label (EN)" dir="ltr" value={draft.site.countdownLabelEn} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, countdownLabelEn: v } }))} />
                    </>
                  )}
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-4">
                  <label className="inline-flex items-center gap-2 text-xs font-black text-[#111113] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.site.showCountdown}
                      onChange={(e) => updateDraft((c) => ({ ...c, site: { ...c.site, showCountdown: e.target.checked } }))}
                      className="w-4 h-4 accent-[#111113]"
                    />
                    <span>{isAr ? 'إظهار العد التنازلي في الرئيسية' : 'Show live countdown timer'}</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-black text-[#111113] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.site.showAttentionNotice}
                      onChange={(e) => updateDraft((c) => ({ ...c, site: { ...c.site, showAttentionNotice: e.target.checked } }))}
                      className="w-4 h-4 accent-[#111113]"
                    />
                    <span>{isAr ? 'إظهار شريط التنبيه المهم' : 'Show attention notice banner'}</span>
                  </label>
                </div>
              </div>

              {/* 4. Attention Notice & Footer */}
              <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-4">
                <h3 className="text-sm sm:text-base font-black text-[#111113] border-b-2 border-[#111113]/10 pb-2.5">
                  {isAr ? '4. التنبيه المهم وآخر الصفحة' : '4. Notice Banner & Footer'}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {(copyLangTab === 'ar' || copyLangTab === 'both') && (
                    <>
                      <FieldInput label={isAr ? 'وسم التنبيه (عربي)' : 'Notice Tag (AR)'} value={draft.site.attentionTagAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, attentionTagAr: v } }))} />
                      <FieldInput label={isAr ? 'عنوان التنبيه (عربي)' : 'Notice Title (AR)'} value={draft.site.attentionTitleAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, attentionTitleAr: v } }))} />
                      <FieldInput label={isAr ? 'وصف التنبيه (عربي)' : 'Notice Desc (AR)'} value={draft.site.attentionDescAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, attentionDescAr: v } }))} />
                      <FieldInput label={isAr ? 'نص الحقوق في الفوتر (عربي)' : 'Footer Copyright (AR)'} value={draft.site.copyrightTextAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, copyrightTextAr: v } }))} />
                      <FieldInput label={isAr ? 'اسم المطور في الفوتر (عربي)' : 'Developer Credit (AR)'} value={draft.site.developerCreditNameAr} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, developerCreditNameAr: v } }))} />
                    </>
                  )}
                  {(copyLangTab === 'en' || copyLangTab === 'both') && (
                    <>
                      <FieldInput label="Notice Tag (EN)" dir="ltr" value={draft.site.attentionTagEn} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, attentionTagEn: v } }))} />
                      <FieldInput label="Notice Title (EN)" dir="ltr" value={draft.site.attentionTitleEn} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, attentionTitleEn: v } }))} />
                      <FieldInput label="Notice Desc (EN)" dir="ltr" value={draft.site.attentionDescEn} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, attentionDescEn: v } }))} />
                      <FieldInput label="Footer Copyright (EN)" dir="ltr" value={draft.site.copyrightTextEn} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, copyrightTextEn: v } }))} />
                      <FieldInput label="Developer Credit (EN)" dir="ltr" value={draft.site.developerCreditNameEn} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, developerCreditNameEn: v } }))} />
                    </>
                  )}
                  <FieldInput label={isAr ? 'رابط حساب المطور' : 'Developer Credit URL'} dir="ltr" value={draft.site.developerCreditUrl} onChange={(v) => updateDraft((c) => ({ ...c, site: { ...c.site, developerCreditUrl: v } }))} />
                </div>
              </div>
            </div>
          )}

          {/* ==================== 3. PROGRAM, AREAS & FORM CONTROL ==================== */}
          {activeSection === 'program-form' && (
            <div key="program-form" className="anim-step-in space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl sm:text-2xl font-black text-[#111113]">
                    {isAr ? 'الفقرات والمناطق واستمارة الحجز' : 'Program, Areas & Form'}
                  </h2>
                  <p className="text-xs sm:text-sm font-semibold text-[#111113]/65 mt-0.5">
                    {isAr ? 'عدّل فقرات اليوم والمناطق والخانات اللي بتظهر للناس وقت الحجز' : 'Edit event segments, areas, and form fields'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSaveConfig()}
                  disabled={savingConfig}
                  className="btn-brutal px-4 py-2.5 rounded-xl bg-[#FACC15] text-[#111113] border-2 border-[#111113] shadow-brutal-sm font-black text-xs flex items-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{isAr ? 'حفظ التعديلات' : 'Save Changes'}</span>
                </button>
              </div>

              {/* Form Fields Controls */}
              <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-4">
                <h3 className="text-sm sm:text-base font-black text-[#111113] border-b-2 border-[#111113]/10 pb-2.5">
                  {isAr ? 'خانات استمارة الحجز وصلاحيات المسجل' : 'Form Fields & User Permissions'}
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
                  <SwitchTile
                    title={isAr ? 'السماح بإلغاء الحجز' : 'Allow User Cancel'}
                    desc={isAr ? 'يقدر يلغي تذكرته بنفسه' : 'Allow self cancellation'}
                    checked={draft.form.allowUserCancelBooking}
                    onChange={(v) => updateDraft((c) => ({ ...c, form: { ...c.form, allowUserCancelBooking: v } }))}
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

                {/* Live Form Active Fields Map */}
                <div className="p-3.5 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]/20 space-y-2">
                  <p className="text-[11px] font-black text-[#111113]/65">
                    {isAr ? 'الترتيب الحالي للخانات اللي بتظهر في الاستمارة:' : 'Visible Form Fields:'}
                  </p>
                  <p className="text-xs font-black text-[#111113] leading-relaxed">
                    {[
                      isAr ? 'الاسم بالكامل' : 'Full Name',
                      isAr ? 'رقم الموبايل' : 'Phone',
                      draft.form.showSecondaryPhone ? (isAr ? 'موبايل إضافي' : 'Secondary Phone') : null,
                      isAr ? 'النوع' : 'Gender',
                      draft.form.showDeaconQuestion ? (isAr ? 'هل شماس؟' : 'Deacon?') : null,
                      isAr ? 'المنطقة' : 'Area',
                      draft.form.showAgeField ? (isAr ? `السن (${draft.form.minAge}-${draft.form.maxAge})` : 'Age') : null,
                      draft.form.showAddressField ? (isAr ? 'العنوان بالتفصيل' : 'Address') : null,
                      draft.form.showStatusTypeField ? (isAr ? 'طالب / خريج' : 'Student/Grad') : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
              </div>

              {/* Areas Dynamic Manager */}
              <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 border-b-2 border-[#111113]/10 pb-2.5">
                  <h3 className="text-sm sm:text-base font-black text-[#111113] flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-[#CA8A04]" />
                    <span>{isAr ? 'المناطق اللي في الاستمارة' : 'Areas List'}</span>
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
                    className="btn-brutal px-3 py-1.5 rounded-xl bg-[#111113] text-[#FACC15] border-2 border-[#111113] shadow-brutal-sm text-xs font-black flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isAr ? 'إضافة منطقة' : 'Add Area'}</span>
                  </button>
                </div>

                {/* Quick Bulk Add Areas */}
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={bulkAreasInput}
                    onChange={(e) => setBulkAreasInput(e.target.value)}
                    placeholder={isAr ? 'إضافة سريعة لكذا منطقة مفصولين بفاصلة (مثال: التعاون، الطالبية، الهرم)...' : 'Quick add comma-separated areas...'}
                    className="flex-1 px-3 py-2 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]/25 focus:border-[#111113] focus:bg-white focus:outline-none text-xs font-bold text-[#111113]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const parts = bulkAreasInput
                        .split(/[,،\n]+/)
                        .map((s) => s.trim())
                        .filter(Boolean);
                      if (parts.length === 0) return;
                      updateDraft((c) => ({
                        ...c,
                        form: {
                          ...c.form,
                          areas: [
                            ...c.form.areas,
                            ...parts.map((p) => ({ value: p, labelAr: p, labelEn: p })),
                          ],
                        },
                      }));
                      setBulkAreasInput('');
                    }}
                    className="btn-brutal px-4 py-2 rounded-xl bg-[#EFECE6] hover:bg-[#FACC15] text-[#111113] border-2 border-[#111113] shadow-brutal-sm text-xs font-black cursor-pointer whitespace-nowrap"
                  >
                    {isAr ? 'إضافة الكل' : 'Add All'}
                  </button>
                </div>

                <div className="space-y-2.5">
                  {draft.form.areas.map((areaItem, index) => (
                    <div key={`${areaItem.value}-${index}`} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center bg-[#F8F7F4] border-2 border-[#111113] rounded-xl p-2.5">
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
                          className="w-full px-3 py-2 rounded-xl bg-white border-2 border-[#111113]/25 focus:border-[#111113] focus:outline-none text-xs font-black text-[#111113]"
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
                          className="w-full px-3 py-2 rounded-xl bg-white border-2 border-[#111113]/25 focus:border-[#111113] focus:outline-none text-xs font-black text-[#111113]"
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
                          className="p-1.5 rounded-lg bg-white border-2 border-[#111113] hover:bg-[#EFECE6] disabled:opacity-40 cursor-pointer"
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
                          className="p-1.5 rounded-lg bg-white border-2 border-[#111113] hover:bg-[#EFECE6] disabled:opacity-40 cursor-pointer"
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
              <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 border-b-2 border-[#111113]/10 pb-2.5">
                  <h3 className="text-sm sm:text-base font-black text-[#111113]">
                    {isAr ? 'فقرات اليوم' : 'Event Program'}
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
                    className="btn-brutal px-3 py-1.5 rounded-xl bg-[#111113] text-[#FACC15] border-2 border-[#111113] shadow-brutal-sm text-xs font-black flex items-center gap-1 cursor-pointer"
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
                    <div key={seg.id} className="bg-[#F8F7F4] border-2 border-[#111113] rounded-2xl p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-black text-[#111113] bg-[#FACC15] border border-[#111113] px-2.5 py-0.5 rounded-lg">
                          #{seg.number}
                        </span>
                        <div className="flex items-center gap-1.5">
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
                            className="px-2.5 py-1 rounded-lg bg-white border-2 border-[#111113] text-xs font-black text-[#111113]"
                          >
                            <option value="blacklight">{isAr ? 'تصميم مسرح أسود' : 'Blacklight Stage'}</option>
                            <option value="sketch">{isAr ? 'تصميم سكتش وألعاب' : 'Sketch & Games'}</option>
                            <option value="spiritual">{isAr ? 'تصميم كلمة روحية' : 'Spiritual Visual'}</option>
                          </select>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() =>
                              updateDraft((c) => {
                                const next = [...c.program.segments];
                                [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                                return {
                                  ...c,
                                  program: {
                                    ...c.program,
                                    segments: next.map((s, i) => ({ ...s, number: String(i + 1).padStart(2, '0') })),
                                  },
                                };
                              })
                            }
                            className="p-1.5 rounded-lg bg-white border-2 border-[#111113] hover:bg-[#EFECE6] disabled:opacity-40 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === draft.program.segments.length - 1}
                            onClick={() =>
                              updateDraft((c) => {
                                const next = [...c.program.segments];
                                [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                                return {
                                  ...c,
                                  program: {
                                    ...c.program,
                                    segments: next.map((s, i) => ({ ...s, number: String(i + 1).padStart(2, '0') })),
                                  },
                                };
                              })
                            }
                            className="p-1.5 rounded-lg bg-white border-2 border-[#111113] hover:bg-[#EFECE6] disabled:opacity-40 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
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
                        <FieldInput label={isAr ? 'اسم الفقرة (عربي)' : 'Title (AR)'} value={seg.titleAr} onChange={(v) => updateDraft((c) => { const next = [...c.program.segments]; next[idx] = { ...next[idx], titleAr: v }; return { ...c, program: { ...c.program, segments: next } }; })} />
                        <FieldInput label={isAr ? 'اسم الفقرة (إنجليزي)' : 'Title (EN)'} dir="ltr" value={seg.titleEn} onChange={(v) => updateDraft((c) => { const next = [...c.program.segments]; next[idx] = { ...next[idx], titleEn: v }; return { ...c, program: { ...c.program, segments: next } }; })} />
                        <FieldInput label={isAr ? 'التفصيلة أسفل الرسمة (عربي)' : 'Caption (AR)'} value={seg.kickerAr} onChange={(v) => updateDraft((c) => { const next = [...c.program.segments]; next[idx] = { ...next[idx], kickerAr: v }; return { ...c, program: { ...c.program, segments: next } }; })} />
                        <FieldInput label={isAr ? 'التفصيلة أسفل الرسمة (إنجليزي)' : 'Caption (EN)'} dir="ltr" value={seg.kickerEn} onChange={(v) => updateDraft((c) => { const next = [...c.program.segments]; next[idx] = { ...next[idx], kickerEn: v }; return { ...c, program: { ...c.program, segments: next } }; })} />
                        <FieldInput label={isAr ? 'الوصف (عربي)' : 'Description (AR)'} value={seg.descAr} onChange={(v) => updateDraft((c) => { const next = [...c.program.segments]; next[idx] = { ...next[idx], descAr: v }; return { ...c, program: { ...c.program, segments: next } }; })} />
                        <FieldInput label={isAr ? 'الوصف (إنجليزي)' : 'Description (EN)'} dir="ltr" value={seg.descEn} onChange={(v) => updateDraft((c) => { const next = [...c.program.segments]; next[idx] = { ...next[idx], descEn: v }; return { ...c, program: { ...c.program, segments: next } }; })} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ==================== 4. ADMIN & SCANNER CONTROL ==================== */}
          {activeSection === 'admin-scanner' && (
            <div key="admin-scanner" className="anim-step-in space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl sm:text-2xl font-black text-[#111113]">
                    {isAr ? 'الإدارة والماسح وكلمات المرور' : 'Admin, Scanner & Passwords'}
                  </h2>
                  <p className="text-xs sm:text-sm font-semibold text-[#111113]/65 mt-0.5">
                    {isAr ? 'غيّر باسوردات الدخول وحدد صلاحيات المشرفين وإعدادات الماسح' : 'Change passwords, admin permissions, and scanner options'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSaveConfig()}
                  disabled={savingConfig}
                  className="btn-brutal px-4 py-2.5 rounded-xl bg-[#FACC15] text-[#111113] border-2 border-[#111113] shadow-brutal-sm font-black text-xs flex items-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{isAr ? 'حفظ التعديلات' : 'Save Changes'}</span>
                </button>
              </div>

              {/* Passwords */}
              <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#111113]/10 pb-2.5">
                  <h3 className="text-sm sm:text-base font-black text-[#111113] flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-[#CA8A04]" />
                    <span>{isAr ? 'باسوردات الدخول' : 'Access Passwords'}</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      localStorage.removeItem('tazkarti_admin_auth');
                      sessionStorage.removeItem('tazkarti_admin_auth');
                      localStorage.removeItem('tazkarti_scanner_auth');
                      sessionStorage.removeItem('tazkarti_scanner_auth');
                      showBanner('warning', isAr ? 'اتقفلت جلسات الإدارة والماسح على الجهاز ده' : 'Cleared Admin & Scanner sessions');
                    }}
                    className="px-3 py-1 rounded-xl bg-[#EFECE6] hover:bg-red-100 border-2 border-[#111113] text-[11px] font-black cursor-pointer"
                  >
                    {isAr ? 'تسجيل خروج من الإدارة والماسح' : 'Clear Admin/Scanner Session'}
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <PasswordInput
                      label={isAr ? 'باسورد المطور (/dev)' : 'Developer Password (/dev)'}
                      value={draft.security.devPassword}
                      show={showPasswords.dev}
                      onToggle={() => setShowPasswords((p) => ({ ...p, dev: !p.dev }))}
                      onChange={(v) => updateDraft((c) => ({ ...c, security: { ...c.security, devPassword: v } }))}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const pin = String(Math.floor(100000 + Math.random() * 900000));
                        updateDraft((c) => ({ ...c, security: { ...c.security, devPassword: pin } }));
                      }}
                      className="text-[11px] font-black text-[#CA8A04] hover:underline cursor-pointer"
                    >
                      {isAr ? 'توليد رقم عشوائي' : 'Generate random PIN'}
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    <PasswordInput
                      label={isAr ? 'باسورد لوحة الإدارة (/admin)' : 'Admin Password (/admin)'}
                      value={draft.security.adminPassword}
                      show={showPasswords.admin}
                      onToggle={() => setShowPasswords((p) => ({ ...p, admin: !p.admin }))}
                      onChange={(v) => updateDraft((c) => ({ ...c, security: { ...c.security, adminPassword: v } }))}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const pin = String(Math.floor(100000 + Math.random() * 900000));
                        updateDraft((c) => ({ ...c, security: { ...c.security, adminPassword: pin } }));
                      }}
                      className="text-[11px] font-black text-[#CA8A04] hover:underline cursor-pointer"
                    >
                      {isAr ? 'توليد رقم عشوائي' : 'Generate random PIN'}
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    <PasswordInput
                      label={isAr ? 'باسورد الماسح (/scanner)' : 'Scanner Password (/scanner)'}
                      value={draft.security.scannerPassword}
                      show={showPasswords.scanner}
                      onToggle={() => setShowPasswords((p) => ({ ...p, scanner: !p.scanner }))}
                      onChange={(v) => updateDraft((c) => ({ ...c, security: { ...c.security, scannerPassword: v } }))}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const pin = String(Math.floor(100000 + Math.random() * 900000));
                        updateDraft((c) => ({ ...c, security: { ...c.security, scannerPassword: pin } }));
                      }}
                      className="text-[11px] font-black text-[#CA8A04] hover:underline cursor-pointer"
                    >
                      {isAr ? 'توليد رقم عشوائي' : 'Generate random PIN'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Admin Panel Settings */}
              <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-4">
                <h3 className="text-sm sm:text-base font-black text-[#111113] border-b-2 border-[#111113]/10 pb-2.5">
                  {isAr ? 'إعدادات وصلاحيات لوحة الإدارة (/admin)' : 'Admin Panel Settings'}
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
                  <FieldInput label={isAr ? 'عنوان لوحة الإدارة (عربي)' : 'Admin Header Title (AR)'} value={draft.adminControl.panelTitleAr} onChange={(v) => updateDraft((c) => ({ ...c, adminControl: { ...c.adminControl, panelTitleAr: v } }))} />
                  <FieldInput label={isAr ? 'النص الفرعي بالهيدر (عربي)' : 'Admin Subtitle (AR)'} value={draft.adminControl.panelSubtitleAr} onChange={(v) => updateDraft((c) => ({ ...c, adminControl: { ...c.adminControl, panelSubtitleAr: v } }))} />
                  <FieldInput label={isAr ? 'عنوان بانر يوم الحفلة (عربي)' : 'Event Day Headline (AR)'} value={draft.adminControl.eventDayHeadlineAr} onChange={(v) => updateDraft((c) => ({ ...c, adminControl: { ...c.adminControl, eventDayHeadlineAr: v } }))} />
                  <FieldInput label={isAr ? 'وصف بانر يوم الحفلة (عربي)' : 'Event Day Subtext (AR)'} value={draft.adminControl.eventDaySubtextAr} onChange={(v) => updateDraft((c) => ({ ...c, adminControl: { ...c.adminControl, eventDaySubtextAr: v } }))} />
                  <FieldInput label={isAr ? 'رسالة إيقاف لوحة الإدارة عند القفل' : 'Disabled Message (AR)'} value={draft.adminControl.disabledMessageAr} onChange={(v) => updateDraft((c) => ({ ...c, adminControl: { ...c.adminControl, disabledMessageAr: v } }))} />
                  <FieldInput label="Admin Header Title (EN)" dir="ltr" value={draft.adminControl.panelTitleEn} onChange={(v) => updateDraft((c) => ({ ...c, adminControl: { ...c.adminControl, panelTitleEn: v } }))} />
                </div>
              </div>

              {/* Standalone Scanner Settings */}
              <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-4">
                <h3 className="text-sm sm:text-base font-black text-[#111113] flex items-center gap-2 border-b-2 border-[#111113]/10 pb-2.5">
                  <QrCode className="w-4 h-4 text-emerald-700" />
                  <span>{isAr ? 'إعدادات صفحة الماسح (/scanner)' : 'QR Scanner Settings'}</span>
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
                  <FieldInput label={isAr ? 'عنوان صفحة الماسح (عربي)' : 'Scanner Title (AR)'} value={draft.scannerControl.scannerTitleAr} onChange={(v) => updateDraft((c) => ({ ...c, scannerControl: { ...c.scannerControl, scannerTitleAr: v } }))} />
                  <FieldInput label={isAr ? 'رسالة إيقاف الماسح عند القفل' : 'Scanner Disabled Message'} value={draft.scannerControl.disabledMessageAr} onChange={(v) => updateDraft((c) => ({ ...c, scannerControl: { ...c.scannerControl, disabledMessageAr: v } }))} />
                </div>
              </div>
            </div>
          )}

          {/* ==================== 5. BOOKINGS MASTER CONTROL ==================== */}
          {activeSection === 'bookings-master' && (
            <div key="bookings-master" className="anim-step-in space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl sm:text-2xl font-black text-[#111113]">
                    {isAr ? 'كل الحجوزات' : 'All Bookings'}
                  </h2>
                  <p className="text-xs sm:text-sm font-semibold text-[#111113]/65 mt-0.5">
                    {isAr ? 'ضيف حجز يدوي، حدد أكتر من شخص مرة واحدة، أو افتح تذكرة أي حد' : 'Add manually, batch-edit selections, or view attendee passes'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(true)}
                    className="btn-brutal px-3.5 py-2 rounded-xl bg-[#FACC15] text-[#111113] border-2 border-[#111113] shadow-brutal-sm font-black text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{isAr ? 'حجز جديد' : 'Add Booking'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportCSV}
                    className="btn-brutal px-3.5 py-2 rounded-xl bg-white border-2 border-[#111113] shadow-brutal-sm hover:bg-[#EFECE6] text-[#111113] font-black text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-700" />
                    <span>{isAr ? 'تنزيل Excel (CSV)' : 'Export CSV'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportBookingsJSON}
                    className="btn-brutal px-3.5 py-2 rounded-xl bg-white border-2 border-[#111113] shadow-brutal-sm hover:bg-[#EFECE6] text-[#111113] font-black text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileJson className="w-3.5 h-3.5 text-[#CA8A04]" />
                    <span>{isAr ? 'نسخ احتياطي JSON' : 'Backup JSON'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => jsonImportRef.current?.click()}
                    className="btn-brutal px-3.5 py-2 rounded-xl bg-white border-2 border-[#111113] shadow-brutal-sm hover:bg-[#EFECE6] text-[#111113] font-black text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#111113]" />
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

              {/* Search, Filters & Sorting */}
              <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-3.5 space-y-3">
                <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[#111113]/50 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                    <input
                      type="text"
                      value={bookingSearch}
                      onChange={(e) => setBookingSearch(e.target.value)}
                      placeholder={isAr ? 'ابحث بالكود (4 أرقام)، الاسم، الموبايل، أو المنطقة...' : 'Search by code, name, phone, area...'}
                      className="w-full ps-10 pe-4 py-2.5 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]/25 focus:border-[#111113] focus:bg-white focus:outline-none text-xs sm:text-sm font-bold text-[#111113]"
                    />
                  </div>

                  <select
                    value={genderFilter}
                    onChange={(e) => setGenderFilter(e.target.value as 'all' | 'male' | 'female' | 'deacon')}
                    className="px-3 py-2.5 rounded-xl bg-[#F8F7F4] border-2 border-[#111113] text-xs font-black text-[#111113]"
                  >
                    <option value="all">{isAr ? 'كل الأنواع' : 'All Genders'}</option>
                    <option value="male">{isAr ? 'أولاد' : 'Males'}</option>
                    <option value="female">{isAr ? 'بنات' : 'Females'}</option>
                    <option value="deacon">{isAr ? 'شمامسة' : 'Deacons'}</option>
                  </select>

                  <select
                    value={areaFilter}
                    onChange={(e) => setAreaFilter(e.target.value)}
                    className="px-3 py-2.5 rounded-xl bg-[#F8F7F4] border-2 border-[#111113] text-xs font-black text-[#111113]"
                  >
                    <option value="all">{isAr ? 'كل المناطق' : 'All Areas'}</option>
                    {masterAreaList.map((a) => (
                      <option key={a} value={a}>{a}</option>
                    ))}
                  </select>

                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as 'newest' | 'oldest' | 'code' | 'name' | 'age')}
                    className="px-3 py-2.5 rounded-xl bg-[#F8F7F4] border-2 border-[#111113] text-xs font-black text-[#111113]"
                  >
                    <option value="newest">{isAr ? 'الأحدث الأول' : 'Newest'}</option>
                    <option value="oldest">{isAr ? 'الأقدم الأول' : 'Oldest'}</option>
                    <option value="code">{isAr ? 'ترتيب بالكود' : 'By Code'}</option>
                    <option value="name">{isAr ? 'ترتيب بالاسم' : 'By Name'}</option>
                    <option value="age">{isAr ? 'ترتيب بالسن' : 'By Age'}</option>
                  </select>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 p-1 bg-[#EFECE6] border-2 border-[#111113] rounded-xl overflow-x-auto">
                    {(
                      [
                        ['all', isAr ? 'الكل' : 'All'],
                        ['confirmed', isAr ? 'مؤكد' : 'Confirmed'],
                        ['checked-in', isAr ? 'حضر' : 'Checked In'],
                        ['pending', isAr ? 'لم يحضر' : 'Pending'],
                        ['cancelled', isAr ? 'ملغي' : 'Cancelled'],
                        ['duplicates', isAr ? `مكرر (${duplicatePhones.size})` : `Duplicates (${duplicatePhones.size})`],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setBookingFilter(key)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-black whitespace-nowrap cursor-pointer transition-all ${
                          bookingFilter === key
                            ? 'bg-[#FACC15] text-[#111113] border border-[#111113] shadow-brutal-sm'
                            : 'text-[#111113]/70 hover:text-[#111113]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <span className="text-xs font-mono font-black tabular-nums text-[#111113]/65">
                    {isAr ? `ظاهر: ${filteredMasterBookings.length}` : `Showing: ${filteredMasterBookings.length}`}
                  </span>
                </div>
              </div>

              {/* Selected Rows Batch Action Bar */}
              {selectedIds.length > 0 && (
                <div className="bg-[#111113] text-white border-2 border-[#111113] rounded-2xl p-3.5 shadow-brutal flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-black">
                    <CheckSquare className="w-4 h-4 text-[#FACC15]" />
                    <span>
                      {isAr ? `محدد ${selectedIds.length} حجز` : `${selectedIds.length} selected`}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedIds([])}
                      className="text-[11px] text-white/65 hover:text-white underline ms-2 cursor-pointer"
                    >
                      {isAr ? 'إلغاء التحديد' : 'Clear'}
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={selectionBusy}
                      onClick={() => void handleSelectedBatch('checkin')}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer disabled:opacity-50"
                    >
                      {isAr ? 'تحضير الكل' : 'Check In'}
                    </button>
                    <button
                      type="button"
                      disabled={selectionBusy}
                      onClick={() => void handleSelectedBatch('uncheck')}
                      className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-black cursor-pointer disabled:opacity-50"
                    >
                      {isAr ? 'إلغاء الحضور' : 'Uncheck'}
                    </button>
                    <button
                      type="button"
                      disabled={selectionBusy}
                      onClick={() => void handleSelectedBatch('confirm')}
                      className="px-3 py-1.5 rounded-xl bg-[#FACC15] text-[#111113] text-xs font-black cursor-pointer disabled:opacity-50"
                    >
                      {isAr ? 'تأكيد' : 'Confirm'}
                    </button>
                    <button
                      type="button"
                      disabled={selectionBusy}
                      onClick={() => void handleSelectedBatch('cancel')}
                      className="px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-black cursor-pointer disabled:opacity-50"
                    >
                      {isAr ? 'إلغاء التذكرة' : 'Cancel'}
                    </button>
                    <button
                      type="button"
                      disabled={selectionBusy}
                      onClick={() => void handleSelectedBatch('delete')}
                      className="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-black cursor-pointer disabled:opacity-50"
                    >
                      {isAr ? 'حذف المحددين' : 'Delete'}
                    </button>
                  </div>
                </div>
              )}

              {bookingsError && (
                <div className="p-3 rounded-xl bg-red-100 border-2 border-[#111113] text-red-900 text-xs font-black">
                  {bookingsError}
                </div>
              )}

              {/* Data Table */}
              <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-start border-collapse">
                    <thead>
                      <tr className="bg-[#111113] text-[#FACC15] text-xs font-black">
                        <th className="py-3.5 px-3 text-center w-10">
                          <input
                            type="checkbox"
                            checked={
                              filteredMasterBookings.length > 0 &&
                              filteredMasterBookings.every((b) => selectedIds.includes(b.bookingId))
                            }
                            onChange={toggleSelectAllFiltered}
                            className="w-4 h-4 accent-[#FACC15] cursor-pointer"
                          />
                        </th>
                        <th className="py-3.5 px-3 text-start">{isAr ? 'الكود' : 'Code'}</th>
                        <th className="py-3.5 px-3 text-start">{isAr ? 'الاسم' : 'Name'}</th>
                        <th className="py-3.5 px-3 text-start">{isAr ? 'حجز إمتى' : 'Booked At'}</th>
                        <th className="py-3.5 px-3 text-start">{isAr ? 'الموبايل' : 'Phone'}</th>
                        <th className="py-3.5 px-3 text-start">{isAr ? 'المنطقة' : 'Area'}</th>
                        <th className="py-3.5 px-3 text-start">{isAr ? 'الحالة' : 'Status'}</th>
                        <th className="py-3.5 px-3 text-center">{isAr ? 'الحضور' : 'Check-in'}</th>
                        <th className="py-3.5 px-3 text-center">{isAr ? 'إدارة' : 'Manage'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y-2 divide-[#111113]/10 text-xs sm:text-sm">
                      {loadingBookings && bookings.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-10 text-center text-[#111113]/65 font-bold">
                            <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
                            <span>{isAr ? 'جاري التحميل...' : 'Loading...'}</span>
                          </td>
                        </tr>
                      ) : filteredMasterBookings.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-10 text-center text-[#111113]/65 font-black">
                            {isAr ? 'لا توجد حجوزات مطابقة' : 'No matching bookings'}
                          </td>
                        </tr>
                      ) : (
                        filteredMasterBookings.map((b) => {
                          const isBusy = busyBookingCode === b.bookingId;
                          const isDup = duplicatePhones.has(b.attendee.phone.trim());
                          const checked = selectedIds.includes(b.bookingId);
                          return (
                            <tr key={b.bookingId} className={`hover:bg-[#F8F7F4] transition-colors ${checked ? 'bg-[#FACC15]/10' : ''}`}>
                              <td className="py-2.5 px-3 text-center">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleSelectId(b.bookingId)}
                                  className="w-4 h-4 accent-[#111113] cursor-pointer"
                                />
                              </td>
                              <td className="py-2.5 px-3 font-mono font-black tabular-nums" dir="ltr">
                                <span className="px-2 py-0.5 rounded-lg bg-[#FACC15] text-[#111113] border border-[#111113]">
                                  #{b.bookingId}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 font-black text-[#111113]">
                                <div>{b.attendee.fullName}</div>
                                <div className="text-[11px] text-[#111113]/60 font-bold">
                                  {b.attendee.gender === 'male' ? (b.attendee.isDeacon ? (isAr ? 'ولد · شماس' : 'Male · Deacon') : isAr ? 'ولد' : 'Male') : isAr ? 'بنت' : 'Female'}{' '}
                                  · {b.attendee.age} · {b.attendee.statusType === 'graduate' ? (isAr ? 'خريج' : 'Grad') : isAr ? 'طالب' : 'Student'}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-xs font-bold text-[#111113]/75 whitespace-nowrap tabular-nums">
                                {formatBookedAtDisplay(b.bookedAt, isAr)}
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums text-xs font-bold" dir="ltr">
                                <div>{b.attendee.phone}</div>
                                {isDup && (
                                  <span className="text-[10px] font-sans font-black text-amber-700">
                                    {isAr ? 'رقم مكرر' : 'Duplicate'}
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-xs font-bold text-[#111113]/80">
                                {b.attendee.area}
                              </td>
                              <td className="py-2.5 px-3">
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-black border ${
                                    b.status === 'cancelled'
                                      ? 'bg-red-100 text-red-900 border-red-400'
                                      : 'bg-emerald-100 text-emerald-900 border-emerald-500'
                                  }`}
                                >
                                  {b.status === 'cancelled' ? (isAr ? 'ملغي' : 'Cancelled') : isAr ? 'مؤكد' : 'Confirmed'}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-center">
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
                                  className={`px-2.5 py-1 rounded-xl border-2 border-[#111113] text-[11px] font-black inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                    b.checkedIn
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-[#EFECE6] hover:bg-[#FACC15] text-[#111113]'
                                  }`}
                                >
                                  <UserCheck className="w-3.5 h-3.5" />
                                  <span>{b.checkedIn ? (isAr ? 'حضر' : 'In') : isAr ? 'تحضير' : 'Check In'}</span>
                                </button>
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => setInspectedBooking(b)}
                                    className="p-1.5 rounded-lg bg-[#EFECE6] hover:bg-[#FACC15] text-[#111113] border border-[#111113]/30 cursor-pointer"
                                    title={isAr ? 'عرض التذكرة والـ QR' : 'View Ticket'}
                                  >
                                    <QrCode className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleOpenMasterEdit(b)}
                                    className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-600 text-blue-600 hover:text-white border border-blue-200 cursor-pointer"
                                    title={isAr ? 'تعديل' : 'Edit'}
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

              {/* Bulk Operations */}
              <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-4">
                <h3 className="text-sm sm:text-base font-black text-red-700 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  <span>{isAr ? 'إجراءات مهمة على الحجوزات' : 'Bulk Actions'}</span>
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => setBulkActionModal('reset-checkins')}
                    className="btn-brutal p-3.5 rounded-2xl bg-[#FBE165]/40 hover:bg-[#FACC15]/60 border-2 border-[#111113] shadow-brutal-sm text-start space-y-1 cursor-pointer"
                  >
                    <p className="text-xs font-black text-[#111113]">{isAr ? 'تصفير الحضور للكل' : 'Reset Check-ins'}</p>
                    <p className="text-[11px] font-semibold text-[#111113]/75">
                      {isAr ? 'يرجع الكل "لم يحضر" لو خلصت تجارب' : 'Clear all check-in flags'}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setBulkActionModal('delete-cancelled')}
                    className="btn-brutal p-3.5 rounded-2xl bg-orange-100 hover:bg-orange-200 border-2 border-[#111113] shadow-brutal-sm text-start space-y-1 cursor-pointer"
                  >
                    <p className="text-xs font-black text-orange-950">{isAr ? 'مسح الحجوزات الملغاة' : 'Delete Cancelled'}</p>
                    <p className="text-[11px] font-semibold text-orange-900/80">
                      {isAr ? 'يشيل الحجوزات الملغاة من القاعدة' : 'Remove cancelled bookings'}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setWipeConfirmWord('');
                      setBulkActionModal('wipe-all');
                    }}
                    className="btn-brutal p-3.5 rounded-2xl bg-red-100 hover:bg-red-200 border-2 border-[#111113] shadow-brutal-sm text-start space-y-1 cursor-pointer"
                  >
                    <p className="text-xs font-black text-red-950">{isAr ? 'مسح كل الحجوزات' : 'Delete All Bookings'}</p>
                    <p className="text-[11px] font-semibold text-red-900/80">
                      {isAr ? 'يمسح الجدول كله (بيطلب كلمة تأكيد)' : 'Wipe entire bookings table'}
                    </p>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ==================== CHRISTMAS PHOTOS ARCHIVE ==================== */}
          {activeSection === 'christmas-photos' && (
            <div key="christmas-photos" className="anim-step-in">
              <ChristmasPhotosManager
                lang={lang}
                onCountChange={setChristmasPhotosCount}
                onNotify={showBanner}
              />
            </div>
          )}

          {/* ==================== 6. EXPORTS & WHATSAPP STUDIO ==================== */}
          {activeSection === 'exports-tools' && (
            <DevExportsTab
              bookings={bookings}
              draft={draft}
              lang={lang}
              onShowBanner={showBanner}
            />
          )}

          {/* ==================== 7. THEMES & VISUALS ==================== */}
          {activeSection === 'themes' && (
            <div key="themes" className="anim-step-in space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl sm:text-2xl font-black text-[#111113]">
                    {isAr ? 'ألوان الموقع والشكل' : 'Site Colors & Theme'}
                  </h2>
                  <p className="text-xs sm:text-sm font-semibold text-[#111113]/65 mt-0.5">
                    {isAr ? 'اختار لون الموقع واضغط حفظ عشان يتغير عند كل الناس' : 'Pick a color style and save to update the site'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPreviewOpen(true)}
                    className="btn-brutal px-3.5 py-2.5 rounded-xl bg-white text-[#111113] border-2 border-[#111113] shadow-brutal-sm font-black text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Monitor className="w-4 h-4" />
                    <span>{isAr ? 'معاينة كاملة' : 'Preview'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSaveConfig()}
                    disabled={savingConfig}
                    className="btn-brutal px-4 py-2.5 rounded-xl bg-[#FACC15] text-[#111113] border-2 border-[#111113] shadow-brutal-sm font-black text-xs flex items-center gap-2 cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>{isAr ? 'حفظ اللون' : 'Save Color'}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {themeOptions.map((opt) => {
                  const selected = draft.theme.preset === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateDraft((c) => ({ ...c, theme: { ...c.theme, preset: opt.id } }))}
                      className={`p-4 rounded-2xl border-2 border-[#111113] text-start transition-all space-y-3 cursor-pointer ${
                        selected
                          ? 'bg-[#111113] text-white shadow-brutal-md -translate-y-0.5'
                          : 'bg-white text-[#111113] shadow-brutal-sm hover:bg-[#EFECE6]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-lg border-2 border-[#111113]" style={{ backgroundColor: opt.primaryHex }} />
                          <span className="w-6 h-6 rounded-lg border-2 border-[#111113]" style={{ backgroundColor: opt.bgHex }} />
                          <span className="w-6 h-6 rounded-lg border-2 border-[#111113]" style={{ backgroundColor: opt.inkHex }} />
                        </div>
                        {selected && <CheckCircle2 className="w-5 h-5 text-[#FACC15]" />}
                      </div>
                      <div>
                        <p className="text-sm font-black">{isAr ? opt.nameAr : opt.nameEn}</p>
                        <p className={`text-xs font-semibold mt-0.5 ${selected ? 'text-white/75' : 'text-[#111113]/65'}`}>
                          {opt.descAr}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Extra Theme Options + Mini Live Swatch Preview */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-3">
                  <h3 className="text-sm font-black text-[#111113]">
                    {isAr ? 'إعدادات الهيدر' : 'Header Display Options'}
                  </h3>
                  <SwitchTile
                    title={isAr ? 'زرار تغيير اللغة في أعلى الموقع' : 'Show Language Switcher'}
                    desc={isAr ? 'إظهار أو إخفاء زرار عربي / EN في الصفحة الرئيسية' : 'Show AR/EN toggle in public header'}
                    checked={draft.theme.showHeaderLangSwitch}
                    onChange={(v) => updateDraft((c) => ({ ...c, theme: { ...c.theme, showHeaderLangSwitch: v } }))}
                  />
                </div>

                <div
                  className="border-2 border-[#111113] rounded-2xl shadow-brutal p-5 flex flex-wrap items-center justify-between gap-4"
                  style={{ backgroundColor: selectedThemeMeta.bgHex }}
                >
                  <div>
                    <p className="text-xs font-bold text-[#111113]/60">{isAr ? 'شكل الزرار على الخلفية' : 'Live Swatch Preview'}</p>
                    <p className="text-base font-black text-[#111113] mt-0.5">
                      {isAr ? selectedThemeMeta.nameAr : selectedThemeMeta.nameEn}
                    </p>
                  </div>
                  <span
                    className="px-4 py-2.5 rounded-xl border-2 border-[#111113] shadow-brutal-sm text-xs font-black"
                    style={{
                      backgroundColor: selectedThemeMeta.primaryHex,
                      color: selectedThemeMeta.btnTextHex,
                    }}
                  >
                    {isAr ? 'احجز تذكرتك دلوقتي' : 'Book Your Ticket'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* ==================== FESTIVE & NEW YEAR CONTROLS ==================== */}
          {activeSection === 'festive' && (
            <div key="festive" className="anim-step-in space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl sm:text-2xl font-black text-[#111113]">
                    {isAr ? 'الأجواء الاحتفالية ورأس السنة 2027' : 'Festive & New Year 2027 Controls'}
                  </h2>
                  <p className="text-xs sm:text-sm font-semibold text-[#111113]/65 mt-0.5">
                    {isAr
                      ? 'تحكم كامل في ظهور العداد واحتفالية 2027 وإعلان شجرة الكريسماس، مع معاينة حصرية ليك فقط.'
                      : 'Control the countdown, 2027 celebration, and Christmas promo live, with developer-only previews.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSaveConfig(draft, isAr ? 'تحديث إعدادات الأجواء الاحتفالية' : 'Updated festive settings')}
                  disabled={savingConfig}
                  className="btn-brutal px-4 py-2.5 rounded-xl bg-[#FACC15] text-[#111113] border-2 border-[#111113] shadow-brutal-sm font-black text-xs flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {savingConfig ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>{isAr ? 'حفظ التعديلات' : 'Save Changes'}</span>
                </button>
              </div>

              {/* Live Visitor Status Summary Card */}
              <div className="bg-[#0E2C23] text-[#FAF6EE] border-2 border-[#111113] rounded-2xl shadow-brutal p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#EBD392]">
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>{isAr ? 'اللي الزوار شايفينه دلوقتي' : 'Current Visitor Experience'}</span>
                  </div>
                  <p className="text-sm sm:text-base font-black text-[#FAF6EE]">
                    {!draft.festive.newYearCelebrationEnabled
                      ? isAr
                        ? 'الاحتفالية مقفولة تماماً ومش هتظهر حتى بعد الساعة 12.'
                        : 'Celebration is disabled and will not appear even after midnight.'
                      : draft.festive.forceShowNewYearCelebration
                      ? isAr
                        ? 'الاحتفالية ظاهرة الآن فوراً لأي حد يفتح الموقع.'
                        : 'Celebration is forced ON right now for all visitors.'
                      : Date.now() >= NEW_YEAR_TARGET_MS
                      ? isAr
                        ? 'العداد خلص — الاحتفالية بتظهر تلقائياً لكل زائر جديد.'
                        : 'Countdown finished — celebration auto-shows to every visitor.'
                      : isAr
                      ? 'الاحتفالية مستنية العداد يخلص عند 12 منتصف الليل (بتوقيت القاهرة).'
                      : 'Celebration is armed to launch automatically at Cairo midnight.'}
                  </p>
                  <p className="text-xs font-semibold text-[#FAF6EE]/75">
                    {draft.festive.showNewYearCountdown
                      ? isAr
                        ? 'عداد رأس السنة ظاهر أعلى الصفحة الرئيسية.'
                        : 'New Year countdown banner is visible on the homepage.'
                      : isAr
                        ? 'عداد رأس السنة مخفي حالياً من الصفحة الرئيسية.'
                        : 'New Year countdown banner is currently hidden.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsDevCelebrationPreviewOpen(true)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#EBD392] hover:bg-[#F5E2AA] text-[#0E2C23] border-2 border-[#111113] shadow-[3px_3px_0px_#111113] text-xs font-black cursor-pointer whitespace-nowrap"
                  >
                    <Eye className="w-4 h-4 shrink-0" />
                    <span>{isAr ? 'عاين احتفالية 2027' : 'Preview 2027 Show'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsDevPromoPreviewOpen(true)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#153E31] hover:bg-[#1C5140] text-[#FAF6EE] border border-[#EBD392]/50 text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    <Eye className="w-4 h-4 shrink-0" />
                    <span>{isAr ? 'عاين إعلان الشجرة' : 'Preview Tree Promo'}</span>
                  </button>
                </div>
              </div>

              {/* Controls Grid */}
              <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-4">
                <h3 className="text-sm font-black text-[#111113]">
                  {isAr ? 'مفاتيح التشغيل والإخفاء (تتحدث مباشرة لكل الناس بعد الحفظ)' : 'Visibility & Automation Switches'}
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <SwitchTile
                    title={isAr ? 'إظهار عداد رأس السنة 2027' : 'Show New Year Countdown Banner'}
                    desc={
                      isAr
                        ? 'إظهار أو إخفاء شريط العد التنازلي الأخضر والذهبي أعلى الصفحة الرئيسية'
                        : 'Show or hide the evergreen & gold countdown banner at the top of the homepage'
                    }
                    checked={draft.festive.showNewYearCountdown}
                    onChange={(v) =>
                      updateDraft((c) => ({ ...c, festive: { ...c.festive, showNewYearCountdown: v } }))
                    }
                  />

                  <SwitchTile
                    title={isAr ? 'تفعيل احتفالية رأس السنة 2027' : 'Enable 2027 Celebration Overlay'}
                    desc={
                      isAr
                        ? 'تشغيل أو إيقاف الاحتفالية تماماً (لو مقفولة مش هتظهر حتى بعد ما العداد يخلص)'
                        : 'Master switch for the celebration overlay (when OFF it never auto-opens)'
                    }
                    checked={draft.festive.newYearCelebrationEnabled}
                    onChange={(v) =>
                      updateDraft((c) => ({
                        ...c,
                        festive: {
                          ...c.festive,
                          newYearCelebrationEnabled: v,
                          forceShowNewYearCelebration: v ? c.festive.forceShowNewYearCelebration : false,
                        },
                      }))
                    }
                  />

                  <SwitchTile
                    title={isAr ? 'إظهار الاحتفالية الآن لكل الزوار' : 'Force Show Celebration Now'}
                    desc={
                      isAr
                        ? 'يظهرها فوراً لأي حد يدخل الموقع دلوقتي حتى قبل الساعة 12 (لو مقفول بتظهر تلقائي بعد العداد)'
                        : 'Shows immediately to all visitors even before midnight'
                    }
                    checked={draft.festive.forceShowNewYearCelebration}
                    dangerIfOn={true}
                    onChange={(v) =>
                      updateDraft((c) => ({
                        ...c,
                        festive: {
                          ...c.festive,
                          forceShowNewYearCelebration: v,
                          newYearCelebrationEnabled: v ? true : c.festive.newYearCelebrationEnabled,
                        },
                      }))
                    }
                  />

                  <SwitchTile
                    title={isAr ? 'إظهار شاشة إعلان شجرة الكريسماس' : 'Show Christmas Tree Promo Modal'}
                    desc={
                      isAr
                        ? 'تظهر بعد تخطي الاحتفالية (أو أول الدخول قبل العداد) — تقدر تخفيها في أي وقت'
                        : 'Shown after skipping the celebration (or on entry before midnight)'
                    }
                    checked={draft.festive.showChristmasPromo}
                    onChange={(v) =>
                      updateDraft((c) => ({ ...c, festive: { ...c.festive, showChristmasPromo: v } }))
                    }
                  />
                </div>
              </div>
            </div>
          )}

          {/* ==================== 8. BACKUPS & SNAPSHOTS ==================== */}
          {activeSection === 'backups' && (
            <DevBackupsTab
              liveConfig={siteConfig}
              draft={draft}
              hasUnsaved={hasUnsaved}
              snapshots={snapshots}
              lang={lang}
              onApplyDraft={(cfg) => {
                setDraft(cfg);
                setHasUnsaved(true);
              }}
              onSaveSnapshotNow={(note) => {
                saveSnapshot(draft, note);
                showBanner('success', isAr ? 'اتحفظت النسخة في السجل' : 'Snapshot saved');
              }}
              onRestoreSnapshot={(snap) => {
                setDraft(snap.config);
                setHasUnsaved(true);
                showBanner('warning', isAr ? `رجّعت نسخة "${snap.note}" — اضغط حفظ لتطبيقها` : `Loaded snapshot "${snap.note}"`);
              }}
              onDeleteSnapshot={(id) => {
                setSnapshots((prev) => {
                  const next = prev.filter((s) => s.id !== id);
                  localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(next));
                  return next;
                });
              }}
              onSaveConfig={(cfg) => handleSaveConfig(cfg)}
              onShowBanner={showBanner}
            />
          )}

          {/* ==================== 9. DIAGNOSTICS & JSON CONFIG ==================== */}
          {activeSection === 'diagnostics' && (
            <div key="diagnostics" className="anim-step-in space-y-6">
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-[#111113]">
                  {isAr ? 'فحص القاعدة وملف JSON' : 'Connection & JSON Config'}
                </h2>
                <p className="text-xs sm:text-sm font-semibold text-[#111113]/65 mt-0.5">
                  {isAr ? 'جرّب سرعة الاتصال، ضيف حجوزات للتجربة، أو عدّل الإعدادات يدوي' : 'Ping Firestore, add test data, or edit raw JSON'}
                </p>
              </div>

              {/* Connection Diagnostics */}
              <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Activity className="w-5 h-5 text-emerald-700" />
                    <h3 className="text-sm sm:text-base font-black text-[#111113]">
                      {isAr ? 'اختبار اتصال Firebase' : 'Firebase Ping Test'}
                    </h3>
                  </div>

                  <button
                    type="button"
                    disabled={pingBusy}
                    onClick={async () => {
                      setPingBusy(true);
                      const res = await measureFirestorePing();
                      setPingResult(res);
                      setPingHistory((prev) => [
                        {
                          time: new Date().toLocaleTimeString(isAr ? 'ar-EG' : 'en-US'),
                          ok: res.ok,
                          latencyMs: res.latencyMs,
                        },
                        ...prev,
                      ].slice(0, 5));
                      setPingBusy(false);
                    }}
                    className="btn-brutal px-4 py-2 rounded-xl bg-[#FACC15] text-[#111113] border-2 border-[#111113] shadow-brutal-sm text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {pingBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                    <span>{isAr ? 'اختبار الآن' : 'Test Ping'}</span>
                  </button>
                </div>

                {pingResult && (
                  <div
                    className={`p-3 rounded-xl border-2 border-[#111113] text-xs font-black flex items-center justify-between ${
                      pingResult.ok ? 'bg-emerald-100 text-emerald-950' : 'bg-red-100 text-red-950'
                    }`}
                  >
                    <span>
                      {pingResult.ok
                        ? isAr
                          ? 'الاتصال سليم وشغال ✓'
                          : 'Connected ✓'
                        : `${isAr ? 'خطأ:' : 'Error:'} ${pingResult.error}`}
                    </span>
                    <span className="font-mono tabular-nums">{pingResult.latencyMs} ms</span>
                  </div>
                )}

                {pingHistory.length > 0 && (
                  <div className="flex flex-wrap gap-2 text-[11px] font-mono">
                    {pingHistory.map((h, i) => (
                      <span
                        key={`${h.time}-${i}`}
                        className={`px-2.5 py-1 rounded-lg border border-[#111113]/30 font-bold tabular-nums ${
                          h.ok ? 'bg-emerald-50 text-emerald-900' : 'bg-red-50 text-red-900'
                        }`}
                      >
                        {h.time} · {h.latencyMs} ms
                      </span>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-[#F8F7F4] border-2 border-[#111113] space-y-1">
                    <span className="text-[#111113]/60 font-bold block">Firebase Project ID</span>
                    <span dir="ltr" className="font-mono font-black text-[#111113] block truncate">
                      {firebaseConfig.projectId}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F8F7F4] border-2 border-[#111113] space-y-1">
                    <span className="text-[#111113]/60 font-bold block">Firestore Database ID</span>
                    <span dir="ltr" className="font-mono font-black text-[#111113] block truncate">
                      {firebaseConfig.firestoreDatabaseId}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F8F7F4] border-2 border-[#111113] space-y-1">
                    <span className="text-[#111113]/60 font-bold flex items-center gap-1">
                      <HardDrive className="w-3.5 h-3.5" />
                      <span>{isAr ? 'حالة المتصفح' : 'Client Status'}</span>
                    </span>
                    <span className="font-black text-[#111113] block">
                      {typeof navigator !== 'undefined' && navigator.onLine
                        ? isAr
                          ? 'متصل بالنت'
                          : 'Online'
                        : isAr
                        ? 'أوفلاين'
                        : 'Offline'}{' '}
                      · {snapshots.length} {isAr ? 'نسخ محلية' : 'snapshots'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Test Data Helper for Dev Verification */}
              <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm sm:text-base font-black text-[#111113] flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#CA8A04]" />
                    <span>{isAr ? 'حجوزات تجريبية للاختبار' : 'Test Data Seeder'}</span>
                  </h3>
                  <p className="text-xs font-bold text-[#111113]/65 mt-0.5">
                    {isAr
                      ? 'تقدر تضيف 3 أسماء مكتوب عليهم (تجريبي) تجرب بيهم الماسح والإكسيل وتمسحهم بضغطة واحدة بعد ما تخلص'
                      : 'Add or clear 3 clearly tagged sample bookings for testing'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={seedBusy}
                    onClick={async () => {
                      setSeedBusy(true);
                      try {
                        const area = draft.form.areas[0]?.value || 'الملكة';
                        await Promise.all([
                          createBookingWithOptionalCodeInDb(event, {
                            fullName: 'تجريبي - مينا جورج',
                            phone: '01200000001',
                            gender: 'male',
                            isDeacon: true,
                            area,
                            address: 'عنوان تجريبي 1',
                            age: '21',
                            statusType: 'student',
                          }),
                          createBookingWithOptionalCodeInDb(event, {
                            fullName: 'تجريبي - مريم عادل',
                            phone: '01200000002',
                            gender: 'female',
                            isDeacon: false,
                            area,
                            address: 'عنوان تجريبي 2',
                            age: '23',
                            statusType: 'graduate',
                          }),
                          createBookingWithOptionalCodeInDb(event, {
                            fullName: 'تجريبي - بيتر عماد',
                            phone: '01200000003',
                            gender: 'male',
                            isDeacon: false,
                            area,
                            address: 'عنوان تجريبي 3',
                            age: '20',
                            statusType: 'student',
                            checkedIn: true,
                          }),
                        ]);
                        showBanner('success', isAr ? 'انضافت 3 حجوزات تجريبية بنجاح' : 'Added 3 sample bookings');
                      } catch {
                        showBanner('error', isAr ? 'مقدرتش أضيف الحجوزات التجريبية' : 'Failed adding samples');
                      } finally {
                        setSeedBusy(false);
                      }
                    }}
                    className="btn-brutal px-3.5 py-2 rounded-xl bg-[#FACC15] text-[#111113] border-2 border-[#111113] shadow-brutal-sm text-xs font-black cursor-pointer disabled:opacity-50"
                  >
                    {seedBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin inline me-1" /> : null}
                    {isAr ? 'إضافة 3 حجوزات تجريبية' : 'Add 3 Test Bookings'}
                  </button>
                  <button
                    type="button"
                    disabled={seedBusy}
                    onClick={async () => {
                      const testIds = bookings
                        .filter((b) => b.attendee.fullName.startsWith('تجريبي'))
                        .map((b) => b.bookingId);
                      if (testIds.length === 0) {
                        showBanner('warning', isAr ? 'مفيش حجوزات تجريبية مضافة دلوقتي' : 'No sample bookings found');
                        return;
                      }
                      setSeedBusy(true);
                      try {
                        const removed = await bulkDeleteByIdsInDb(testIds);
                        showBanner('warning', isAr ? `اتمسح ${removed} حجز تجريبي` : `Removed ${removed} samples`);
                      } finally {
                        setSeedBusy(false);
                      }
                    }}
                    className="btn-brutal px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-900 border-2 border-[#111113] shadow-brutal-sm text-xs font-black cursor-pointer disabled:opacity-50"
                  >
                    {isAr ? 'مسح التجريبي بس' : 'Clear Samples'}
                  </button>
                </div>
              </div>

              {/* Raw JSON Editor */}
              <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm sm:text-base font-black text-[#111113]">
                    {isAr ? 'ملف الإعدادات JSON' : 'Raw JSON Config'}
                  </h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void copyText(rawJsonDraft, 'json')}
                      className="btn-brutal px-3 py-1.5 rounded-xl bg-[#F8F7F4] border-2 border-[#111113] shadow-brutal-sm text-xs font-black cursor-pointer"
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
                          void handleSaveConfig(merged, isAr ? 'تعديل من JSON' : 'Applied JSON edit');
                        } catch {
                          setJsonError(isAr ? 'صيغة الـ JSON غير صحيحة، راجع الأقواس والفواصل.' : 'Invalid JSON syntax');
                        }
                      }}
                      className="btn-brutal px-3.5 py-1.5 rounded-xl bg-[#111113] text-[#FACC15] border-2 border-[#111113] shadow-brutal-sm text-xs font-black cursor-pointer"
                    >
                      {isAr ? 'تطبيق وحفظ JSON' : 'Apply & Save JSON'}
                    </button>
                  </div>
                </div>

                {jsonError && (
                  <p className="text-xs font-black text-red-800 bg-red-100 border-2 border-[#111113] rounded-xl px-3 py-2">
                    {jsonError}
                  </p>
                )}

                <textarea
                  dir="ltr"
                  rows={16}
                  value={rawJsonDraft}
                  onChange={(e) => setRawJsonDraft(e.target.value)}
                  className="w-full p-3.5 rounded-xl bg-[#111113] text-[#FACC15] font-mono text-xs border-2 border-[#111113] focus:outline-none"
                />
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Quick Command Palette (Ctrl+K) */}
      <CommandPaletteModal
        isOpen={isCommandOpen}
        onClose={() => setIsCommandOpen(false)}
        lang={lang}
        commands={allCommands}
        bookings={bookings}
        onInspectBooking={(b) => setInspectedBooking(b)}
      />

      {/* Live Preview Modal */}
      <LivePreviewModal
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        draft={draft}
        initialLang={lang}
      />

      {/* Link Share QR Modal */}
      <ShareQrModal
        target={shareQrTarget}
        onClose={() => setShareQrTarget(null)}
        lang={lang}
        onCopied={() => showBanner('success', isAr ? 'اتنسخ الرابط' : 'Copied')}
      />

      {/* Attendee Ticket Inspector Modal */}
      <InspectTicketModal
        booking={inspectedBooking}
        onClose={() => setInspectedBooking(null)}
        lang={lang}
      />

      {/* Add Manual Booking Modal */}
      {isAddModalOpen && (
        <div className="anim-backdrop-in fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="anim-modal-in w-full max-w-lg bg-white border-2 border-[#111113] rounded-3xl p-6 space-y-4 shadow-brutal-xl my-8">
            <div className="flex items-center justify-between border-b-2 border-[#111113]/10 pb-3">
              <h3 className="text-base font-black text-[#111113]">
                {isAr ? 'إضافة حجز جديد' : 'New Booking'}
              </h3>
              <button type="button" onClick={() => setIsAddModalOpen(false)} className="p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateMasterBooking} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-black text-[#111113]/80 mb-1.5">
                    {isAr ? 'كود مخصص (اختياري)' : 'Custom 4-Digit Code'}
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    dir="ltr"
                    value={addForm.customCode}
                    onChange={(e) => setAddForm({ ...addForm, customCode: toEnglishDigits(e.target.value).replace(/\D/g, '').slice(0, 4) })}
                    placeholder="تلقائي"
                    className="w-full px-3 py-2.5 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]/30 focus:border-[#111113] focus:outline-none text-sm font-mono font-black text-center"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-black text-[#111113]/80 mb-1.5">
                    {isAr ? 'الاسم بالكامل *' : 'Full Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={addForm.fullName}
                    onChange={(e) => setAddForm({ ...addForm, fullName: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]/30 focus:border-[#111113] focus:outline-none text-sm font-bold text-[#111113]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FieldInput label={isAr ? 'رقم الموبايل *' : 'Phone *'} dir="ltr" value={addForm.phone} onChange={(v) => setAddForm({ ...addForm, phone: v })} />
                <FieldInput label={isAr ? 'السن' : 'Age'} type="number" dir="ltr" value={addForm.age} onChange={(v) => setAddForm({ ...addForm, age: v })} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-black text-[#111113]/80 mb-1.5">{isAr ? 'النوع' : 'Gender'}</label>
                  <select
                    value={addForm.gender}
                    onChange={(e) => setAddForm({ ...addForm, gender: e.target.value as 'male' | 'female' })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]/30 focus:border-[#111113] focus:outline-none text-xs font-black text-[#111113]"
                  >
                    <option value="male">{isAr ? 'ولد' : 'Male'}</option>
                    <option value="female">{isAr ? 'بنت' : 'Female'}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-black text-[#111113]/80 mb-1.5">{isAr ? 'المنطقة' : 'Area'}</label>
                  <select
                    value={addForm.area}
                    onChange={(e) => setAddForm({ ...addForm, area: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]/30 focus:border-[#111113] focus:outline-none text-xs font-black text-[#111113]"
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
                  <label className="inline-flex items-center gap-2 text-xs font-black cursor-pointer">
                    <input
                      type="checkbox"
                      checked={addForm.isDeacon}
                      onChange={(e) => setAddForm({ ...addForm, isDeacon: e.target.checked })}
                      className="w-4 h-4 accent-[#111113]"
                    />
                    <span>{isAr ? 'شماس' : 'Deacon'}</span>
                  </label>
                )}
                <label className="inline-flex items-center gap-2 text-xs font-black cursor-pointer">
                  <input
                    type="checkbox"
                    checked={addForm.checkedIn}
                    onChange={(e) => setAddForm({ ...addForm, checkedIn: e.target.checked })}
                    className="w-4 h-4 accent-[#111113]"
                  />
                  <span>{isAr ? 'تسجيل حضوره فوراً' : 'Mark checked in'}</span>
                </label>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={addBusy}
                  className="btn-brutal flex-1 py-2.5 rounded-xl bg-[#FACC15] text-[#111113] border-2 border-[#111113] shadow-brutal-sm font-black text-xs cursor-pointer disabled:opacity-60"
                >
                  {addBusy ? <Loader2 className="w-4 h-4 animate-spin inline me-1" /> : null}
                  {isAr ? 'إضافة وحفظ' : 'Create Booking'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="btn-brutal px-4 py-2.5 rounded-xl bg-[#F8F7F4] text-[#111113] border-2 border-[#111113] shadow-brutal-sm font-black text-xs cursor-pointer"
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
        <div className="anim-backdrop-in fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="anim-modal-in w-full max-w-lg bg-white border-2 border-[#111113] rounded-3xl p-6 space-y-4 shadow-brutal-xl my-8">
            <div className="flex items-center justify-between border-b-2 border-[#111113]/10 pb-3">
              <h3 className="text-base font-black text-[#111113]">
                {isAr ? `تعديل حجز #${editingMasterBooking.bookingId}` : `Edit #${editingMasterBooking.bookingId}`}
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
                  <label className="block text-xs font-black text-[#111113]/80 mb-1.5">{isAr ? 'النوع' : 'Gender'}</label>
                  <select
                    value={editMasterForm.gender}
                    onChange={(e) => setEditMasterForm({ ...editMasterForm, gender: e.target.value as 'male' | 'female' })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]/30 focus:border-[#111113] focus:outline-none text-xs font-black text-[#111113]"
                  >
                    <option value="male">{isAr ? 'ولد' : 'Male'}</option>
                    <option value="female">{isAr ? 'بنت' : 'Female'}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-black text-[#111113]/80 mb-1.5">{isAr ? 'الصفة' : 'Type'}</label>
                  <select
                    value={editMasterForm.statusType}
                    onChange={(e) => setEditMasterForm({ ...editMasterForm, statusType: e.target.value as 'student' | 'graduate' })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]/30 focus:border-[#111113] focus:outline-none text-xs font-black text-[#111113]"
                  >
                    <option value="student">{isAr ? 'طالب جامعي' : 'Student'}</option>
                    <option value="graduate">{isAr ? 'خريج' : 'Graduate'}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-black text-[#111113]/80 mb-1.5">{isAr ? 'حالة التذكرة' : 'Status'}</label>
                  <select
                    value={editMasterForm.status}
                    onChange={(e) => setEditMasterForm({ ...editMasterForm, status: e.target.value as 'confirmed' | 'cancelled' })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]/30 focus:border-[#111113] focus:outline-none text-xs font-black text-[#111113]"
                  >
                    <option value="confirmed">{isAr ? 'مؤكد' : 'Confirmed'}</option>
                    <option value="cancelled">{isAr ? 'ملغي' : 'Cancelled'}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-black text-[#111113]/80 mb-1.5">{isAr ? 'المنطقة' : 'Area'}</label>
                <select
                  value={editMasterForm.area}
                  onChange={(e) => setEditMasterForm({ ...editMasterForm, area: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]/30 focus:border-[#111113] focus:outline-none text-xs font-black text-[#111113]"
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
                  <label className="inline-flex items-center gap-2 text-xs font-black cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editMasterForm.isDeacon}
                      onChange={(e) => setEditMasterForm({ ...editMasterForm, isDeacon: e.target.checked })}
                      className="w-4 h-4 accent-[#111113]"
                    />
                    <span>{isAr ? 'شماس' : 'Deacon'}</span>
                  </label>
                )}
                <label className="inline-flex items-center gap-2 text-xs font-black cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editMasterForm.checkedIn}
                    onChange={(e) => setEditMasterForm({ ...editMasterForm, checkedIn: e.target.checked })}
                    className="w-4 h-4 accent-[#111113]"
                  />
                  <span>{isAr ? 'حضر الحفلة (Checked In)' : 'Checked In'}</span>
                </label>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={editMasterBusy}
                  className="btn-brutal flex-1 py-2.5 rounded-xl bg-[#FACC15] text-[#111113] border-2 border-[#111113] shadow-brutal-sm font-black text-xs cursor-pointer disabled:opacity-60"
                >
                  {editMasterBusy ? <Loader2 className="w-4 h-4 animate-spin inline me-1" /> : null}
                  {isAr ? 'حفظ التعديلات' : 'Save Changes'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingMasterBooking(null)}
                  className="btn-brutal px-4 py-2.5 rounded-xl bg-[#F8F7F4] text-[#111113] border-2 border-[#111113] shadow-brutal-sm font-black text-xs cursor-pointer"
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
        <div className="anim-backdrop-in fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="anim-modal-in w-full max-w-md bg-white border-2 border-[#111113] rounded-3xl p-6 space-y-4 shadow-brutal-xl">
            <h3 className="text-base font-black text-red-700 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5" />
              <span>
                {bulkActionModal === 'reset-checkins'
                  ? isAr ? 'هتصفر حضور الكل؟' : 'Reset all check-ins?'
                  : bulkActionModal === 'delete-cancelled'
                  ? isAr ? 'تمسح الحجوزات الملغاة؟' : 'Delete cancelled bookings?'
                  : isAr ? 'تحذير: هتمسح كل الحجوزات!' : 'Warning: Delete All Bookings!'}
              </span>
            </h3>

            {bulkActionModal === 'wipe-all' ? (
              <div className="space-y-3">
                <p className="text-xs font-bold text-[#111113]/75">
                  {isAr ? 'الخطوة دي هتمسح بيانات الناس كلها ومفيش رجوع فيها. اكتب DELETE للتأكيد:' : 'This will wipe every booking permanently. Type DELETE to confirm:'}
                </p>
                <input
                  type="text"
                  dir="ltr"
                  value={wipeConfirmWord}
                  onChange={(e) => setWipeConfirmWord(e.target.value)}
                  placeholder="DELETE"
                  className="w-full px-3 py-2.5 rounded-xl bg-red-100 border-2 border-[#111113] text-center font-mono font-black text-sm text-red-900"
                />
              </div>
            ) : (
              <p className="text-xs font-bold text-[#111113]/75">
                {bulkActionModal === 'reset-checkins'
                  ? isAr ? 'كل الناس هترجع حالتهم "لم يحضر".' : 'All attendees will be marked not checked in.'
                  : isAr ? 'أي حجز حالته ملغي هيتمسح من القاعدة.' : 'All cancelled bookings will be permanently removed.'}
              </p>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                disabled={bulkBusy || (bulkActionModal === 'wipe-all' && wipeConfirmWord.trim().toUpperCase() !== 'DELETE')}
                onClick={() => void handleExecuteBulkAction()}
                className="btn-brutal flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white border-2 border-[#111113] shadow-brutal-sm font-black text-xs cursor-pointer disabled:opacity-40"
              >
                {bulkBusy ? <Loader2 className="w-4 h-4 animate-spin inline me-1" /> : null}
                {isAr ? 'أيوه، نفّذ' : 'Confirm'}
              </button>
              <button
                type="button"
                onClick={() => setBulkActionModal(null)}
                className="btn-brutal px-4 py-2.5 rounded-xl bg-[#F8F7F4] text-[#111113] border-2 border-[#111113] shadow-brutal-sm font-black text-xs cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Reset Config Defaults Modal */}
      {confirmResetOpen && (
        <div className="anim-backdrop-in fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="anim-modal-in w-full max-w-sm bg-white border-2 border-[#111113] rounded-3xl p-6 space-y-4 shadow-brutal-xl">
            <h3 className="text-base font-black text-[#111113]">
              {isAr ? 'ترجّع كل حاجة زي ما كانت؟' : 'Reset Everything to Defaults?'}
            </h3>
            <p className="text-xs font-bold text-[#111113]/75">
              {isAr ? 'كل الكلام والألوان وإعدادات الصفحات هيرجعوا للوضع الأساسي.' : 'All site texts, colors, and portal controls will go back to default.'}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={savingConfig}
                onClick={() => void handleResetDefaults()}
                className="btn-brutal flex-1 py-2.5 rounded-xl bg-[#111113] text-[#FACC15] border-2 border-[#111113] shadow-brutal-sm font-black text-xs cursor-pointer"
              >
                {isAr ? 'رجّع الأساسي' : 'Reset Now'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="btn-brutal px-4 py-2.5 rounded-xl bg-[#F8F7F4] text-[#111113] border-2 border-[#111113] shadow-brutal-sm font-black text-xs cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Developer-Only Exclusive Festive Previews */}
      <NewYearCelebrationOverlay
        isOpen={isDevCelebrationPreviewOpen}
        lang={lang}
        onClose={() => setIsDevCelebrationPreviewOpen(false)}
      />

      <ChristmasPromoModal
        isOpen={isDevPromoPreviewOpen}
        lang={lang}
        onSkip={() => setIsDevPromoPreviewOpen(false)}
        onGoToTree={() => setIsDevPromoPreviewOpen(false)}
      />

      {/* Footer */}
      <footer className="bg-[#EFECE6] text-[#111113] border-t-2 border-[#111113] py-4 sm:py-5 px-4 sm:px-8 mt-auto">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-bold text-[#111113]/80">
            {isAr ? draft.site.copyrightTextAr : draft.site.copyrightTextEn}
          </p>
          <p className="text-xs font-black text-[#111113] flex items-center gap-1.5">
            <span>{isAr ? `تصميم وتطوير ${draft.site.developerCreditNameAr}` : `Built by ${draft.site.developerCreditNameEn}`}</span>
          </p>
        </div>
      </footer>
    </div>
  );
};

/* Reusable Subcomponents */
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
      ? 'text-[#CA8A04]'
      : tone === 'red'
      ? 'text-red-700'
      : 'text-[#111113]';
  return (
    <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal-sm p-3.5 space-y-1 hover:-translate-y-0.5 transition-transform duration-200">
      <p className="text-[11px] font-black text-[#111113]/65 truncate">{label}</p>
      <div className="flex items-baseline gap-1.5">
        <span className={`text-2xl font-black tabular-nums ${toneClass}`}>{value}</span>
        {sub && <span className="text-[11px] font-black text-[#111113]/50 tabular-nums">{sub}</span>}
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
    className={`p-3.5 rounded-2xl border-2 border-[#111113] text-start flex items-center justify-between gap-3 transition-all cursor-pointer ${
      checked
        ? dangerIfOn
          ? 'bg-red-100 shadow-brutal-sm'
          : 'bg-[#FACC15]/25 shadow-brutal-sm'
        : 'bg-[#F8F7F4] hover:bg-[#EFECE6]'
    }`}
  >
    <div className="min-w-0">
      <p className="text-xs font-black text-[#111113] truncate">{title}</p>
      <p className="text-[11px] font-semibold text-[#111113]/65 truncate mt-0.5">{desc}</p>
    </div>
    <span
      className={`w-11 h-6 rounded-full border-2 border-[#111113] p-0.5 transition-colors shrink-0 flex items-center ${
        checked ? (dangerIfOn ? 'bg-red-600 justify-end' : 'bg-[#FACC15] justify-end') : 'bg-[#EFECE6] justify-start'
      }`}
    >
      <span className="w-4 h-4 rounded-full bg-[#111113]" />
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
    <label className="block text-xs font-black text-[#111113]/80 mb-1.5">{label}</label>
    <input
      type={type}
      dir={dir}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]/30 focus:border-[#111113] focus:bg-white focus:outline-none text-xs sm:text-sm font-bold text-[#111113] transition-colors"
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
    <label className="block text-xs font-black text-[#111113]/80 mb-1.5">{label}</label>
    <div className="relative">
      <input
        type={show ? 'text' : 'password'}
        dir="ltr"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full ps-3.5 pe-9 py-2.5 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]/30 focus:border-[#111113] focus:bg-white focus:outline-none text-sm font-mono font-black text-[#111113] transition-colors"
      />
      <button
        type="button"
        onClick={onToggle}
        className="absolute top-1/2 -translate-y-1/2 end-2.5 p-1 text-[#111113]/55 hover:text-[#111113] cursor-pointer"
      >
        {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  </div>
);
