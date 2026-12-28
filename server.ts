import express from 'express';
import fs from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';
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
