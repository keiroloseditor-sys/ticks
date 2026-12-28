import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Laptop,
  MessageSquare,
  QrCode,
  Search,
  Smartphone,
  X,
} from 'lucide-react';
import { Booking, Language } from '../../types';
import { SiteConfig, SiteThemePreset } from '../../types/siteConfig';
import { RealQRCode, buildBookingQRPayload, downloadTicketCardPng } from '../RealQRCode';

export interface CommandItem {
  id: string;
  labelAr: string;
  labelEn: string;
  hintAr: string;
  hintEn: string;
  onRun: () => void;
}

interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  commands: CommandItem[];
  bookings: Booking[];
  onInspectBooking: (booking: Booking) => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  isOpen,
  onClose,
  lang,
  commands,
  bookings,
  onInspectBooking,
}) => {
  const isAr = lang === 'ar';
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (isOpen) setQuery('');
  }, [isOpen]);

  const matchedCommands = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (c) =>
        c.labelAr.toLowerCase().includes(q) ||
        c.labelEn.toLowerCase().includes(q) ||
        c.hintAr.toLowerCase().includes(q)
    );
  }, [commands, query]);

  const matchedBookings = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    return bookings
      .filter(
        (b) =>
          b.bookingId.includes(q) ||
          b.attendee.fullName.toLowerCase().includes(q) ||
          b.attendee.phone.includes(q)
      )
      .slice(0, 6);
  }, [bookings, query]);

  if (!isOpen) return null;

  return (
    <div
      className="anim-backdrop-in fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start justify-center p-4 pt-16 sm:pt-24"
      onClick={onClose}
    >
      <div
        className="anim-modal-in w-full max-w-xl bg-white border-2 border-[#111113] rounded-3xl shadow-brutal-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        dir={isAr ? 'rtl' : 'ltr'}
      >
        <div className="p-3.5 border-b-2 border-[#111113] bg-[#EFECE6] flex items-center gap-2.5">
          <Search className="w-4 h-4 text-[#111113] shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isAr
                ? 'دوّر على أي قسم، أداة، أو اسم / كود مسجل...'
                : 'Jump to section, tool, or search bookings...'
            }
            className="flex-1 bg-transparent text-xs sm:text-sm font-black text-[#111113] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-3 space-y-4">
          {matchedBookings.length > 0 && (
            <div className="space-y-1.5">
              <p className="px-2 text-[11px] font-black text-[#111113]/55">
                {isAr ? 'حجوزات مطابقة' : 'Matching Bookings'}
              </p>
              {matchedBookings.map((b) => (
                <button
                  key={b.bookingId}
                  type="button"
                  onClick={() => {
                    onInspectBooking(b);
                    onClose();
                  }}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#F8F7F4] hover:bg-[#FACC15] border border-[#111113]/20 flex items-center justify-between gap-2 text-start cursor-pointer transition-colors"
                >
                  <div className="min-w-0">
                    <span className="font-mono text-xs font-black me-2">#{b.bookingId}</span>
                    <span className="text-xs font-black text-[#111113]">{b.attendee.fullName}</span>
                  </div>
                  <span className="text-[11px] font-mono text-[#111113]/65 shrink-0" dir="ltr">
                    {b.attendee.phone}
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="space-y-1.5">
            <p className="px-2 text-[11px] font-black text-[#111113]/55">
              {isAr ? 'الأقسام والأدوات' : 'Sections & Quick Actions'}
            </p>
            {matchedCommands.length === 0 ? (
              <p className="text-xs font-bold text-[#111113]/50 py-6 text-center">
                {isAr ? 'مفيش نتايج للبحث ده' : 'No matching commands'}
              </p>
            ) : (
              matchedCommands.map((cmd) => (
                <button
                  key={cmd.id}
                  type="button"
                  onClick={() => {
                    cmd.onRun();
                    onClose();
                  }}
                  className="w-full px-3 py-2.5 rounded-xl hover:bg-[#FACC15]/35 border border-transparent hover:border-[#111113] flex items-center justify-between gap-2 text-start cursor-pointer transition-colors"
                >
                  <span className="text-xs font-black text-[#111113]">
                    {isAr ? cmd.labelAr : cmd.labelEn}
                  </span>
                  <span className="text-[11px] font-bold text-[#111113]/55 shrink-0">
                    {isAr ? cmd.hintAr : cmd.hintEn}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface LivePreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  draft: SiteConfig;
  initialLang: Language;
}

const PREVIEW_THEME_COLORS: Record<SiteThemePreset, { bg: string; accent: string; btnText: string }> = {
  default: { bg: '#F8F7F4', accent: '#FACC15', btnText: '#111113' },
  royal: { bg: '#F3F6FA', accent: '#2563EB', btnText: '#FFFFFF' },
  emerald: { bg: '#F2FAF6', accent: '#10B981', btnText: '#062E22' },
  crimson: { bg: '#FDF5F5', accent: '#E11D48', btnText: '#FFFFFF' },
  midnight: { bg: '#F4F4F5', accent: '#18181B', btnText: '#FACC15' },
};

export const LivePreviewModal: React.FC<LivePreviewModalProps> = ({
  isOpen,
  onClose,
  draft,
  initialLang,
}) => {
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [previewLang, setPreviewLang] = useState<Language>(initialLang);

  if (!isOpen) return null;
  const pAr = previewLang === 'ar';
  const palette = PREVIEW_THEME_COLORS[draft.theme.preset] || PREVIEW_THEME_COLORS.default;

  return (
    <div
      className="anim-backdrop-in fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="anim-modal-in w-full max-w-4xl bg-white border-2 border-[#111113] rounded-3xl shadow-brutal-xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
        dir={initialLang === 'ar' ? 'rtl' : 'ltr'}
      >
        <div className="px-4 py-3 bg-[#EFECE6] border-b-2 border-[#111113] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs sm:text-sm font-black text-[#111113]">
              {initialLang === 'ar' ? 'معاينة شكل الموقع بالمسودة الحالية' : 'Live Draft Preview'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-white border-2 border-[#111113] rounded-xl">
              <button
                type="button"
                onClick={() => setViewport('desktop')}
                className={`px-2.5 py-1 rounded-lg text-xs font-black flex items-center gap-1 cursor-pointer ${
                  viewport === 'desktop' ? 'bg-[#FACC15] text-[#111113]' : 'text-[#111113]/65'
                }`}
              >
                <Laptop className="w-3.5 h-3.5" />
                <span>Desktop</span>
              </button>
              <button
                type="button"
                onClick={() => setViewport('mobile')}
                className={`px-2.5 py-1 rounded-lg text-xs font-black flex items-center gap-1 cursor-pointer ${
                  viewport === 'mobile' ? 'bg-[#FACC15] text-[#111113]' : 'text-[#111113]/65'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Mobile</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setPreviewLang((l) => (l === 'ar' ? 'en' : 'ar'))}
              className="px-3 py-1.5 rounded-xl bg-white border-2 border-[#111113] text-xs font-black cursor-pointer"
            >
              {pAr ? 'عرض EN' : 'عرض عربي'}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl bg-[#111113] text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto bg-[#111113]/10 p-4 sm:p-6 flex justify-center">
          <div
            className={`border-2 border-[#111113] rounded-2xl shadow-brutal-lg overflow-hidden transition-all ${
              viewport === 'mobile' ? 'w-[375px]' : 'w-full'
            }`}
            style={{ backgroundColor: palette.bg }}
            dir={pAr ? 'rtl' : 'ltr'}
          >
            {/* Preview Header */}
            <div className="bg-white border-b-2 border-[#111113] px-4 py-3 flex items-center justify-between gap-2">
              <span className="text-xs font-black text-[#111113] truncate">
                {pAr ? draft.site.churchNameAr : draft.site.churchNameEn}
              </span>
              <span
                className="px-3 py-1 rounded-lg border-2 border-[#111113] text-[11px] font-black shrink-0"
                style={{ backgroundColor: palette.accent, color: palette.btnText }}
              >
                {pAr ? 'احجز الآن' : 'Book Now'}
              </span>
            </div>

            {/* Maintenance or Open Preview */}
            {draft.site.isMaintenanceMode ? (
              <div className="p-10 text-center space-y-2">
                <h4 className="text-lg font-black text-[#111113]">
                  {pAr ? draft.site.maintenanceTitleAr : draft.site.maintenanceTitleEn}
                </h4>
                <p className="text-xs font-bold text-[#111113]/70">
                  {pAr ? draft.site.maintenanceMessageAr : draft.site.maintenanceMessageEn}
                </p>
              </div>
            ) : (
              <div className="p-5 sm:p-7 space-y-5">
                <div className="space-y-2">
                  <p className="text-xs font-black text-[#CA8A04]">
                    {pAr ? draft.site.statusBadgeAr : draft.site.statusBadgeEn} ·{' '}
                    {pAr ? draft.site.heroSubtitleAr : draft.site.heroSubtitleEn}
                  </p>
                  <h3 className="text-2xl sm:text-3xl font-black text-[#111113]">
                    {pAr ? draft.site.heroTitleAr : draft.site.heroTitleEn}
                  </h3>
                  <p className="text-xs sm:text-sm font-bold text-[#111113]/75">
                    {pAr
                      ? `${draft.site.welcomeTitleAr} ${draft.site.welcomeHighlightAr} — ${draft.site.welcomeDescAr}`
                      : `${draft.site.welcomeTitleEn} ${draft.site.welcomeHighlightEn} — ${draft.site.welcomeDescEn}`}
                  </p>
                </div>

                {/* Details Box */}
                <div className="bg-white border-2 border-[#111113] rounded-2xl p-4 shadow-brutal-sm grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <span className="text-[#111113]/55 font-bold block">{pAr ? 'الموعد' : 'Date'}</span>
                    <span className="font-black text-[#111113]">
                      {pAr ? draft.site.eventDateAr : draft.site.eventDateEn}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#111113]/55 font-bold block">{pAr ? 'الساعة' : 'Time'}</span>
                    <span className="font-black text-[#111113]">
                      {pAr ? draft.site.eventTimeAr : draft.site.eventTimeEn}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#111113]/55 font-bold block">{pAr ? 'المكان' : 'Venue'}</span>
                    <span className="font-black text-[#111113]">
                      {pAr ? draft.site.venueShortAr : draft.site.venueShortEn}
                    </span>
                  </div>
                </div>

                {!draft.site.isBookingOpen ? (
                  <div className="p-4 rounded-xl bg-red-50 border-2 border-[#111113] text-xs font-black text-red-900">
                    {pAr ? draft.site.bookingClosedTitleAr : draft.site.bookingClosedTitleEn} —{' '}
                    {pAr ? draft.site.bookingClosedMessageAr : draft.site.bookingClosedMessageEn}
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <span
                      className="px-4 py-2 rounded-xl border-2 border-[#111113] shadow-brutal-sm text-xs font-black"
                      style={{ backgroundColor: palette.accent, color: palette.btnText }}
                    >
                      {pAr ? 'سجّل حضورك دلوقتي' : 'Register Now'}
                    </span>
                    <span className="px-4 py-2 rounded-xl bg-white border-2 border-[#111113] text-xs font-black text-[#111113]">
                      {pAr ? draft.site.admissionValueAr : draft.site.admissionValueEn}
                    </span>
                  </div>
                )}

                {draft.site.showAttentionNotice && (
                  <div className="p-3.5 rounded-xl bg-[#EFECE6] border-2 border-[#111113] text-xs">
                    <span className="font-black block text-[#111113]">
                      {pAr ? draft.site.attentionTitleAr : draft.site.attentionTitleEn}
                    </span>
                    <span className="font-semibold text-[#111113]/75">
                      {pAr ? draft.site.attentionDescAr : draft.site.attentionDescEn}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Preview Footer */}
            <div className="bg-[#EFECE6] border-t-2 border-[#111113] px-4 py-3 flex items-center justify-between text-[11px] font-bold text-[#111113]">
              <span>{pAr ? draft.site.copyrightTextAr : draft.site.copyrightTextEn}</span>
              <span>
                {pAr
                  ? `تصميم وتطوير ${draft.site.developerCreditNameAr}`
                  : `Built by ${draft.site.developerCreditNameEn}`}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface ShareQrModalProps {
  target: { title: string; url: string } | null;
  onClose: () => void;
  lang: Language;
  onCopied: () => void;
}

export const ShareQrModal: React.FC<ShareQrModalProps> = ({
  target,
  onClose,
  lang,
  onCopied,
}) => {
  const isAr = lang === 'ar';
  if (!target) return null;

  return (
    <div
      className="anim-backdrop-in fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="anim-modal-in w-full max-w-sm bg-white border-2 border-[#111113] rounded-3xl p-6 space-y-4 shadow-brutal-xl text-center"
        onClick={(e) => e.stopPropagation()}
        dir={isAr ? 'rtl' : 'ltr'}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-black text-[#111113] flex items-center gap-2">
            <QrCode className="w-4 h-4 text-[#CA8A04]" />
            <span>{target.title}</span>
          </h3>
          <button type="button" onClick={onClose} className="p-1 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="w-52 h-52 mx-auto p-3 rounded-2xl bg-white border-2 border-[#111113] shadow-brutal-sm">
          <RealQRCode value={target.url} size={200} alt={target.title} />
        </div>

        <p dir="ltr" className="text-[11px] font-mono font-bold text-[#111113]/65 break-all">
          {target.url}
        </p>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(target.url);
              onCopied();
            }}
            className="btn-brutal flex-1 py-2.5 rounded-xl bg-[#FACC15] text-[#111113] border-2 border-[#111113] shadow-brutal-sm text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>{isAr ? 'نسخ الرابط' : 'Copy Link'}</span>
          </button>
          <a
            href={target.url}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-brutal px-4 py-2.5 rounded-xl bg-[#F8F7F4] text-[#111113] border-2 border-[#111113] shadow-brutal-sm text-xs font-black flex items-center gap-1"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>{isAr ? 'فتح' : 'Open'}</span>
          </a>
        </div>
      </div>
    </div>
  );
};

interface InspectTicketModalProps {
  booking: Booking | null;
  onClose: () => void;
  lang: Language;
}

export const InspectTicketModal: React.FC<InspectTicketModalProps> = ({
  booking,
  onClose,
  lang,
}) => {
  const isAr = lang === 'ar';
  const [downloading, setDownloading] = useState(false);

  if (!booking) return null;

  const digits = booking.attendee.phone.replace(/\D/g, '');
  const waPhone = digits.startsWith('0') && digits.length === 11 ? `2${digits}` : digits;

  return (
    <div
      className="anim-backdrop-in fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="anim-modal-in w-full max-w-md bg-white border-2 border-[#111113] rounded-3xl p-6 space-y-4 shadow-brutal-xl"
        onClick={(e) => e.stopPropagation()}
        dir={isAr ? 'rtl' : 'ltr'}
      >
        <div className="flex items-center justify-between border-b-2 border-[#111113]/10 pb-3">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-lg bg-[#FACC15] border border-[#111113] font-mono text-xs font-black">
              #{booking.bookingId}
            </span>
            <h3 className="text-base font-black text-[#111113] truncate">
              {booking.attendee.fullName}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="w-44 h-44 mx-auto p-2.5 rounded-2xl bg-white border-2 border-[#111113] shadow-brutal-sm">
          <RealQRCode value={buildBookingQRPayload(booking)} size={170} alt={booking.bookingId} />
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs bg-[#F8F7F4] border-2 border-[#111113]/20 rounded-2xl p-3.5">
          <div>
            <span className="text-[#111113]/55 font-bold block">{isAr ? 'الموبايل' : 'Phone'}</span>
            <span dir="ltr" className="font-mono font-black text-[#111113] inline-block">
              {booking.attendee.phone}
            </span>
          </div>
          <div>
            <span className="text-[#111113]/55 font-bold block">{isAr ? 'المنطقة' : 'Area'}</span>
            <span className="font-black text-[#111113]">{booking.attendee.area}</span>
          </div>
          <div>
            <span className="text-[#111113]/55 font-bold block">{isAr ? 'النوع والسن' : 'Gender / Age'}</span>
            <span className="font-black text-[#111113]">
              {booking.attendee.gender === 'female'
                ? isAr
                  ? 'بنت'
                  : 'Female'
                : booking.attendee.isDeacon
                ? isAr
                  ? 'ولد · شماس'
                  : 'Male · Deacon'
                : isAr
                ? 'ولد'
                : 'Male'}{' '}
              · {booking.attendee.age}
            </span>
          </div>
          <div>
            <span className="text-[#111113]/55 font-bold block">{isAr ? 'الحضور' : 'Check-in'}</span>
            <span className="font-black text-emerald-700 inline-flex items-center gap-1">
              {booking.checkedIn && <CheckCircle2 className="w-3.5 h-3.5" />}
              {booking.checkedIn ? (isAr ? 'حضر' : 'Checked In') : isAr ? 'لسه محضرش' : 'Pending'}
            </span>
          </div>
          {booking.attendee.address && (
            <div className="col-span-2">
              <span className="text-[#111113]/55 font-bold block">{isAr ? 'العنوان' : 'Address'}</span>
              <span className="font-bold text-[#111113]">{booking.attendee.address}</span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={downloading}
            onClick={async () => {
              setDownloading(true);
              try {
                await downloadTicketCardPng(booking);
              } finally {
                setDownloading(false);
              }
            }}
            className="btn-brutal flex-1 py-2.5 px-3 rounded-xl bg-[#FACC15] text-[#111113] border-2 border-[#111113] shadow-brutal-sm text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isAr ? 'تنزيل صورة التذكرة' : 'Download Pass PNG'}</span>
          </button>

          <a
            href={`https://wa.me/${waPhone}?text=${encodeURIComponent(
              `أهلاً يا ${booking.attendee.fullName}، كود التذكرة بتاعك لحفلة العيد هو #${booking.bookingId}`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-brutal px-4 py-2.5 rounded-xl bg-emerald-600 text-white border-2 border-[#111113] shadow-brutal-sm text-xs font-black flex items-center gap-1.5"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>{isAr ? 'واتساب' : 'WhatsApp'}</span>
          </a>
        </div>
      </div>
    </div>
  );
};
