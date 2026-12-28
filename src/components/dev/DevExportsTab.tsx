import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Code2,
  Copy,
  ExternalLink,
  FileJson,
  FileSpreadsheet,
  Mail,
  MessageSquare,
  Printer,
  RotateCcw,
  Send,
  Share2,
  SkipForward,
  Users,
} from 'lucide-react';
import { Booking, Language } from '../../types';
import { SiteConfig } from '../../types/siteConfig';
import { downloadStandaloneWebsiteHtml } from '../../utils/exportStandaloneHtml';
import { formatBookedAtDisplay, sortBookingsByLatest } from '../../utils/exportBookings';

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

  // Free Data Broadcast / Share Options
  const [includePhones, setIncludePhones] = useState(true);
  const [includeArea, setIncludeArea] = useState(true);
  const [includeBookedTime, setIncludeBookedTime] = useState(true);
  const [copiedFullList, setCopiedFullList] = useState(false);

  // WhatsApp Message Template & Free Sequential Queue
  const [waTemplate, setWaTemplate] = useState<string>(
    'أهلاً يا {الاسم} ✝\nفكّرك بمعاد حفلة العيد يوم {الموعد} في {المكان}.\nكود التذكرة بتاعك: #{الكود}\nمستنيينك تفرحنا!'
  );
  const [copiedPhones, setCopiedPhones] = useState(false);
  const [copiedWaCode, setCopiedWaCode] = useState<string | null>(null);
  const [listSearch, setListSearch] = useState('');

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

  // Formatted complete text roster of everyone who booked (for 100% free sharing)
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

  // Split long lists automatically into WhatsApp-safe messages (< 3200 chars each)
  const whatsappChunks = useMemo(() => {
    if (filteredList.length === 0) return [];
    return splitTextIntoChunks(rosterLines, rosterShareHeader, 3200);
  }, [filteredList.length, rosterLines, rosterShareHeader]);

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

  const buildPersonalizedMessage = (b: Booking) => {
    const firstName = b.attendee.fullName.trim().split(/\s+/)[0] || b.attendee.fullName;
    return waTemplate
      .replace(/\{الاسم\}/g, firstName)
      .replace(/\{الاسم_كامل\}/g, b.attendee.fullName)
      .replace(/\{الكود\}/g, b.bookingId)
      .replace(/\{الموعد\}/g, `${draft.site.eventDateAr} - ${draft.site.eventTimeAr}`)
      .replace(/\{المكان\}/g, draft.site.venueShortAr);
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
      isAr ? `نزل ملف Excel فيه ${filteredList.length} اسم` : `Exported ${filteredList.length} rows`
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

  const handleFreeDeviceShare = async () => {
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

  const markQueueSentAndAdvance = (bookingId: string) => {
    setSentIds((prev) => (prev.includes(bookingId) ? prev : [...prev, bookingId]));
    setQueueIndex((i) => (i + 1 < filteredList.length ? i + 1 : 0));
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
          {isAr ? 'أدوات الإرسال المجاني والتصدير والطباعة' : 'Free Data Share, Exports & WhatsApp Tools'}
        </h2>
        <p className="text-xs sm:text-sm font-semibold text-[#111113]/65 mt-0.5">
          {isAr
            ? 'ابعت بيانات كل اللي حجز مجاناً بالكامل من غير أي اشتراكات أو رسوم — بالنسخ أو واتساب أو تيليجرام أو الإيميل أو ملف Excel'
            : 'Send full registration data completely free via WhatsApp, Telegram, Email, device Share, or Excel'}
        </p>
      </div>

      {/* Filter Audience Bar */}
      <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#CA8A04]" />
            <h3 className="text-sm sm:text-base font-black text-[#111113]">
              {isAr ? 'اختار الناس اللي عايز تبعت بياناتهم' : 'Select Target Group'}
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

        {/* Action Export Buttons Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <button
            type="button"
            onClick={handleDownloadFilteredCSV}
            disabled={filteredList.length === 0}
            className="btn-brutal p-3.5 rounded-2xl bg-[#FACC15] text-[#111113] border-2 border-[#111113] shadow-brutal-sm text-start space-y-1 cursor-pointer disabled:opacity-45"
          >
            <div className="flex items-center gap-2 font-black text-xs">
              <FileSpreadsheet className="w-4 h-4" />
              <span>{isAr ? 'تنزيل شيت Excel' : 'Download Excel CSV'}</span>
            </div>
            <p className="text-[11px] font-bold text-[#111113]/75">
              {isAr ? 'بيفتح عربي مظبوط في Excel' : 'UTF-8 CSV ready for Excel'}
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

      {/* FREE FULL DATA BROADCAST / SHARE CENTER */}
      <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#111113]/10 pb-3">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-[#CA8A04]" />
            <div>
              <h3 className="text-sm sm:text-base font-black text-[#111113]">
                {isAr ? 'إرسال بيانات كل اللي حجز مجاناً بضغطة واحدة' : 'Send Full Registration Data Free'}
              </h3>
              <p className="text-[11px] font-semibold text-[#111113]/60">
                {isAr
                  ? 'بيجمع كل المسجلين في رسالة واحدة منظمة أو ملف للمشاركة على واتساب أو تيليجرام أو الإيميل بدون أي تكلفة'
                  : 'Bundles every registrant into a clean message or file to share via WhatsApp, Telegram, or Email'}
              </p>
            </div>
          </div>

          {/* Toggle which details appear in shared message */}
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

        {/* Live Text Preview of Full Roster */}
        <textarea
          readOnly
          rows={6}
          value={
            filteredList.length === 0
              ? isAr
                ? 'مفيش مسجلين ظاهرين بالفلتر الحالي.'
                : 'No matching registrants.'
              : fullRosterText
          }
          className="w-full p-3.5 rounded-xl bg-[#F8F7F4] border-2 border-[#111113]/25 text-xs font-bold text-[#111113] leading-relaxed"
        />

        {/* Free Send Action Buttons */}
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
            onClick={() => void handleFreeDeviceShare()}
            className="btn-brutal py-2.5 px-3.5 rounded-xl bg-[#111113] text-[#FACC15] border-2 border-[#111113] shadow-brutal-sm text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
          >
            <Share2 className="w-4 h-4" />
            <span>{isAr ? 'مشاركة شاملة (ملف / نص)' : 'Device Share (File/Text)'}</span>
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
                ? `https://t.me/share/url?url=${encodeURIComponent(window.location.origin)}&text=${encodeURIComponent(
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

        {/* WhatsApp Multi-Part Links (Auto-chunked so 100% of names send cleanly without WhatsApp cutoff) */}
        {whatsappChunks.length > 0 && (
          <div className="p-3.5 rounded-xl bg-[#EFECE6] border-2 border-[#111113] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-black text-[#111113]">
                {whatsappChunks.length === 1
                  ? isAr
                    ? 'إرسال الكشف كله على واتساب مباشرة (مجاناً):'
                    : 'Send full list directly on WhatsApp (Free):'
                  : isAr
                  ? `الكشف كبير، اتقسّم تلقائياً لـ ${whatsappChunks.length} رسائل عشان يبعت كل الأسماء كاملة على واتساب:`
                  : `Auto-split into ${whatsappChunks.length} WhatsApp parts so nothing gets truncated:`}
              </span>
              <span className="text-[11px] font-mono font-bold text-[#111113]/65 tabular-nums">
                {filteredList.length} {isAr ? 'اسم' : 'names'}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {whatsappChunks.map((chunk, idx) => (
                <a
                  key={idx}
                  href={`https://wa.me/?text=${encodeURIComponent(chunk)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-brutal px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white border-2 border-[#111113] shadow-brutal-sm text-xs font-black inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>
                    {whatsappChunks.length === 1
                      ? isAr
                        ? 'إرسال الكشف على واتساب'
                        : 'Send Full List on WhatsApp'
                      : isAr
                      ? `بعت الجزء ${idx + 1} من ${whatsappChunks.length} على واتساب`
                      : `WhatsApp Part ${idx + 1}/${whatsappChunks.length}`}
                  </span>
                </a>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* WhatsApp & Phones Studio + Unlimited Free Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b-2 border-[#111113]/10 pb-2.5">
            <h3 className="text-sm sm:text-base font-black text-[#111113] flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-emerald-700" />
              <span>{isAr ? 'رسالة التذكير والواتساب' : 'WhatsApp Reminder Template'}</span>
            </h3>
            <span className="text-[11px] font-mono font-black tabular-nums text-[#111113]/65">
              {uniquePhones.length} {isAr ? 'رقم' : 'nums'}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {['{الاسم}', '{الاسم_كامل}', '{الكود}', '{الموعد}', '{المكان}'].map((token) => (
              <button
                key={token}
                type="button"
                onClick={() => setWaTemplate((t) => `${t} ${token}`)}
                className="px-2.5 py-1 rounded-lg bg-[#EFECE6] hover:bg-[#FACC15] border border-[#111113] text-[11px] font-mono font-black cursor-pointer transition-colors"
              >
                + {token}
              </button>
            ))}
          </div>

          <textarea
            rows={5}
            value={waTemplate}
            onChange={(e) => setWaTemplate(e.target.value)}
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
              <span>{isAr ? 'نسخ كل الأرقام (سطر سطر)' : 'Copy All Phones'}</span>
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

        {/* Unlimited Free Sequential Queue + Full Searchable List */}
        <div className="lg:col-span-7 bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-4">
          {/* Sequential Free Broadcast Queue Card */}
          <div className="p-4 rounded-2xl bg-[#EFECE6] border-2 border-[#111113] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Send className="w-4 h-4 text-emerald-700" />
                <h3 className="text-xs sm:text-sm font-black text-[#111113]">
                  {isAr ? 'طابور الإرسال المجاني واحد بواحد' : 'Free Sequential Sender Queue'}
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
              <div className="p-3 rounded-xl bg-white border-2 border-[#111113] flex flex-wrap items-center justify-between gap-3">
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

                <div className="flex items-center gap-1.5 shrink-0">
                  <a
                    href={`https://wa.me/${normalizeEgyptWaPhone(currentQueueBooking.attendee.phone)}?text=${encodeURIComponent(
                      buildPersonalizedMessage(currentQueueBooking)
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => markQueueSentAndAdvance(currentQueueBooking.bookingId)}
                    className="btn-brutal px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white border-2 border-[#111113] shadow-brutal-sm text-xs font-black inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{isAr ? 'ابعتله والتالي' : 'Send & Next'}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setQueueIndex((i) => (i + 1 < filteredList.length ? i + 1 : 0))}
                    className="px-2.5 py-1.5 rounded-xl bg-[#F8F7F4] hover:bg-[#FACC15] border-2 border-[#111113] text-xs font-black inline-flex items-center gap-1 cursor-pointer"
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

          {/* Searchable Full List */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#111113]/10 pb-2.5">
            <h3 className="text-sm sm:text-base font-black text-[#111113]">
              {isAr ? `كل المسجلين (${displayedList.length})` : `All Registrants (${displayedList.length})`}
            </h3>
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
            <div className="max-h-[340px] overflow-y-auto divide-y divide-[#111113]/10 pe-1">
              {displayedList.map((b) => {
                const msg = buildPersonalizedMessage(b);
                const waUrl = `https://wa.me/${normalizeEgyptWaPhone(b.attendee.phone)}?text=${encodeURIComponent(msg)}`;
                const isSent = sentIds.includes(b.bookingId);
                return (
                  <div key={b.bookingId} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-black text-[#111113] truncate flex items-center gap-1.5">
                        <span className="font-mono text-[#CA8A04]">#{b.bookingId}</span>
                        <span>{b.attendee.fullName}</span>
                        {isSent && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                      </p>
                      <p className="text-[11px] font-mono text-[#111113]/60" dir="ltr">
                        {b.attendee.phone} · {b.attendee.area} · {formatBookedAtDisplay(b.bookedAt, isAr)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(msg);
                          setCopiedWaCode(b.bookingId);
                          window.setTimeout(() => setCopiedWaCode(null), 1500);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#F8F7F4] hover:bg-[#EFECE6] border border-[#111113] text-[11px] font-black flex items-center gap-1 cursor-pointer"
                      >
                        {copiedWaCode === b.bookingId ? <Check className="w-3 h-3 text-emerald-700" /> : <Copy className="w-3 h-3" />}
                        <span>{isAr ? 'نسخ الرسالة' : 'Copy'}</span>
                      </button>
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          setSentIds((prev) => (prev.includes(b.bookingId) ? prev : [...prev, b.bookingId]))
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white border border-[#111113] text-[11px] font-black flex items-center gap-1 whitespace-nowrap"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>{isAr ? 'واتساب' : 'WhatsApp'}</span>
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
