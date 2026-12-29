import { AREA_OPTIONS } from '../data/areas';
import { Language } from '../types';

export interface SmartEventContext {
  churchName: string;
  eventTitle: string;
  eventSubtitle: string;
  eventDate: string;
  eventTime: string;
  doorsTime: string;
  venueShort: string;
  venueFull: string;
  admission: string;
  isBookingOpen: boolean;
  isCapacityFull: boolean;
  maxCapacity: number;
  bookedCount: number;
  lookupEnabled: boolean;
  allowEdit: boolean;
  allowCancel: boolean;
  areas: string[];
  segments: Array<{ number: string; title: string; desc: string }>;
}

export interface PendingBookingDraft {
  fullName?: string;
  phone?: string;
  gender?: 'male' | 'female';
  isDeacon?: boolean;
  area?: string;
  address?: string;
  age?: string;
  statusType?: 'student' | 'graduate';
}

export interface EngineToolAction {
  name:
    | 'bookEventTicket'
    | 'lookupBookingTicket'
    | 'navigateSiteSection'
    | 'openDeviceCommunication'
    | 'openExternalWebsite';
  args: Record<string, unknown>;
}

export interface EngineSource {
  url: string;
  title?: string;
}

export interface ConversationTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface EngineResult {
  replyText: string;
  actions: EngineToolAction[];
  sources: EngineSource[];
  nextDraft: PendingBookingDraft | null;
}

function toWesternDigits(input: string): string {
  return input
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

function normalizeArabic(input: string): string {
  return toWesternDigits(input)
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}\s:/.@+-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Safe recursive-descent arithmetic evaluator (zero eval / Function)
function tryEvaluateMath(rawInput: string): number | null {
  const normalized = toWesternDigits(rawInput)
    .replace(/[×xXفي]/g, (m) => (m === 'في' ? '*' : '*'))
    .replace(/[÷]/g, '/')
    .replace(/\bعلى\b/g, '/')
    .replace(/\bزائد\b/g, '+')
    .replace(/\bناقص\b/g, '-')
    .replace(/[,،]/g, '');

  // Check square root
  const sqrtMatch = normalized.match(/(?:جذر|sqrt)\s*\(?\s*([0-9]+(?:\.[0-9]+)?)\s*\)?/i);
  if (sqrtMatch) {
    const val = Math.sqrt(Number(sqrtMatch[1]));
    return Number.isInteger(val) ? val : Number(val.toFixed(4));
  }

  const match = normalized.match(/(?:^|\s)([0-9]+(?:\.[0-9]+)?(?:\s*[-+*/]\s*\(?\s*[0-9]+(?:\.[0-9]+)?\s*\)?)+)(?:\s|$|\?|؟)/);
  const exprSource = match ? match[1] : /^[0-9+\-*/().\s]+$/.test(normalized.trim()) ? normalized.trim() : '';
  if (!exprSource || !/[+\-*/]/.test(exprSource)) return null;

  const tokens = exprSource.replace(/\s+/g, '').match(/\d+(?:\.\d+)?|[+\-*/()]/);
  if (!tokens || tokens.join('') !== exprSource.replace(/\s+/g, '')) return null;

  let pos = 0;
  const parseExpr = (): number => {
    let val = parseTerm();
    while (tokens[pos] === '+' || tokens[pos] === '-') {
      const op = tokens[pos++];
      const rhs = parseTerm();
      val = op === '+' ? val + rhs : val - rhs;
    }
    return val;
  };
  const parseTerm = (): number => {
    let val = parseFactor();
    while (tokens[pos] === '*' || tokens[pos] === '/') {
      const op = tokens[pos++];
      const rhs = parseFactor();
      if (op === '/' && rhs === 0) throw new Error('div0');
      val = op === '*' ? val * rhs : val / rhs;
    }
    return val;
  };
  const parseFactor = (): number => {
    const tok = tokens[pos];
    if (tok === '(') {
      pos++;
      const inner = parseExpr();
      if (tokens[pos] !== ')') throw new Error('paren');
      pos++;
      return inner;
    }
    if (tok === '-') {
      pos++;
      return -parseFactor();
    }
    const num = Number(tok);
    if (!Number.isFinite(num)) throw new Error('nan');
    pos++;
    return num;
  };

  try {
    const res = parseExpr();
    if (pos !== tokens.length || !Number.isFinite(res)) return null;
    return Number.isInteger(res) ? res : Number(res.toFixed(4));
  } catch {
    return null;
  }
}

function tryConvertUnits(rawInput: string, isAr: boolean): string | null {
  const norm = normalizeArabic(rawInput);
  const match = norm.match(/(\d+(?:\.\d+)?)\s*(كم|كيلو|كيلومتر|متر|سم|سنتي|ساعة|ساعات|دقيقه|دقائق|كجم|جرام|درجه|فهرنهايت|km|m|cm|kg|g|c|f)\b/i);
  if (!match) return null;
  const val = Number(match[1]);
  const unit = match[2];
  if (!Number.isFinite(val)) return null;

  if (/^(كم|كيلو|كيلومتر|km)$/i.test(unit) && /(متر|ميل|m|mile)/i.test(norm)) {
    const meters = val * 1000;
    const miles = (val * 0.621371).toFixed(2);
    return isAr
      ? `**${val} كيلومتر** تساوي **${meters.toLocaleString()} متر** أو حوالي **${miles} ميل**.`
      : `**${val} km** equals **${meters.toLocaleString()} meters** or **${miles} miles**.`;
  }
  if (/^(متر|m)$/i.test(unit) && /(سم|سنتي|cm|كيلو|km)/i.test(norm)) {
    const cm = val * 100;
    return isAr ? `**${val} متر** تساوي **${cm} سم**.` : `**${val} m** equals **${cm} cm**.`;
  }
  if (/^(سم|سنتي|cm)$/i.test(unit) && /(متر|m)/i.test(norm)) {
    return isAr ? `**${val} سم** تساوي **${val / 100} متر**.` : `**${val} cm** equals **${val / 100} m**.`;
  }
  if (/^(كجم|كيلو|kg)$/i.test(unit) && /(جرام|g|باوند|رطل)/i.test(norm)) {
    return isAr
      ? `**${val} كجم** تساوي **${(val * 1000).toLocaleString()} جرام** (حوالي **${(val * 2.20462).toFixed(2)} رطل**).`
      : `**${val} kg** = **${(val * 1000).toLocaleString()} g** (~**${(val * 2.20462).toFixed(2)} lbs**).`;
  }
  return null;
}

function extractBookingFields(raw: string, existing: PendingBookingDraft | null): PendingBookingDraft {
  const draft: PendingBookingDraft = { ...(existing || {}) };
  const text = toWesternDigits(raw);
  const norm = normalizeArabic(raw);

  const phoneMatch = text.match(/(?:\+?2)?(01[0125][0-9]{8})/);
  if (phoneMatch) {
    draft.phone = phoneMatch[1];
  }

  const ageExplicit =
    norm.match(/(?:سن[يه]?|عمر[يه]?|age)\s*:?\s*(\d{2})\b/) ||
    norm.match(/\b(\d{2})\s*(?:سنه|عام|years?)\b/);
  if (ageExplicit) {
    const num = Number(ageExplicit[1]);
    if (num >= 10 && num <= 90) draft.age = String(num);
  }

  if (/(?:^|\s)(خريج|خريجه|متخرج|متخرجه|موظف|موظفه|مهندس|دكتور|شغال|graduate|alumni)(?=\s|$)/i.test(norm)) {
    draft.statusType = 'graduate';
  } else if (/(?:^|\s)(طالب|طالبه|جامعي|جامعيه|كليه|ثانوي|student|college)(?=\s|$)/i.test(norm)) {
    draft.statusType = 'student';
  }

  if (/(?:^|\s)(بنت|انثي|انسه|سيده|طالبه|خريجه|اسمها|female|girl)(?=\s|$)/i.test(norm)) {
    draft.gender = 'female';
    draft.isDeacon = false;
  } else if (/(?:^|\s)(ولد|ذكر|شاب|طالب|خريج|شماس|male|boy)(?=\s|$)/i.test(norm)) {
    draft.gender = 'male';
  }
  if (/(?:^|\s)(شماس|deacon)(?=\s|$)/i.test(norm)) {
    draft.gender = 'male';
    draft.isDeacon = true;
  }

  for (const area of AREA_OPTIONS) {
    const nArea = normalizeArabic(area.value);
    if (norm.includes(nArea)) {
      draft.area = area.value;
      break;
    }
  }
  if (!draft.area) {
    if (/(العشرين|التقسيم|الشوربجي|فيصل|eshreen|taqseem|shorbagy)/i.test(norm)) {
      draft.area = 'التقسيم والشوربجي والعشرين';
    } else if (/(الملكه|maleka)/i.test(norm)) {
      draft.area = 'الملكة';
    } else if (/(ابو زيد|zeid)/i.test(norm)) {
      draft.area = 'أبو زيد';
    } else if (/(ترعه|عبد العال|teraa)/i.test(norm)) {
      draft.area = 'ترعة عبد العال';
    } else if (/(الهرم|الجيزه|خارج|برا|haram|giza|outside)/i.test(norm)) {
      draft.area = 'منطقة خارجهم';
    }
  }

  const nameMatch =
    raw.match(/(?:اسمي|الاسم|باسم|اسم)\s*[:：]?\s*([\p{L}\s]{3,45}?)(?=\s+(?:رقم|تليفون|موبايل|هاتف|من\s|سن|عمر|طالب|خريج|شاب|بنت|ولد|01)|\s*$|[،,])/u) ||
    raw.match(/(?:name is|name|for)\s+([a-zA-Z\s]{3,45}?)(?=\s+(?:phone|age|from|01)|\s*$|[,.])/i);
  if (nameMatch?.[1]) {
    const cleaned = nameMatch[1].trim();
    if (cleaned.length >= 3 && !/(تذكره|حفله|العيد|الكنيسه)/i.test(cleaned)) {
      draft.fullName = cleaned;
    }
  } else if (existing && !draft.fullName) {
    const stripped = raw
      .replace(/01[0125][0-9]{8}/g, '')
      .replace(/\b\d{2}\b/g, '')
      .replace(/(?:سنه|سن|عام|من|في|طالب|طالبه|خريج|خريجه|شاب|بنت|ولد|شماس|العشرين|الملكه|ابو زيد|ترعه عبد العال|خارجهم|رقم|تليفون|موبايل)/gi, '')
      .trim();
    if (/^[\p{L}\s]{4,40}$/u.test(stripped) && stripped.split(/\s+/).length >= 2) {
      draft.fullName = stripped;
    }
  }

  return draft;
}

const KNOWN_SITES: Array<{ keywords: RegExp; url: string; labelAr: string; labelEn: string }> = [
  { keywords: /(يوتيوب|youtube)/i, url: 'https://www.youtube.com', labelAr: 'يوتيوب (YouTube)', labelEn: 'YouTube' },
  { keywords: /(جوجل|غوغل|google)/i, url: 'https://www.google.com', labelAr: 'جوجل (Google)', labelEn: 'Google' },
  { keywords: /(فيسبوك|فيس بوك|facebook)/i, url: 'https://www.facebook.com', labelAr: 'فيسبوك (Facebook)', labelEn: 'Facebook' },
  { keywords: /(انستجرام|انستغرام|انستا|instagram)/i, url: 'https://www.instagram.com', labelAr: 'إنستجرام (Instagram)', labelEn: 'Instagram' },
  { keywords: /(تيك توك|تيكتوك|tiktok)/i, url: 'https://www.tiktok.com', labelAr: 'تيك توك (TikTok)', labelEn: 'TikTok' },
  { keywords: /(تويتر|twitter|\bx\.com\b)/i, url: 'https://x.com', labelAr: 'منصة X (تويتر)', labelEn: 'X (Twitter)' },
  { keywords: /(ويكيبيديا|wikipedia)/i, url: 'https://ar.wikipedia.org', labelAr: 'ويكيبيديا (Wikipedia)', labelEn: 'Wikipedia' },
  { keywords: /(تيليجرام|تليجرام|telegram)/i, url: 'https://web.telegram.org', labelAr: 'تيليجرام (Telegram)', labelEn: 'Telegram' },
  { keywords: /(جيت هاب|جيتهاب|github)/i, url: 'https://github.com', labelAr: 'جيت هاب (GitHub)', labelEn: 'GitHub' },
  { keywords: /(لينكد ان|لينكدان|linkedin)/i, url: 'https://www.linkedin.com', labelAr: 'لينكدإن (LinkedIn)', labelEn: 'LinkedIn' },
  { keywords: /(امازون|amazon)/i, url: 'https://www.amazon.eg', labelAr: 'أمازون مصر', labelEn: 'Amazon Egypt' },
  { keywords: /(نون|noon)/i, url: 'https://www.noon.com/egypt-ar', labelAr: 'نون مصر', labelEn: 'Noon Egypt' },
  { keywords: /(سكك حديد|القطارات|قطار|railway)/i, url: 'https://obs.enr.gov.eg', labelAr: 'سكك حديد مصر', labelEn: 'Egypt Railways' },
  { keywords: /(مصر للطيران|egyptair)/i, url: 'https://www.egyptair.com', labelAr: 'مصر للطيران', labelEn: 'EgyptAir' },
];

async function fetchLiveWeather(cityQuery: string, isAr: boolean): Promise<string | null> {
  try {
    const cleanCity = cityQuery.trim() || 'Cairo';
    const geoRes = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cleanCity)}&count=1&language=${isAr ? 'ar' : 'en'}`,
      { signal: AbortSignal.timeout(4500) }
    );
    if (!geoRes.ok) return null;
    const geoJson = (await geoRes.json()) as {
      results?: Array<{ name: string; latitude: number; longitude: number }>;
    };
    const place = geoJson.results?.[0];
    if (!place) return null;

    const wRes = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1`,
      { signal: AbortSignal.timeout(4500) }
    );
    if (!wRes.ok) return null;
    const wJson = (await wRes.json()) as {
      current?: { temperature_2m: number; relative_humidity_2m: number; wind_speed_10m: number };
      daily?: { temperature_2m_max?: number[]; temperature_2m_min?: number[] };
    };
    if (!wJson.current) return null;

    const temp = Math.round(wJson.current.temperature_2m);
    const humidity = wJson.current.relative_humidity_2m;
    const wind = Math.round(wJson.current.wind_speed_10m);
    const hi = wJson.daily?.temperature_2m_max?.[0];
    const lo = wJson.daily?.temperature_2m_min?.[0];

    if (isAr) {
      return `**حالة الطقس الآن في ${place.name}:**\n- درجة الحرارة: **${temp}° مئوية**${hi !== undefined && lo !== undefined ? ` (العظمى ${Math.round(hi)}° / الصغرى ${Math.round(lo)}°)` : ''}\n- الرطوبة: **${humidity}%**\n- سرعة الرياح: **${wind} كم/س**`;
    }
    return `**Live Weather in ${place.name}:**\n- Temperature: **${temp}°C**${hi !== undefined && lo !== undefined ? ` (High ${Math.round(hi)}° / Low ${Math.round(lo)}°)` : ''}\n- Humidity: **${humidity}%**\n- Wind: **${wind} km/h**`;
  } catch {
    return null;
  }
}

async function fetchLiveCurrency(amount: number, fromCode: string, toCode: string, isAr: boolean): Promise<string | null> {
  try {
    const res = await fetch(`https://open.er-api.com/v6/latest/${encodeURIComponent(fromCode)}`, {
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { rates?: Record<string, number> };
    const rate = data.rates?.[toCode];
    if (!rate) return null;
    const converted = (amount * rate).toFixed(2);
    if (isAr) {
      return `**سعر الصرف الآن:**\n- **${amount} ${fromCode}** = **${converted} ${toCode}** (بسعر **1 ${fromCode} = ${rate.toFixed(2)} ${toCode}**).`;
    }
    return `**Live Exchange Rate:**\n- **${amount} ${fromCode}** = **${converted} ${toCode}** (**1 ${fromCode} = ${rate.toFixed(2)} ${toCode}**).`;
  } catch {
    return null;
  }
}

// Strict Wikipedia lookup: ONLY triggered by explicit encyclopedic questions AND checks title relevance so zero random news ever appears!
async function fetchStrictWikipediaAnswer(
  topicRaw: string,
  preferArabic: boolean
): Promise<{ text: string; source: EngineSource } | null> {
  const cleanSearch = topicRaw
    .replace(/^(من هو|من هي|من هم|ما هو|ما هي|ما معنى|يعني ايه|احكيلي عن|قولي معلومات عن|معلومات عن|تاريخ|تعريف|who is|what is|what are|define|history of)\s+/i, '')
    .replace(/[؟?!.،]/g, '')
    .trim();
  if (!cleanSearch || cleanSearch.length < 2) return null;

  const queryWords = normalizeArabic(cleanSearch)
    .split(/\s+/)
    .filter((w) => w.length >= 2);
  if (queryWords.length === 0) return null;

  const langsToTry = preferArabic ? ['ar', 'en'] : ['en', 'ar'];
  for (const wikiLang of langsToTry) {
    try {
      const searchUrl = `https://${wikiLang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(cleanSearch)}&utf8=1&format=json&origin=*&srlimit=1`;
      const sRes = await fetch(searchUrl, { signal: AbortSignal.timeout(3500) });
      if (!sRes.ok) continue;
      const sJson = (await sRes.json()) as {
        query?: { search?: Array<{ title: string }> };
      };
      const title = sJson.query?.search?.[0]?.title;
      if (!title) continue;

      const normTitle = normalizeArabic(title);
      const hasRelevantMatch = queryWords.some((qw) => normTitle.includes(qw));
      if (!hasRelevantMatch) continue;

      const summaryUrl = `https://${wikiLang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`;
      const sumRes = await fetch(summaryUrl, { signal: AbortSignal.timeout(3500) });
      if (!sumRes.ok) continue;
      const sumJson = (await sumRes.json()) as {
        title?: string;
        extract?: string;
        type?: string;
        content_urls?: { desktop?: { page?: string } };
      };
      if (!sumJson.extract || sumJson.type === 'disambiguation') continue;

      const pageUrl =
        sumJson.content_urls?.desktop?.page ||
        `https://${wikiLang}.wikipedia.org/wiki/${encodeURIComponent(title)}`;

      const cleanExtract =
        sumJson.extract.length > 460 ? `${sumJson.extract.slice(0, 450).trim()}...` : sumJson.extract;

      return {
        text: `**${sumJson.title || title}**\n${cleanExtract}`,
        source: {
          url: pageUrl,
          title: `Wikipedia — ${sumJson.title || title}`,
        },
      };
    } catch {
      continue;
    }
  }
  return null;
}

export async function runKeyFreeSmartAssistant(params: {
  message: string;
  lang: Language;
  ctx: SmartEventContext;
  pendingDraft: PendingBookingDraft | null;
  savedBookingsCount: number;
  history?: ConversationTurn[];
}): Promise<EngineResult> {
  const { message, lang, ctx, pendingDraft, savedBookingsCount, history = [] } = params;
  const isAr = lang === 'ar';
  const raw = message.trim();
  const norm = normalizeArabic(raw);
  const western = toWesternDigits(raw);

  const lastAssistantText = normalizeArabic(
    [...history].reverse().find((h) => h.role === 'assistant')?.text || ''
  );

  // 1. Identity / Meta-questions about the Chatbot itself or developer
  if (/(انت مين|مين انت|مين عملك|مين صممك|مين مطورك|بتعمل ايه|قدراتك|تقدر تساعدني في ايه|who are you|what can you do|who made you)/i.test(norm)) {
    return {
      replyText: isAr
        ? `أنا **Chatbot**، المساعد الشخصي لموقع **${ctx.eventTitle}** (تطوير وتصميم **كيرلس صفوت**).\n\nتقدر تطلب مني مباشرة:\n- **احجزلك تذكرة** في الحفلة هنا فوراً أو تستعلم عن أي تذكرة بكودها.\n- **أفتحلك تطبيق الهاتف** أو الواتساب أو أي موقع خارجي زي يوتيوب وجوجل.\n- **أجاوبك بدقة** عن تفاصيل ومكان الحفلة والفقرات، حسابات ورياضيات، تحويل وحدات، الطقس، وأسعار العملات.`
        : `I am **Chatbot**, your personal assistant for **${ctx.eventTitle}** (designed by **Kirollos Safwat**).\n\nI can:\n- **Book your free ticket** directly or look up any 4-digit ticket code.\n- **Launch your Phone app**, WhatsApp, or external websites.\n- **Answer directly** about event details, math, unit conversions, weather, and live exchange rates.`,
      actions: [],
      sources: [],
      nextDraft: null,
    };
  }

  // 2. Abort booking wizard if user changes their mind
  if (pendingDraft && /(لغ|مش عايز احجز|سيبك|تراجع|لا شكرا|cancel|nevermind|stop)/i.test(norm)) {
    return {
      replyText: isAr
        ? 'ولا يهمك، وقفت خطوة الحجز! لو احتجت تحجز أو تسأل عن أي حاجة تانية أنا موجود.'
        : 'No problem, I paused the booking! Let me know whenever you want help with anything else.',
      actions: [],
      sources: [],
      nextDraft: null,
    };
  }

  // 3. Conversational Follow-ups using context from the previous turn!
  const isShortFollowUp = norm.split(/\s+/).length <= 4;
  if (isShortFollowUp) {
    if (/^(طيب |طب )?(فين|المكان|العنوان|اروح ازاي|فين بالضبط)/i.test(norm)) {
      return {
        replyText: isAr
          ? `المكان في **${ctx.venueShort}** — **${ctx.venueFull}**.\nتقدر تركب مترو **فيصل** أو **الجيزة** (الخط الثاني) ومنه مواصلة مباشرة لشارع العشرين، أو تفتح اللوكيشن على الخريطة من هنا:`
          : `It takes place at **${ctx.venueShort}** — **${ctx.venueFull}**. Tap below to open directions:`,
        actions: [{ name: 'navigateSiteSection', args: { target: 'maps' } }],
        sources: [],
        nextDraft: pendingDraft,
      };
    }
    if (/^(طيب |طب )?(امتي|الساعه كام|ميعاد|يوم ايه)/i.test(norm)) {
      return {
        replyText: isAr
          ? `الموعد يوم **${ctx.eventDate}** الساعة **${ctx.eventTime}** (${ctx.doorsTime}).`
          : `It is on **${ctx.eventDate}** at **${ctx.eventTime}** (${ctx.doorsTime}).`,
        actions: [],
        sources: [],
        nextDraft: pendingDraft,
      };
    }
    if (/^(طيب |طب )?(بكام|مجاني|السعر|فلوس)/i.test(norm)) {
      return {
        replyText: isAr
          ? `الدخول **${ctx.admission}** — مفيش أي رسوم خالص، كل اللي بتحتاجه بس تحجز تذكرتك المجانية وتاخد كود الدخول.`
          : `Entry is **${ctx.admission}** — completely free! You just need a free reservation code.`,
        actions: ctx.isBookingOpen && !ctx.isCapacityFull ? [{ name: 'navigateSiteSection', args: { target: 'book_now' } }] : [],
        sources: [],
        nextDraft: pendingDraft,
      };
    }
    if (/^(اه|ايوه|تمام|ماشي|يلا|اوكي|اوك|ok|yes|yeah)$/i.test(norm) && /احجز|تذكره|حجز/.test(lastAssistantText)) {
      return {
        replyText: isAr
          ? `يلا بينا! ابعتلي اسمك ورقم موبايلك والمنطقة والسن والنوع (طالب ولا خريج) وأنا أسجللك التذكرة فوراً، أو افتح نموذج الحجز من هنا:`
          : `Let's do it! Send your name, phone, area, age, and status (student/graduate), or open the quick booking form below:`,
        actions: [{ name: 'navigateSiteSection', args: { target: 'book_now' } }],
        sources: [],
        nextDraft: pendingDraft || {},
      };
    }
  }

  // 4. 4-digit ticket lookup code
  const ticketKeyword = /(تذكر[ته]?|كود|حجز|استعلام|ticket|code|lookup|check)/i.test(norm);
  const fourDigitMatch = western.match(/\b([0-9]{4})\b/);
  if (fourDigitMatch && (ticketKeyword || western.trim() === fourDigitMatch[1])) {
    const code = fourDigitMatch[1];
    return {
      replyText: isAr
        ? `حاضر، هفحصلك التذكرة رقم **#${code}** دلوقتي من قاعدة البيانات:`
        : `Checking ticket **#${code}** right now:`,
      actions: [{ name: 'lookupBookingTicket', args: { code } }],
      sources: [],
      nextDraft: null,
    };
  }

  // 5. Device communication commands (Phone Dialer, WhatsApp, SMS, Email)
  const phoneNumMatch = western.match(/(?:\+?2)?(01[0125][0-9]{8}|\+?[0-9]{7,14})/);
  const emailMatch = raw.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);

  if (/(برنامج الهاتف|تطبيق الهاتف|الهاتف|المكالمات|اتصل|مكالمه|رن على|كلم رقم|dialer|phone app|call )/i.test(norm)) {
    const targetNum = phoneNumMatch?.[1] || '';
    return {
      replyText: isAr
        ? targetNum
          ? `تقدر تتصل بالرقم **${targetNum}** بضغطة واحدة من الزر أدناه (هيفتح تطبيق الهاتف على جهازك فوراً):`
          : `جهزتلك زر فتح **برنامج الهاتف** على جهازك، اضغط عليه وهيفتحلك لوحة الاتصال مباشرة:`
        : targetNum
        ? `Tap below to call **${targetNum}** from your Phone app:`
        : `Tap below to open your device's **Phone Dialer**:`,
      actions: [
        {
          name: 'openDeviceCommunication',
          args: {
            kind: 'phone',
            target: targetNum,
            label: isAr
              ? targetNum
                ? `اتصال بـ ${targetNum}`
                : 'فتح برنامج الهاتف الآن'
              : targetNum
              ? `Call ${targetNum}`
              : 'Open Phone App',
          },
        },
      ],
      sources: [],
      nextDraft: pendingDraft,
    };
  }

  if (/(واتساب|واتس|whatsapp)/i.test(norm)) {
    const targetNum = phoneNumMatch?.[1] || '';
    return {
      replyText: isAr
        ? `اضغط على الزر أدناه لفتح **واتساب** مباشرة:`
        : `Tap below to open **WhatsApp** directly:`,
      actions: [
        {
          name: 'openDeviceCommunication',
          args: {
            kind: 'whatsapp',
            target: targetNum,
            label: isAr ? 'فتح واتساب الآن' : 'Open WhatsApp',
          },
        },
      ],
      sources: [],
      nextDraft: pendingDraft,
    };
  }

  if (emailMatch || /(ابعت ايميل|افتح البريد|الايميل|send email|open mail)/i.test(norm)) {
    const targetEmail = emailMatch?.[1] || '';
    return {
      replyText: isAr
        ? `تقدر تفتح تطبيق **البريد الإلكتروني** مباشرة من الزر ده:`
        : `Tap below to open your **Email** client:`,
      actions: [
        {
          name: 'openDeviceCommunication',
          args: {
            kind: 'email',
            target: targetEmail,
            label: isAr ? 'فتح البريد الإلكتروني' : 'Open Email App',
          },
        },
      ],
      sources: [],
      nextDraft: pendingDraft,
    };
  }

  // 6. Language switching
  if (/(غير اللغ[هة].*انجليزي|حول.*انجليزي|حول اللغه انجليزي|switch to english)/i.test(norm)) {
    return {
      replyText: 'Done! I switched the website language to **English**.',
      actions: [{ name: 'navigateSiteSection', args: { target: 'lang_en' } }],
      sources: [],
      nextDraft: pendingDraft,
    };
  }
  if (/(غير اللغ[هة].*عربي|حول.*عربي|حول اللغه عربي|switch to arabic)/i.test(norm)) {
    return {
      replyText: 'تمام! حولت لغة الموقع إلى **العربية** فوراً.',
      actions: [{ name: 'navigateSiteSection', args: { target: 'lang_ar' } }],
      sources: [],
      nextDraft: pendingDraft,
    };
  }

  // 7. Explicit Website / Search Requests
  const directDomainMatch = raw.match(/\b((?:https?:\/\/)?(?:www\.)?[a-zA-Z0-9-]+\.[a-zA-Z]{2,}(?:\/[^\s]*)?)\b/);
  if (directDomainMatch && !emailMatch) {
    const url = directDomainMatch[1].startsWith('http')
      ? directDomainMatch[1]
      : `https://${directDomainMatch[1]}`;
    return {
      replyText: isAr
        ? `جهزتلك رابط فتح **${directDomainMatch[1]}** مباشرة:`
        : `Here is your direct link to open **${directDomainMatch[1]}**:`,
      actions: [
        {
          name: 'openExternalWebsite',
          args: {
            url,
            label: directDomainMatch[1].replace(/^https?:\/\//, ''),
            description: isAr ? 'فتح الموقع في علامة تبويب جديدة' : 'Open in a new tab',
          },
        },
      ],
      sources: [],
      nextDraft: pendingDraft,
    };
  }

  const ytSearchMatch = raw.match(/(?:يوتيوب|youtube).*?(?:عن|على|دور على|ابحث عن|ترنيم[هة]|فيديو|اغني[هة]|for|search)\s+(.+)$/i);
  if (ytSearchMatch?.[1]) {
    const q = ytSearchMatch[1].trim();
    return {
      replyText: isAr ? `جهزتلك بحث مباشر على **يوتيوب** عن **${q}**:` : `Direct **YouTube** search for **${q}**:`,
      actions: [
        {
          name: 'openExternalWebsite',
          args: {
            url: `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
            label: isAr ? `بحث يوتيوب: ${q}` : `YouTube: ${q}`,
            description: 'youtube.com',
          },
        },
      ],
      sources: [],
      nextDraft: pendingDraft,
    };
  }

  for (const site of KNOWN_SITES) {
    if (site.keywords.test(norm) && /(افتح|خش|ادخل|روح|موقع|لينك|رابط|عايز|open|go to|visit|launch)/i.test(norm)) {
      return {
        replyText: isAr
          ? `اتفضل رابط فتح **${site.labelAr}** مباشرة:`
          : `Tap below to open **${site.labelEn}**:`,
        actions: [
          {
            name: 'openExternalWebsite',
            args: {
              url: site.url,
              label: isAr ? site.labelAr : site.labelEn,
              description: site.url.replace(/^https?:\/\//, ''),
            },
          },
        ],
        sources: [],
        nextDraft: pendingDraft,
      };
    }
  }

  const openSitePhrase = raw.match(/(?:افتح\s+لي|افتحلي|افتح|خش\s+على|ادخل\s+على|open\s+website|open\s+site)\s+(?:موقع\s+)?(.+)$/i);
  if (
    openSitePhrase?.[1] &&
    !/(الحجز|التذكره|كود|البرنامج|الفقرات|حجوزاتي|الهاتف|المكالمات|الخريطه)/i.test(norm)
  ) {
    const targetName = openSitePhrase[1].trim();
    return {
      replyText: isAr
        ? `جهزتلك رابط سريع للوصول إلى **${targetName}**:`
        : `Here is your quick link to reach **${targetName}**:`,
      actions: [
        {
          name: 'openExternalWebsite',
          args: {
            url: `https://www.google.com/search?q=${encodeURIComponent(targetName)}`,
            label: isAr ? `الانتقال إلى ${targetName}` : `Go to ${targetName}`,
            description: 'google.com',
          },
        },
      ],
      sources: [],
      nextDraft: pendingDraft,
    };
  }

  // 8. Conversational & Direct In-Chat Booking Wizard (Firestore)
  const wantsToBook =
    /(احجز|حجز|تذكره جديده|عايز احجز|سجلني|سجل لي|book|reserve|register)/i.test(norm) &&
    !/(عد[لإ]|لغي|الغي|استعلام|نسيت|كود|حجوزاتي|edit|cancel|lookup|my)/i.test(norm);

  if (wantsToBook || pendingDraft) {
    const changedTopic =
      !wantsToBook &&
      pendingDraft &&
      (/(الطقس|الجو|الدولار|من هو|ما هو|افتح|كود|البرنامج|الميعاد|المكان|خرائط|حساب|سنه|مواليد|كم|كام|اكتب|باسورد|عامل ايه|ازيك)/i.test(norm) ||
        tryEvaluateMath(raw) !== null ||
        tryConvertUnits(raw, isAr) !== null);

    if (!changedTopic) {
      if (!ctx.isBookingOpen || ctx.isCapacityFull) {
        return {
          replyText: isAr
            ? ctx.isCapacityFull
              ? `للأسف العدد اكتمل بالكامل في **${ctx.eventTitle}** (${ctx.bookedCount} حجز) والحجز مقفول حالياً.`
              : `الحجز في **${ctx.eventTitle}** مقفول حالياً من قِبل الإدارة.`
            : `Booking for **${ctx.eventTitle}** is currently closed or full.`,
          actions: [],
          sources: [],
          nextDraft: null,
        };
      }

      const updatedDraft = extractBookingFields(raw, pendingDraft);
      const hasName = Boolean(updatedDraft.fullName && updatedDraft.fullName.length >= 2);
      const hasPhone = Boolean(updatedDraft.phone);

      if (hasName && hasPhone) {
        const finalArea = updatedDraft.area || AREA_OPTIONS[0].value;
        const finalGender = updatedDraft.gender || 'male';
        const finalAge = updatedDraft.age || '20';
        const finalStatus = updatedDraft.statusType || 'student';

        return {
          replyText: isAr
            ? `تمام يا **${updatedDraft.fullName}**! بسجّلك التذكرة الآن في قاعدة البيانات، وهيظهرلك كارت التذكرة بالكود والـ QR حالاً:`
            : `Got it **${updatedDraft.fullName}**! Issuing your ticket right now:`,
          actions: [
            {
              name: 'bookEventTicket',
              args: {
                fullName: updatedDraft.fullName,
                phone: updatedDraft.phone,
                gender: finalGender,
                isDeacon: Boolean(updatedDraft.isDeacon),
                area: finalArea,
                address: updatedDraft.address || finalArea,
                age: finalAge,
                statusType: finalStatus,
              },
            },
          ],
          sources: [],
          nextDraft: null,
        };
      }

      const missing: string[] = [];
      if (!hasName) missing.push(isAr ? 'الاسم بالكامل' : 'Full name');
      if (!hasPhone) missing.push(isAr ? 'رقم الموبايل (01xxxxxxxxx)' : 'Mobile number');
      if (!updatedDraft.area) missing.push(isAr ? 'المنطقة' : 'Area');
      if (!updatedDraft.age) missing.push(isAr ? 'السن' : 'Age');

      return {
        replyText: isAr
          ? `${hasName ? `تمام يا **${updatedDraft.fullName}**، ` : ''}عشان أكمّلك الحجز فوراً هنا ابعتلي:\n- ${missing.join('\n- ')}\nأو اضغط على الزر أدناه لفتح صفحة الحجز:`
          : `To finish your ticket here, send:\n- ${missing.join('\n- ')}\nOr open the booking form:`,
        actions: [{ name: 'navigateSiteSection', args: { target: 'book_now' } }],
        sources: [],
        nextDraft: updatedDraft,
      };
    }
  }

  // 9. Smart Event FAQs (Companions, Edit/Cancel, Lost Code, Directions, Deacon, Target Audience, Capacity)
  if (
    /(اجيب صحاب|معايا صحاب|صاحبي|احجز لحد تاني|اكتر من تذكره|تذكرتين|اتنين|اسره|friend|someone else|multiple)/i.test(norm) &&
    !/(اكتب|رساله|دعوه|تهنئه|معايده|invitation|write)/i.test(norm)
  ) {
    return {
      replyText: isAr
        ? `أيوه طبعاً! تقدر تحجز لصاحبك أو لأي شخص معاك، بس لازم لكل فرد **تذكرة منفصلة** باسمه ورقمه عشان كل واحد ياخد كود مكوّن من 4 أرقام و QR للدخول. تحب تحجزله دلوقتي؟`
        : `Yes! You can reserve for friends too — just create one separate free ticket per person so each gets a unique 4-digit code & QR pass.`,
      actions: ctx.isBookingOpen && !ctx.isCapacityFull ? [{ name: 'navigateSiteSection', args: { target: 'book_now' } }] : [],
      sources: [],
      nextDraft: null,
    };
  }

  if (/(كود التعريف|استعلام|نسيت الكود|الكود ضاع|عدل.*تذكر|تعديل|الغي.*تذكر|الغاء|lookup|edit|cancel ticket)/i.test(norm)) {
    const editInfo = ctx.allowEdit
      ? isAr
        ? 'متاح تعديل البيانات'
        : 'editing is enabled'
      : isAr
      ? 'التعديل مقفول حالياً'
      : 'editing is disabled';
    const cancelInfo = ctx.allowCancel
      ? isAr
        ? 'ومتاح إلغاء الحجز'
        : 'cancellation is enabled'
      : isAr
      ? 'الإلغاء مقفول حالياً'
      : 'cancellation is disabled';

    return {
      replyText: isAr
        ? `من صفحة **كود التعريف** تقدر تشوف تذكرتك وتحفظ الـ QR (حالياً: ${editInfo} ${cancelInfo}).\n\nلو فاكر الـ 4 أرقام ابعتهملي هنا وهجيبلك التذكرة فوراً، أو افتح الصفحة من الزر ده:`
        : `Via **Ticket Lookup** you can view & print your QR pass (${editInfo}, ${cancelInfo}). Send your 4-digit code here or tap below:`,
      actions: ctx.lookupEnabled ? [{ name: 'navigateSiteSection', args: { target: 'lookup' } }] : [],
      sources: [],
      nextDraft: null,
    };
  }

  if (/(حجوزاتي|تذاكري|الحجوزات المحفوظه|my tickets|my bookings)/i.test(norm)) {
    return {
      replyText:
        savedBookingsCount > 0
          ? isAr
            ? `عندك **${savedBookingsCount}** حجز محفوظ على الجهاز ده، اضغط أدناه لفتحه:`
            : `You have **${savedBookingsCount}** saved booking(s):`
          : isAr
          ? `مفيش حجوزات محفوظة على المتصفح ده؛ لو معاك كودك ابعتهولي أو اضغط على صفحة الحجز:`
          : `No saved bookings on this browser yet — send your 4-digit code or book a ticket:`,
      actions: [
        savedBookingsCount > 0
          ? { name: 'navigateSiteSection', args: { target: 'my_tickets' } }
          : { name: 'navigateSiteSection', args: { target: 'book_now' } },
      ],
      sources: [],
      nextDraft: null,
    };
  }

  if (/(مترو|مواصلات|اروح ازاي|تركب ايه|طريق|metro|directions|how to go)/i.test(norm)) {
    return {
      replyText: isAr
        ? `أسهل طريق إلى **${ctx.venueFull}**:\n- اركب مترو الخط الثاني وانزل محطة **فيصل** أو **الجيزة**.\n- من هناك خد أي مواصلة في شارع فيصل أو شارع العشرين لحد **${ctx.venueShort}**.\n\nوتقدر تفتح الموقع مباشرة على الخرائط:`
        : `To reach **${ctx.venueFull}**, take Metro Line 2 to **Faisal** or **Giza** station, then local transport along Faisal / Al-Eshreen St. Open Maps below:`,
      actions: [{ name: 'navigateSiteSection', args: { target: 'maps' } }],
      sources: [],
      nextDraft: null,
    };
  }

  if (/(برنامج|فقرات|هيكون في[ه ]ايه|محتوي|مسرح|سكتش|ترانيم|program|segments|schedule)/i.test(norm)) {
    const segList = ctx.segments.map((s) => `- **${s.number}. ${s.title}**: ${s.desc}`).join('\n');
    return {
      replyText: isAr
        ? `**فقرات ${ctx.eventTitle}:**\n${segList}\n\nالميعاد: **${ctx.eventDate}** — **${ctx.eventTime}** (${ctx.doorsTime}).`
        : `**${ctx.eventTitle} Program:**\n${segList}\n\nTime: **${ctx.eventDate}** at **${ctx.eventTime}**.`,
      actions: [{ name: 'navigateSiteSection', args: { target: 'program' } }],
      sources: [],
      nextDraft: null,
    };
  }

  if (/(فين|مكان|عنوان|لوكيشن|خريطه|كنيسه|where|venue|location|address|map)/i.test(norm)) {
    return {
      replyText: isAr
        ? `**مكان الحفلة:**\n- **${ctx.venueShort}** — ${ctx.venueFull}\n- الميعاد: **${ctx.eventDate}** الساعة **${ctx.eventTime}**`
        : `**Venue:** ${ctx.venueShort} — ${ctx.venueFull} on **${ctx.eventDate}** at **${ctx.eventTime}**.`,
      actions: [{ name: 'navigateSiteSection', args: { target: 'maps' } }],
      sources: [],
      nextDraft: null,
    };
  }

  if (/(ميعاد|امتي|ساعه كام|يوم ايه|تاريخ|التذكره بكام|سعر|مجاني|كم مكان|فاضل|متاح|باقي قد ايه|when|date|time|price|free|capacity)/i.test(norm)) {
    const capacityLine =
      ctx.maxCapacity > 0
        ? isAr
          ? `متاح **${Math.max(0, ctx.maxCapacity - ctx.bookedCount)}** مكان من إجمالي **${ctx.maxCapacity}**`
          : `**${Math.max(0, ctx.maxCapacity - ctx.bookedCount)}** seats left of **${ctx.maxCapacity}**`
        : isAr
        ? `الحجز مفتوح حالياً (**${ctx.bookedCount}** مسجل حتى الآن)`
        : `Booking is open (**${ctx.bookedCount}** registered)`;

    return {
      replyText: isAr
        ? `**تفاصيل ${ctx.eventTitle}:**\n- **التاريخ:** ${ctx.eventDate}\n- **الموعد:** ${ctx.eventTime} (${ctx.doorsTime})\n- **المكان:** ${ctx.venueShort} — ${ctx.venueFull}\n- **التكلفة:** ${ctx.admission}\n- **الحالة:** ${capacityLine}`
        : `**${ctx.eventTitle} Details:**\n- **Date:** ${ctx.eventDate}\n- **Time:** ${ctx.eventTime} (${ctx.doorsTime})\n- **Venue:** ${ctx.venueShort} — ${ctx.venueFull}\n- **Admission:** ${ctx.admission}\n- **Status:** ${capacityLine}`,
      actions: ctx.isBookingOpen && !ctx.isCapacityFull ? [{ name: 'navigateSiteSection', args: { target: 'book_now' } }] : [],
      sources: [],
      nextDraft: null,
    };
  }

  // 10. Built-in Smart Utilities (Math, Units, Age from Birth Year, Passwords, Writing Invitations/Greetings, Random Choice)
  const birthYearMatch = western.match(/(?:مواليد|اتولد|سنه|birth|born)\s*(\b19[4-9][0-9]\b|\b20[0-2][0-9]\b)/i);
  if (birthYearMatch && /(عمر|سن|كام سنه|age|how old)/i.test(norm)) {
    const birthYear = Number(birthYearMatch[1]);
    const currentYear = new Date().getFullYear();
    const age = currentYear - birthYear;
    if (age >= 0 && age <= 110) {
      return {
        replyText: isAr
          ? `مواليد **${birthYear}** عمره في سنة ${currentYear} حوالي **${age} سنة**.`
          : `Someone born in **${birthYear}** is around **${age} years old** in ${currentYear}.`,
        actions: [],
        sources: [],
        nextDraft: null,
      };
    }
  }

  const unitRes = tryConvertUnits(raw, isAr);
  if (unitRes) {
    return { replyText: unitRes, actions: [], sources: [], nextDraft: null };
  }

  const percentMatch = western.match(/(\d+(?:\.\d+)?)\s*%\s*(?:من|of)\s*(\d+(?:\.\d+)?)/i);
  if (percentMatch) {
    const pct = Number(percentMatch[1]);
    const base = Number(percentMatch[2]);
    const val = Number(((pct / 100) * base).toFixed(4));
    return {
      replyText: isAr ? `**${pct}%** من **${base}** تساوي **${val}**.` : `**${pct}%** of **${base}** = **${val}**.`,
      actions: [],
      sources: [],
      nextDraft: null,
    };
  }

  const mathRes = tryEvaluateMath(raw);
  if (mathRes !== null) {
    return {
      replyText: isAr ? `الناتج هو: **${mathRes}**` : `The result is: **${mathRes}**`,
      actions: [],
      sources: [],
      nextDraft: null,
    };
  }

  // Generate strong password
  if (/(باسورد|كلمه سر|كلمه مرور|password)/i.test(norm) && /(اعمل|ولد|اقتراح|قوي|جديد|generate|create|strong)/i.test(norm)) {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%&*';
    const arr = new Uint32Array(14);
    crypto.getRandomValues(arr);
    const pwd = Array.from(arr, (n) => chars[n % chars.length]).join('');
    return {
      replyText: isAr
        ? `عملتلك كلمة سر قوية وعشوائية من 14 خانة:\n**${pwd}**\n(تقدر تنسخها من زر النسخ بالأسفل وتحتفظ بيها في مكان آمن).`
        : `Here is a strong 14-character password:\n**${pwd}**`,
      actions: [],
      sources: [],
      nextDraft: null,
    };
  }

  // Coin flip / Random number
  if (/(ملك ولا كتابه|قرعه|coin flip)/i.test(norm)) {
    const flip = Math.random() < 0.5 ? (isAr ? 'ملك' : 'Heads') : (isAr ? 'كتابة' : 'Tails');
    return {
      replyText: isAr ? `النتيجة طلعت: **${flip}**!` : `Coin flip result: **${flip}**!`,
      actions: [],
      sources: [],
      nextDraft: null,
    };
  }

  const randRange = western.match(/(?:رقم عشوائي|اختار رقم|random).*?(\d+)\s*(?:ل|الي|الى|-|to)\s*(\d+)/i);
  if (randRange) {
    const min = Math.min(Number(randRange[1]), Number(randRange[2]));
    const max = Math.max(Number(randRange[1]), Number(randRange[2]));
    const pick = Math.floor(min + Math.random() * (max - min + 1));
    return {
      replyText: isAr
        ? `اخترتلك الرقم العشوائي: **${pick}** (ما بين ${min} و ${max}).`
        : `Random pick: **${pick}** (between ${min} and ${max}).`,
      actions: [],
      sources: [],
      nextDraft: null,
    };
  }

  // Word / Character counter
  const countMatch = raw.match(/(?:عد الكلمات|كام كلمه|عدد الكلمات|count words)\s*[:：]?\s*(.+)$/is);
  if (countMatch?.[1]) {
    const target = countMatch[1].trim();
    const words = target.split(/\s+/).filter(Boolean).length;
    const chars = target.length;
    return {
      replyText: isAr
        ? `النص ده يحتوي على **${words} كلمة** و **${chars} حرف**.`
        : `That text has **${words} words** and **${chars} characters**.`,
      actions: [],
      sources: [],
      nextDraft: null,
    };
  }

  // Write an invitation or feast greeting message
  if (/(اكتبلي|اكتب لي|رساله|دعوه|تهنئه|معايده|توصيه|invitation|greeting|write a message)/i.test(norm) && /(حفله|عيد|صاحبي|عزومه|كنيسه|event|feast|friend)/i.test(norm)) {
    const inviteMsg = isAr
      ? `أهلاً يا صديقي! بمناسبة العيد حابب أعزمك تحضر معايا **${ctx.eventTitle}** في **${ctx.venueShort}** (${ctx.venueFull}) يوم **${ctx.eventDate}** الساعة **${ctx.eventTime}**. الدخول مجاني تماماً والبرنامج مليان فقرات جميلة! تقدر تحجز تذكرتك في دقيقة وتيجي نعيد سوا.`
      : `Hey friend! Come join me at **${ctx.eventTitle}** at **${ctx.venueShort}** on **${ctx.eventDate}** at **${ctx.eventTime}**. Entry is completely free!`;
    return {
      replyText: isAr
        ? `كتبتلك رسالة دعوة جاهزة لصاحبك تقدر تبعتها على طول:\n\n«${inviteMsg}»`
        : `Here is a ready-to-send invitation:\n\n"${inviteMsg}"`,
      actions: [
        {
          name: 'openDeviceCommunication',
          args: {
            kind: 'whatsapp',
            target: '',
            message: inviteMsg,
            label: isAr ? 'إرسال الدعوة عبر واتساب' : 'Share via WhatsApp',
          },
        },
      ],
      sources: [],
      nextDraft: null,
    };
  }

  // 11. Today's Date & Current Time
  if (/(النهارده كام|التاريخ النهارده|الساعه كام|اليوم ايه|today date|current time)/i.test(norm)) {
    const now = new Date();
    const formatted = new Intl.DateTimeFormat(isAr ? 'ar-EG' : 'en-US', {
      dateStyle: 'full',
      timeStyle: 'short',
      timeZone: 'Africa/Cairo',
    }).format(now);
    return {
      replyText: isAr ? `التاريخ والتوقيت الآن في القاهرة: **${formatted}**` : `Current Cairo time: **${formatted}**`,
      actions: [],
      sources: [],
      nextDraft: null,
    };
  }

  // 12. Live Weather Lookup (ONLY when explicitly asked about weather)
  if (/(الطقس|الجو|درج[هة] الحراره|weather|temperature|forecast)/i.test(norm)) {
    const cityMatch = norm.match(/(?:في|ب|in)\s+([\p{L}\s]{2,24})/u);
    const cityMap: Record<string, string> = {
      القاهره: 'Cairo',
      الجيزه: 'Giza',
      فيصل: 'Giza',
      الاسكندريه: 'Alexandria',
      اسكندريه: 'Alexandria',
      المنصوره: 'Mansoura',
      طنطا: 'Tanta',
      اسيوط: 'Asyut',
      اسوان: 'Aswan',
      الاقصر: 'Luxor',
      شرم: 'Sharm El Sheikh',
      الغردقه: 'Hurghada',
    };
    const rawCity = cityMatch?.[1]?.trim() || 'Cairo';
    const resolvedCity = cityMap[rawCity] || rawCity;
    const weatherText = await fetchLiveWeather(resolvedCity, isAr);
    if (weatherText) {
      return {
        replyText: weatherText,
        actions: [],
        sources: [{ url: 'https://open-meteo.com', title: 'Open-Meteo Live Weather' }],
        nextDraft: null,
      };
    }
  }

  // 13. Live Currency Converter (ONLY when explicitly asked about currency)
  if (/(سعر الدولار|الدولار|اليورو|الريال|الدرهم|جنيه استرليني|سعر الصرف|usd|eur|sar|aed|gbp|exchange rate)/i.test(norm)) {
    const amtMatch = western.match(/(\d+(?:\.\d+)?)/);
    const amount = amtMatch ? Number(amtMatch[1]) : 1;
    const fromCode = /(يورو|eur)/i.test(norm)
      ? 'EUR'
      : /(ريال|sar)/i.test(norm)
      ? 'SAR'
      : /(درهم|aed)/i.test(norm)
      ? 'AED'
      : /(استرليني|gbp)/i.test(norm)
      ? 'GBP'
      : 'USD';
    const rateText = await fetchLiveCurrency(amount, fromCode, 'EGP', isAr);
    if (rateText) {
      return {
        replyText: rateText,
        actions: [],
        sources: [{ url: 'https://www.exchangerate-api.com', title: 'Live Exchange Rates' }],
        nextDraft: null,
      };
    }
  }

  // 14. Natural Egyptian Arabic Conversation & Reactions
  if (/^(اهلا|اهلين|ازيك|ازيكم|السلام عليكم|صباح الخير|مساء الخير|هاي|هالو|مرحبا|عامل ايه|اخبارك|نورت|صباحو|مساؤه|hi|hello|hey)/i.test(norm)) {
    return {
      replyText: isAr
        ? `أهلاً بيك ومنور! أنا كويس تمام، أخبارك إنت إيه؟ قولي حابب نعمل إيه النهارده — سواء تحجز تذكرة، تسأل عن الحفلة، أو أي موضوع تاني في بالك.`
        : `Hello! Doing great — how can I help you today?`,
      actions: [],
      sources: [],
      nextDraft: null,
    };
  }

  if (/(تمام|الحمد لله|كويس|زي الفل|ميه ميه|حلو|عظيم|ممتاز|شاطر|ذكي|جامد|nice|good|great|smart)/i.test(norm) && norm.split(/\s+/).length <= 5) {
    return {
      replyText: isAr
        ? `سعيد جداً إن الأمور تمام! لو حابب تسأل أو تنفذ أي حاجة تانية أنا جاهز في أي وقت.`
        : `Glad to hear that! Let me know if there's anything else I can do for you.`,
      actions: [],
      sources: [],
      nextDraft: null,
    };
  }

  if (/(شكرا|متشكر|تسلم|ربنا يباركك|يعطيك العافيه|thanks|thank you)/i.test(norm)) {
    return {
      replyText: isAr
        ? `العفو يا غالي، ربنا يفرح قلبك! لو احتجت أي مساعدة في أي وقت ابعتلي.`
        : `You're very welcome! Anytime you need help, I'm right here.`,
      actions: [],
      sources: [],
      nextDraft: null,
    };
  }

  // 15. Explicit Encyclopedic Fact Query (Strictly validated title match — NEVER dumps random news!)
  const isExplicitEncyclopediaAsk = /^(من هو|من هي|من هم|ما هو|ما هي|ما معنى|يعني ايه|احكيلي عن|قولي معلومات عن|معلومات عن|تاريخ|تعريف|who is|what is|what are|define|history of)\s+/i.test(norm);
  if (isExplicitEncyclopediaAsk) {
    const wikiAnswer = await fetchStrictWikipediaAnswer(raw, isAr || /[\u0600-\u06FF]/.test(raw));
    if (wikiAnswer) {
      return {
        replyText: wikiAnswer.text,
        actions: [],
        sources: [wikiAnswer.source],
        nextDraft: null,
      };
    }
  }

  // 16. Direct, Honest, Conversational Clarification Focused on the User's Exact Prompt (NO random news/links!)
  return {
    replyText: isAr
      ? `فهمت إنك بتتكلم عن «${raw.slice(0, 70)}»، بس عشان أجاوبك على سؤالك بالضبط من غير تخمين:\nوضحلي تقصد إيه تحديداً أو تحب أعملك فيها إيه؟\n\n(وتقدر كمان تسألني مباشرة عن تفاصيل **${ctx.eventTitle}**، حجز أو مراجعة تذكرة، فتح الهاتف/المواقع، حسابات وتحويلات، الطقس، أو تعريف أي مصطلح).`
      : `I got that you're asking about "${raw.slice(0, 70)}" — could you share a tiny bit more detail so I answer your exact question accurately without guessing?`,
    actions: [],
    sources: [],
    nextDraft: null,
  };
}
