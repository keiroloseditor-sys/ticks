import React, { useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileJson,
  FileSpreadsheet,
  MessageSquare,
  Printer,
  Users,
} from 'lucide-react';
import { Booking, Language } from '../../types';
import { SiteConfig } from '../../types/siteConfig';
import { downloadStandaloneWebsiteHtml } from '../../utils/exportStandaloneHtml';

interface DevExportsTabProps {
  bookings: Booking[];
  draft: SiteConfig;
  lang: Language;
  onShowBanner: (type: 'success' | 'warning' | 'error', text: string) => void;
}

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

  const [waTemplate, setWaTemplate] = useState<string>(
    'أهلاً يا {الاسم} ✝\nفكّرك بمعاد حفلة العيد يوم {الموعد} في {المكان}.\nكود التذكرة بتاعك: #{الكود}\nمستنيينك تفرحنا!'
  );
  const [copiedPhones, setCopiedPhones] = useState(false);
  const [copiedWaCode, setCopiedWaCode] = useState<string | null>(null);

  const areaOptions = useMemo(() => {
    const set = new Set<string>();
    draft.form.areas.forEach((a) => set.add(a.value));
    bookings.forEach((b) => {
      if (b.attendee.area) set.add(b.attendee.area);
    });
    return Array.from(set);
  }, [draft.form.areas, bookings]);

  const filteredList = useMemo(() => {
    return bookings.filter((b) => {
      if (exportAudience === 'confirmed' && b.status !== 'confirmed') return false;
      if (exportAudience === 'checked-in' && (!b.checkedIn || b.status !== 'confirmed')) return false;
      if (exportAudience === 'pending' && (b.checkedIn || b.status !== 'confirmed')) return false;
      if (exportAudience === 'males' && (b.status !== 'confirmed' || b.attendee.gender !== 'male')) return false;
      if (exportAudience === 'females' && (b.status !== 'confirmed' || b.attendee.gender !== 'female')) return false;
      if (exportAudience === 'deacons' && (b.status !== 'confirmed' || b.attendee.gender !== 'male' || !b.attendee.isDeacon)) return false;
      if (exportArea !== 'all' && b.attendee.area !== exportArea) return false;
      return true;
    });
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

  const buildPersonalizedMessage = (b: Booking) => {
    const firstName = b.attendee.fullName.trim().split(/\s+/)[0] || b.attendee.fullName;
    return waTemplate
      .replace(/\{الاسم\}/g, firstName)
      .replace(/\{الاسم_كامل\}/g, b.attendee.fullName)
      .replace(/\{الكود\}/g, b.bookingId)
      .replace(/\{الموعد\}/g, `${draft.site.eventDateAr} - ${draft.site.eventTimeAr}`)
      .replace(/\{المكان\}/g, draft.site.venueShortAr);
  };

  const handleDownloadFilteredCSV = () => {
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
      'الحضور',
      'تاريخ التسجيل',
    ];
    const rows = filteredList.map((b) => [
      b.bookingId,
      b.attendee.fullName,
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
      b.bookedAt,
    ]);
    const csvContent =
      '\uFEFF' +
      [headers.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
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

  return (
    <div key="exports-tools" className="anim-step-in space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-black text-[#111113]">
          {isAr ? 'أدوات التصدير والواتساب والطباعة' : 'Exports, Print & WhatsApp Tools'}
        </h2>
        <p className="text-xs sm:text-sm font-semibold text-[#111113]/65 mt-0.5">
          {isAr
            ? 'فلتر الفئة اللي عايزها ونزّل كشوفات حضور أو انسخ أرقامهم وابعتلهم على الواتساب بسهولة'
            : 'Filter attendees to download Excel, printable sheets, or send WhatsApp reminders'}
        </p>
      </div>

      {/* Filter Audience Bar */}
      <div className="bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#CA8A04]" />
            <h3 className="text-sm sm:text-base font-black text-[#111113]">
              {isAr ? 'اختار الناس اللي عايز تشتغل عليهم' : 'Select Target Group'}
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
              {isAr ? 'جدول منظم فيه خانة صح للتحضير' : 'Clean sheet with check-in column'}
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

      {/* WhatsApp & Phones Studio */}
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

        {/* Direct Send List */}
        <div className="lg:col-span-7 bg-white border-2 border-[#111113] rounded-2xl shadow-brutal p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 border-b-2 border-[#111113]/10 pb-2.5">
            <h3 className="text-sm sm:text-base font-black text-[#111113]">
              {isAr ? 'ابعت رسالة سريعة لأي حد في القائمة' : 'Quick Message List'}
            </h3>
            <span className="text-[11px] font-bold text-[#111113]/60">
              {isAr ? 'أول 30 اسم ظاهرين' : 'Showing top 30'}
            </span>
          </div>

          {filteredList.length === 0 ? (
            <p className="text-xs font-bold text-[#111113]/50 py-10 text-center">
              {isAr ? 'مفيش حد مطابق للفلتر ده دلوقتي' : 'No matching attendees'}
            </p>
          ) : (
            <div className="max-h-[340px] overflow-y-auto divide-y divide-[#111113]/10 pe-1">
              {filteredList.slice(0, 30).map((b) => {
                const msg = buildPersonalizedMessage(b);
                const waUrl = `https://wa.me/${normalizeEgyptWaPhone(b.attendee.phone)}?text=${encodeURIComponent(msg)}`;
                return (
                  <div key={b.bookingId} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-black text-[#111113] truncate">
                        <span className="font-mono text-[#CA8A04] me-1.5">#{b.bookingId}</span>
                        {b.attendee.fullName}
                      </p>
                      <p className="text-[11px] font-mono text-[#111113]/60" dir="ltr">
                        {b.attendee.phone} · {b.attendee.area}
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
