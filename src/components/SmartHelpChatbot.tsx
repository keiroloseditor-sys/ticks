import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  KeyRound,
  Languages,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  QrCode,
  RotateCcw,
  Square,
  Ticket,
  X,
} from 'lucide-react';
import { Booking, EventItem, Language } from '../types';
import { SiteConfig } from '../types/siteConfig';
import { DEFAULT_SITE_CONFIG } from '../data/defaultSiteConfig';
import { INITIAL_EVENTS } from '../data/events';
import { AREA_OPTIONS } from '../data/areas';
import { createBookingInDb, getBookingByCode, isValidBookingCode } from '../services/bookingsDb';

// Sleek modern Chat Bot speech emblem — zero Gemini stars, zero headsets, zero robot clichés
const ChatBotLauncherMark: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
  >
    <path
      d="M21 6H13.5C10.19 6 7.5 8.69 7.5 12V13.6C8.32 13.18 9.25 12.95 10.25 12.95H18.5C21.81 12.95 24.5 15.64 24.5 18.95V20.5L27.15 22.25C27.6 22.55 28.2 22.22 28.2 21.68V12C28.2 8.69 25.31 6 21 6Z"
      fill="url(#cb-back-grad)"
      fillOpacity="0.28"
    />
    <path
      d="M10 11H19.5C22.4 11 24.75 13.35 24.75 16.25V20.25C24.75 23.15 22.4 25.5 19.5 25.5H12.2L7.55 28.65C7.02 29.01 6.3 28.63 6.3 27.99V24.72C5.36 23.77 4.8 22.47 4.8 21V16.25C4.8 13.35 7.15 11 10 11Z"
      fill="url(#cb-main-grad)"
    />
    <circle cx="10.75" cy="18.25" r="1.45" fill="white" />
    <circle cx="14.75" cy="18.25" r="1.45" fill="white" fillOpacity="0.92" />
    <circle cx="18.75" cy="18.25" r="1.45" fill="white" fillOpacity="0.82" />
    <defs>
      <linearGradient id="cb-back-grad" x1="7.5" y1="6" x2="28.2" y2="22.5" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#4285F4" />
        <stop offset="100%" stopColor="#6366F1" />
      </linearGradient>
      <linearGradient id="cb-main-grad" x1="4.8" y1="11" x2="24.75" y2="28.8" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#2563EB" />
        <stop offset="55%" stopColor="#4F46E5" />
        <stop offset="100%" stopColor="#7C3AED" />
      </linearGradient>
    </defs>
  </svg>
);

const ChatBotWhiteMark: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 28 28"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
  >
    <path
      d="M7.5 6.5H20.5C22.71 6.5 24.5 8.29 24.5 10.5V16.5C24.5 18.71 22.71 20.5 20.5 20.5H11.6L6.95 23.65C6.42 24.01 5.7 23.63 5.7 22.99V19.9C4.95 19.04 4.5 17.92 4.5 16.5V10.5C4.5 8.29 6.29 6.5 7.5 6.5Z"
      fill="white"
    />
    <circle cx="10.2" cy="13.5" r="1.25" fill="#4F46E5" />
    <circle cx="14" cy="13.5" r="1.25" fill="#4F46E5" />
    <circle cx="17.8" cy="13.5" r="1.25" fill="#4F46E5" />
  </svg>
);

const CreditStar: React.FC = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 12 12"
    className="w-2.5 h-2.5 shrink-0 text-[#CA8A04]"
    fill="currentColor"
  >
    <path d="M6 0L7.35 4.65L12 6L7.35 7.35L6 12L4.65 7.35L0 6L4.65 4.65L6 0Z" />
  </svg>
);

interface SmartHelpChatbotProps {
  lang: Language;
  event?: EventItem;
  siteConfig?: SiteConfig;
  totalBookingsCount: number;
  isBookingAllowed: boolean;
  isCapacityFull: boolean;
  savedBookingsCount: number;
  onBookNow: () => void;
  onBookingConfirmed?: (booking: Booking) => void;
  onViewTicket?: (booking: Booking) => void;
  onOpenLookup: (code?: string) => void;
  onScrollToProgram: () => void;
  onOpenMyBookings: () => void;
  onSetLang?: (lang: Language) => void;
}

interface RawToolAction {
  name: string;
  args: Record<string, unknown>;
}

interface ExecutedActionCard {
  id: string;
  kind: 'booking_created' | 'booking_lookup' | 'navigate' | 'device_comm' | 'external_url' | 'error';
  title: string;
  subtitle?: string;
  booking?: Booking;
  navTarget?: string;
  navCode?: string;
  href?: string;
  isExternal?: boolean;
  commKind?: 'phone' | 'sms' | 'whatsapp' | 'email';
  isLoading?: boolean;
}

interface ChatSource {
  url: string;
  title?: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  rawText: string;
  sources?: ChatSource[];
  actionCards?: ExecutedActionCard[];
  isStreaming?: boolean;
  isThinking?: boolean;
  isError?: boolean;
}

function sanitizeSafeWebUrl(raw: unknown): string | null {
  const str = String(raw ?? '').trim();
  if (!str) return null;
  const candidate = /^https?:\/\//i.test(str) ? str : /^[a-z0-9.-]+\.[a-z]{2,}/i.test(str) ? `https://${str}` : '';
  if (!candidate) return null;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function buildSafeCommHref(kind: string, target: string, message: string): string | null {
  const cleanedTarget = target.trim();
  const cleanPhone = cleanedTarget.replace(/[^0-9+]/g, '');
  if (kind === 'phone') {
    return `tel:${cleanPhone}`;
  }
  if (kind === 'sms') {
    const bodyParam = message ? `?body=${encodeURIComponent(message)}` : '';
    return `sms:${cleanPhone}${bodyParam}`;
  }
  if (kind === 'whatsapp') {
    const waNum = cleanPhone.startsWith('01') ? `2${cleanPhone}` : cleanPhone.replace(/^\+/, '');
    const textParam = message ? `?text=${encodeURIComponent(message)}` : '';
    return waNum ? `https://wa.me/${waNum}${textParam}` : `https://wa.me/${textParam}`;
  }
  if (kind === 'email') {
    const safeEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanedTarget) ? cleanedTarget : '';
    const bodyParam = message ? `?body=${encodeURIComponent(message)}` : '';
    return `mailto:${safeEmail}${bodyParam}`;
  }
  return null;
}

// Render inline bold (**text**) safely via React nodes (no HTML injection)
function renderInlineFormatting(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-extrabold text-[#0F172A]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

// Clean Gemini-like structured editorial formatting for paragraphs and bullet/numbered lists
const FormattedReply: React.FC<{ text: string; isStreaming?: boolean }> = ({ text, isStreaming }) => {
  const lines = text.split('\n');
  const blocks: React.ReactNode[] = [];
  let listItems: Array<{ ordered: boolean; content: string }> = [];

  const flushList = (keyPrefix: string) => {
    if (listItems.length === 0) return;
    const isOrdered = listItems[0].ordered;
    blocks.push(
      isOrdered ? (
        <ol key={`${keyPrefix}-ol`} className="space-y-1.5 my-1.5 ps-4 list-decimal marker:font-bold marker:text-[#2563EB]">
          {listItems.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInlineFormatting(item.content)}
            </li>
          ))}
        </ol>
      ) : (
        <ul key={`${keyPrefix}-ul`} className="space-y-1.5 my-1.5 ps-4 list-disc marker:text-[#4F46E5]">
          {listItems.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInlineFormatting(item.content)}
            </li>
          ))}
        </ul>
      )
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    const bulletMatch = trimmed.match(/^[-*•]\s+(.+)$/);
    const orderedMatch = trimmed.match(/^(\d+)[.)]\s+(.+)$/);

    if (bulletMatch) {
      listItems.push({ ordered: false, content: bulletMatch[1] });
    } else if (orderedMatch) {
      listItems.push({ ordered: true, content: orderedMatch[2] });
    } else {
      flushList(`b-${idx}`);
      if (!trimmed) {
        blocks.push(<div key={`sp-${idx}`} className="h-1.5" />);
      } else if (/^#{1,3}\s+/.test(trimmed)) {
        blocks.push(
          <h4 key={`h-${idx}`} className="text-[14px] font-extrabold text-[#0F172A] pt-1">
            {renderInlineFormatting(trimmed.replace(/^#{1,3}\s+/, ''))}
          </h4>
        );
      } else {
        blocks.push(
          <p key={`p-${idx}`} className="leading-relaxed">
            {renderInlineFormatting(rawLine)}
          </p>
        );
      }
    }
  });
  flushList('end');

  return (
    <div className="space-y-1.5 break-words">
      {blocks}
      {isStreaming && (
        <span className="inline-block w-1.5 h-3.5 bg-[#2563EB] align-middle ms-1 animate-pulse rounded-full" />
      )}
    </div>
  );
};

export const SmartHelpChatbot: React.FC<SmartHelpChatbotProps> = ({
  lang,
  event = INITIAL_EVENTS[0],
  siteConfig = DEFAULT_SITE_CONFIG,
  totalBookingsCount,
  isBookingAllowed,
  isCapacityFull,
  savedBookingsCount,
  onBookNow,
  onBookingConfirmed,
  onViewTicket,
  onOpenLookup,
  onScrollToProgram,
  onOpenMyBookings,
  onSetLang,
}) => {
  const isAr = lang === 'ar';
  const s = siteConfig.site;

  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [sessionId, setSessionId] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  useEffect(() => {
    if (isOpen) {
      window.setTimeout(() => inputRef.current?.focus(), 140);
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const starterPrompts = useMemo(
    () =>
      isAr
        ? [
            'احجز لي تذكرة في الحفلة',
            'افتح لي برنامج الهاتف عندي',
            'افتح لي موقع يوتيوب أو جوجل',
            'إمتى ميعاد الحفلة وفقراتها؟',
          ]
        : [
            'Book me a ticket for the event',
            'Open my phone dialer',
            'Open YouTube or Google Search',
            'When is the event & program?',
          ],
    [isAr]
  );

  const eventContextPayload = useMemo(
    () => ({
      churchName: isAr ? s.churchNameAr : s.churchNameEn,
      eventTitle: isAr ? s.heroTitleAr : s.heroTitleEn,
      eventSubtitle: isAr ? s.heroSubtitleAr : s.heroSubtitleEn,
      eventDate: isAr ? `${s.eventDateAr} ${s.eventDateNumeric}` : `${s.eventDateEn} ${s.eventDateNumeric}`,
      eventTime: isAr ? s.eventTimeAr : s.eventTimeEn,
      doorsTime: isAr ? s.doorsTimeAr : s.doorsTimeEn,
      venueShort: isAr ? s.venueShortAr : s.venueShortEn,
      venueFull: isAr ? s.venueFullAr : s.venueFullEn,
      admission: isAr ? s.admissionValueAr : s.admissionValueEn,
      isBookingOpen: s.isBookingOpen,
      isCapacityFull,
      maxCapacity: s.maxCapacity,
      bookedCount: totalBookingsCount,
      lookupEnabled: s.lookupEnabled,
      allowEdit: siteConfig.form.allowUserEditBooking,
      allowCancel: siteConfig.form.allowUserCancelBooking,
      areas: siteConfig.form.areas.map((a) => (isAr ? a.labelAr : a.labelEn || a.labelAr)),
      segments: siteConfig.program.segments.map((seg) => ({
        number: seg.number,
        title: isAr ? seg.titleAr : seg.titleEn,
        desc: isAr ? seg.descAr : seg.descEn,
      })),
    }),
    [isAr, isCapacityFull, s, siteConfig.form, siteConfig.program.segments, totalBookingsCount]
  );

  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    s.venueFullAr || 'كنيسة الملاك روفائيل بالعشرين فيصل'
  )}`;

  const executeToolActions = async (botMsgId: string, actions: RawToolAction[]) => {
    for (let i = 0; i < actions.length; i++) {
      const act = actions[i];
      const cardId = `${botMsgId}-act-${i}`;
      const args = act.args || {};

      if (act.name === 'bookEventTicket') {
        if (!isBookingAllowed) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === botMsgId
                ? {
                    ...m,
                    actionCards: [
                      ...(m.actionCards ?? []),
                      {
                        id: cardId,
                        kind: 'error',
                        title: isAr ? 'الحجز مغلق حالياً أو العدد اكتمل' : 'Booking is currently closed or full',
                      },
                    ],
                  }
                : m
            )
          );
          continue;
        }

        const pendingCard: ExecutedActionCard = {
          id: cardId,
          kind: 'booking_created',
          title: isAr ? 'جاري إصدار تذكرتك الآن...' : 'Issuing your ticket...',
          isLoading: true,
        };
        setMessages((prev) =>
          prev.map((m) =>
            m.id === botMsgId ? { ...m, actionCards: [...(m.actionCards ?? []), pendingCard] } : m
          )
        );

        try {
          const fullName = String(args.fullName || '').trim() || (isAr ? 'زائر' : 'Guest');
          const phone = String(args.phone || '').trim() || '01000000000';
          const genderRaw = String(args.gender || '').toLowerCase();
          const gender: 'male' | 'female' = genderRaw === 'female' ? 'female' : 'male';
          const isDeacon = gender === 'male' && Boolean(args.isDeacon);
          const rawArea = String(args.area || '').trim();
          const matchedArea =
            AREA_OPTIONS.find((a) => a.value === rawArea || rawArea.includes(a.value) || a.value.includes(rawArea))?.value ||
            AREA_OPTIONS[0].value;
          const address = String(args.address || '').trim() || matchedArea;
          const ageDigits = String(args.age || '20').replace(/\D/g, '').slice(0, 2) || '20';
          const statusType: 'student' | 'graduate' =
            String(args.statusType || '').toLowerCase() === 'graduate' ? 'graduate' : 'student';

          const booking = await createBookingInDb(event, {
            fullName,
            phone,
            secondaryPhone: String(args.secondaryPhone || '').trim(),
            gender,
            isDeacon,
            area: matchedArea,
            address,
            age: ageDigits,
            statusType,
          });
          onBookingConfirmed?.(booking);

          setMessages((prev) =>
            prev.map((m) =>
              m.id === botMsgId
                ? {
                    ...m,
                    actionCards: (m.actionCards ?? []).map((c) =>
                      c.id === cardId
                        ? {
                            id: cardId,
                            kind: 'booking_created',
                            title: isAr
                              ? `تم الحجز بنجاح — كود #${booking.bookingId}`
                              : `Ticket Confirmed — #${booking.bookingId}`,
                            subtitle: `${booking.attendee.fullName} • ${booking.attendee.area}`,
                            booking,
                            isLoading: false,
                          }
                        : c
                    ),
                  }
                : m
            )
          );
        } catch {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === botMsgId
                ? {
                    ...m,
                    actionCards: (m.actionCards ?? []).map((c) =>
                      c.id === cardId
                        ? {
                            id: cardId,
                            kind: 'error',
                            title: isAr ? 'تعذّر إتمام الحجز تلقائياً، افتح نموذج الحجز' : 'Could not complete booking, please open form',
                            isLoading: false,
                          }
                        : c
                    ),
                  }
                : m
            )
          );
        }
      } else if (act.name === 'lookupBookingTicket') {
        const rawCode = String(args.code || '').replace(/\D/g, '').slice(0, 4);
        if (!isValidBookingCode(rawCode)) continue;

        const pendingCard: ExecutedActionCard = {
          id: cardId,
          kind: 'booking_lookup',
          title: isAr ? `جاري البحث عن تذكرة #${rawCode}...` : `Looking up #${rawCode}...`,
          isLoading: true,
        };
        setMessages((prev) =>
          prev.map((m) =>
            m.id === botMsgId ? { ...m, actionCards: [...(m.actionCards ?? []), pendingCard] } : m
          )
        );

        try {
          const found = await getBookingByCode(rawCode, event);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === botMsgId
                ? {
                    ...m,
                    actionCards: (m.actionCards ?? []).map((c) =>
                      c.id === cardId
                        ? found
                          ? {
                              id: cardId,
                              kind: 'booking_lookup',
                              title: isAr
                                ? `تذكرة #${found.bookingId} — ${found.attendee.fullName}`
                                : `Ticket #${found.bookingId} — ${found.attendee.fullName}`,
                              subtitle:
                                found.status === 'cancelled'
                                  ? isAr
                                    ? 'ملغاة'
                                    : 'Cancelled'
                                  : found.checkedIn
                                  ? isAr
                                    ? 'مؤكدة • تم تسجيل الحضور'
                                    : 'Confirmed • Checked In'
                                  : isAr
                                  ? 'مؤكدة وجاهزة للدخول'
                                  : 'Confirmed & Ready',
                              booking: found,
                              isLoading: false,
                            }
                          : {
                              id: cardId,
                              kind: 'error',
                              title: isAr ? `مفيش تذكرة مسجلة بالكود #${rawCode}` : `No ticket found for #${rawCode}`,
                              isLoading: false,
                            }
                        : c
                    ),
                  }
                : m
            )
          );
        } catch {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === botMsgId
                ? {
                    ...m,
                    actionCards: (m.actionCards ?? []).map((c) =>
                      c.id === cardId
                        ? {
                            id: cardId,
                            kind: 'error',
                            title: isAr ? 'تعذّر البحث عن التذكرة حالياً' : 'Lookup unavailable right now',
                            isLoading: false,
                          }
                        : c
                    ),
                  }
                : m
            )
          );
        }
      } else if (act.name === 'navigateSiteSection') {
        const target = String(args.target || '').trim();
        const code = String(args.code || '').replace(/\D/g, '').slice(0, 4);

        if (target === 'lang_ar') {
          onSetLang?.('ar');
        } else if (target === 'lang_en') {
          onSetLang?.('en');
        } else if (target === 'program') {
          onScrollToProgram();
        }

        const label =
          target === 'book_now'
            ? isAr
              ? 'افتح صفحة الحجز الآن'
              : 'Open Booking Page'
            : target === 'lookup'
            ? code
              ? isAr
                ? `فتح تذكرة #${code}`
                : `Open Ticket #${code}`
              : isAr
              ? 'افتح كود التعريف'
              : 'Open Ticket Lookup'
            : target === 'program'
            ? isAr
              ? 'عرض فقرات الحفلة'
              : 'View Event Program'
            : target === 'my_tickets'
            ? isAr
              ? 'عرض حجوزاتي المحفوظة'
              : 'View My Tickets'
            : target === 'maps'
            ? isAr
              ? 'فتح الموقع على خرائط جوجل'
              : 'Open Google Maps'
            : target === 'lang_ar'
            ? 'تم تحويل الموقع للعربية'
            : 'Switched to English';

        const card: ExecutedActionCard = {
          id: cardId,
          kind: 'navigate',
          title: label,
          navTarget: target,
          navCode: code,
          href: target === 'maps' ? mapsUrl : undefined,
        };
        setMessages((prev) =>
          prev.map((m) =>
            m.id === botMsgId ? { ...m, actionCards: [...(m.actionCards ?? []), card] } : m
          )
        );
      } else if (act.name === 'openDeviceCommunication') {
        const kind = String(args.kind || 'phone') as 'phone' | 'sms' | 'whatsapp' | 'email';
        const target = String(args.target || '');
        const message = String(args.message || '');
        const label =
          String(args.label || '').trim() ||
          (kind === 'phone'
            ? isAr
              ? 'فتح برنامج الهاتف الآن'
              : 'Open Phone App'
            : kind === 'whatsapp'
            ? isAr
              ? 'فتح واتساب'
              : 'Open WhatsApp'
            : kind === 'sms'
            ? isAr
              ? 'فتح الرسائل'
              : 'Open Messages'
            : isAr
            ? 'فتح البريد الإلكتروني'
            : 'Open Email');

        const href = buildSafeCommHref(kind, target, message);
        if (!href) continue;

        const card: ExecutedActionCard = {
          id: cardId,
          kind: 'device_comm',
          title: label,
          subtitle: target || (isAr ? 'اضغط لفتح التطبيق على جهازك' : 'Tap to launch on your device'),
          href,
          commKind: kind,
          isExternal: kind === 'whatsapp',
        };
        setMessages((prev) =>
          prev.map((m) =>
            m.id === botMsgId ? { ...m, actionCards: [...(m.actionCards ?? []), card] } : m
          )
        );
      } else if (act.name === 'openExternalWebsite') {
        const safeUrl = sanitizeSafeWebUrl(args.url);
        if (!safeUrl) continue;
        const label = String(args.label || '').trim() || safeUrl.replace(/^https?:\/\/(www\.)?/, '').split('/')[0];
        const subtitle =
          String(args.description || '').trim() ||
          safeUrl.replace(/^https?:\/\/(www\.)?/, '').slice(0, 48);

        const card: ExecutedActionCard = {
          id: cardId,
          kind: 'external_url',
          title: label,
          subtitle,
          href: safeUrl,
          isExternal: true,
        };
        setMessages((prev) =>
          prev.map((m) =>
            m.id === botMsgId ? { ...m, actionCards: [...(m.actionCards ?? []), card] } : m
          )
        );
      }
    }
  };

  const sendMessage = async (rawText?: string) => {
    const trimmed = (rawText ?? input).trim();
    if (!trimmed || isStreaming) return;

    if (!rawText) setInput('');

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      rawText: trimmed,
    };
    const botMsgId = `a-${Date.now() + 1}`;
    const placeholderBot: ChatMessage = {
      id: botMsgId,
      role: 'assistant',
      rawText: '',
      isStreaming: true,
      isThinking: true,
    };

    setMessages((prev) => [...prev, userMsg, placeholderBot]);
    setIsStreaming(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const response = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          sessionId: sessionId || undefined,
          lang,
          context: eventContextPayload,
        }),
        signal: controller.signal,
      });

      const contentType = response.headers.get('content-type') || '';
      if (!response.ok || contentType.includes('text/html')) {
        let errText = contentType.includes('text/html')
          ? isAr
            ? 'نقطة اتصال الشات غير مفعلة على هذه الاستضافة، تأكد من رفع ملف api/assistant/chat.ts وتحديث vercel.json.'
            : 'Chat API route is not active on this host.'
          : isAr
          ? 'تعذّر الاتصال بالمحادثة حالياً، حاول تاني بعد لحظات.'
          : 'Could not connect right now. Please try again shortly.';
        try {
          if (!contentType.includes('text/html')) {
            const errJson = (await response.json()) as { error?: string };
            if (errJson.error) errText = errJson.error;
          }
        } catch {
          // Use fallback message
        }
        setMessages((prev) =>
          prev.map((m) =>
            m.id === botMsgId
              ? { ...m, rawText: errText, isStreaming: false, isThinking: false, isError: true }
              : m
          )
        );
        return;
      }

      if (!response.body) {
        throw new Error('Missing stream body');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let currentEvent = 'message';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const rawLine of lines) {
          const line = rawLine.trimEnd();
          if (!line) {
            currentEvent = 'message';
            continue;
          }
          if (line.startsWith('event:')) {
            currentEvent = line.slice(6).trim();
            continue;
          }
          if (line.startsWith('data:')) {
            const jsonStr = line.slice(5).trim();
            if (!jsonStr) continue;
            try {
              const payload = JSON.parse(jsonStr) as {
                sessionId?: string;
                text?: string;
                error?: string;
                sources?: ChatSource[];
                actions?: RawToolAction[];
              };
              if (currentEvent === 'meta' && payload.sessionId) {
                setSessionId(payload.sessionId);
              } else if (currentEvent === 'thinking') {
                setMessages((prev) =>
                  prev.map((m) => (m.id === botMsgId ? { ...m, isThinking: true } : m))
                );
              } else if (currentEvent === 'tool_actions' && Array.isArray(payload.actions)) {
                void executeToolActions(botMsgId, payload.actions);
              } else if (currentEvent === 'delta' && payload.text) {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === botMsgId
                      ? { ...m, rawText: m.rawText + payload.text, isThinking: false }
                      : m
                  )
                );
              } else if (currentEvent === 'sources' && Array.isArray(payload.sources)) {
                setMessages((prev) =>
                  prev.map((m) => (m.id === botMsgId ? { ...m, sources: payload.sources } : m))
                );
              } else if (currentEvent === 'done' && payload.sessionId) {
                setSessionId(payload.sessionId);
              } else if (currentEvent === 'error' && payload.error) {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === botMsgId
                      ? {
                          ...m,
                          rawText: payload.error || m.rawText,
                          isStreaming: false,
                          isThinking: false,
                          isError: true,
                        }
                      : m
                  )
                );
              }
            } catch {
              // Ignore malformed partial SSE frames
            }
          }
        }
      }

      setMessages((prev) =>
        prev.map((m) => (m.id === botMsgId ? { ...m, isStreaming: false, isThinking: false } : m))
      );
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        setMessages((prev) =>
          prev.map((m) => (m.id === botMsgId ? { ...m, isStreaming: false, isThinking: false } : m))
        );
      } else {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === botMsgId
              ? {
                  ...m,
                  rawText: isAr
                    ? 'حصل مشكلة مؤقتة في الاتصال، حاول تبعت سؤالك تاني.'
                    : 'Temporary connection issue. Please try again.',
                  isStreaming: false,
                  isThinking: false,
                  isError: true,
                }
              : m
          )
        );
      }
    } finally {
      abortControllerRef.current = null;
      setIsStreaming(false);
    }
  };

  const handleStopStreaming = () => {
    abortControllerRef.current?.abort();
  };

  const handleResetChat = () => {
    abortControllerRef.current?.abort();
    setMessages([]);
    setSessionId('');
    setIsStreaming(false);
  };

  const handleNavigateClick = (target?: string, code?: string) => {
    if (!target) return;
    if (target === 'book_now' && isBookingAllowed) {
      setIsOpen(false);
      onBookNow();
    } else if (target === 'lookup' && s.lookupEnabled) {
      setIsOpen(false);
      onOpenLookup(code || '');
    } else if (target === 'program') {
      setIsOpen(false);
      onScrollToProgram();
    } else if (target === 'my_tickets') {
      setIsOpen(false);
      onOpenMyBookings();
    } else if (target === 'lang_ar') {
      onSetLang?.('ar');
    } else if (target === 'lang_en') {
      onSetLang?.('en');
    }
  };

  const renderActionCard = (card: ExecutedActionCard) => {
    if (card.isLoading) {
      return (
        <div
          key={card.id}
          className="px-3.5 py-2.5 rounded-2xl bg-[#F0F4F9] border border-[#DCE4EF] flex items-center gap-2 text-xs font-bold text-[#1E3A8A]"
        >
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          <span>{card.title}</span>
        </div>
      );
    }

    if (card.kind === 'error') {
      return (
        <div
          key={card.id}
          className="px-3.5 py-2.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900 flex items-center justify-between gap-2"
        >
          <span>{card.title}</span>
          {isBookingAllowed && (
            <button
              type="button"
              onClick={() => handleNavigateClick('book_now')}
              className="px-2.5 py-1 rounded-full bg-[#2563EB] text-white text-[11px] font-bold shrink-0 cursor-pointer"
            >
              {isAr ? 'فتح الحجز' : 'Book'}
            </button>
          )}
        </div>
      );
    }

    if ((card.kind === 'booking_created' || card.kind === 'booking_lookup') && card.booking) {
      return (
        <div
          key={card.id}
          className="p-3 rounded-2xl bg-gradient-to-br from-emerald-50 to-blue-50/70 border border-emerald-200 space-y-2 shadow-xs"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#0F172A] truncate">{card.title}</p>
                {card.subtitle && (
                  <p className="text-[11px] font-semibold text-[#475569] truncate">{card.subtitle}</p>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {onViewTicket && (
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onViewTicket(card.booking!);
                }}
                className="px-3 py-1.5 rounded-full bg-gradient-to-r from-[#2563EB] to-[#4F46E5] text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>{isAr ? 'عرض التذكرة والـ QR' : 'View Ticket & QR'}</span>
              </button>
            )}
            {s.lookupEnabled && (
              <button
                type="button"
                onClick={() => handleNavigateClick('lookup', card.booking!.bookingId)}
                className="px-3 py-1.5 rounded-full bg-white hover:bg-[#F0F4F9] text-[#1E3A8A] border border-[#C2D7FA] text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{isAr ? 'إدارة التذكرة' : 'Manage'}</span>
              </button>
            )}
          </div>
        </div>
      );
    }

    if (card.kind === 'device_comm' && card.href) {
      const Icon =
        card.commKind === 'phone'
          ? Phone
          : card.commKind === 'whatsapp'
          ? MessageCircle
          : card.commKind === 'email'
          ? Mail
          : MessageCircle;
      return (
        <a
          key={card.id}
          href={card.href}
          target={card.isExternal ? '_blank' : '_top'}
          rel={card.isExternal ? 'noopener noreferrer' : undefined}
          className="p-3 rounded-2xl bg-[#EEF4FF] hover:bg-[#E0EBFF] border border-[#C2D7FA] flex items-center justify-between gap-2.5 transition-colors group"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#2563EB] to-[#4F46E5] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Icon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-[#0F172A] truncate">{card.title}</p>
              {card.subtitle && (
                <p className="text-[11px] font-semibold text-[#475569] truncate" dir="ltr">
                  {card.subtitle}
                </p>
              )}
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-[#2563EB] text-white text-[11px] font-bold shrink-0 group-hover:bg-[#1D4ED8] transition-colors">
            {isAr ? 'فتح' : 'Open'}
          </span>
        </a>
      );
    }

    if (card.kind === 'external_url' && card.href) {
      return (
        <a
          key={card.id}
          href={card.href}
          target="_blank"
          rel="noopener noreferrer"
          className="p-3 rounded-2xl bg-[#F8FAFC] hover:bg-[#EEF4FF] border border-[#DCE4EF] hover:border-[#C2D7FA] flex items-center justify-between gap-2.5 transition-colors group"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-white border border-[#DCE4EF] text-[#2563EB] flex items-center justify-center shrink-0">
              <Globe className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-[#0F172A] truncate">{card.title}</p>
              {card.subtitle && (
                <p className="text-[11px] font-medium text-[#5F6368] truncate" dir="ltr">
                  {card.subtitle}
                </p>
              )}
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-white border border-[#C2D7FA] text-[#1D4ED8] text-[11px] font-bold inline-flex items-center gap-1 shrink-0 group-hover:bg-[#2563EB] group-hover:text-white transition-colors">
            <span>{isAr ? 'زيارة' : 'Open'}</span>
            <ExternalLink className="w-3 h-3" />
          </span>
        </a>
      );
    }

    if (card.kind === 'navigate') {
      if (card.navTarget === 'maps' && card.href) {
        return (
          <a
            key={card.id}
            href={card.href}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 rounded-full bg-[#F0F4F9] hover:bg-[#2563EB] text-[#1D4ED8] hover:text-white border border-[#D3E3FD] text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>{card.title}</span>
          </a>
        );
      }

      if (card.navTarget === 'lang_ar' || card.navTarget === 'lang_en') {
        return (
          <div
            key={card.id}
            className="px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold inline-flex items-center gap-1.5"
          >
            <Languages className="w-3.5 h-3.5" />
            <span>{card.title}</span>
          </div>
        );
      }

      if (card.navTarget === 'book_now' && !isBookingAllowed) return null;
      if (card.navTarget === 'lookup' && !s.lookupEnabled) return null;
      if (card.navTarget === 'my_tickets' && savedBookingsCount === 0) return null;

      const NavIcon =
        card.navTarget === 'book_now'
          ? Ticket
          : card.navTarget === 'lookup'
          ? KeyRound
          : card.navTarget === 'program'
          ? Calendar
          : Ticket;

      return (
        <button
          key={card.id}
          type="button"
          onClick={() => handleNavigateClick(card.navTarget, card.navCode)}
          className={`px-3.5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
            card.navTarget === 'book_now'
              ? 'bg-gradient-to-r from-[#2563EB] to-[#4F46E5] text-white shadow-xs'
              : 'bg-[#F0F4F9] hover:bg-[#E1E9F5] text-[#1F2937] border border-[#D3E3FD]'
          }`}
        >
          <NavIcon className="w-3.5 h-3.5" />
          <span>{card.title}</span>
        </button>
      );
    }

    return null;
  };

  return (
    <>
      {/* Sleek Circular Chat Bot Launcher on Bottom-Right */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label={isAr ? 'فتح المحادثة' : 'Open Chat'}
          title="Chatbot"
          className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 group w-14 h-14 sm:w-[60px] sm:h-[60px] rounded-full bg-gradient-to-br from-[#2563EB] via-[#4F46E5] to-[#7C3AED] p-[2px] shadow-[0_12px_32px_-6px_rgba(37,99,235,0.52)] hover:shadow-[0_18px_38px_-6px_rgba(79,70,229,0.62)] hover:-translate-y-1 hover:scale-[1.04] active:translate-y-0 transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
        >
          <span className="w-full h-full rounded-full bg-white flex items-center justify-center">
            <ChatBotLauncherMark className="w-7 h-7 sm:w-8 sm:h-8 transition-transform duration-200 group-hover:scale-105" />
          </span>
        </button>
      )}

      {/* Sleek Conversational Panel with Google Gemini Q&A Layout + Chat Bot Icons */}
      {isOpen && (
        <aside
          aria-label="Chatbot"
          className="fixed bottom-3 inset-x-3 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-[416px] h-[min(82dvh,620px)] z-50 bg-white border border-[#E2E8F0] rounded-[28px] shadow-[0_24px_64px_-12px_rgba(30,41,59,0.26)] flex flex-col overflow-hidden anim-pop-in"
        >
          {/* Minimal Clean Header with Chat Bot Badge */}
          <div className="px-4 py-3.5 bg-white/95 backdrop-blur-md border-b border-[#EEF2F6] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#2563EB] via-[#4F46E5] to-[#7C3AED] flex items-center justify-center shrink-0 shadow-sm">
                <ChatBotWhiteMark className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-[14px] font-extrabold text-[#1F1F1F] leading-tight truncate">
                  Chatbot
                </h2>
                <p className="text-[11px] font-medium text-[#5F6368] truncate">
                  {isAr ? 'اسأل في أي حاجة، هجاوبك فوراً' : 'Ask anything, anytime'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleResetChat}
                  title={isAr ? 'محادثة جديدة' : 'New chat'}
                  className="w-8 h-8 rounded-full hover:bg-[#F0F4F9] text-[#444746] flex items-center justify-center cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label={isAr ? 'إغلاق المحادثة' : 'Close chat'}
                className="w-8 h-8 rounded-full hover:bg-[#F0F4F9] text-[#444746] flex items-center justify-center cursor-pointer transition-colors"
              >
                <X className="w-4 h-4 stroke-[2.25]" />
              </button>
            </div>
          </div>

          {/* Airy Luminous Gemini-Style Q&A Canvas */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-gradient-to-b from-white via-[#FAFCFF] to-[#F4F7FC]">
            {messages.length === 0 ? (
              <div className="flex flex-col justify-center min-h-full py-2 space-y-5">
                <div className="space-y-1.5 px-1">
                  <div className="mb-2">
                    <ChatBotLauncherMark className="w-9 h-9" />
                  </div>
                  <h3 className="text-xl sm:text-[22px] font-extrabold leading-snug bg-gradient-to-r from-[#2563EB] via-[#4F46E5] to-[#7C3AED] bg-clip-text text-transparent">
                    {isAr ? 'أهلاً بيك!' : 'Hello there!'}
                  </h3>
                  <p className="text-[14px] font-semibold text-[#444746] leading-relaxed">
                    {isAr
                      ? `أقدر أحجزلك تذكرة في ${s.heroTitleAr}، أفتحلك مواقع أو تطبيق الاتصال، وأجاوبك على أي سؤال.`
                      : `I can book tickets for ${s.heroTitleEn}, launch sites or your dialer, and answer any question.`}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-2">
                  {starterPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      className={`w-full px-4 py-3 rounded-2xl bg-[#F0F4F9] hover:bg-[#E3EBF6] border border-transparent hover:border-[#C2D7FA] text-[13px] font-semibold text-[#1F1F1F] transition-all cursor-pointer ${
                        isAr ? 'text-right' : 'text-left'
                      }`}
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                if (msg.role === 'user') {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[85%] px-4 py-2.5 rounded-3xl rounded-ee-md bg-[#E8F0FE] text-[#1F1F1F] text-[13.5px] font-semibold leading-relaxed whitespace-pre-wrap">
                        {msg.rawText}
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={msg.id} className="flex items-start gap-2.5 justify-start">
                    <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#2563EB] to-[#4F46E5] shadow-xs flex items-center justify-center shrink-0 mt-0.5">
                      <ChatBotWhiteMark className="w-4 h-4" />
                    </div>

                    <div
                      className={`flex-1 min-w-0 text-[13.5px] leading-relaxed space-y-2.5 ${
                        msg.isError
                          ? 'px-3.5 py-2.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 font-semibold'
                          : 'text-[#1F1F1F] font-medium pt-0.5'
                      }`}
                    >
                      {msg.isStreaming && !msg.rawText ? (
                        <div className="flex items-center gap-2 text-[13px] font-semibold pt-1">
                          <span className="inline-flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB] animate-bounce [animation-delay:0ms]" />
                            <span className="w-1.5 h-1.5 rounded-full bg-[#4F46E5] animate-bounce [animation-delay:150ms]" />
                            <span className="w-1.5 h-1.5 rounded-full bg-[#7C3AED] animate-bounce [animation-delay:300ms]" />
                          </span>
                          <span className="bg-gradient-to-r from-[#2563EB] via-[#4F46E5] to-[#7C3AED] bg-clip-text text-transparent animate-pulse">
                            {isAr ? 'جاري التفكير وتجهيز الإجابة...' : 'Thinking...'}
                          </span>
                        </div>
                      ) : (
                        <FormattedReply text={msg.rawText} isStreaming={msg.isStreaming} />
                      )}

                      {!msg.isStreaming && !msg.isError && msg.actionCards && msg.actionCards.length > 0 && (
                        <div className="space-y-2 pt-1">
                          {msg.actionCards.map((card) => renderActionCard(card))}
                        </div>
                      )}

                      {!msg.isStreaming && !msg.isError && msg.sources && msg.sources.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {msg.sources
                            .filter((src) => /^https?:\/\//i.test(src.url))
                            .map((src, idx) => (
                              <a
                                key={`${src.url}-${idx}`}
                                href={src.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1 rounded-full bg-[#F0F4F9] hover:bg-[#E3EBF6] text-[#444746] border border-[#DCE4EF] text-[10.5px] font-semibold inline-flex items-center gap-1 max-w-full truncate transition-colors"
                              >
                                <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                                <span className="truncate max-w-[170px]">
                                  {src.title || src.url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]}
                                </span>
                              </a>
                            ))}
                        </div>
                      )}

                      {!msg.isStreaming && !msg.isError && msg.rawText && (
                        <div className="flex justify-start pt-0.5">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(msg.rawText);
                                setCopiedId(msg.id);
                                window.setTimeout(() => setCopiedId(null), 1500);
                              } catch {
                                // Ignore clipboard failure
                              }
                            }}
                            className="px-2 py-1 rounded-full hover:bg-[#E8EEF6] text-[11px] font-semibold text-[#5F6368] hover:text-[#1F1F1F] inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-600" />
                                <span>{isAr ? 'اتنسخ' : 'Copied'}</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>{isAr ? 'نسخ' : 'Copy'}</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Floating Pill Composer + Exact Site Footer Developer Credit */}
          <div className="px-3.5 pt-2.5 pb-2.5 bg-white border-t border-[#EEF2F6] shrink-0 space-y-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage();
              }}
              className="flex items-end gap-2 bg-[#F0F4F9] focus-within:bg-[#E8EEF7] border border-transparent focus-within:border-[#C2D7FA] rounded-[26px] px-3.5 py-2 transition-colors"
            >
              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void sendMessage();
                  }
                }}
                placeholder={isAr ? 'اطلب أي حاجة أو اسأل في أي موضوع...' : 'Ask or request an action...'}
                className="flex-1 bg-transparent py-1 text-[13.5px] font-medium text-[#1F1F1F] placeholder-[#5F6368] focus:outline-none resize-none max-h-24"
              />

              {isStreaming ? (
                <button
                  type="button"
                  onClick={handleStopStreaming}
                  aria-label={isAr ? 'إيقاف الرد' : 'Stop response'}
                  className="w-9 h-9 rounded-full bg-[#1F1F1F] hover:bg-[#333] text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  aria-label={isAr ? 'إرسال' : 'Send'}
                  className="w-9 h-9 rounded-full bg-gradient-to-br from-[#2563EB] to-[#4F46E5] hover:from-[#1D4ED8] hover:to-[#4338CA] text-white shadow-sm flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-35 transition-all"
                >
                  <ArrowUp className="w-4 h-4 stroke-[2.5]" />
                </button>
              )}
            </form>

            {/* Developer Credit matching the exact site footer lockup */}
            <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-[#111113]/85">
              <CreditStar />
              <span className="whitespace-nowrap">
                {isAr ? 'تطوير وتصميم ' : 'Design & Dev by '}
                <a
                  href={s.developerCreditUrl || 'https://www.instagram.com/kero_sfwat/?__pwa=1#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="relative inline-block isolate font-black text-[#111113] ms-0.5 cursor-pointer"
                >
                  <span className="relative z-10 inline-block">
                    {isAr ? s.developerCreditNameAr || 'كيرلس صفوت' : s.developerCreditNameEn || 'Kirollos Safwat'}
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-[-0.12em] bottom-[0.04em] h-[0.26em] bg-[#FBE165] z-0 rounded-[2px]"
                  />
                </a>
              </span>
              <CreditStar />
            </div>
          </div>
        </aside>
      )}
    </>
  );
};
