import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileJson,
  FileSpreadsheet,
  HelpCircle,
  Image as ImageIcon,
  Link2,
  Loader2,
  Mail,
  MessageSquare,
  Printer,
  RotateCcw,
  Send,
  Share2,
  ShieldCheck,
  SkipForward,
  Square,
  Users,
  Webhook,
} from 'lucide-react';
import { Booking, Language } from '../../types';
import { SiteConfig } from '../../types/siteConfig';
import { downloadStandaloneWebsiteHtml } from '../../utils/exportStandaloneHtml';
import { formatBookedAtDisplay, sortBookingsByLatest } from '../../utils/exportBookings';
import { downloadTicketCardPng } from '../RealQRCode';

interface DevExportsTabProps {
  bookings: Booking[];
  draft: SiteConfig;
  lang: Language;
  onShowBanner: (type: 'success' | 'warning' | 'error', text: string) => void;
}

const SENT_QUEUE_STORAGE_KEY = 'tazkarti_dev_free_sent_ids_v1';

function csvCell(value: unknown): string {
  const s = String(value ?? '').replace(/"/g, '""');
  return `"${s}"`;
}

function normalizeEgyptWaPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('20') && digits.length >= 12) return digits;
  if (digits.startsWith('0') && digits.length === 11) return `2${digits}`;
  if (digits.length === 10 && digits.startsWith('1')) return `20${digits}`;
  return digits;
}

function splitTextIntoChunks(lines: string[], header: string, maxChars = 3200): string[] {
  const chunks: string[] = [];
  let current = header;
  for (const line of lines) {
    const candidate = current ? `${current}\n${line}` : line;
    if (candidate.length > maxChars && current !== header) {
      chunks.push(current);
      current = `${header}\n${line}`;
    } else {
      current = candidate;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export const DevExportsTab: React.FC<DevExportsTabProps> = ({
  bookings,
  draft,
  lang,
  onShowBanner,
}) => {
  const isAr = lang === 'ar';

  const [exportAudience, setExportAudience] = useState<
    'all' | 'confirmed' | 'checked-in' | 'pending' | 'males' | 'females' | 'deacons'
  >('confirmed');
  const [exportArea, setExportArea] = useState<string>('all');

  // Full Roster Share Options
  const [includePhones, setIncludePhones] = useState(true);
  const [includeArea, setIncludeArea] = useState(true);
  const [includeBookedTime, setIncludeBookedTime] = useState(true);
  const [copiedFullList, setCopiedFullList] = useState(false);

  // Per-Person Private Template & Dispatch State
  const [personalTemplate, setPersonalTemplate] = useState<string>(
    'أهلاً يا {الاسم} ✝\nتفاصيل حجزك في {المكان} ({الموعد}):\nالاسم: {الاسم_كامل}\nكود التذكرة: #{الكود}\nرابط تذكرتك الخاصة: {رابط_التذكرة}\nمستنيينك تفرحنا!'
  );
  const [copiedPhones, setCopiedPhones] = useState(false);
  const [copiedPersonCode, setCopiedPersonCode] = useState<string | null>(null);
  const [copiedLinkCode, setCopiedLinkCode] = useState<string | null>(null);
  const [downloadingPngCode, setDownloadingPngCode] = useState<string | null>(null);
  const [listSearch, setListSearch] = useState('');
  const [showGatewayGuide, setShowGatewayGuide] = useState(false);
  const [showPersonalWaFallback, setShowPersonalWaFallback] = useState(false);

  // Automated server webhook status (no secret values ever stored/rendered on client)
  const [webhookConfigured, setWebhookConfigured] = useState<boolean | null>(null);
  const [dispatchingCode, setDispatchingCode] = useState<string | null>(null);
  const [isBulkDispatching, setIsBulkDispatching] = useState(false);
  const [bulkProgress, setBulkProgress] = useState<{ done: number; total: number }>({
    done: 0,
    total: 0,
  });
  const [dispatchErrors, setDispatchErrors] = useState<Record<string, string>>({});
  const cancelBulkRef = useRef(false);

  const [sentIds, setSentIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(SENT_QUEUE_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [queueIndex, setQueueIndex] = useState(0);

  useEffect(() => {
    try {
      localStorage.setItem(SENT_QUEUE_STORAGE_KEY, JSON.stringify(sentIds));
    } catch {
      // Ignore storage quota issues
    }
  }, [sentIds]);

  useEffect(() => {
    let active = true;
    fetch('/api/dispatch-status')
      .then((r) => (r.ok ? r.json() : { webhookConfigured: false }))
      .then((data: { webhookConfigured?: boolean }) => {
        if (active) setWebhookConfigured(Boolean(data.webhookConfigured));
      })
      .catch(() => {
        if (active) setWebhookConfigured(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const areaOptions = useMemo(() => {
    const set = new Set<string>();
    draft.form.areas.forEach((a) => set.add(a.value));
    bookings.forEach((b) => {
      if (b.attendee.area) set.add(b.attendee.area);
    });
    return Array.from(set);
  }, [draft.form.areas, bookings]);

  const filteredList = useMemo(() => {
    const filtered = bookings.filter((b) => {
      if (exportAudience === 'confirmed' && b.status !== 'confirmed') return false;
      if (exportAudience === 'checked-in' && (!b.checkedIn || b.status !== 'confirmed')) return false;
      if (exportAudience === 'pending' && (b.checkedIn || b.status !== 'confirmed')) return false;
      if (exportAudience === 'males' && (b.status !== 'confirmed' || b.attendee.gender !== 'male')) return false;
      if (exportAudience === 'females' && (b.status !== 'confirmed' || b.attendee.gender !== 'female')) return false;
      if (exportAudience === 'deacons' && (b.status !== 'confirmed' || b.attendee.gender !== 'male' || !b.attendee.isDeacon)) return false;
      if (exportArea !== 'all' && b.attendee.area !== exportArea) return false;
      return true;
    });
    return sortBookingsByLatest(filtered);
  }, [bookings, exportAudience, exportArea]);

  const uniquePhones = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const b of filteredList) {
      const p = b.attendee.phone.trim();
      if (p && !seen.has(p)) {
        seen.add(p);
        list.push(p);
      }
    }
    return list;
  }, [filteredList]);

  const originBase = typeof window !== 'undefined' ? window.location.origin : '';

  const buildTicketUrl = (bookingId: string) => `${originBase}/?ticket=${bookingId}`;

  const buildPersonalizedMessage = (b: Booking) => {
    const firstName = b.attendee.fullName.trim().split(/\s+/)[0] || b.attendee.fullName;
    const ticketUrl = buildTicketUrl(b.bookingId);
    const bookedAtText = formatBookedAtDisplay(b.bookedAt, isAr);
    return personalTemplate
      .replace(/\{الاسم\}/g, firstName)
      .replace(/\{الاسم_كامل\}/g, b.attendee.fullName)
      .replace(/\{الكود\}/g, b.bookingId)
      .replace(/\{الموعد\}/g, `${draft.site.eventDateAr} - ${draft.site.eventTimeAr}`)
      .replace(/\{المكان\}/g, draft.site.venueShortAr)
      .replace(/\{المنطقة\}/g, b.attendee.area || '')
      .replace(/\{وقت_الحجز\}/g, bookedAtText)
      .replace(/\{رابط_التذكرة\}/g, ticketUrl);
  };

  // Formatted complete text roster of everyone who booked (for organizers)
  const rosterShareHeader = useMemo(() => {
    return isAr
      ? `📋 كشف المسجلين — ${draft.site.heroTitleAr}\n🏛 ${draft.site.churchNameAr}\n👥 العدد: ${filteredList.length} مسجل\n───────────────`
      : `📋 Registrations — ${draft.site.heroTitleEn}\nTotal: ${filteredList.length}\n───────────────`;
  }, [draft.site.churchNameAr, draft.site.heroTitleAr, draft.site.heroTitleEn, filteredList.length, isAr]);

  const rosterLines = useMemo(() => {
    return filteredList.map((b, i) => {
      const parts = [
        `${i + 1}. ${b.attendee.fullName}`,
        `#${b.bookingId}`,
        includePhones ? b.attendee.phone : '',
        includeArea && b.attendee.area ? b.attendee.area : '',
        includeBookedTime ? formatBookedAtDisplay(b.bookedAt, isAr) : '',
        b.status === 'cancelled' ? (isAr ? '(ملغي)' : '(Cancelled)') : '',
      ].filter(Boolean);
      return parts.join(' · ');
    });
  }, [filteredList, includePhones, includeArea, includeBookedTime, isAr]);

  const fullRosterText = useMemo(() => {
    if (filteredList.length === 0) return '';
    return `${rosterShareHeader}\n${rosterLines.join('\n')}`;
  }, [filteredList.length, rosterShareHeader, rosterLines]);

  const telegramChunks = useMemo(() => {
    if (filteredList.length === 0) return [];
    return splitTextIntoChunks(rosterLines, rosterShareHeader, 1600);
  }, [filteredList.length, rosterLines, rosterShareHeader]);

  // Keep queue index safe when filter changes
  useEffect(() => {
    if (queueIndex >= filteredList.length) {
      setQueueIndex(0);
    }
  }, [filteredList.length, queueIndex]);

  const queueSentCount = useMemo(() => {
    const idSet = new Set(sentIds);
    return filteredList.filter((b) => idSet.has(b.bookingId)).length;
  }, [filteredList, sentIds]);

  const unsentFilteredList = useMemo(() => {
    const idSet = new Set(sentIds);
    return filteredList.filter((b) => !idSet.has(b.bookingId));
  }, [filteredList, sentIds]);

  const currentQueueBooking = filteredList[queueIndex] || null;

  const displayedList = useMemo(() => {
    const q = listSearch.trim().toLowerCase();
    if (!q) return filteredList;
    return filteredList.filter(
      (b) =>
        b.bookingId.includes(q) ||
        b.attendee.fullName.toLowerCase().includes(q) ||
        b.attendee.phone.toLowerCase().includes(q) ||
        (b.attendee.area || '').toLowerCase().includes(q)
    );
  }, [filteredList, listSearch]);

  const markQueueSentAndAdvance = (bookingId: string) => {
    setSentIds((prev) => (prev.includes(bookingId) ? prev : [...prev, bookingId]));
    setQueueIndex((i) => (i + 1 < filteredList.length ? i + 1 : 0));
  };

  // Share a SINGLE attendee's individual message + personal ticket URL cleanly (zero personal phone number)
  const handleShareIndividual = async (b: Booking, advanceQueue = false) => {
    const msg = buildPersonalizedMessage(b);
    const ticketUrl = buildTicketUrl(b.bookingId);

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: isAr ? `تذكرة ${b.attendee.fullName} (#${b.bookingId})` : `Ticket #${b.bookingId}`,
          text: msg,
          url: ticketUrl,
        });
        if (advanceQueue) {
          markQueueSentAndAdvance(b.bookingId);
        } else {
          setSentIds((prev) => (prev.includes(b.bookingId) ? prev : [...prev, b.bookingId]));
        }
        onShowBanner(
          'success',
          isAr ? `اتشاركت تذكرة ${b.attendee.fullName} لوحدها بنجاح` : `Shared #${b.bookingId}`
        );
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }

    // Fallback when native share isn't supported in browser: copy their private card text
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedPersonCode(b.bookingId);
      window.setTimeout(() => setCopiedPersonCode(null), 1800);
      if (advanceQueue) {
        markQueueSentAndAdvance(b.bookingId);
      } else {
        setSentIds((prev) => (prev.includes(b.bookingId) ? prev : [...prev, b.bookingId]));
      }
      onShowBanner(
        'success',
        isAr
          ? `اتنسخت رسالة ورابط تذكرة ${b.attendee.fullName} — ابعتها في أي قناة بدون رقمك الشخصي`
          : `Copied ticket message for #${b.bookingId}`
      );
    } catch {
      onShowBanner('warning', isAr ? 'معرفتش أنسخ بيانات الشخص' : 'Clipboard failed');
    }
  };

  const handleDownloadIndividualPng = async (b: Booking) => {
    setDownloadingPngCode(b.bookingId);
    try {
      await downloadTicketCardPng(b, `ticket-${b.bookingId}-${b.attendee.fullName}.png`);
      onShowBanner(
        'success',
        isAr ? `نزلت صورة تذكرة ${b.attendee.fullName} بالـ QR جاهزة للإرسال` : `Downloaded #${b.bookingId} PNG`
      );
    } catch {
      onShowBanner('error', isAr ? 'حصل مشكلة أثناء تجهيز صورة التذكرة' : 'Failed to export ticket PNG');
    } finally {
      setDownloadingPngCode(null);
    }
  };

  // Server-side zero-personal-number automated per-person dispatch
  const dispatchSingleViaWebhook = async (b: Booking): Promise<boolean> => {
    setDispatchingCode(b.bookingId);
    try {
      const res = await fetch('/api/dispatch-booking', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          bookingId: b.bookingId,
          fullName: b.attendee.fullName,
          phone: b.attendee.phone,
          area: b.attendee.area || '',
          bookedAt: formatBookedAtDisplay(b.bookedAt, isAr),
          ticketUrl: buildTicketUrl(b.bookingId),
          message: buildPersonalizedMessage(b),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        const errMsg = data.error || (isAr ? 'فشل الإرسال للبوابة' : 'Webhook dispatch failed');
        setDispatchErrors((prev) => ({ ...prev, [b.bookingId]: errMsg }));
        return false;
      }

      setDispatchErrors((prev) => {
        const next = { ...prev };
        delete next[b.bookingId];
        return next;
      });
      setSentIds((prev) => (prev.includes(b.bookingId) ? prev : [...prev, b.bookingId]));
      return true;
    } catch {
      setDispatchErrors((prev) => ({
        ...prev,
        [b.bookingId]: isAr ? 'انقطع الاتصال بالسيرفر' : 'Network error',
      }));
      return false;
    } finally {
      setDispatchingCode(null);
    }
  };

  const handleBulkAutoDispatch = async () => {
    if (!webhookConfigured || unsentFilteredList.length === 0 || isBulkDispatching) return;
    cancelBulkRef.current = false;
    setIsBulkDispatching(true);
    const targetList = [...unsentFilteredList];
    setBulkProgress({ done: 0, total: targetList.length });

    let successCount = 0;
    for (let i = 0; i < targetList.length; i++) {
      if (cancelBulkRef.current) break;
      const ok = await dispatchSingleViaWebhook(targetList[i]);
      if (ok) successCount++;
      setBulkProgress({ done: i + 1, total: targetList.length });
    }

    setIsBulkDispatching(false);
    if (cancelBulkRef.current) {
      onShowBanner('warning', isAr ? `وقف الإرسال بعد ${successCount} شخص` : `Stopped after ${successCount}`);
    } else if (successCount === targetList.length) {
      onShowBanner('success', isAr ? `اتبعت لكل الـ ${successCount} مسجل بنجاح واحد بواحد!` : `Dispatched ${successCount}`);
    } else {
      onShowBanner(
        'warning',
        isAr
          ? `اتبعت لـ ${successCount} من أصل ${targetList.length} — راجع الأخطاء لو فيه رقم فيه مشكلة`
          : `Sent ${successCount}/${targetList.length}`
      );
    }
  };

  const buildCsvBlob = () => {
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
      'الحضور',
      'رابط التذكرة الخاص',
    ];
    const rows = filteredList.map((b) => [
      b.bookingId,
      b.attendee.fullName,
      formatBookedAtDisplay(b.bookedAt, isAr),
      b.attendee.phone,
      b.attendee.secondaryPhone || '',
      b.attendee.gender === 'female' ? 'بنت' : 'ولد',
      b.attendee.gender === 'male' ? (b.attendee.isDeacon ? 'شماس' : 'لا') : 'لا',
      b.attendee.age || '',
      b.attendee.area || '',
      b.attendee.address || '',
      b.attendee.statusType === 'graduate' ? 'خريج' : 'طالب جامعي',
      b.status === 'cancelled' ? 'ملغي' : 'مؤكد',
      b.checkedIn ? 'حضر' : 'لم يحضر',
      buildTicketUrl(b.bookingId),
    ]);
    const csvContent =
      '\uFEFF' +
      [headers.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))].join('\n');
    return new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  };

  const handleDownloadFilteredCSV = () => {
    const blob = buildCsvBlob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance-${exportAudience}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onShowBanner(
      'success',
      isAr ? `نزل ملف Excel فيه ${filteredList.length} اسم ومعاه رابط تذكرة كل واحد` : `Exported ${filteredList.length} rows`
    );
  };

  const handleDownloadPrintableSheet = () => {
    const rowsHtml = filteredList
      .map(
        (b, i) => `
      <tr>
        <td>${i + 1}</td>
        <td style="font-family:monospace;font-weight:900">#${b.bookingId}</td>
        <td style="font-weight:800;text-align:right">${b.attendee.fullName.replace(/</g, '&lt;')}</td>
        <td style="font-size:12px;font-weight:700;white-space:nowrap">${formatBookedAtDisplay(b.bookedAt, isAr)}</td>
        <td style="font-family:monospace" dir="ltr">${b.attendee.phone}</td>
        <td>${b.attendee.gender === 'female' ? 'بنت' : b.attendee.isDeacon ? 'ولد (شماس)' : 'ولد'}</td>
        <td>${(b.attendee.area || '').replace(/</g, '&lt;')}</td>
        <td>${b.checkedIn ? '✓ حضر' : '☐'}</td>
      </tr>`
      )
      .join('');

    const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8" />
<title>كشف حضور - ${draft.site.heroTitleAr}</title>
<style>
  body { font-family: Tahoma, Arial, sans-serif; background:#F8F7F4; color:#111113; padding:24px; }
  .head { border:2px solid #111113; background:#EFECE6; border-radius:16px; padding:16px 20px; margin-bottom:16px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; }
  .badge { background:#FACC15; border:2px solid #111113; padding:4px 12px; border-radius:99px; font-weight:900; font-size:13px; }
  table { width:100%; border-collapse:collapse; background:#fff; border:2px solid #111113; }
  th, td { border:1px solid #111113; padding:8px 10px; font-size:13px; text-align:center; }
  th { background:#111113; color:#FACC15; font-weight:900; }
  tr:nth-child(even) { background:#F8F7F4; }
  .foot { margin-top:16px; display:flex; justify-content:space-between; font-size:12px; font-weight:700; color:#444; }
  @media print { body { background:#fff; padding:0; } .no-print { display:none; } }
</style>
</head>
<body>
  <div class="head">
    <div>
      <div style="font-size:12px;font-weight:700">${draft.site.churchNameAr}</div>
      <h1 style="margin:4px 0 0;font-size:20px">${draft.site.heroTitleAr}</h1>
    </div>
    <div class="badge">إجمالي الأسماء: ${filteredList.length}</div>
  </div>
  <div class="no-print" style="margin-bottom:12px">
    <button onclick="window.print()" style="background:#FACC15;border:2px solid #111113;padding:8px 18px;border-radius:10px;font-weight:900;cursor:pointer">طباعة الكشف / حفظ PDF</button>
  </div>
  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>الكود</th>
        <th>الاسم بالكامل</th>
        <th>حجز إمتى</th>
        <th>الموبايل</th>
        <th>النوع</th>
        <th>المنطقة</th>
        <th>الحضور</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div class="foot">
    <span>${draft.site.eventDateAr} · ${draft.site.eventTimeAr}</span>
    <span>تصميم وتطوير ${draft.site.developerCreditNameAr}</span>
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance-sheet-${new Date().toISOString().slice(0, 10)}.html`;
    a.click();
    URL.revokeObjectURL(url);
    onShowBanner('success', isAr ? 'نزل كشف الطباعة جاهز للفتح أو الـ PDF' : 'Printable sheet downloaded');
  };

  const handleCopyFullRoster = async () => {
    if (!fullRosterText) return;
    try {
      await navigator.clipboard.writeText(fullRosterText);
      setCopiedFullList(true);
      window.setTimeout(() => setCopiedFullList(false), 2000);
      onShowBanner(
        'success',
        isAr ? `اتنسخ كشف كل الأسماء (${filteredList.length} شخص) جاهز للإرسال` : `Copied ${filteredList.length} bookings`
      );
    } catch {
      onShowBanner('warning', isAr ? 'معرفتش أنسخ الكشف' : 'Clipboard copy failed');
    }
  };

  const handleFreeDeviceShareRoster = async () => {
    if (filteredList.length === 0) return;
    const csvFile = new File(
      [buildCsvBlob()],
      `bookings-${new Date().toISOString().slice(0, 10)}.csv`,
      { type: 'text/csv' }
    );

    if (typeof navigator.share === 'function') {
      try {
        if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [csvFile] })) {
          await navigator.share({
            title: `${draft.site.heroTitleAr} (${filteredList.length})`,
            text: `${rosterShareHeader}\n${filteredList.length} ${isAr ? 'مسجل' : 'registrants'}`,
            files: [csvFile],
          });
          onShowBanner('success', isAr ? 'تمت المشاركة بنجاح' : 'Shared successfully');
          return;
        }
        await navigator.share({
          title: `${draft.site.heroTitleAr} (${filteredList.length})`,
          text: fullRosterText.slice(0, 3500),
        });
        onShowBanner('success', isAr ? 'تمت المشاركة بنجاح' : 'Shared successfully');
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }

    await handleCopyFullRoster();
  };

  const handleCopyPhones = async (separator: ', ' | '\n') => {
    if (uniquePhones.length === 0) return;
    try {
      await navigator.clipboard.writeText(uniquePhones.join(separator));
      setCopiedPhones(true);
      window.setTimeout(() => setCopiedPhones(false), 1800);
      onShowBanner('success', isAr ? `اتنسخ ${uniquePhones.length} رقم موبايل` : `Copied ${uniquePhones.length} numbers`);
    } catch {
      onShowBanner('warning', isAr ? 'معرفتش أنسخ الأرقام' : 'Clipboard copy failed');
    }
  };

  const handleDownloadJSON = () => {
    const blob = new Blob([JSON.stringify(filteredList, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bookings-filtered-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onShowBanner('success', isAr ? 'نزل ملف JSON للحجوزات المحددة' : 'JSON downloaded');
  };

  const mailtoSubject = encodeURIComponent(
    isAr
      ? `كشف بيانات المسجلين (${filteredList.length}) — ${draft.site.heroTitleAr}`
      : `Registrations List (${filteredList.length}) — ${draft.site.heroTitleEn}`
  );
  const mailtoBody = encodeURIComponent(fullRosterText.slice(0, 1800));

  return (
    <div key="exports-tools" className="anim-step-in space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-black text-[#111113]">
          {isAr ? 'إرسال بيانات كل شخص لوحده (بدون رقمك الشخصي)' : 'Individual Zero-Number Dispatch & Exports'}
        </h2>
        <p className="text-xs sm:text-sm font-semibold text-[#111113]/65 mt-0.5">
          {isAr
            ? 'كل واحد له رابط تذكرة خاص وصورة QR ورسالة باسمه تقدر تبعتهاله لوحده مجاناً من غير ما رقمك الشخصي يظهر، أو تربط بوابة آلية بموبايل الكنيسة الاحتياطي.'
            : 'Send each registrant their own private ticket link, QR PNG, and message free without exposing your personal number.'}
        </p>
      </div>

      {/* Filter Audience Bar & Quick File Exports */}
      <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#CA8A04]" />
            <h3 className="text-sm sm:text-base font-black text-[#111113]">
              {isAr ? 'اختار الناس المستهدفة' : 'Select Target Group'}
            </h3>
          </div>
          <span className="font-mono text-xs font-black tabular-nums text-[#111113] bg-[#FACC15] border-2 border-[#111113] px-3 py-1 rounded-xl shadow-brutal-sm">
            {filteredList.length} {isAr ? 'شخص' : 'People'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['confirmed', isAr ? 'المؤكدين' : 'Confirmed'],
              ['pending', isAr ? 'لسه محضروش' : 'Pending'],
              ['checked-in', isAr ? 'اللي حضروا' : 'Checked In'],
              ['males', isAr ? 'الأولاد' : 'Males'],
              ['females', isAr ? 'البنات' : 'Females'],
              ['deacons', isAr ? 'الشمامسة' : 'Deacons'],
              ['all', isAr ? 'الكل (شامل الملغي)' : 'All'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setExportAudience(key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-black border-2 border-[#111113] cursor-pointer transition-all whitespace-nowrap ${
                exportAudience === key
                  ? 'bg-[#111113] text-[#FACC15] shadow-brutal-sm'
                  : 'bg-[#F8F7F4] text-[#111113] hover:bg-[#EFECE6]'
              }`}
            >
              {label}
            </button>
          ))}

          <select
            value={exportArea}
            onChange={(e) => setExportArea(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-white border-2 border-[#111113] text-xs font-black text-[#111113]"
          >
            <option value="all">{isAr ? 'كل المناطق' : 'All Areas'}</option>
            {areaOptions.map((area) => (
              <option key={area} value={area}>
                {area}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <button
            type="button"
            onClick={handleDownloadFilteredCSV}
            disabled={filteredList.length === 0}
            className="btn-brutal p-3.5 rounded-2xl bg-[#FACC15] text-[#111113] border-2 border-[#111113] shadow-brutal-sm text-start space-y-1 cursor-pointer disabled:opacity-45"
          >
            <div className="flex items-center gap-2 font-black text-xs">
              <FileSpreadsheet className="w-4 h-4" />
              <span>{isAr ? 'شيت Excel + روابط التذاكر' : 'Excel CSV + Ticket Links'}</span>
            </div>
            <p className="text-[11px] font-bold text-[#111113]/75">
              {isAr ? 'شامل رابط تذكرة كل واحد لوحده' : 'Includes unique URL per attendee'}
            </p>
          </button>

          <button
            type="button"
            onClick={handleDownloadPrintableSheet}
            disabled={filteredList.length === 0}
            className="btn-brutal p-3.5 rounded-2xl bg-white hover:bg-[#EFECE6] text-[#111113] border-2 border-[#111113] shadow-brutal-sm text-start space-y-1 cursor-pointer disabled:opacity-45"
          >
            <div className="flex items-center gap-2 font-black text-xs">
              <Printer className="w-4 h-4 text-[#CA8A04]" />
              <span>{isAr ? 'كشف حضور للطباعة / PDF' : 'Printable Sheet'}</span>
            </div>
            <p className="text-[11px] font-bold text-[#111113]/65">
              {isAr ? 'جدول منظم فيه وقت الحجز' : 'Clean sheet with booked time'}
            </p>
          </button>

          <button
            type="button"
            onClick={handleDownloadJSON}
            disabled={filteredList.length === 0}
            className="btn-brutal p-3.5 rounded-2xl bg-white hover:bg-[#EFECE6] text-[#111113] border-2 border-[#111113] shadow-brutal-sm text-start space-y-1 cursor-pointer disabled:opacity-45"
          >
            <div className="flex items-center gap-2 font-black text-xs">
              <FileJson className="w-4 h-4 text-blue-700" />
              <span>{isAr ? 'تنزيل نسخة JSON' : 'Export JSON'}</span>
            </div>
            <p className="text-[11px] font-bold text-[#111113]/65">
              {isAr ? 'للاحتفاظ بنسخة أو نقل البيانات' : 'Raw JSON records'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              downloadStandaloneWebsiteHtml(draft);
              onShowBanner('success', isAr ? 'نزل ملف الموقع HTML' : 'Site HTML downloaded');
            }}
            className="btn-brutal p-3.5 rounded-2xl bg-[#111113] text-[#FACC15] border-2 border-[#111113] shadow-brutal-sm text-start space-y-1 cursor-pointer"
          >
            <div className="flex items-center gap-2 font-black text-xs">
              <Code2 className="w-4 h-4" />
              <span>{isAr ? 'ملف الموقع HTML كامل' : 'Full Site HTML'}</span>
            </div>
            <p className="text-[11px] font-bold text-white/70">
              {isAr ? 'نفس الموقع بالظبط في ملف واحد' : 'Standalone site file'}
            </p>
          </button>
        </div>
      </div>

      {/* SECTION 1: Automated Zero-Personal-Number Gateway Status & One-by-One Server Dispatcher */}
      <div className="bg-[#111113] text-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Webhook className="w-5 h-5 text-[#FACC15]" />
              <h3 className="text-sm sm:text-base font-black text-white">
                {isAr
                  ? 'الإرسال التلقائي لكل شخص لوحده (بدون رقمك الشخصي)'
                  : 'Automated Individual Dispatch (Zero Personal Number)'}
              </h3>
            </div>
            <p className="text-xs font-medium text-white/75 max-w-2xl leading-relaxed">
              {isAr
                ? 'عشان تبعت لكل واحد رسالته ورابط تذكرته على موبايله أوتوماتيك من غير ما رقمك الشخصي يظهر، بتوصل الموقع ببوابة إرسال مجانية (زي TextBee على موبايل الكنيسة الاحتياطي أو Webhook على Google Apps Script / n8n) من إعدادات السيرفر.'
                : 'Connect a free church-phone SMS gateway (TextBee) or HTTPS webhook via server Secrets so each registrant automatically receives their own ticket without touching your personal phone.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`px-3 py-1.5 rounded-xl text-xs font-black border-2 inline-flex items-center gap-1.5 ${
                webhookConfigured
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                  : 'bg-[#FACC15]/15 border-[#FACC15]/50 text-[#FACC15]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>
                {webhookConfigured === null
                  ? isAr
                    ? 'بنفحص حالة البوابة...'
                    : 'Checking...'
                  : webhookConfigured
                  ? isAr
                    ? 'البوابة متوصلة وجاهزة'
                    : 'Gateway Ready'
                  : isAr
                  ? 'البوابة مش مربوطة لسه'
                  : 'Gateway Not Linked Yet'}
              </span>
            </span>

            <button
              type="button"
              onClick={() => setShowGatewayGuide((v) => !v)}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-black text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5 text-[#FACC15]" />
              <span>{isAr ? 'طريقة الربط المجانية' : 'Free Setup Steps'}</span>
            </button>
          </div>
        </div>

        {showGatewayGuide && (
          <div className="p-4 rounded-xl bg-white/5 border border-white/15 space-y-2 text-xs text-white/85 leading-relaxed">
            <p className="font-black text-[#FACC15]">
              {isAr
                ? 'خطوات الإرسال التلقائي مجاناً بدون رقمك الشخصي:'
                : 'How to enable automatic individual sending free:'}
            </p>
            <ol className="list-decimal list-inside space-y-1 font-medium">
              <li>
                {isAr
                  ? 'استخدم تطبيق مجاني زي TextBee SMS Gateway على خط/موبايل الكنيسة الاحتياطي، أو بوابة مجانية على Google Apps Script / n8n.'
                  : 'Install a free gateway like TextBee SMS on a spare church Android phone, or set up a free Google Apps Script / n8n webhook.'}
              </li>
              <li>
                {isAr
                  ? 'ضيف الرابط في إعدادات الأسرار (Secrets) في المشروع باسم FREE_BROADCAST_WEBHOOK_URL (ولو في مفتاح تحقق ضيفه في FREE_BROADCAST_SECRET) — كل الأسرار بتفضل على السيرفر بس ومش بتتكتب في الصفحة.'
                  : 'Add FREE_BROADCAST_WEBHOOK_URL (and optional FREE_BROADCAST_SECRET) in project Secrets so credentials remain strictly server-side.'}
              </li>
              <li>
                {isAr
                  ? 'السيرفر بيبعت بيانات كل شخص لوحده للرابط ده بالصيغة: bookingId, fullName, phone, area, ticketUrl, message.'
                  : 'The server posts each person payload individually: bookingId, fullName, phone, area, ticketUrl, message.'}
              </li>
            </ol>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="text-xs font-bold text-white/75">
            {isBulkDispatching
              ? isAr
                ? `جاري الإرسال الفردي: ${bulkProgress.done} من ${bulkProgress.total}`
                : `Dispatching: ${bulkProgress.done}/${bulkProgress.total}`
              : isAr
              ? `متبقي ${unsentFilteredList.length} من أصل ${filteredList.length} شخص لسه متبعتش ليهم`
              : `${unsentFilteredList.length} unsent of ${filteredList.length}`}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isBulkDispatching ? (
              <button
                type="button"
                onClick={() => {
                  cancelBulkRef.current = true;
                }}
                className="btn-brutal px-4 py-2 rounded-xl bg-red-600 text-white border-2 border-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Square className="w-3.5 h-3.5" />
                <span>{isAr ? 'إيقاف الإرسال' : 'Stop Dispatch'}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={!webhookConfigured || unsentFilteredList.length === 0}
                onClick={() => void handleBulkAutoDispatch()}
                className="btn-brutal px-4 py-2.5 rounded-xl bg-[#FACC15] text-[#111113] border-2 border-[#FACC15] text-xs font-black inline-flex items-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Send className="w-4 h-4" />
                <span>
                  {isAr
                    ? `ابعت لكل شخص بياناته آلياً (${unsentFilteredList.length})`
                    : `Auto-Send Each Person (${unsentFilteredList.length})`}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* SECTION 2: Per-Person Private Template + Individual Zero-Number Queue & Search List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Personal Ticket Message Studio */}
        <div className="lg:col-span-5 bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b-2 border-[#111113]/10 pb-2.5">
            <h3 className="text-sm sm:text-base font-black text-[#111113] flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#CA8A04]" />
              <span>{isAr ? 'رسالة كل شخص الخاصة' : 'Individual Ticket Message'}</span>
            </h3>
            <span className="text-[11px] font-mono font-black tabular-nums text-[#111113]/65">
              {uniquePhones.length} {isAr ? 'رقم' : 'nums'}
            </span>
          </div>

          <p className="text-[11px] font-bold text-[#111113]/65 leading-relaxed">
            {isAr
              ? 'كل شخص بتتجهزله رسالة باسمه وكوده ومعاها رابط تذكرته المباشر (?ticket=الكود) عشان يفتح بطاقته بالـ QR على طول.'
              : 'Every registrant receives their own name, 4-digit code, and direct ?ticket=CODE link.'}
          </p>

          <div className="flex flex-wrap gap-1.5">
            {[
              '{الاسم}',
              '{الاسم_كامل}',
              '{الكود}',
              '{رابط_التذكرة}',
              '{الموعد}',
              '{المكان}',
              '{المنطقة}',
              '{وقت_الحجز}',
            ].map((token) => (
              <button
                key={token}
                type="button"
                onClick={() => setPersonalTemplate((t) => `${t} ${token}`)}
                className="px-2 py-1 rounded-lg bg-[#EFECE6] hover:bg-[#FACC15] border border-[#111113] text-[11px] font-mono font-black cursor-pointer transition-colors"
              >
                + {token}
              </button>
            ))}
          </div>

          <textarea
            rows={6}
            value={personalTemplate}
            onChange={(e) => setPersonalTemplate(e.target.value)}
            className="w-full p-3 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]/30 focus:border-[#111113] focus:bg-white focus:outline-none text-xs sm:text-sm font-bold text-[#111113]"
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={uniquePhones.length === 0}
              onClick={() => void handleCopyPhones('\n')}
              className="btn-brutal flex-1 py-2 px-3 rounded-xl bg-[#FACC15] text-[#111113] border-2 border-[#111113] shadow-brutal-sm text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 whitespace-nowrap"
            >
              {copiedPhones ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{isAr ? 'نسخ كل الأرقام' : 'Copy All Phones'}</span>
            </button>
            <button
              type="button"
              disabled={uniquePhones.length === 0}
              onClick={() => void handleCopyPhones(', ')}
              className="btn-brutal py-2 px-3 rounded-xl bg-white hover:bg-[#EFECE6] text-[#111113] border-2 border-[#111113] shadow-brutal-sm text-xs font-black cursor-pointer disabled:opacity-45 whitespace-nowrap"
            >
              {isAr ? 'بفاصلة' : 'Comma'}
            </button>
          </div>
        </div>

        {/* Right: Individual Zero-Number Queue + Searchable Per-Person Rows */}
        <div className="lg:col-span-7 bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-4">
          {/* Individual Zero-Personal-Number Stepper Card */}
          <div className="p-4 rounded-2xl bg-[#EFECE6] border-2 border-[#111113] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Share2 className="w-4 h-4 text-[#CA8A04]" />
                <h3 className="text-xs sm:text-sm font-black text-[#111113]">
                  {isAr
                    ? 'إرسال لكل شخص لوحده (بطاقة QR + رابط خاص)'
                    : 'One-by-One Individual Ticket Dispatcher'}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono font-black tabular-nums text-[#111113]/75">
                  {queueSentCount} / {filteredList.length} {isAr ? 'اتبعت' : 'sent'}
                </span>
                {sentIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSentIds([]);
                      setQueueIndex(0);
                      setDispatchErrors({});
                    }}
                    className="p-1 rounded-lg bg-white border border-[#111113] text-[#111113] hover:bg-[#FACC15] cursor-pointer"
                    title={isAr ? 'تصفير العداد' : 'Reset'}
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            {currentQueueBooking ? (
              <div className="p-3.5 rounded-xl bg-white border-2 border-[#111113] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs sm:text-sm font-black text-[#111113] truncate">
                      <span className="font-mono text-[#CA8A04] me-1.5">
                        ({queueIndex + 1}/{filteredList.length}) #{currentQueueBooking.bookingId}
                      </span>
                      {currentQueueBooking.attendee.fullName}
                    </p>
                    <p className="text-[11px] font-mono text-[#111113]/65" dir="ltr">
                      {currentQueueBooking.attendee.phone} · {formatBookedAtDisplay(currentQueueBooking.bookedAt, isAr)}
                    </p>
                  </div>
                  <a
                    href={buildTicketUrl(currentQueueBooking.bookingId)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] font-mono font-black text-[#111113] bg-[#F8F7F4] hover:bg-[#FACC15] border border-[#111113] px-2.5 py-1 rounded-lg inline-flex items-center gap-1"
                    dir="ltr"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>/?ticket={currentQueueBooking.bookingId}</span>
                  </a>
                </div>

                {/* Live Personalized Preview */}
                <pre className="p-2.5 rounded-lg bg-[#F8F7F4] border border-[#111113]/15 text-[11px] font-sans font-bold text-[#111113]/85 whitespace-pre-wrap leading-relaxed max-h-28 overflow-y-auto">
                  {buildPersonalizedMessage(currentQueueBooking)}
                </pre>

                <div className="flex flex-wrap items-center gap-2">
                  {webhookConfigured && (
                    <button
                      type="button"
                      disabled={dispatchingCode === currentQueueBooking.bookingId}
                      onClick={async () => {
                        const ok = await dispatchSingleViaWebhook(currentQueueBooking);
                        if (ok) {
                          setQueueIndex((i) => (i + 1 < filteredList.length ? i + 1 : 0));
                          onShowBanner(
                            'success',
                            isAr ? `اتبعت آلياً لـ ${currentQueueBooking.attendee.fullName}` : 'Sent via gateway'
                          );
                        } else {
                          onShowBanner('error', isAr ? 'فشل الإرسال الآلي للشخص ده' : 'Auto dispatch failed');
                        }
                      }}
                      className="btn-brutal px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white border-2 border-[#111113] shadow-brutal-sm text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {dispatchingCode === currentQueueBooking.bookingId ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Webhook className="w-3.5 h-3.5" />
                      )}
                      <span>{isAr ? 'إرسال آلي والتالي' : 'Auto Send & Next'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleShareIndividual(currentQueueBooking, true)}
                    className="btn-brutal px-3 py-1.5 rounded-xl bg-[#FACC15] text-[#111113] border-2 border-[#111113] shadow-brutal-sm text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>{isAr ? 'مشاركة بياناته والتالي' : 'Share Individual & Next'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={downloadingPngCode === currentQueueBooking.bookingId}
                    onClick={() => void handleDownloadIndividualPng(currentQueueBooking)}
                    className="px-3 py-1.5 rounded-xl bg-[#111113] text-[#FACC15] border-2 border-[#111113] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {downloadingPngCode === currentQueueBooking.bookingId ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ImageIcon className="w-3.5 h-3.5" />
                    )}
                    <span>{isAr ? 'تذكرته PNG' : 'Ticket PNG'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setQueueIndex((i) => (i + 1 < filteredList.length ? i + 1 : 0))}
                    className="px-2.5 py-1.5 rounded-xl bg-[#F8F7F4] hover:bg-[#EFECE6] border-2 border-[#111113] text-xs font-black inline-flex items-center gap-1 cursor-pointer"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                    <span>{isAr ? 'تخطي' : 'Skip'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-xs font-bold text-[#111113]/60 text-center py-2">
                {isAr ? 'مفيش حد في الطابور بالفلتر الحالي' : 'Queue is empty'}
              </p>
            )}
          </div>

          {/* Searchable Per-Person List Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#111113]/10 pb-2.5">
            <div className="flex items-center gap-3">
              <h3 className="text-sm sm:text-base font-black text-[#111113]">
                {isAr ? `كل المسجلين (${displayedList.length})` : `All Registrants (${displayedList.length})`}
              </h3>
              <button
                type="button"
                onClick={() => setShowPersonalWaFallback((v) => !v)}
                className="text-[11px] font-bold text-[#111113]/60 hover:text-[#111113] underline cursor-pointer inline-flex items-center gap-0.5"
              >
                <span>{showPersonalWaFallback ? (isAr ? 'إخفاء واتساب الجهاز' : 'Hide Device WhatsApp') : isAr ? 'إظهار واتساب الجهاز (اختياري)' : 'Show Device WhatsApp'}</span>
                <ChevronDown className={`w-3 h-3 transition-transform ${showPersonalWaFallback ? 'rotate-180' : ''}`} />
              </button>
            </div>
            <input
              type="text"
              value={listSearch}
              onChange={(e) => setListSearch(e.target.value)}
              placeholder={isAr ? 'بحث بالاسم أو الكود...' : 'Filter name/code...'}
              className="px-3 py-1.5 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]/25 focus:border-[#111113] focus:outline-none text-xs font-bold text-[#111113] w-48"
            />
          </div>

          {displayedList.length === 0 ? (
            <p className="text-xs font-bold text-[#111113]/50 py-10 text-center">
              {isAr ? 'مفيش حد مطابق للفلتر ده دلوقتي' : 'No matching attendees'}
            </p>
          ) : (
            <div className="max-h-[380px] overflow-y-auto divide-y divide-[#111113]/10 pe-1">
              {displayedList.map((b) => {
                const msg = buildPersonalizedMessage(b);
                const ticketUrl = buildTicketUrl(b.bookingId);
                const waUrl = `https://wa.me/${normalizeEgyptWaPhone(b.attendee.phone)}?text=${encodeURIComponent(msg)}`;
                const isSent = sentIds.includes(b.bookingId);
                const rowErr = dispatchErrors[b.bookingId];
                return (
                  <div key={b.bookingId} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs font-black text-[#111113] truncate flex items-center gap-1.5">
                        <span className="font-mono text-[#CA8A04]">#{b.bookingId}</span>
                        <span>{b.attendee.fullName}</span>
                        {isSent && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                      </p>
                      <p className="text-[11px] font-mono text-[#111113]/60" dir="ltr">
                        {b.attendee.phone} · {b.attendee.area} · {formatBookedAtDisplay(b.bookedAt, isAr)}
                      </p>
                      {rowErr && <p className="text-[10px] font-bold text-red-600">{rowErr}</p>}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {webhookConfigured && (
                        <button
                          type="button"
                          disabled={dispatchingCode === b.bookingId || isBulkDispatching}
                          onClick={() => void dispatchSingleViaWebhook(b)}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white border border-[#111113] text-[11px] font-black flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          {dispatchingCode === b.bookingId ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Webhook className="w-3 h-3" />
                          )}
                          <span>{isAr ? 'إرسال آلي' : 'Auto'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => void handleShareIndividual(b, false)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#FACC15] hover:bg-[#eab308] text-[#111113] border border-[#111113] text-[11px] font-black flex items-center gap-1 cursor-pointer"
                      >
                        <Share2 className="w-3 h-3" />
                        <span>{isAr ? 'مشاركة له' : 'Share'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={downloadingPngCode === b.bookingId}
                        onClick={() => void handleDownloadIndividualPng(b)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#111113] text-[#FACC15] border border-[#111113] text-[11px] font-black flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        title={isAr ? 'تحميل صورة التذكرة بالـ QR' : 'Download QR Ticket PNG'}
                      >
                        <Download className="w-3 h-3" />
                        <span>PNG</span>
                      </button>

                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(ticketUrl);
                          setCopiedLinkCode(b.bookingId);
                          window.setTimeout(() => setCopiedLinkCode(null), 1500);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#F8F7F4] hover:bg-[#EFECE6] border border-[#111113] text-[11px] font-black flex items-center gap-1 cursor-pointer"
                      >
                        {copiedLinkCode === b.bookingId ? (
                          <Check className="w-3 h-3 text-emerald-700" />
                        ) : (
                          <Link2 className="w-3 h-3" />
                        )}
                        <span>{isAr ? 'الرابط' : 'Link'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(msg);
                          setCopiedPersonCode(b.bookingId);
                          window.setTimeout(() => setCopiedPersonCode(null), 1500);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#F8F7F4] hover:bg-[#EFECE6] border border-[#111113] text-[11px] font-black flex items-center gap-1 cursor-pointer"
                      >
                        {copiedPersonCode === b.bookingId ? (
                          <Check className="w-3 h-3 text-emerald-700" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{isAr ? 'نسخ' : 'Copy'}</span>
                      </button>

                      {showPersonalWaFallback && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() =>
                            setSentIds((prev) => (prev.includes(b.bookingId) ? prev : [...prev, b.bookingId]))
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-700 text-[11px] font-black flex items-center gap-1 whitespace-nowrap"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>{isAr ? 'واتساب جهازك' : 'Your WA'}</span>
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* SECTION 3: Organizer Full Roster Share (for team/leaders without revealing personal number) */}
      <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#111113]/10 pb-3">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-[#CA8A04]" />
            <div>
              <h3 className="text-sm sm:text-base font-black text-[#111113]">
                {isAr ? 'مشاركة كشف المسجلين كله للخدام والإدارة مجاناً' : 'Share Full Organizers Roster (Free)'}
              </h3>
              <p className="text-[11px] font-semibold text-[#111113]/60">
                {isAr
                  ? 'لو عايز تبعت كل بيانات اللي حجزوا لباقي الخدام كملف أو رسالة منظمة بدون أي رسوم'
                  : 'Bundle every registrant into one organized file or roster message for fellow organizers'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIncludePhones((v) => !v)}
              className={`px-2.5 py-1 rounded-lg border border-[#111113] text-[11px] font-black cursor-pointer ${
                includePhones ? 'bg-[#FACC15] text-[#111113]' : 'bg-[#F8F7F4] text-[#111113]/60'
              }`}
            >
              {isAr ? 'الموبايل' : 'Phone'}
            </button>
            <button
              type="button"
              onClick={() => setIncludeArea((v) => !v)}
              className={`px-2.5 py-1 rounded-lg border border-[#111113] text-[11px] font-black cursor-pointer ${
                includeArea ? 'bg-[#FACC15] text-[#111113]' : 'bg-[#F8F7F4] text-[#111113]/60'
              }`}
            >
              {isAr ? 'المنطقة' : 'Area'}
            </button>
            <button
              type="button"
              onClick={() => setIncludeBookedTime((v) => !v)}
              className={`px-2.5 py-1 rounded-lg border border-[#111113] text-[11px] font-black cursor-pointer ${
                includeBookedTime ? 'bg-[#FACC15] text-[#111113]' : 'bg-[#F8F7F4] text-[#111113]/60'
              }`}
            >
              {isAr ? 'وقت الحجز' : 'Booked Time'}
            </button>
          </div>
        </div>

        <textarea
          readOnly
          rows={5}
          value={
            filteredList.length === 0
              ? isAr
                ? 'مفيش مسجلين ظاهرين بالفلتر الحالي.'
                : 'No matching registrants.'
              : fullRosterText
          }
          className="w-full p-3.5 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]/25 text-xs font-bold text-[#111113] leading-relaxed"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <button
            type="button"
            disabled={filteredList.length === 0}
            onClick={() => void handleCopyFullRoster()}
            className="btn-brutal py-2.5 px-3.5 rounded-xl bg-[#FACC15] text-[#111113] border-2 border-[#111113] shadow-brutal-sm text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
          >
            {copiedFullList ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copiedFullList ? (isAr ? 'اتنسخ الكل!' : 'Copied!') : isAr ? 'نسخ كل البيانات' : 'Copy Full List'}</span>
          </button>

          <button
            type="button"
            disabled={filteredList.length === 0}
            onClick={() => void handleFreeDeviceShareRoster()}
            className="btn-brutal py-2.5 px-3.5 rounded-xl bg-[#111113] text-[#FACC15] border-2 border-[#111113] shadow-brutal-sm text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
          >
            <Share2 className="w-4 h-4" />
            <span>{isAr ? 'مشاركة الكشف (ملف / نص)' : 'Device Share (File/Text)'}</span>
          </button>

          <a
            href={filteredList.length > 0 ? `mailto:?subject=${mailtoSubject}&body=${mailtoBody}` : undefined}
            aria-disabled={filteredList.length === 0}
            className={`btn-brutal py-2.5 px-3.5 rounded-xl bg-white hover:bg-[#EFECE6] text-[#111113] border-2 border-[#111113] shadow-brutal-sm text-xs font-black flex items-center justify-center gap-1.5 ${
              filteredList.length === 0 ? 'pointer-events-none opacity-45' : ''
            }`}
          >
            <Mail className="w-4 h-4 text-blue-700" />
            <span>{isAr ? 'إرسال بالإيميل مجاناً' : 'Send via Email'}</span>
          </a>

          <a
            href={
              telegramChunks[0]
                ? `https://t.me/share/url?url=${encodeURIComponent(originBase)}&text=${encodeURIComponent(
                    telegramChunks[0]
                  )}`
                : undefined
            }
            target="_blank"
            rel="noopener noreferrer"
            aria-disabled={filteredList.length === 0}
            className={`btn-brutal py-2.5 px-3.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white border-2 border-[#111113] shadow-brutal-sm text-xs font-black flex items-center justify-center gap-1.5 ${
              filteredList.length === 0 ? 'pointer-events-none opacity-45' : ''
            }`}
          >
            <Send className="w-4 h-4" />
            <span>{isAr ? 'إرسال عبر تيليجرام' : 'Send via Telegram'}</span>
          </a>
        </div>
      </div>
    </div>
  );
};
