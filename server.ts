import express from 'express';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import { sql, eq, desc } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import { bookingsTable } from './src/db/schema.ts';
import { AREA_OPTIONS } from './src/data/areas';
import { INITIAL_EVENTS } from './src/data/events';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VALID_AREAS = new Set(AREA_OPTIONS.map((a) => a.value));

function sanitizeArea(raw: string | undefined): string {
  if (raw && VALID_AREAS.has(raw)) return raw;
  return AREA_OPTIONS[0].value;
}

function sanitizeAge(raw: string | undefined): string {
  const digits = (raw || '').replace(/\D/g, '').slice(0, 2);
  const num = Number(digits);
  if (Number.isFinite(num) && num >= 10 && num <= 99) return String(num);
  return '20';
}

let cachedGeminiClient: GoogleGenAI | null = null;
let cachedGeminiKey = '';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env['GEMINI_API_KEY']?.trim() || '';
  if (!apiKey) return null;
  if (!cachedGeminiClient || cachedGeminiKey !== apiKey) {
    cachedGeminiKey = apiKey;
    cachedGeminiClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedGeminiClient;
}

interface AssistantSessionEntry {
  interactionId: string;
  turns: Array<{ role: 'user' | 'assistant'; text: string }>;
  updatedAt: number;
}

const assistantSessions = new Map<string, AssistantSessionEntry>();
const SESSION_TTL_MS = 6 * 60 * 60 * 1000;

function pruneAssistantSessions() {
  const now = Date.now();
  for (const [key, entry] of assistantSessions.entries()) {
    if (now - entry.updatedAt > SESSION_TTL_MS) {
      assistantSessions.delete(key);
    }
  }
  while (assistantSessions.size > 400) {
    const oldestKey = assistantSessions.keys().next().value;
    if (!oldestKey) break;
    assistantSessions.delete(oldestKey);
  }
}

function sanitizeShortText(value: unknown, maxLen = 220): string {
  return String(value ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

function buildAssistantSystemInstruction(lang: 'ar' | 'en', rawCtx: unknown): string {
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
1. **bookEventTicket**: Book a free ticket for "${eventTitle}" right inside this chat when the user wants to book AND provides at least fullName, phone, gender ('male'|'female'), area, age, and statusType ('student'|'graduate'). If they ask to book without giving their details yet, warmly ask for the missing details in a concise bullet list OR call navigateSiteSection('book_now') if they prefer filling the form! Valid areas: ${areasArr.length > 0 ? areasArr.join(', ') : AREA_OPTIONS.map((a) => a.value).join(', ')}.
2. **lookupBookingTicket**: Look up a real ticket in the database whenever the user gives a 4-digit booking code (like 4821) or asks to check/open their ticket.
3. **navigateSiteSection**: Jump directly inside this website: open the booking form ('book_now'), ticket lookup ('lookup'), event program ('program'), saved bookings ('my_tickets'), Google Maps directions ('maps'), or switch site language ('lang_ar' / 'lang_en').
4. **openDeviceCommunication**: Launch the user's Phone Dialer app ('phone' — even with empty phone number if they just say "افتح برنامج الهاتف عندي"), SMS app ('sms'), WhatsApp chat ('whatsapp'), or Email client ('email'). Note honestly: in a web browser, clicking the action button triggers the phone/SMS/WhatsApp/email app safely on their device; a webpage cannot silently launch arbitrary private desktop apps without user tap.
5. **openExternalWebsite**: Whenever the user asks to open a website, visit a domain, search Google/YouTube/Maps, or find train/flight/sports/service info on another site, call openExternalWebsite with the exact verified https:// URL (e.g. YouTube search, Google search, official site URL) so an instant-open card appears! If they ask to auto-login, pay, or submit forms inside an external third-party site, explain honestly that browser security prevents auto-controlling third-party accounts and give them the direct link right away.

ANSWER ANYTHING ON EARTH:
- Answer ANY general, technical, spiritual, medical-info, coding, academic, travel, daily life, or event question thoroughly, clearly, and smartly using bold headings and clean bullet points where helpful. Never refuse non-booking questions.
- Never claim to be an AI model unless strictly asked; speak like a brilliant human personal assistant.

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
- Areas: ${areasArr.length > 0 ? areasArr.join(', ') : AREA_OPTIONS.map((a) => a.value).join(', ')}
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
          description:
            'One of: "book_now", "lookup", "program", "my_tickets", "maps", "lang_ar", "lang_en"',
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
      'Prepare an instant phone dialer, SMS, WhatsApp, or email action button for the user device (including opening the Phone app even when no number was specified).',
    parameters: {
      type: 'object',
      properties: {
        kind: { type: 'string', description: 'One of: "phone", "sms", "whatsapp", "email"' },
        target: {
          type: 'string',
          description: 'Phone number or email address, or empty string if just opening the Phone dialer app',
        },
        message: { type: 'string', description: 'Optional pre-filled SMS/WhatsApp/email message body' },
        label: { type: 'string', description: 'Short button label shown to the user' },
      },
      required: ['kind', 'label'],
    },
  },
  {
    type: 'function' as const,
    name: 'openExternalWebsite',
    description:
      'Prepare an instant clickable card to open a specific external website, YouTube search, Google search, or web service requested by the user.',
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

async function ensureTableExists() {
  try {
    await db.select().from(bookingsTable).limit(1);
  } catch (err) {
    console.log('Tables may not be created yet, attempting creation...', err);
    try {
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS bookings (
          id SERIAL PRIMARY KEY,
          booking_id TEXT NOT NULL UNIQUE,
          event_id TEXT NOT NULL,
          event_title TEXT NOT NULL,
          event_title_en TEXT NOT NULL,
          date TEXT NOT NULL,
          time TEXT NOT NULL,
          venue TEXT NOT NULL,
          venue_en TEXT NOT NULL,
          full_name TEXT NOT NULL,
          phone TEXT NOT NULL,
          secondary_phone TEXT,
          gender TEXT NOT NULL,
          is_deacon BOOLEAN DEFAULT FALSE,
          area TEXT NOT NULL,
          address TEXT NOT NULL,
          age TEXT NOT NULL,
          status_type TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'confirmed',
          checked_in BOOLEAN DEFAULT FALSE,
          checked_in_at TIMESTAMP,
          created_at TIMESTAMP DEFAULT NOW(),
          updated_at TIMESTAMP DEFAULT NOW()
        );
      `);
      console.log('Bookings table ensured successfully.');
    } catch (createErr) {
      console.error('Failed to ensure bookings table:', createErr);
    }
  }
}

async function startServer() {
  const app = express();
  app.use(express.json());

  await ensureTableExists();

  // 1. API Routes (MUST be registered before static/vite middleware)
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', database: 'cloud-sql-postgres' });
  });

  // Check whether a zero-personal-number dispatch webhook is configured in server Secrets
  app.get('/api/dispatch-status', (_req, res) => {
    const rawUrl = process.env['FREE_BROADCAST_WEBHOOK_URL']?.trim() || '';
    let webhookConfigured = false;
    try {
      if (rawUrl) {
        const parsed = new URL(rawUrl);
        webhookConfigured = parsed.protocol === 'https:';
      }
    } catch {
      webhookConfigured = false;
    }
    res.json({ webhookConfigured });
  });

  // Dispatch a single attendee's personalized data to the server-configured HTTPS webhook
  app.post('/api/dispatch-booking', async (req, res) => {
    if (req.get('x-requested-with') !== 'XMLHttpRequest') {
      return res.status(403).json({ ok: false, error: 'Missing required request header.' });
    }

    const origin = req.get('origin');
    const host = req.get('host');
    if (origin && host) {
      try {
        const originUrl = new URL(origin);
        if (originUrl.host !== host) {
          return res.status(403).json({ ok: false, error: 'Cross-origin dispatch is not allowed.' });
        }
      } catch {
        return res.status(403).json({ ok: false, error: 'Invalid request origin.' });
      }
    }

    const rawWebhookUrl = process.env['FREE_BROADCAST_WEBHOOK_URL']?.trim() || '';
    if (!rawWebhookUrl) {
      return res.status(400).json({
        ok: false,
        configured: false,
        error: 'لم يتم ضبط FREE_BROADCAST_WEBHOOK_URL في إعدادات السيرفر بعد.',
      });
    }

    let parsedWebhook: URL;
    try {
      parsedWebhook = new URL(rawWebhookUrl);
    } catch {
      return res.status(500).json({ ok: false, configured: false, error: 'Configured webhook URL is invalid.' });
    }

    const hostLower = parsedWebhook.hostname.toLowerCase();
    const isPrivateOrLocalHost =
      hostLower === 'localhost' ||
      hostLower === '127.0.0.1' ||
      hostLower === '::1' ||
      hostLower.startsWith('10.') ||
      hostLower.startsWith('192.168.') ||
      hostLower.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(hostLower);

    if (parsedWebhook.protocol !== 'https:' || isPrivateOrLocalHost) {
      return res.status(400).json({
        ok: false,
        configured: false,
        error: 'Webhook URL must use HTTPS on a public host.',
      });
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const bookingId = String(body.bookingId ?? '').trim();
    const fullName = String(body.fullName ?? '').trim().slice(0, 140);
    const phone = String(body.phone ?? '').trim().slice(0, 30);
    const area = String(body.area ?? '').trim().slice(0, 100);
    const bookedAt = String(body.bookedAt ?? '').trim().slice(0, 80);
    const ticketUrl = String(body.ticketUrl ?? '').trim().slice(0, 300);
    const message = String(body.message ?? '').trim().slice(0, 2000);

    if (!/^[0-9]{4}$/.test(bookingId) || !fullName || !phone || !message) {
      return res.status(400).json({
        ok: false,
        error: 'بيانات الشخص المطلوب إرسالها غير مكتملة أو غير صالحة.',
      });
    }

    if (ticketUrl && !/^https?:\/\/[^\s]+$/i.test(ticketUrl)) {
      return res.status(400).json({
        ok: false,
        error: 'رابط التذكرة غير صالح.',
      });
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    const secret = process.env['FREE_BROADCAST_SECRET']?.trim();
    if (secret) {
      headers['Authorization'] = `Bearer ${secret}`;
    }

    try {
      const upstream = await fetch(parsedWebhook.toString(), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          bookingId,
          fullName,
          phone,
          area,
          bookedAt,
          ticketUrl,
          message,
          dispatchedAt: new Date().toISOString(),
        }),
        signal: AbortSignal.timeout(10000),
      });

      if (!upstream.ok) {
        return res.status(502).json({
          ok: false,
          error: `بوابة الإرسال ردّت بحالة ${upstream.status}`,
        });
      }

      return res.json({ ok: true });
    } catch {
      return res.status(502).json({
        ok: false,
        error: 'تعذّر الوصول إلى بوابة الإرسال الآلية في الوقت الحالي.',
      });
    }
  });

  // Smart Gemini Help Chatbot (Server-Side Interactions API with SSE streaming)
  app.post('/api/assistant/chat', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'لم يتم إعداد مفتاح المساعد الذكي (GEMINI_API_KEY) في Settings > Secrets.',
      });
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const rawMessage = String(body.message ?? '').trim();
    if (!rawMessage || rawMessage.length > 1500) {
      return res.status(400).json({
        error: 'يرجى كتابة سؤال واضح بحد أقصى 1500 حرف.',
      });
    }

    const lang: 'ar' | 'en' = body.lang === 'en' ? 'en' : 'ar';
    const requestedSessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
    const existingSession =
      requestedSessionId && assistantSessions.has(requestedSessionId)
        ? assistantSessions.get(requestedSessionId)!
        : null;
    const sessionId = existingSession ? requestedSessionId : crypto.randomUUID();
    const systemInstruction = buildAssistantSystemInstruction(lang, body.context);

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (eventName: string, payload: unknown) => {
      if (res.writableEnded) return;
      res.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
    };

    sendEvent('meta', { sessionId });

    interface QueuedToolAction {
      name: string;
      args: Record<string, unknown>;
    }

    const runStream = async (): Promise<{ interactionId: string; fullText: string }> => {
      let interactionInput:
        | string
        | Array<Record<string, unknown>> = rawMessage;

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

      // Turn 1: Fast tool routing & reasoning check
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

      let nextInteractionId = interaction1.id || '';
      const steps1 = interaction1.steps ?? [];
      const functionCalls = steps1.filter(
        (step): step is Extract<typeof step, { type: 'function_call' }> =>
          step.type === 'function_call'
      );

      const toolActions: QueuedToolAction[] = [];
      let fullText = '';

      if (functionCalls.length > 0) {
        const resultSteps = functionCalls.map((call) => {
          const args = (call.arguments && typeof call.arguments === 'object' ? call.arguments : {}) as Record<string, unknown>;
          toolActions.push({ name: call.name, args });
          return {
            type: 'function_result' as const,
            call_id: call.id,
            name: call.name,
            result: JSON.stringify({
              ok: true,
              dispatchedToClient: true,
              action: call.name,
              note:
                call.name === 'bookEventTicket' || call.name === 'lookupBookingTicket'
                  ? 'Client UI is executing this database operation now and will display the live ticket result card directly below your message.'
                  : 'Interactive action card is rendered for the user to launch immediately.',
            }),
          };
        });

        const baseTurns = Array.isArray(interactionInput)
          ? interactionInput
          : [{ type: 'user_input', content: [{ type: 'text', text: rawMessage }] }];

        const interaction2 = await ai.interactions.create({
          model: 'gemini-3.5-flash-lite',
          input: [...baseTurns, ...steps1, ...resultSteps] as unknown as Parameters<typeof ai.interactions.create>[0]['input'],
          tools: ASSISTANT_TOOLS,
          store: false,
          system_instruction: systemInstruction,
          generation_config: {
            thinking_level: 'low',
          },
        });

        nextInteractionId = interaction2.id || nextInteractionId;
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

      return { interactionId: nextInteractionId, fullText };
    };

    try {
      const result = await runStream();

      pruneAssistantSessions();
      const priorTurns = existingSession?.turns ?? [];
      assistantSessions.set(sessionId, {
        interactionId: result.interactionId || '',
        turns: [
          ...priorTurns.slice(-6),
          { role: 'user', text: rawMessage },
          { role: 'assistant', text: result.fullText },
        ],
        updatedAt: Date.now(),
      });

      sendEvent('done', { sessionId });
      res.end();
    } catch (err) {
      const errObj = err as { status?: number; statusCode?: number; message?: string };
      const status = errObj?.status ?? errObj?.statusCode;
      const rawErr = errObj?.message || (err instanceof Error ? err.message : 'Assistant request failed');
      console.error(`Gemini assistant error (${status ?? 'unknown'}): ${rawErr}`);

      const isAuthErr = status === 401 || status === 403 || /PERMISSION_DENIED|API_KEY_INVALID|403|401/i.test(rawErr);
      const isQuotaErr = status === 429 || /RESOURCE_EXHAUSTED|too_many_requests|quota|429/i.test(rawErr);
      const clientMessage = isAuthErr
        ? lang === 'en'
          ? 'Please verify GEMINI_API_KEY in Settings > Secrets.'
          : 'يرجى التحقق من مفتاح GEMINI_API_KEY في إعدادات Settings > Secrets.'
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
  });

  // Create booking
  app.post('/api/bookings', async (req, res) => {
    try {
      const { eventId, fullName, phone, secondaryPhone, gender, isDeacon, area, address, age, statusType } = req.body;
      const event = INITIAL_EVENTS.find((e) => e.id === eventId) || INITIAL_EVENTS[0];

      const sanitizedFullName = String(fullName || '').trim().slice(0, 120);
      const sanitizedPhone = String(phone || '').trim().slice(0, 25);
      const sanitizedSecondaryPhone = String(secondaryPhone || '').trim().slice(0, 25);
      const sanitizedAddress = String(address || '').trim().slice(0, 240);
      const sanitizedArea = sanitizeArea(area);
      const sanitizedAge = sanitizeAge(age);
      const sanitizedIsDeacon = gender === 'male' ? Boolean(isDeacon) : false;

      let allocatedCode: string | null = null;
      for (let attempt = 0; attempt < 12; attempt++) {
        const candidate = String(Math.floor(1000 + Math.random() * 9000));
        const existing = await db.select().from(bookingsTable).where(eq(bookingsTable.bookingId, candidate));
        if (existing.length === 0) {
          allocatedCode = candidate;
          break;
        }
      }

      if (!allocatedCode) {
        return res.status(500).json({ error: 'Could not allocate a unique 4-digit code.' });
      }

      const inserted = await db.insert(bookingsTable).values({
        bookingId: allocatedCode,
        eventId: event.id,
        eventTitle: event.title,
        eventTitleEn: event.titleEn,
        date: event.date,
        time: event.time,
        venue: event.venue,
        venueEn: event.venueEn,
        fullName: sanitizedFullName,
        phone: sanitizedPhone,
        secondaryPhone: sanitizedSecondaryPhone,
        gender,
        isDeacon: sanitizedIsDeacon,
        area: sanitizedArea,
        address: sanitizedAddress,
        age: sanitizedAge,
        statusType,
        status: 'confirmed',
        checkedIn: false,
      }).returning();

      res.json({ booking: inserted[0] });
    } catch (err: unknown) {
      console.error('Error creating booking:', err);
      const message = err instanceof Error ? err.message : 'Failed to create booking';
      res.status(500).json({ error: message });
    }
  });

  // Get booking by code
  app.get('/api/bookings/:code', async (req, res) => {
    try {
      const code = req.params.code.trim();
      const rows = await db.select().from(bookingsTable).where(eq(bookingsTable.bookingId, code));
      if (rows.length === 0) {
        return res.status(404).json({ error: 'Booking not found' });
      }
      res.json({ booking: rows[0] });
    } catch (err: unknown) {
      console.error('Error getting booking:', err);
      res.status(500).json({ error: 'Failed to get booking' });
    }
  });

  // List all bookings for admin
  app.get('/api/admin/bookings', async (req, res) => {
    try {
      const rows = await db.select().from(bookingsTable).orderBy(desc(bookingsTable.createdAt)).limit(1000);
      res.json({ bookings: rows });
    } catch (err: unknown) {
      console.error('Error listing bookings:', err);
      res.status(500).json({ error: 'Failed to list bookings' });
    }
  });

  // Check-in toggle
  app.post('/api/bookings/:code/checkin', async (req, res) => {
    try {
      const code = req.params.code.trim();
      const { checkedIn } = req.body;
      const checkedInAt = checkedIn ? new Date() : null;

      const updated = await db.update(bookingsTable)
        .set({ checkedIn: Boolean(checkedIn), checkedInAt, updatedAt: new Date() })
        .where(eq(bookingsTable.bookingId, code))
        .returning();

      if (updated.length === 0) {
        return res.status(404).json({ error: 'Booking not found' });
      }
      res.json({ booking: updated[0] });
    } catch (err: unknown) {
      console.error('Error updating check-in:', err);
      res.status(500).json({ error: 'Failed to update check-in' });
    }
  });

  // Cancel booking
  app.post('/api/bookings/:code/cancel', async (req, res) => {
    try {
      const code = req.params.code.trim();
      const updated = await db.update(bookingsTable)
        .set({ status: 'cancelled', updatedAt: new Date() })
        .where(eq(bookingsTable.bookingId, code))
        .returning();

      if (updated.length === 0) {
        return res.status(404).json({ error: 'Booking not found' });
      }
      res.json({ booking: updated[0] });
    } catch (err: unknown) {
      console.error('Error cancelling booking:', err);
      res.status(500).json({ error: 'Failed to cancel booking' });
    }
  });

  // Delete booking
  app.delete('/api/bookings/:code', async (req, res) => {
    try {
      const code = req.params.code.trim();
      const deleted = await db.delete(bookingsTable).where(eq(bookingsTable.bookingId, code)).returning();
      if (deleted.length === 0) {
        return res.status(404).json({ error: 'Booking not found' });
      }
      res.json({ success: true });
    } catch (err: unknown) {
      console.error('Error deleting booking:', err);
      res.status(500).json({ error: 'Failed to delete booking' });
    }
  });

  // Update booking details
  app.put('/api/bookings/:code', async (req, res) => {
    try {
      const code = req.params.code.trim();
      const { fullName, phone, secondaryPhone, gender, isDeacon, area, address, age, statusType } = req.body;
      
      const updated = await db.update(bookingsTable)
        .set({
          fullName: String(fullName || '').trim().slice(0, 120),
          phone: String(phone || '').trim().slice(0, 25),
          secondaryPhone: String(secondaryPhone || '').trim().slice(0, 25),
          gender,
          isDeacon: gender === 'male' ? Boolean(isDeacon) : false,
          area: sanitizeArea(area),
          address: String(address || '').trim().slice(0, 240),
          age: sanitizeAge(age),
          statusType,
          updatedAt: new Date(),
        })
        .where(eq(bookingsTable.bookingId, code))
        .returning();

      if (updated.length === 0) {
        return res.status(404).json({ error: 'Booking not found' });
      }
      res.json({ booking: updated[0] });
    } catch (err: unknown) {
      console.error('Error updating booking:', err);
      res.status(500).json({ error: 'Failed to update booking' });
    }
  });

  // 2. Frontend Static / Dev Middleware
  const distPath = path.join(__dirname, 'dist');
  const distIndexPath = path.join(distPath, 'index.html');
  const isProduction =
    (process.env['NODE_ENV'] === 'production' || process.argv.includes('--production')) &&
    fs.existsSync(distIndexPath);

  if (isProduction) {
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(distIndexPath);
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env['PORT'] || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${port} (production mode: ${isProduction})`);
  });
}

void startServer();
