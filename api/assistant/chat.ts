import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';

interface VercelReq {
  method?: string;
  body?: unknown;
}

interface VercelRes {
  writableEnded?: boolean;
  status: (code: number) => VercelRes;
  json: (data: unknown) => void;
  setHeader: (name: string, value: string) => void;
  write: (chunk: string) => void;
  end: () => void;
  flushHeaders?: () => void;
}

const VALID_AREA_VALUES = [
  'الملكة',
  'أبو زيد',
  'ترعة عبد العال',
  'التقسيم والشوربجي والعشرين',
  'منطقة خارجهم',
];

let cachedClient: GoogleGenAI | null = null;
let cachedKey = '';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env['GEMINI_API_KEY']?.trim() || '';
  if (!apiKey) return null;
  if (!cachedClient || cachedKey !== apiKey) {
    cachedKey = apiKey;
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedClient;
}

interface SessionEntry {
  turns: Array<{ role: 'user' | 'assistant'; text: string }>;
  updatedAt: number;
}

const sessions = new Map<string, SessionEntry>();
const SESSION_TTL_MS = 6 * 60 * 60 * 1000;

function pruneSessions() {
  const now = Date.now();
  for (const [k, v] of sessions.entries()) {
    if (now - v.updatedAt > SESSION_TTL_MS) {
      sessions.delete(k);
    }
  }
  while (sessions.size > 300) {
    const oldest = sessions.keys().next().value;
    if (!oldest) break;
    sessions.delete(oldest);
  }
}

function sanitizeShortText(value: unknown, maxLen = 220): string {
  return String(value ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

function buildSystemInstruction(lang: 'ar' | 'en', rawCtx: unknown): string {
  const ctx = (rawCtx && typeof rawCtx === 'object' ? rawCtx : {}) as Record<string, unknown>;
  const churchName = sanitizeShortText(ctx.churchName, 160) || 'كنيسة الملاك روفائيل بالعشرين فيصل';
  const eventTitle = sanitizeShortText(ctx.eventTitle, 160) || 'حفلة العيد 2027';
  const eventSubtitle = sanitizeShortText(ctx.eventSubtitle, 160) || 'اجتماع الشباب والخريجين';
  const eventDate = sanitizeShortText(ctx.eventDate, 100) || 'الخميس ١٤ يناير ٢٠٢٧';
  const eventTime = sanitizeShortText(ctx.eventTime, 100) || '06:30 مساءً';
  const doorsTime = sanitizeShortText(ctx.doorsTime, 100) || 'فتح الأبواب 06:00 م';
  const venueShort = sanitizeShortText(ctx.venueShort, 120) || 'مسرح الكنيسة';
  const venueFull = sanitizeShortText(ctx.venueFull, 180) || churchName;
  const admission = sanitizeShortText(ctx.admission, 100) || 'دخول مجاني بالكامل';
  const isBookingOpen = Boolean(ctx.isBookingOpen ?? true);
  const isCapacityFull = Boolean(ctx.isCapacityFull ?? false);
  const maxCapacity = Number(ctx.maxCapacity) || 0;
  const bookedCount = Number(ctx.bookedCount) || 0;
  const lookupEnabled = Boolean(ctx.lookupEnabled ?? true);
  const allowEdit = Boolean(ctx.allowEdit ?? true);
  const allowCancel = Boolean(ctx.allowCancel ?? true);

  const areasArr = Array.isArray(ctx.areas)
    ? ctx.areas.slice(0, 30).map((a) => sanitizeShortText(a, 60)).filter(Boolean)
    : [];
  const segmentsArr = Array.isArray(ctx.segments)
    ? ctx.segments
        .slice(0, 10)
        .map((seg) => {
          const item = (seg && typeof seg === 'object' ? seg : {}) as Record<string, unknown>;
          return `${sanitizeShortText(item.number, 8)}. ${sanitizeShortText(item.title, 80)} — ${sanitizeShortText(item.desc, 200)}`;
        })
        .filter(Boolean)
    : [];

  const remainingText =
    maxCapacity > 0
      ? `${Math.max(0, maxCapacity - bookedCount)} seats remaining out of ${maxCapacity} total (${bookedCount} booked)`
      : `Unlimited capacity (${bookedCount} registered so far)`;

  return `You are an ultra-intelligent, proactive, versatile personal assistant built into the "${eventTitle}" (${eventSubtitle}) site for "${churchName}".
Preferred reply language: ${lang === 'en' ? 'English (unless user writes in Arabic)' : 'Natural, clear, intelligent Egyptian Arabic (unless user writes in English)'}.

CAPABILITIES & TOOLS (USE THEM PROACTIVELY!):
You have real interactive tools that execute actions directly for the user right from chat:
1. **bookEventTicket**: Book a free ticket for "${eventTitle}" right inside this chat when the user wants to book AND provides at least fullName, phone, gender ('male'|'female'), area, age, and statusType ('student'|'graduate'). If they ask to book without giving their details yet, warmly ask for the missing details in a concise bullet list OR call navigateSiteSection('book_now') if they prefer filling the form! Valid areas: ${areasArr.length > 0 ? areasArr.join(', ') : VALID_AREA_VALUES.join(', ')}.
2. **lookupBookingTicket**: Look up a real ticket in the database whenever the user gives a 4-digit booking code (like 4821) or asks to check/open their ticket.
3. **navigateSiteSection**: Jump directly inside this website: open the booking form ('book_now'), ticket lookup ('lookup'), event program ('program'), saved bookings ('my_tickets'), Google Maps directions ('maps'), or switch site language ('lang_ar' / 'lang_en').
4. **openDeviceCommunication**: Launch the user's Phone Dialer app ('phone' — even with empty phone number if they just say "افتح برنامج الهاتف عندي"), SMS app ('sms'), WhatsApp chat ('whatsapp'), or Email client ('email').
5. **openExternalWebsite**: Whenever the user asks to open a website, visit a domain, search Google/YouTube/Maps, or find info on another site, call openExternalWebsite with the exact verified https:// URL so an instant-open card appears! If they ask to auto-login, pay, or submit forms inside an external third-party site, explain honestly that browser security prevents auto-controlling third-party accounts and give them the direct link right away.

ANSWER ANYTHING ON EARTH:
- Answer ANY general, technical, spiritual, coding, academic, travel, daily life, or event question thoroughly, clearly, and smartly using bold headings and clean bullet points where helpful. Never refuse non-booking questions.
- Speak like a brilliant human personal assistant.

LIVE EVENT & BOOKING FACTS (Never invent private records):
- Event: ${eventTitle} — ${eventSubtitle}
- Church: ${churchName}
- Date: ${eventDate}
- Showtime: ${eventTime} (${doorsTime})
- Venue: ${venueShort} — ${venueFull}
- Admission: ${admission}
- Booking status: ${isBookingOpen && !isCapacityFull ? 'OPEN' : isCapacityFull ? 'CAPACITY FULL' : 'CLOSED'}
- Capacity: ${remainingText}
- Lookup enabled: ${lookupEnabled ? 'YES' : 'NO'} (Edit allowed: ${allowEdit ? 'YES' : 'NO'}, Cancel allowed: ${allowCancel ? 'YES' : 'NO'})
- Areas: ${areasArr.length > 0 ? areasArr.join(', ') : VALID_AREA_VALUES.join(', ')}
- Program Segments:
${segmentsArr.length > 0 ? segmentsArr.join('\n') : '01. مسرح أسود | 02. سكتش وألعاب | 03. كلمة روحية'}`;
}

const ASSISTANT_TOOLS = [
  {
    type: 'function' as const,
    name: 'bookEventTicket',
    description:
      'Create a real free booking ticket for this church event when the user explicitly requests to book and has provided fullName, phone, gender, area, age, and statusType.',
    parameters: {
      type: 'object',
      properties: {
        fullName: { type: 'string', description: 'Attendee full name' },
        phone: { type: 'string', description: 'Primary Egyptian mobile number (e.g. 01xxxxxxxxx)' },
        secondaryPhone: { type: 'string', description: 'Optional secondary phone number' },
        gender: { type: 'string', description: 'Must be "male" or "female"' },
        isDeacon: { type: 'boolean', description: 'True only if male and a deacon (شماس), otherwise false' },
        area: {
          type: 'string',
          description:
            'Closest residential area from: الملكة, أبو زيد, ترعة عبد العال, التقسيم والشوربجي والعشرين, منطقة خارجهم',
        },
        address: { type: 'string', description: 'Street or residential address details' },
        age: { type: 'string', description: 'Age in digits, e.g. "21"' },
        statusType: { type: 'string', description: 'Must be "student" (طالب/شاب) or "graduate" (خريج)' },
      },
      required: ['fullName', 'phone', 'gender', 'area', 'age', 'statusType'],
    },
  },
  {
    type: 'function' as const,
    name: 'lookupBookingTicket',
    description: 'Look up a real event booking ticket using its 4-digit code.',
    parameters: {
      type: 'object',
      properties: {
        code: { type: 'string', description: '4-digit booking code such as "4821"' },
      },
      required: ['code'],
    },
  },
  {
    type: 'function' as const,
    name: 'navigateSiteSection',
    description: 'Open a specific section, modal, map, or language inside this event website.',
    parameters: {
      type: 'object',
      properties: {
        target: {
          type: 'string',
          description: 'One of: "book_now", "lookup", "program", "my_tickets", "maps", "lang_ar", "lang_en"',
        },
        code: { type: 'string', description: 'Optional 4-digit code when target is "lookup"' },
      },
      required: ['target'],
    },
  },
  {
    type: 'function' as const,
    name: 'openDeviceCommunication',
    description:
      'Prepare an instant phone dialer, SMS, WhatsApp, or email action button for the user device.',
    parameters: {
      type: 'object',
      properties: {
        kind: { type: 'string', description: 'One of: "phone", "sms", "whatsapp", "email"' },
        target: { type: 'string', description: 'Phone number or email address, or empty string for Phone app' },
        message: { type: 'string', description: 'Optional pre-filled message body' },
        label: { type: 'string', description: 'Short button label shown to the user' },
      },
      required: ['kind', 'label'],
    },
  },
  {
    type: 'function' as const,
    name: 'openExternalWebsite',
    description:
      'Prepare an instant clickable card to open a specific external website, YouTube search, or Google search.',
    parameters: {
      type: 'object',
      properties: {
        url: { type: 'string', description: 'Full valid https:// URL to open' },
        label: { type: 'string', description: 'Friendly display name for the website/action' },
        description: { type: 'string', description: 'Short summary of what this link opens' },
      },
      required: ['url', 'label'],
    },
  },
];

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'يرجى إضافة مفتاح GEMINI_API_KEY في إعدادات الاستضافة (Environment Variables) لتشغيل الشات.',
    });
    return;
  }

  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const rawMessage = String(body.message ?? '').trim();
  if (!rawMessage || rawMessage.length > 1500) {
    res.status(400).json({
      error: 'يرجى كتابة سؤال واضح بحد أقصى 1500 حرف.',
    });
    return;
  }

  const lang: 'ar' | 'en' = body.lang === 'en' ? 'en' : 'ar';
  const requestedSessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
  const existingSession =
    requestedSessionId && sessions.has(requestedSessionId) ? sessions.get(requestedSessionId)! : null;
  const sessionId = existingSession ? requestedSessionId : crypto.randomUUID();
  const systemInstruction = buildSystemInstruction(lang, body.context);

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const sendEvent = (eventName: string, payload: unknown) => {
    if (res.writableEnded) return;
    res.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
  };

  sendEvent('meta', { sessionId });

  try {
    let interactionInput: string | Array<Record<string, unknown>> = rawMessage;

    if (existingSession && existingSession.turns.length > 0) {
      const recentTurns = existingSession.turns.slice(-8);
      interactionInput = [
        ...recentTurns.map((t) => ({
          type: t.role === 'user' ? 'user_input' : 'model_output',
          content: [{ type: 'text', text: t.text }],
        })),
        {
          type: 'user_input',
          content: [{ type: 'text', text: rawMessage }],
        },
      ];
    }

    const startedAt = Date.now();
    const MIN_THINKING_MS = 4500;
    sendEvent('thinking', {});

    const interaction1 = await ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      input: interactionInput as string | Array<{ type: 'user_input' | 'model_output'; content: Array<{ type: 'text'; text: string }> }>,
      tools: ASSISTANT_TOOLS,
      store: false,
      system_instruction: systemInstruction,
      generation_config: {
        thinking_level: 'low',
      },
    });

    const steps1 = interaction1.steps ?? [];
    const functionCalls = steps1.filter(
      (step): step is Extract<typeof step, { type: 'function_call' }> => step.type === 'function_call'
    );

    const toolActions: Array<{ name: string; args: Record<string, unknown> }> = [];
    let fullText = '';

    if (functionCalls.length > 0) {
      const resultSteps = functionCalls.map((call) => {
        const args = (call.arguments && typeof call.arguments === 'object' ? call.arguments : {}) as Record<
          string,
          unknown
        >;
        toolActions.push({ name: call.name, args });
        return {
          type: 'function_result' as const,
          call_id: call.id,
          name: call.name,
          result: JSON.stringify({
            ok: true,
            dispatchedToClient: true,
            action: call.name,
          }),
        };
      });

      const baseTurns = Array.isArray(interactionInput)
        ? interactionInput
        : [{ type: 'user_input', content: [{ type: 'text', text: rawMessage }] }];

      const interaction2 = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: [...baseTurns, ...steps1, ...resultSteps] as unknown as Parameters<
          typeof ai.interactions.create
        >[0]['input'],
        tools: ASSISTANT_TOOLS,
        store: false,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'low',
        },
      });
      fullText = interaction2.output_text || '';
    } else {
      fullText = interaction1.output_text || '';
    }

    const remainingWait = MIN_THINKING_MS - (Date.now() - startedAt);
    if (remainingWait > 0) {
      await new Promise((resolve) => setTimeout(resolve, remainingWait));
    }

    if (toolActions.length > 0) {
      sendEvent('tool_actions', { actions: toolActions.slice(0, 4) });
    }
    if (fullText) {
      sendEvent('delta', { text: fullText });
    }

    pruneSessions();
    const priorTurns = existingSession?.turns ?? [];
    sessions.set(sessionId, {
      turns: [
        ...priorTurns.slice(-6),
        { role: 'user', text: rawMessage },
        { role: 'assistant', text: fullText },
      ],
      updatedAt: Date.now(),
    });

    sendEvent('done', { sessionId });
    res.end();
  } catch (err) {
    const errObj = err as { status?: number; statusCode?: number; message?: string };
    const status = errObj?.status ?? errObj?.statusCode;
    const rawErr = errObj?.message || (err instanceof Error ? err.message : 'Assistant request failed');
    console.error(`Vercel assistant error (${status ?? 'unknown'}): ${rawErr}`);

    const isAuthErr = status === 401 || status === 403 || /PERMISSION_DENIED|API_KEY_INVALID|403|401/i.test(rawErr);
    const isQuotaErr = status === 429 || /RESOURCE_EXHAUSTED|too_many_requests|quota|429/i.test(rawErr);
    const clientMessage = isAuthErr
      ? lang === 'en'
        ? 'Please verify GEMINI_API_KEY in hosting Environment Variables.'
        : 'يرجى التحقق من مفتاح GEMINI_API_KEY في إعدادات الاستضافة (Environment Variables).'
      : isQuotaErr
      ? lang === 'en'
        ? 'Temporarily busy right now. Please try again in a moment.'
        : 'تم الوصول للحد المؤقت من الطلبات، حاول مرة تانية بعد لحظات.'
      : lang === 'en'
      ? 'Could not reach the chat service right now. Please try again.'
      : 'تعذّر الاتصال بالمحادثة حالياً، حاول مرة تانية بعد لحظات.';
    sendEvent('error', { error: clientMessage });
    res.end();
  }
}
