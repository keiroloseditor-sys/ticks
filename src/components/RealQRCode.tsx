import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Booking } from '../types';

export function buildBookingQRPayload(booking: Booking): string {
  const genderLabel =
    booking.attendee.gender === 'male'
      ? booking.attendee.isDeacon
        ? 'ولد (شماس)'
        : 'ولد'
      : booking.attendee.gender === 'female'
      ? 'بنت'
      : '';

  const lines = [
    `CODE: ${booking.bookingId}`,
    `NAME: ${booking.attendee.fullName}`,
    `PHONE: ${booking.attendee.phone}`,
    genderLabel ? `TYPE: ${genderLabel}` : '',
    `EVENT: ${booking.eventTitle}`,
    `DATE: ${booking.date}`,
    `TIME: ${booking.time}`,
    `VENUE: ${booking.venue}`,
  ].filter(Boolean);

  return lines.join('\n');
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export async function downloadTicketCardPng(
  booking: Booking,
  fileName?: string
): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with fallback system font
    }
  }

  const qrPayload = buildBookingQRPayload(booking);
  const qrDataUrl = await QRCode.toDataURL(qrPayload, {
    errorCorrectionLevel: 'M',
    margin: 2,
    width: 640,
    color: {
      dark: '#111113',
      light: '#FFFFFF',
    },
  });
  const qrImg = await loadImage(qrDataUrl);

  const W = 900;
  const H = 1150;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const fontStack =
    "-apple-system, BlinkMacSystemFont, 'SF Arabic', 'Geeza Pro', 'Segoe UI', Tahoma, Arial, sans-serif";
  const monoStack =
    "ui-monospace, 'SF Mono', Menlo, Monaco, Consolas, 'Courier New', monospace";

  // Warm linen outer background matching site canvas
  ctx.fillStyle = '#EFECE6';
  ctx.fillRect(0, 0, W, H);

  // Outer card dimensions + neo-brutalist offset shadow
  const cardX = 60;
  const cardY = 56;
  const cardW = W - 120;
  const cardH = H - 124;
  const cardR = 36;

  // Brutal solid shadow
  ctx.fillStyle = '#111113';
  drawRoundedRect(ctx, cardX + 12, cardY + 12, cardW, cardH, cardR);
  ctx.fill();

  // Clip card body
  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, cardR);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.clip();

  // Top obsidian header band
  const headerH = 136;
  ctx.fillStyle = '#111113';
  ctx.fillRect(cardX, cardY, cardW, headerH);

  // Yellow cross badge on left side of header
  drawRoundedRect(ctx, cardX + 36, cardY + 34, 68, 68, 18);
  ctx.fillStyle = '#FACC15';
  ctx.fill();
  ctx.fillStyle = '#111113';
  ctx.font = `900 34px ${fontStack}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('✝', cardX + 70, cardY + 70);

  // Header title (RTL right side)
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#FACC15';
  ctx.font = `800 22px ${fontStack}`;
  ctx.fillText('تذكرة دخول إلكترونية · حفلة العيد 2027', cardX + cardW - 40, cardY + 50);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 29px ${fontStack}`;
  ctx.fillText(
    'كنيسة الملاك روفائيل بالعشرين فيصل',
    cardX + cardW - 40,
    cardY + 94
  );

  // Real scannable QR frame in center
  const qrBoxSize = 510;
  const qrBoxX = (W - qrBoxSize) / 2;
  const qrBoxY = cardY + headerH + 54;

  // QR brutal shadow
  ctx.fillStyle = '#111113';
  drawRoundedRect(ctx, qrBoxX + 8, qrBoxY + 8, qrBoxSize, qrBoxSize, 28);
  ctx.fill();

  // QR white card
  ctx.fillStyle = '#FFFFFF';
  drawRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 28);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#111113';
  ctx.stroke();

  // Draw QR image inside crisp padded frame
  const qrPad = 28;
  ctx.drawImage(
    qrImg,
    qrBoxX + qrPad,
    qrBoxY + qrPad,
    qrBoxSize - qrPad * 2,
    qrBoxSize - qrPad * 2
  );

  // Subtle scan hint line below QR
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(17, 17, 19, 0.58)';
  ctx.font = `700 21px ${fontStack}`;
  ctx.fillText('امسح الكود بكاميرا الموبايل عند الدخول', W / 2, qrBoxY + qrBoxSize + 44);

  // Perforated dashed tear divider
  const divY = qrBoxY + qrBoxSize + 86;
  ctx.save();
  ctx.setLineDash([12, 10]);
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(17, 17, 19, 0.28)';
  ctx.beginPath();
  ctx.moveTo(cardX + 36, divY);
  ctx.lineTo(cardX + cardW - 36, divY);
  ctx.stroke();
  ctx.restore();

  // Side notch circles on the tear divider
  ctx.fillStyle = '#EFECE6';
  ctx.beginPath();
  ctx.arc(cardX, divY, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#111113';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cardX + cardW, divY, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Soft footer strip background
  ctx.fillStyle = '#F8F7F4';
  ctx.fillRect(cardX, divY + 1, cardW, cardY + cardH - divY);

  // Name (highlighted with signature yellow marker stripe!) + Code Badge side-by-side
  const nameText = booking.attendee.fullName.trim();
  const codeText = booking.bookingId;

  // Measure code pill
  ctx.direction = 'ltr';
  ctx.font = `900 32px ${monoStack}`;
  const codeMetrics = ctx.measureText(codeText);
  const badgePadX = 28;
  const badgeW = Math.max(210, Math.ceil(codeMetrics.width + badgePadX * 2));
  const badgeH = 66;

  // Determine fitting font size for guest name
  let nameFontSize = 42;
  const maxInlineNameW = cardW - 88 - badgeW - 34;
  ctx.direction = 'rtl';
  ctx.font = `900 ${nameFontSize}px ${fontStack}`;
  let nameW = ctx.measureText(nameText).width;
  while (nameW > maxInlineNameW && nameFontSize > 28) {
    nameFontSize -= 2;
    ctx.font = `900 ${nameFontSize}px ${fontStack}`;
    nameW = ctx.measureText(nameText).width;
  }

  const infoRowY = divY + 90;

  if (nameW <= maxInlineNameW) {
    // Same horizontal row: Name (right, RTL start) + Code badge (left, RTL end)
    const contentRightX = cardX + cardW - 44;
    const badgeX = cardX + 44;
    const badgeY = infoRowY - badgeH / 2 + 2;

    // Small label above name
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(17, 17, 19, 0.55)';
    ctx.font = `800 18px ${fontStack}`;
    ctx.fillText('الاسم', contentRightX, infoRowY - 38);

    // Signature yellow marker stripe behind the bottom half of the name
    ctx.fillStyle = '#FBE165';
    const hlH = Math.round(nameFontSize * 0.42);
    const hlPad = 10;
    ctx.fillRect(
      contentRightX - nameW - hlPad,
      infoRowY + nameFontSize * 0.08,
      nameW + hlPad * 2,
      hlH
    );

    // Guest name text
    ctx.fillStyle = '#111113';
    ctx.font = `900 ${nameFontSize}px ${fontStack}`;
    ctx.textBaseline = 'middle';
    ctx.fillText(nameText, contentRightX, infoRowY + 4);

    // Small label above code
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(17, 17, 19, 0.55)';
    ctx.font = `800 18px ${fontStack}`;
    ctx.fillText('كود التعريف', badgeX + badgeW / 2, infoRowY - 40);

    // Code badge shadow
    ctx.fillStyle = '#111113';
    drawRoundedRect(ctx, badgeX + 4, badgeY + 4, badgeW, badgeH, 16);
    ctx.fill();

    // Code badge yellow surface
    ctx.fillStyle = '#FACC15';
    drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 16);
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#111113';
    ctx.stroke();

    // Code text
    ctx.direction = 'ltr';
    ctx.fillStyle = '#111113';
    ctx.font = `900 32px ${monoStack}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(codeText, badgeX + badgeW / 2, badgeY + badgeH / 2 + 1);
  } else {
    // Graceful stacked layout for extra-long names (zero collision)
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 34px ${fontStack}`;
    const stackedNameW = Math.min(cardW - 100, ctx.measureText(nameText).width);

    ctx.fillStyle = '#FBE165';
    ctx.fillRect((W - stackedNameW) / 2 - 12, infoRowY - 20, stackedNameW + 24, 18);

    ctx.fillStyle = '#111113';
    ctx.fillText(nameText, W / 2, infoRowY - 26, cardW - 100);

    const badgeX = (W - badgeW) / 2;
    const badgeY = infoRowY + 14;
    ctx.fillStyle = '#111113';
    drawRoundedRect(ctx, badgeX + 4, badgeY + 4, badgeW, 56, 14);
    ctx.fill();
    ctx.fillStyle = '#FACC15';
    drawRoundedRect(ctx, badgeX, badgeY, badgeW, 56, 14);
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#111113';
    ctx.stroke();

    ctx.direction = 'ltr';
    ctx.fillStyle = '#111113';
    ctx.font = `900 28px ${monoStack}`;
    ctx.fillText(codeText, W / 2, badgeY + 29);
  }

  // Event Date, Time & Venue line at the bottom
  const footY = cardY + cardH - 42;
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(17, 17, 19, 0.72)';
  ctx.font = `700 21px ${fontStack}`;
  ctx.fillText(
    'الخميس ١٤ يناير ٢٠٢٧  ·  06:30 مساءً  ·  مسرح الكنيسة',
    W / 2,
    footY
  );

  // Restore clipping and draw crisp outer card border
  ctx.restore();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, cardR);
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#111113';
  ctx.stroke();

  const outDataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = outDataUrl;
  link.download = `${fileName || `ticket-${booking.bookingId}`}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

interface RealQRCodeProps {
  value: string;
  size?: number;
  className?: string;
  alt?: string;
}

export const RealQRCode: React.FC<RealQRCodeProps> = ({
  value,
  size = 240,
  className = '',
  alt = 'Ticket QR Code',
}) => {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: size * 2,
      color: {
        dark: '#111113',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        className={`flex items-center justify-center bg-[#F8F7F4] rounded-lg ${className}`}
        style={{ width: size, height: size }}
      >
        <span className="w-6 h-6 border-2 border-[#111113] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <img
      src={dataUrl}
      alt={alt}
      width={size}
      height={size}
      className={`block w-full h-full object-contain ${className}`}
    />
  );
};
