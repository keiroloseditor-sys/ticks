import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import { Booking, EventItem, Language } from '../types';
import { SiteConfig } from '../types/siteConfig';
import { DEFAULT_SITE_CONFIG } from '../data/defaultSiteConfig';

function formatAreaLabel(area: string | undefined): string {
  return (area || '').trim() || '—';
}

export function getBookedTimestampMs(b: Booking): number {
  const ms = b.bookedAt ? new Date(b.bookedAt).getTime() : 0;
  return Number.isFinite(ms) ? ms : 0;
}

export function sortBookingsByLatest(bookings: Booking[]): Booking[] {
  return [...bookings].sort((a, b) => getBookedTimestampMs(b) - getBookedTimestampMs(a));
}

export function formatBookedAtDisplay(iso: string | undefined, isAr: boolean): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  try {
    return d.toLocaleString(isAr ? 'ar-EG' : 'en-US', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return d.toISOString().slice(0, 16).replace('T', ' ');
  }
}

function formatBookedAtParts(
  iso: string | undefined,
  isAr: boolean
): { dateStr: string; timeStr: string } {
  if (!iso) return { dateStr: '—', timeStr: '' };
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { dateStr: '—', timeStr: '' };
  try {
    return {
      dateStr: d.toLocaleDateString(isAr ? 'ar-EG' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }),
      timeStr: d.toLocaleTimeString(isAr ? 'ar-EG' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
  } catch {
    const s = d.toISOString();
    return { dateStr: s.slice(0, 10), timeStr: s.slice(11, 16) };
  }
}

function formatDateTime(iso: string | undefined, isAr: boolean): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  try {
    return d.toLocaleString(isAr ? 'ar-EG' : 'en-US', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return d.toISOString().slice(0, 16).replace('T', ' ');
  }
}

function getDateStamp(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function genderText(b: Booking, isAr: boolean): string {
  if (b.attendee.gender === 'female') {
    return isAr ? 'بنت' : 'Female';
  }
  if (b.attendee.isDeacon) {
    return isAr ? 'ولد · شماس' : 'Male · Deacon';
  }
  return isAr ? 'ولد' : 'Male';
}

function typeText(b: Booking, isAr: boolean): string {
  return b.attendee.statusType === 'graduate'
    ? isAr
      ? 'خريج'
      : 'Graduate'
    : isAr
    ? 'طالب جامعي'
    : 'Student';
}

function bookingStatusText(b: Booking, isAr: boolean): string {
  return b.status === 'cancelled'
    ? isAr
      ? 'ملغي'
      : 'Cancelled'
    : isAr
    ? 'مؤكد'
    : 'Confirmed';
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function exportBookingsToExcel(
  bookings: Booking[],
  event: EventItem,
  lang: Language,
  siteConfig: SiteConfig = DEFAULT_SITE_CONFIG
): void {
  const isAr = lang === 'ar';
  const devName = isAr
    ? siteConfig.site.developerCreditNameAr || 'كيرلس صفوت'
    : siteConfig.site.developerCreditNameEn || 'Kirollos Safwat';
  const copyrightText = isAr
    ? siteConfig.site.copyrightTextAr
    : siteConfig.site.copyrightTextEn;
  const eventTitle = isAr ? event.title : event.titleEn;

  const exportedAt = new Date().toLocaleString(isAr ? 'ar-EG' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const sortedBookings = sortBookingsByLatest(bookings);

  const headers = isAr
    ? [
        '#',
        'الكود',
        'الاسم بالكامل',
        'حجز إمتى',
        'رقم الموبايل',
        'موبايل احتياطي',
        'النوع',
        'شماس',
        'السن',
        'المنطقة',
        'العنوان بالتفصيل',
        'الصفة',
        'حالة الحجز',
      ]
    : [
        '#',
        'Code',
        'Full Name',
        'Booked At',
        'Phone',
        'Secondary Phone',
        'Gender',
        'Deacon',
        'Age',
        'Area',
        'Address',
        'Type',
        'Status',
      ];

  const dataRows = sortedBookings.map((b, index) => [
    index + 1,
    b.bookingId,
    b.attendee.fullName || '—',
    formatDateTime(b.bookedAt, isAr),
    b.attendee.phone || '—',
    b.attendee.secondaryPhone || '—',
    b.attendee.gender === 'female'
      ? isAr
        ? 'بنت'
        : 'Female'
      : isAr
      ? 'ولد'
      : 'Male',
    b.attendee.gender === 'male' && b.attendee.isDeacon
      ? isAr
        ? 'شماس'
        : 'Yes'
      : isAr
      ? 'لا'
      : 'No',
    b.attendee.age || '—',
    formatAreaLabel(b.attendee.area),
    b.attendee.address || '—',
    typeText(b, isAr),
    bookingStatusText(b, isAr),
  ]);

  const titleRow = [
    isAr
      ? `قائمة كل المسجلين — ${eventTitle} · عدد المسجلين: ${bookings.length}`
      : `All Registrations List — ${eventTitle} · Total Registered: ${bookings.length}`,
  ];
  const metaRow = [
    isAr
      ? `تاريخ التصدير: ${exportedAt} · ${siteConfig.site.churchNameAr}`
      : `Exported: ${exportedAt} · ${siteConfig.site.churchNameEn}`,
  ];
  const footerRow = [
    isAr
      ? `✦ تصميم وتطوير ${devName} ✦   ·   ${copyrightText}`
      : `✦ Design & Dev by ${devName} ✦   ·   ${copyrightText}`,
  ];

  const aoa: Array<Array<string | number>> = [
    titleRow,
    metaRow,
    [],
    headers,
    ...dataRows,
    [],
    footerRow,
  ];

  const worksheet = XLSX.utils.aoa_to_sheet(aoa);
  const lastCol = headers.length - 1;
  const footerRowIdx = aoa.length - 1;

  worksheet['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: lastCol } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: lastCol } },
    { s: { r: footerRowIdx, c: 0 }, e: { r: footerRowIdx, c: lastCol } },
  ];

  worksheet['!cols'] = [
    { wch: 6 },
    { wch: 10 },
    { wch: 30 },
    { wch: 24 },
    { wch: 16 },
    { wch: 16 },
    { wch: 10 },
    { wch: 10 },
    { wch: 8 },
    { wch: 22 },
    { wch: 34 },
    { wch: 15 },
    { wch: 12 },
  ];

  worksheet['!rows'] = [
    { hpt: 28 },
    { hpt: 20 },
    { hpt: 10 },
    { hpt: 24 },
  ];
  worksheet['!rows'][footerRowIdx] = { hpt: 26 };

  const workbook = XLSX.utils.book_new();
  workbook.Workbook = {
    Views: [{ RTL: isAr }],
  };

  const sheetTitle = isAr ? 'قائمة المسجلين' : 'Registrations';
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetTitle);

  const excelBuffer = XLSX.write(workbook, {
    bookType: 'xlsx',
    type: 'array',
  }) as ArrayBuffer;

  const blob = new Blob([excelBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

  const prefix = event.id ? `${event.id}-registrations` : 'registrations';
  triggerBlobDownload(blob, `${prefix}-${getDateStamp()}.xlsx`);
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const clean = (text || '—').trim() || '—';
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) {
        lines.push(current);
        current = word;
      } else {
        let cut = word;
        while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) {
          cut = cut.slice(0, -1);
        }
        lines.push(cut.length < word.length ? `${cut}…` : cut);
        current = '';
      }
      if (lines.length >= maxLines) break;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  if (lines.length > maxLines) {
    lines.length = maxLines;
  }

  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    let last = lines[maxLines - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1);
    }
    lines[maxLines - 1] = `${last}…`;
  }

  return lines.length > 0 ? lines : ['—'];
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  color: string
): void {
  const innerR = outerR * 0.28;
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  ctx.lineTo(cx + innerR, cy - innerR);
  ctx.lineTo(cx + outerR, cy);
  ctx.lineTo(cx + innerR, cy + innerR);
  ctx.lineTo(cx, cy + outerR);
  ctx.lineTo(cx - innerR, cy + innerR);
  ctx.lineTo(cx - outerR, cy);
  ctx.lineTo(cx - innerR, cy - innerR);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

interface PdfColumn {
  key: string;
  label: string;
  width: number;
  align: 'center' | 'start';
}

interface PreparedRow {
  index: number;
  booking: Booking;
  nameLines: string[];
  areaLine: string;
  addressLines: string[];
  bookedDateStr: string;
  bookedTimeStr: string;
  rowHeight: number;
}

const FONT_STACK =
  '-apple-system, BlinkMacSystemFont, "SF Arabic", "Geeza Pro", "Segoe UI", Tahoma, Arial, sans-serif';

export async function exportBookingsToPdf(
  bookings: Booking[],
  event: EventItem,
  lang: Language,
  isFiltered: boolean,
  siteConfig: SiteConfig = DEFAULT_SITE_CONFIG
): Promise<void> {
  const isAr = lang === 'ar';
  const devName = isAr
    ? siteConfig.site.developerCreditNameAr || 'كيرلس صفوت'
    : siteConfig.site.developerCreditNameEn || 'Kirollos Safwat';

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with available system fonts
    }
  }

  // A4 at 150 DPI
  const PAGE_W = 1240;
  const PAGE_H = 1754;
  const MARGIN_X = 56;
  const MARGIN_TOP = 54;
  const FOOTER_H = 74;
  const MARGIN_BOTTOM = FOOTER_H + 22;
  const CONTENT_W = PAGE_W - MARGIN_X * 2; // 1128px

  const sortedBookings = sortBookingsByLatest(bookings);

  const columns: PdfColumn[] = [
    { key: 'idx', label: '#', width: 44, align: 'center' },
    { key: 'code', label: isAr ? 'الكود' : 'Code', width: 78, align: 'center' },
    { key: 'name', label: isAr ? 'الاسم بالكامل' : 'Full Name', width: 242, align: 'start' },
    { key: 'bookedAt', label: isAr ? 'حجز إمتى' : 'Booked At', width: 150, align: 'center' },
    { key: 'phone', label: isAr ? 'الموبايل' : 'Phone', width: 134, align: 'center' },
    { key: 'gender', label: isAr ? 'النوع' : 'Gender', width: 100, align: 'center' },
    { key: 'age', label: isAr ? 'السن' : 'Age', width: 50, align: 'center' },
    { key: 'location', label: isAr ? 'المنطقة والعنوان' : 'Area & Address', width: 230, align: 'start' },
    { key: 'type', label: isAr ? 'الصفة' : 'Type', width: 100, align: 'center' },
  ];

  const measureCanvas = document.createElement('canvas');
  measureCanvas.width = 10;
  measureCanvas.height = 10;
  const mCtx = measureCanvas.getContext('2d');
  if (!mCtx) {
    throw new Error('Could not create canvas context for PDF export');
  }

  const preparedRows: PreparedRow[] = sortedBookings.map((b, idx) => {
    mCtx.font = `700 18px ${FONT_STACK}`;
    const nameLines = wrapTextLines(mCtx, b.attendee.fullName || '—', 216, 2);

    mCtx.font = `600 15px ${FONT_STACK}`;
    const areaLine = formatAreaLabel(b.attendee.area);
    const addressLines = wrapTextLines(mCtx, b.attendee.address || '—', 204, 2);

    const { dateStr: bookedDateStr, timeStr: bookedTimeStr } = formatBookedAtParts(b.bookedAt, isAr);

    const contentLines = Math.max(nameLines.length, 1 + addressLines.length, bookedTimeStr ? 2 : 1);
    const rowHeight = Math.max(60, 22 + contentLines * 22);

    return {
      index: idx + 1,
      booking: b,
      nameLines,
      areaLine,
      addressLines,
      bookedDateStr,
      bookedTimeStr,
      rowHeight,
    };
  });

  const FIRST_PAGE_TABLE_TOP = MARGIN_TOP + 158;
  const NEXT_PAGE_TABLE_TOP = MARGIN_TOP + 76;
  const TABLE_HEADER_H = 46;
  const MAX_Y = PAGE_H - MARGIN_BOTTOM;

  const pages: PreparedRow[][] = [];
  let currentPage: PreparedRow[] = [];
  let currentY = FIRST_PAGE_TABLE_TOP + TABLE_HEADER_H;

  for (const row of preparedRows) {
    if (currentPage.length > 0 && currentY + row.rowHeight > MAX_Y) {
      pages.push(currentPage);
      currentPage = [];
      currentY = NEXT_PAGE_TABLE_TOP + TABLE_HEADER_H;
    }
    currentPage.push(row);
    currentY += row.rowHeight;
  }
  if (currentPage.length > 0 || pages.length === 0) {
    pages.push(currentPage);
  }

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const exportedAtLabel = new Date().toLocaleString(isAr ? 'ar-EG' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const totalPages = pages.length;

  pages.forEach((pageRows, pageIndex) => {
    const canvas = document.createElement('canvas');
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // White page surface
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);

    // Top Header Banner
    if (pageIndex === 0) {
      ctx.fillStyle = '#111113';
      ctx.fillRect(MARGIN_X + 6, MARGIN_TOP + 6, CONTENT_W, 134);

      ctx.fillStyle = '#EFECE6';
      ctx.fillRect(MARGIN_X, MARGIN_TOP, CONTENT_W, 134);
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#111113';
      ctx.strokeRect(MARGIN_X, MARGIN_TOP, CONTENT_W, 134);

      ctx.fillStyle = '#FACC15';
      ctx.fillRect(MARGIN_X + 2, MARGIN_TOP + 2, CONTENT_W - 4, 14);

      ctx.direction = isAr ? 'rtl' : 'ltr';
      ctx.textBaseline = 'middle';

      const textAnchorX = isAr ? PAGE_W - MARGIN_X - 28 : MARGIN_X + 28;
      const oppositeAnchorX = isAr ? MARGIN_X + 28 : PAGE_W - MARGIN_X - 28;

      ctx.textAlign = isAr ? 'right' : 'left';
      ctx.fillStyle = '#111113';
      ctx.font = `900 32px ${FONT_STACK}`;
      ctx.fillText(
        isAr ? 'قائمة كل المسجلين في الحفلة' : 'All Event Registrations List',
        textAnchorX,
        MARGIN_TOP + 54
      );

      ctx.fillStyle = '#3F3F46';
      ctx.font = `700 18px ${FONT_STACK}`;
      const eventHeading = isAr ? event.title : event.titleEn;
      ctx.fillText(eventHeading, textAnchorX, MARGIN_TOP + 96);

      const countBadgeW = 220;
      const countBadgeH = 74;
      const countBadgeX = isAr ? oppositeAnchorX : oppositeAnchorX - countBadgeW;
      const countBadgeY = MARGIN_TOP + 38;

      ctx.fillStyle = '#FACC15';
      ctx.fillRect(countBadgeX, countBadgeY, countBadgeW, countBadgeH);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#111113';
      ctx.strokeRect(countBadgeX, countBadgeY, countBadgeW, countBadgeH);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#111113';
      ctx.font = `700 14px ${FONT_STACK}`;
      ctx.fillText(
        isFiltered
          ? isAr
            ? 'نتائج البحث المحددة'
            : 'Filtered Results'
          : isAr
          ? 'عدد المسجلين'
          : 'Total Registered',
        countBadgeX + countBadgeW / 2,
        countBadgeY + 23
      );
      ctx.font = `900 28px ${FONT_STACK}`;
      ctx.fillText(String(bookings.length), countBadgeX + countBadgeW / 2, countBadgeY + 53);
    } else {
      ctx.direction = isAr ? 'rtl' : 'ltr';
      ctx.textBaseline = 'middle';
      ctx.textAlign = isAr ? 'right' : 'left';
      ctx.fillStyle = '#111113';
      ctx.font = `900 22px ${FONT_STACK}`;
      ctx.fillText(
        isAr ? 'تابع قائمة المسجلين' : 'Registrations List (Continued)',
        isAr ? PAGE_W - MARGIN_X : MARGIN_X,
        MARGIN_TOP + 28
      );

      ctx.textAlign = isAr ? 'left' : 'right';
      ctx.fillStyle = '#52525B';
      ctx.font = `700 15px ${FONT_STACK}`;
      ctx.fillText(
        isAr ? event.title : event.titleEn,
        isAr ? MARGIN_X : PAGE_W - MARGIN_X,
        MARGIN_TOP + 28
      );

      ctx.beginPath();
      ctx.moveTo(MARGIN_X, MARGIN_TOP + 54);
      ctx.lineTo(PAGE_W - MARGIN_X, MARGIN_TOP + 54);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#111113';
      ctx.stroke();
    }

    // Draw Table Header
    const tableTop = pageIndex === 0 ? FIRST_PAGE_TABLE_TOP : NEXT_PAGE_TABLE_TOP;
    ctx.fillStyle = '#111113';
    ctx.fillRect(MARGIN_X, tableTop, CONTENT_W, TABLE_HEADER_H);

    const orderedCols = isAr ? [...columns].reverse() : columns;
    const colOffsets: Array<{ col: PdfColumn; x: number }> = [];
    let cursorX = MARGIN_X;
    for (const col of orderedCols) {
      colOffsets.push({ col, x: cursorX });
      cursorX += col.width;
    }

    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FACC15';
    ctx.font = `800 16px ${FONT_STACK}`;
    ctx.direction = isAr ? 'rtl' : 'ltr';

    for (const { col, x } of colOffsets) {
      if (col.align === 'center') {
        ctx.textAlign = 'center';
        ctx.fillText(col.label, x + col.width / 2, tableTop + TABLE_HEADER_H / 2);
      } else {
        ctx.textAlign = isAr ? 'right' : 'left';
        const padX = isAr ? x + col.width - 14 : x + 14;
        ctx.fillText(col.label, padX, tableTop + TABLE_HEADER_H / 2);
      }
    }

    // Draw Table Rows
    let rowY = tableTop + TABLE_HEADER_H;
    pageRows.forEach((row, rIdx) => {
      const { booking: b, rowHeight } = row;
      ctx.fillStyle = rIdx % 2 === 0 ? '#FFFFFF' : '#F8F7F4';
      ctx.fillRect(MARGIN_X, rowY, CONTENT_W, rowHeight);

      ctx.beginPath();
      ctx.moveTo(MARGIN_X, rowY + rowHeight);
      ctx.lineTo(MARGIN_X + CONTENT_W, rowY + rowHeight);
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#D4D4D8';
      ctx.stroke();

      for (const { col, x } of colOffsets) {
        const centerY = rowY + rowHeight / 2;

        if (col.key === 'idx') {
          ctx.direction = 'ltr';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#71717A';
          ctx.font = `700 15px ${FONT_STACK}`;
          ctx.fillText(String(row.index), x + col.width / 2, centerY);
        } else if (col.key === 'code') {
          const pillW = 64;
          const pillH = 30;
          const pillX = x + (col.width - pillW) / 2;
          const pillY = centerY - pillH / 2;

          ctx.fillStyle = '#FACC15';
          ctx.fillRect(pillX, pillY, pillW, pillH);
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = '#111113';
          ctx.strokeRect(pillX, pillY, pillW, pillH);

          ctx.direction = 'ltr';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#111113';
          ctx.font = `900 16px ${FONT_STACK}`;
          ctx.fillText(b.bookingId, x + col.width / 2, centerY + 1);
        } else if (col.key === 'name') {
          ctx.direction = isAr ? 'rtl' : 'ltr';
          ctx.textAlign = isAr ? 'right' : 'left';
          ctx.fillStyle = '#111113';
          ctx.font = `800 17px ${FONT_STACK}`;
          const padX = isAr ? x + col.width - 14 : x + 14;
          const startY =
            row.nameLines.length === 1 ? centerY : rowY + (rowHeight - 22) / 2;
          row.nameLines.forEach((line, lIdx) => {
            ctx.fillText(line, padX, startY + lIdx * 22);
          });
        } else if (col.key === 'bookedAt') {
          ctx.direction = isAr ? 'rtl' : 'ltr';
          ctx.textAlign = 'center';
          if (row.bookedTimeStr) {
            const topY = rowY + rowHeight / 2 - 10;
            ctx.fillStyle = '#111113';
            ctx.font = `800 14px ${FONT_STACK}`;
            ctx.fillText(row.bookedDateStr, x + col.width / 2, topY);
            ctx.fillStyle = '#71717A';
            ctx.font = `700 13px ${FONT_STACK}`;
            ctx.fillText(row.bookedTimeStr, x + col.width / 2, topY + 20);
          } else {
            ctx.fillStyle = '#71717A';
            ctx.font = `700 14px ${FONT_STACK}`;
            ctx.fillText(row.bookedDateStr, x + col.width / 2, centerY);
          }
        } else if (col.key === 'phone') {
          ctx.direction = 'ltr';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#111113';
          ctx.font = `700 16px ${FONT_STACK}`;
          ctx.fillText(b.attendee.phone || '—', x + col.width / 2, centerY);
        } else if (col.key === 'gender') {
          ctx.direction = isAr ? 'rtl' : 'ltr';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#111113';
          ctx.font = `700 15px ${FONT_STACK}`;
          ctx.fillText(genderText(b, isAr), x + col.width / 2, centerY);
        } else if (col.key === 'age') {
          ctx.direction = 'ltr';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#111113';
          ctx.font = `700 16px ${FONT_STACK}`;
          ctx.fillText(b.attendee.age || '—', x + col.width / 2, centerY);
        } else if (col.key === 'location') {
          ctx.direction = isAr ? 'rtl' : 'ltr';
          ctx.textAlign = isAr ? 'right' : 'left';
          const padX = isAr ? x + col.width - 14 : x + 14;
          const totalLines = 1 + row.addressLines.length;
          const topTextY = rowY + (rowHeight - (totalLines - 1) * 20) / 2;

          ctx.fillStyle = '#111113';
          ctx.font = `800 15px ${FONT_STACK}`;
          ctx.fillText(row.areaLine, padX, topTextY);

          ctx.fillStyle = '#52525B';
          ctx.font = `600 14px ${FONT_STACK}`;
          row.addressLines.forEach((line, lIdx) => {
            ctx.fillText(line, padX, topTextY + (lIdx + 1) * 20);
          });
        } else if (col.key === 'type') {
          ctx.direction = isAr ? 'rtl' : 'ltr';
          ctx.textAlign = 'center';
          ctx.fillStyle = b.status === 'cancelled' ? '#B91C1C' : '#111113';
          ctx.font = `700 15px ${FONT_STACK}`;
          const label =
            b.status === 'cancelled'
              ? `${typeText(b, isAr)} (${isAr ? 'ملغي' : 'Cancelled'})`
              : typeText(b, isAr);
          ctx.fillText(label, x + col.width / 2, centerY);
        }
      }

      rowY += rowHeight;
    });

    // Outer table border
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#111113';
    ctx.strokeRect(MARGIN_X, tableTop, CONTENT_W, rowY - tableTop);

    // Subtle vertical column dividers
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(17, 17, 19, 0.12)';
    for (let i = 1; i < colOffsets.length; i++) {
      const divX = colOffsets[i].x;
      ctx.beginPath();
      ctx.moveTo(divX, tableTop + TABLE_HEADER_H);
      ctx.lineTo(divX, rowY);
      ctx.stroke();
    }

    // ============ MATCHING BOOKING-SITE FOOTER ON EVERY PDF PAGE ============
    const footerTopY = PAGE_H - FOOTER_H;
    const footerCenterY = footerTopY + FOOTER_H / 2 + 1;

    // Warm cream background #EFECE6 with crisp 2.5px #111113 top border (matching Footer.tsx)
    ctx.fillStyle = '#EFECE6';
    ctx.fillRect(0, footerTopY, PAGE_W, FOOTER_H);
    ctx.beginPath();
    ctx.moveTo(0, footerTopY);
    ctx.lineTo(PAGE_W, footerTopY);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#111113';
    ctx.stroke();

    ctx.textBaseline = 'middle';

    // Page number + export date on start side
    ctx.direction = isAr ? 'rtl' : 'ltr';
    ctx.textAlign = isAr ? 'right' : 'left';
    ctx.fillStyle = 'rgba(17, 17, 19, 0.8)';
    ctx.font = `700 15px ${FONT_STACK}`;
    const pageMetaText = isAr
      ? `صفحة ${pageIndex + 1} من ${totalPages}  ·  ${exportedAtLabel}`
      : `Page ${pageIndex + 1} of ${totalPages}  ·  ${exportedAtLabel}`;
    ctx.fillText(
      pageMetaText,
      isAr ? PAGE_W - MARGIN_X : MARGIN_X,
      footerCenterY
    );

    // Signature Credit Lockup on opposite side: ★ تصميم وتطوير كيرلس صفوت ★ with yellow marker underline
    const prefixLabel = isAr ? 'تصميم وتطوير ' : 'Design & Dev by ';
    ctx.font = `700 16px ${FONT_STACK}`;
    const prefixWidth = ctx.measureText(prefixLabel).width;
    ctx.font = `900 17px ${FONT_STACK}`;
    const nameWidth = ctx.measureText(devName).width;

    const starRadius = 7.5;
    const starGap = 12;

    if (isAr) {
      // Positioned cleanly near the left margin (MARGIN_X)
      // Visual order from left to right in footer: [Left Star] [gap] [devName] [prefixLabel] [gap] [Right Star]
      const leftStarX = MARGIN_X + starRadius;
      const nameLeftEdge = leftStarX + starRadius + starGap;
      const prefixLeftEdge = nameLeftEdge + nameWidth + 4;
      const rightStarX = prefixLeftEdge + prefixWidth + starGap + starRadius;

      // Yellow highlighter underline bar beneath the developer name (identical to Footer.tsx)
      ctx.fillStyle = '#FBE165';
      ctx.fillRect(nameLeftEdge - 4, footerCenterY + 3, nameWidth + 8, 8);

      // Stars
      drawFourPointStar(ctx, leftStarX, footerCenterY, starRadius, '#CA8A04');
      drawFourPointStar(ctx, rightStarX, footerCenterY, starRadius, '#CA8A04');

      // Developer name (extra-bold ink)
      ctx.direction = 'rtl';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#111113';
      ctx.font = `900 17px ${FONT_STACK}`;
      ctx.fillText(devName, nameLeftEdge, footerCenterY);

      // Prefix text ("تصميم وتطوير ")
      ctx.fillStyle = 'rgba(17, 17, 19, 0.9)';
      ctx.font = `700 16px ${FONT_STACK}`;
      ctx.fillText(prefixLabel, prefixLeftEdge, footerCenterY);
    } else {
      // LTR right side near PAGE_W - MARGIN_X
      const rightStarX = PAGE_W - MARGIN_X - starRadius;
      const nameRightEdge = rightStarX - starRadius - starGap;
      const nameLeftEdge = nameRightEdge - nameWidth;
      const prefixRightEdge = nameLeftEdge - 4;
      const leftStarX = prefixRightEdge - prefixWidth - starGap - starRadius;

      ctx.fillStyle = '#FBE165';
      ctx.fillRect(nameLeftEdge - 4, footerCenterY + 3, nameWidth + 8, 8);

      drawFourPointStar(ctx, leftStarX, footerCenterY, starRadius, '#CA8A04');
      drawFourPointStar(ctx, rightStarX, footerCenterY, starRadius, '#CA8A04');

      ctx.direction = 'ltr';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#111113';
      ctx.font = `900 17px ${FONT_STACK}`;
      ctx.fillText(devName, nameRightEdge, footerCenterY);

      ctx.fillStyle = 'rgba(17, 17, 19, 0.9)';
      ctx.font = `700 16px ${FONT_STACK}`;
      ctx.fillText(prefixLabel, prefixRightEdge, footerCenterY);
    }

    if (pageIndex > 0) {
      pdf.addPage('a4', 'portrait');
    }
    const imgData = canvas.toDataURL('image/jpeg', 0.94);
    pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
  });

  const prefix = event.id ? `${event.id}-registrations` : 'registrations';
  pdf.save(`${prefix}-${getDateStamp()}.pdf`);
}
