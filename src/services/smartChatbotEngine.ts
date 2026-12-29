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
    .replace(/[×xX]/g, '*')
    .replace(/[÷]/g, '/')
    .replace(/[,،]/g, '');

  const match = normalized.match(/(?:^|\s)([0-9]+(?:\.[0-9]+)?(?:\s*[-+*/]\s*\(?\s*[0-9]+(?:\.[0-9]+)?\s*\)?)+)(?:\s|$|\?)/);
  const exprSource = match ? match[1] : /^[0-9+\-*/().\s]+$/.test(normalized.trim()) ? normalized.trim() : '';
  if (!exprSource || !/[+\-*/]/.test(exprSource)) return null;

  const tokens = exprSource.replace(/\s+/g, '').match(/\d+(?:\.\d+)?|[+\-*/()]/g);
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

function extractBookingFields(raw: string, existing: PendingBookingDraft | null): PendingBookingDraft {
  const draft: PendingBookingDraft = { ...(existing || {}) };
  const text = toWesternDigits(raw);
  const norm = normalizeArabic(raw);

  // Phone (Egyptian mobile 01x...)
  const phoneMatch = text.match(/(?:\+?2)?(01[0125][0-9]{8})/);
  if (phoneMatch) {
    draft.phone = phoneMatch[1];
  }

  // Age
  const ageExplicit =
    norm.match(/(?:سن[يه]?|عمر[يه]?|age)\s*:?\s*(\d{2})\b/) ||
    norm.match(/\b(\d{2})\s*(?:سنه|عام|years?)\b/);
  if (ageExplicit) {
    const num = Number(ageExplicit[1]);
    if (num >= 10 && num <= 90) draft.age = String(num);
  }

  // Status type (avoid ASCII \b around Arabic letters)
  if (/(?:^|\s)(خريج|خريجه|متخرج|متخرجه|موظف|موظفه|مهندس|دكتور|شغال|graduate|alumni)(?=\s|$)/i.test(norm)) {
    draft.statusType = 'graduate';
  } else if (/(?:^|\s)(طالب|طالبه|جامعي|جامعيه|كليه|ثانوي|student|college)(?=\s|$)/i.test(norm)) {
    draft.statusType = 'student';
  }

  // Gender & Deacon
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

  // Area match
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

  // Name extraction
  const nameMatch =
    raw.match(/(?:اسمي|الاسم|باسم|اسم)\s*[:：]?\s*([\p{L}\s]{3,45}?)(?=\s+(?:رقم|تليفون|موبايل|هاتف|من\s|سن|عمر|طالب|خريج|شاب|بنت|ولد|01)|\s*$|[،,])/u) ||
    raw.match(/(?:name is|name|for)\s+([a-zA-Z\s]{3,45}?)(?=\s+(?:phone|age|from|01)|\s*$|[,.])/i);
  if (nameMatch?.[1]) {
    const cleaned = nameMatch[1].trim();
    if (cleaned.length >= 3 && !/(تذكره|حفله|العيد|الكنيسه)/i.test(cleaned)) {
      draft.fullName = cleaned;
    }
  } else if (existing && !draft.fullName) {
    // If user is replying during booking wizard with a plain 2-3 word name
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
  { keywords: /(تذكرتي|tazkarti)/i, url: 'https://www.tazkarti.com', labelAr: 'موقع تذكرتي', labelEn: 'Tazkarti' },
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
      results?: Array<{ name: string; country?: string; latitude: number; longitude: number }>;
    };
    const place = geoJson.results?.[0];
    if (!place) return null;

    const wRes = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1`,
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
      return `**حالة الطقس الآن في ${place.name}**\n- درجة الحرارة الحالية: **${temp}° مئوية**${hi !== undefined && lo !== undefined ? ` (العظمى ${Math.round(hi)}° / الصغرى ${Math.round(lo)}°)` : ''}\n- نسبة الرطوبة: **${humidity}%**\n- سرعة الرياح: **${wind} كم/س**`;
    }
    return `**Live Weather in ${place.name}**\n- Current temperature: **${temp}°C**${hi !== undefined && lo !== undefined ? ` (High ${Math.round(hi)}° / Low ${Math.round(lo)}°)` : ''}\n- Humidity: **${humidity}%**\n- Wind speed: **${wind} km/h**`;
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
      return `**سعر الصرف المباشر**\n- **${amount} ${fromCode}** ≈ **${converted} ${toCode}** (بسعر **1 ${fromCode} = ${rate.toFixed(2)} ${toCode}**).`;
    }
    return `**Live Exchange Rate**\n- **${amount} ${fromCode}** ≈ **${converted} ${toCode}** (**1 ${fromCode} = ${rate.toFixed(2)} ${toCode}**).`;
  } catch {
    return null;
  }
}

async function fetchWikipediaAnswer(
  queryRaw: string,
  preferArabic: boolean
): Promise<{ text: string; source: EngineSource } | null> {
  const cleanSearch = queryRaw
    .replace(/^(من هو|من هي|من هم|ما هو|ما هي|ما معنى|يعني ايه|احكيلي عن|قولي عن|معلومات عن|عايز اعرف عن|حدثني عن|بحث عن|who is|what is|what are|tell me about|explain)\s+/i, '')
    .replace(/[؟?!.،]/g, '')
    .trim();
  if (!cleanSearch || cleanSearch.length < 2) return null;

  const langsToTry = preferArabic ? ['ar', 'en'] : ['en', 'ar'];

  for (const wikiLang of langsToTry) {
    try {
      const searchUrl = `https://${wikiLang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(cleanSearch)}&utf8=1&format=json&origin=*&srlimit=1`;
      const sRes = await fetch(searchUrl, { signal: AbortSignal.timeout(4500) });
      if (!sRes.ok) continue;
      const sJson = (await sRes.json()) as {
        query?: { search?: Array<{ title: string }> };
      };
      const title = sJson.query?.search?.[0]?.title;
      if (!title) continue;

      const summaryUrl = `https://${wikiLang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`;
      const sumRes = await fetch(summaryUrl, { signal: AbortSignal.timeout(4500) });
      if (!sumRes.ok) continue;
      const sumJson = (await sumRes.json()) as {
        title?: string;
        extract?: string;
        content_urls?: { desktop?: { page?: string } };
      };
      if (!sumJson.extract) continue;

      const pageUrl =
        sumJson.content_urls?.desktop?.page ||
        `https://${wikiLang}.wikipedia.org/wiki/${encodeURIComponent(title)}`;

      const cleanExtract = sumJson.extract.length > 480
        ? `${sumJson.extract.slice(0, 470).trim()}...`
        : sumJson.extract;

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
}): Promise<EngineResult> {
  const { message, lang, ctx, pendingDraft, savedBookingsCount } = params;
  const isAr = lang === 'ar';
  const raw = message.trim();
  const norm = normalizeArabic(raw);
  const western = toWesternDigits(raw);

  // 1. Check for 4-digit ticket lookup code
  const ticketKeyword = /(تذكر[ته]?|كود|حجز|استعلام|ticket|code|lookup|check)/i.test(norm);
  const fourDigitMatch = western.match(/\b([0-9]{4})\b/);
  if (fourDigitMatch && (ticketKeyword || western.trim() === fourDigitMatch[1])) {
    const code = fourDigitMatch[1];
    return {
      replyText: isAr
        ? `جاري فحص التذكرة رقم **#${code}** من قاعدة البيانات وعرض تفاصيلها حالاً:`
        : `Checking ticket **#${code}** in the database now:`,
      actions: [{ name: 'lookupBookingTicket', args: { code } }],
      sources: [],
      nextDraft: null,
    };
  }

  // 2. Device communication commands (Phone Dialer, WhatsApp, SMS, Email)
  const phoneNumMatch = western.match(/(?:\+?2)?(01[0125][0-9]{8}|\+?[0-9]{7,14})/);
  const emailMatch = raw.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);

  if (/(برنامج الهاتف|تطبيق الهاتف|الهاتف|المكالمات|اتصل|مكالمه|رن على|كلم رقم|dialer|phone app|call )/i.test(norm)) {
    const targetNum = phoneNumMatch?.[1] || '';
    return {
      replyText: isAr
        ? targetNum
          ? `جهزتلك زر الاتصال المباشر بالرقم **${targetNum}**، اضغط عليه لفتح تطبيق الهاتف فوراً:`
          : `جهزتلك زر فتح **برنامج الهاتف** على جهازك، اضغط على الزر أدناه وهيفتح معاك فوراً:`
        : targetNum
        ? `Ready to call **${targetNum}** — tap below to open your Phone app:`
        : `Tap below to open your device's **Phone Dialer** right away:`,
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
        ? `جهزتلك رابط فتح **واتساب** مباشرة، اضغط على الزر أدناه:`
        : `Here is your direct **WhatsApp** launch button:`,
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
        ? `جهزتلك زر فتح **البريد الإلكتروني** مباشرة، اضغط أدناه:`
        : `Tap below to launch your **Email** app:`,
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

  // 3. Language switching
  if (/(غير اللغ[هة].*انجليزي|حول.*انجليزي|english|switch to english)/i.test(norm)) {
    return {
      replyText: 'Sure! I switched the website language to **English** right away.',
      actions: [{ name: 'navigateSiteSection', args: { target: 'lang_en' } }],
      sources: [],
      nextDraft: pendingDraft,
    };
  }
  if (/(غير اللغ[هة].*عربي|حول.*عربي|بالعربي|switch to arabic)/i.test(norm)) {
    return {
      replyText: 'تمام! حولتلك لغة الموقع إلى **العربية** فوراً.',
      actions: [{ name: 'navigateSiteSection', args: { target: 'lang_ar' } }],
      sources: [],
      nextDraft: pendingDraft,
    };
  }

  // 4. External Websites & Search Launcher
  const directDomainMatch = raw.match(/\b((?:https?:\/\/)?(?:www\.)?[a-zA-Z0-9-]+\.[a-zA-Z]{2,}(?:\/[^\s]*)?)\b/);
  if (directDomainMatch && !emailMatch) {
    const url = directDomainMatch[1].startsWith('http')
      ? directDomainMatch[1]
      : `https://${directDomainMatch[1]}`;
    return {
      replyText: isAr
        ? `أمرك! جهزتلك رابط فتح الموقع مباشرة في علامة تبويب جديدة:`
        : `Here is your direct link to open the website:`,
      actions: [
        {
          name: 'openExternalWebsite',
          args: {
            url,
            label: directDomainMatch[1].replace(/^https?:\/\//, ''),
            description: isAr ? 'اضغط لفتح الموقع مباشرة' : 'Click to open website',
          },
        },
      ],
      sources: [],
      nextDraft: pendingDraft,
    };
  }

  // YouTube / Google explicit search intent
  const ytSearchMatch = raw.match(/(?:يوتيوب|youtube).*?(?:عن|على|دور على|ابحث عن|ترنيم[هة]|فيديو|اغني[هة]|for|search)\s+(.+)$/i);
  if (ytSearchMatch?.[1]) {
    const q = ytSearchMatch[1].trim();
    return {
      replyText: isAr
        ? `جهزتلك بحث مباشر على **يوتيوب** عن: **${q}**`
        : `Ready to search **YouTube** for: **${q}**`,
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

  const googleSearchMatch = raw.match(/(?:دور|ابحث|سرش|جوجل|google|search)(?:\s+(?:في|على|on)\s+(?:جوجل|google))?\s+(?:عن|على|for|about)?\s*(.+)$/i);
  if (/(افتح جوجل|ابحث في جوجل|دور في جوجل|google search)/i.test(norm) && googleSearchMatch?.[1]) {
    const q = googleSearchMatch[1].trim();
    return {
      replyText: isAr
        ? `جهزتلك نتائج بحث **جوجل** عن **${q}** مباشرة:`
        : `Here is your **Google Search** shortcut for **${q}**:`,
      actions: [
        {
          name: 'openExternalWebsite',
          args: {
            url: `https://www.google.com/search?q=${encodeURIComponent(q)}`,
            label: isAr ? `بحث جوجل: ${q}` : `Google: ${q}`,
            description: 'google.com',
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
          ? `أمرك! اضغط على الكارت أدناه لفتح **${site.labelAr}** فوراً:`
          : `Tap below to open **${site.labelEn}** right away:`,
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

  // Generic "افتح موقع كذا" or "خش على كذا"
  const openSitePhrase = raw.match(/(?:افتح\s+لي|افتحلي|افتح|خش\s+على|ادخل\s+على|open\s+website|open\s+site)\s+(?:موقع\s+)?(.+)$/i);
  if (
    openSitePhrase?.[1] &&
    !/(الحجز|التذكره|كود|البرنامج|الفقرات|حجوزاتي|الهاتف|المكالمات|الخريطه)/i.test(norm)
  ) {
    const targetName = openSitePhrase[1].trim();
    return {
      replyText: isAr
        ? `جهزتلك رابط سريع للوصول إلى **${targetName}** مباشرة (ملاحظة: لأمانك المتصفح لا يتحكم تلقائياً بحسابات مواقع خارجية نيابة عنك، لكن تقدر تفتحه بضغطة واحدة):`
        : `Here is a quick link to reach **${targetName}** (for security, browsers don't automate third-party accounts, so tap to open directly):`,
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

  // 5. Conversational & Direct In-Chat Booking Wizard (Firestore!)
  const wantsToBook =
    /(احجز|حجز|تذكره جديده|عايز احجز|سجلني|سجل لي|book|reserve|register)/i.test(norm) &&
    !/(عد[لإ]|لغي|الغي|استعلام|نسيت|كود|حجوزاتي|edit|cancel|lookup|my)/i.test(norm);

  if (wantsToBook || pendingDraft) {
    // Allow cancelling the booking wizard if user changes topic completely to math/weather/wikipedia
    const explicitlyAbortDraft =
      !wantsToBook &&
      pendingDraft &&
      (/(الطقس|الجو|الدولار|من هو|ما هو|افتح|كود|البرنامج|الميعاد|المكان|خرائط)/i.test(norm) ||
        tryEvaluateMath(raw) !== null);

    if (!explicitlyAbortDraft) {
      if (!ctx.isBookingOpen || ctx.isCapacityFull) {
        return {
          replyText: isAr
            ? ctx.isCapacityFull
              ? `للأسف العدد اكتمل بالكامل في **${ctx.eventTitle}** (${ctx.bookedCount} حجز) والحجز اتقفل حالياً.`
              : `الحجز في **${ctx.eventTitle}** مغلق حالياً من قِبل الإدارة.`
            : ctx.isCapacityFull
            ? `Unfortunately **${ctx.eventTitle}** has reached full capacity.`
            : `Booking for **${ctx.eventTitle}** is currently closed.`,
          actions: [],
          sources: [],
          nextDraft: null,
        };
      }

      const updatedDraft = extractBookingFields(raw, pendingDraft);
      const hasName = Boolean(updatedDraft.fullName && updatedDraft.fullName.length >= 2);
      const hasPhone = Boolean(updatedDraft.phone);
      const hasEnoughInfo = hasName && hasPhone;

      if (hasEnoughInfo) {
        const finalArea = updatedDraft.area || AREA_OPTIONS[0].value;
        const finalGender = updatedDraft.gender || 'male';
        const finalAge = updatedDraft.age || '20';
        const finalStatus = updatedDraft.statusType || 'student';

        return {
          replyText: isAr
            ? `ممتاز! جاري تسجيل حجزك الآن في قاعدة البيانات باسم **${updatedDraft.fullName}**... هيظهرلك كارت التذكرة بالكود والـ QR حالاً:`
            : `Awesome! Creating your booking now for **${updatedDraft.fullName}** — your ticket code & QR will appear below:`,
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

      // Ask smartly for missing info + offer direct modal button
      const missing: string[] = [];
      if (!hasName) missing.push(isAr ? 'الاسم بالكامل' : 'Full name');
      if (!hasPhone) missing.push(isAr ? 'رقم الموبايل (01xxxxxxxxx)' : 'Mobile number');
      if (!updatedDraft.area) missing.push(isAr ? 'المنطقة (زي العشرين / الملكة / أبو زيد)' : 'Residential area');
      if (!updatedDraft.age) missing.push(isAr ? 'السن' : 'Age');

      return {
        replyText: isAr
          ? `أقدر أحجزلك التذكرة المجانية هنا فوراً! اكتبلي في رسالة واحدة:\n- ${missing.join('\n- ')}\nأو اضغط على الزر أدناه لفتح صفحة الحجز مباشرة:`
          : `I can book your free ticket right here! Just send me:\n- ${missing.join('\n- ')}\nOr tap below to open the booking form:`,
        actions: [{ name: 'navigateSiteSection', args: { target: 'book_now' } }],
        sources: [],
        nextDraft: updatedDraft,
      };
    }
  }

  // 6. Site Navigation (Program, Lookup, My Bookings, Maps)
  if (/(كود التعريف|استعلام|نسيت الكود|عدل.*تذكر|الغي.*تذكر|تعديل البيانات|lookup|manage ticket|edit booking)/i.test(norm)) {
    return {
      replyText: isAr
        ? `تقدر تشوف تذكرتك أو تعدّل بياناتها أو تلغيها من صفحة **كود التعريف** (ولو معاك الكود المكوّن من 4 أرقام ابعتهولي هنا وأنا أفتحهولك فوراً):`
        : `You can view, edit, or print your ticket anytime via **Ticket Lookup** (or send your 4-digit code right here):`,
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
            ? `عندك **${savedBookingsCount}** حجز محفوظ على الجهاز ده، اضغط أدناه لفتحه فوراً:`
            : `You have **${savedBookingsCount}** saved booking(s) on this device:`
          : isAr
          ? `مفيش حجوزات محفوظة على المتصفح ده حالياً؛ تقدر تحجز الآن أو تستعلم بكودك من كود التعريف:`
          : `No bookings saved on this browser yet — book a ticket or look up your 4-digit code:`,
      actions: [
        savedBookingsCount > 0
          ? { name: 'navigateSiteSection', args: { target: 'my_tickets' } }
          : { name: 'navigateSiteSection', args: { target: 'book_now' } },
      ],
      sources: [],
      nextDraft: null,
    };
  }

  // 7. Live Event Info Queries (Time, Venue/Maps, Program, Price/Capacity)
  if (/(برنامج|فقرات|هيكون في[ه ]ايه|محتوي|مسرح|سكتش|ترانيم|program|segments|schedule)/i.test(norm)) {
    const segList = ctx.segments.map((s) => `- **${s.number}. ${s.title}**: ${s.desc}`).join('\n');
    return {
      replyText: isAr
        ? `**برنامج وفقرات ${ctx.eventTitle}:**\n${segList}\n\nالميعاد: **${ctx.eventDate}** — **${ctx.eventTime}** (${ctx.doorsTime}).`
        : `**${ctx.eventTitle} Program:**\n${segList}\n\nTime: **${ctx.eventDate}** — **${ctx.eventTime}**.`,
      actions: [{ name: 'navigateSiteSection', args: { target: 'program' } }],
      sources: [],
      nextDraft: null,
    };
  }

  if (/(فين|مكان|عنوان|لوكيشن|خريطه|اروح ازاي|كنيسه|where|venue|location|address|map)/i.test(norm)) {
    return {
      replyText: isAr
        ? `**مكان الحفلة:**\n- **${ctx.venueShort}** — ${ctx.venueFull}\n- الموعد: **${ctx.eventDate}** الساعة **${ctx.eventTime}** (${ctx.doorsTime})\n\nتقدر تفتح الاتجاهات على خرائط جوجل من هنا:`
        : `**Event Venue:**\n- **${ctx.venueShort}** — ${ctx.venueFull}\n- Schedule: **${ctx.eventDate}** at **${ctx.eventTime}**\n\nOpen Google Maps directions below:`,
      actions: [{ name: 'navigateSiteSection', args: { target: 'maps' } }],
      sources: [],
      nextDraft: null,
    };
  }

  if (/(ميعاد|امتي|ساعه كام|يوم ايه|تاريخ|التذكره بكام|سعر|مجاني|كم مكان|فاضل|متاح|when|date|time|price|free|capacity)/i.test(norm)) {
    const capacityLine =
      ctx.maxCapacity > 0
        ? isAr
          ? `متبقي **${Math.max(0, ctx.maxCapacity - ctx.bookedCount)}** مكان من إجمالي **${ctx.maxCapacity}**`
          : `**${Math.max(0, ctx.maxCapacity - ctx.bookedCount)}** seats left out of **${ctx.maxCapacity}**`
        : isAr
        ? `الحجز مفتوح ومتاح حالياً (**${ctx.bookedCount}** مسجل حتى الآن)`
        : `Booking is open (**${ctx.bookedCount}** registered so far)`;

    return {
      replyText: isAr
        ? `**تفاصيل ${ctx.eventTitle}:**\n- **التاريخ:** ${ctx.eventDate}\n- **الموعد:** ${ctx.eventTime} (${ctx.doorsTime})\n- **المكان:** ${ctx.venueShort} — ${ctx.venueFull}\n- **الدخول:** ${ctx.admission}\n- **الحالة:** ${capacityLine}`
        : `**${ctx.eventTitle} Details:**\n- **Date:** ${ctx.eventDate}\n- **Time:** ${ctx.eventTime} (${ctx.doorsTime})\n- **Venue:** ${ctx.venueShort} — ${ctx.venueFull}\n- **Admission:** ${ctx.admission}\n- **Availability:** ${capacityLine}`,
      actions: ctx.isBookingOpen && !ctx.isCapacityFull ? [{ name: 'navigateSiteSection', args: { target: 'book_now' } }] : [],
      sources: [],
      nextDraft: null,
    };
  }

  // 8. Safe Built-in Math & Percentage Calculator
  const percentMatch = western.match(/(\d+(?:\.\d+)?)\s*%\s*(?:من|of)\s*(\d+(?:\.\d+)?)/i);
  if (percentMatch) {
    const pct = Number(percentMatch[1]);
    const base = Number(percentMatch[2]);
    const val = Number(((pct / 100) * base).toFixed(4));
    return {
      replyText: isAr
        ? `**${pct}%** من **${base}** تساوي **${val}**.`
        : `**${pct}%** of **${base}** equals **${val}**.`,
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

  // 9. Today's Date & Current Time
  if (/(النهارده كام|التاريخ النهارده|الساعه كام|اليوم ايه|today date|current time)/i.test(norm)) {
    const now = new Date();
    const formatted = new Intl.DateTimeFormat(isAr ? 'ar-EG' : 'en-US', {
      dateStyle: 'full',
      timeStyle: 'short',
      timeZone: 'Africa/Cairo',
    }).format(now);
    return {
      replyText: isAr ? `التوقيت والتاريخ الآن في القاهرة: **${formatted}**` : `Current Cairo date & time: **${formatted}**`,
      actions: [],
      sources: [],
      nextDraft: null,
    };
  }

  // 10. Live Weather Lookup (Open-Meteo, zero key!)
  if (/(الطقس|الجو|درج[هة] الحراره|برد|حر|مطر|weather|temperature)/i.test(norm)) {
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

  // 11. Live Currency Converter (open.er-api.com, zero key!)
  if (/(دولار|يورو|ريال|درهم|جنيه استرليني|سعر الصرف|usd|eur|sar|aed|gbp|currency|exchange)/i.test(norm)) {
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

  // 12. Conversational Greetings & Help Overview
  if (/^(اهلا|اهلين|ازيك|ازيكم|السلام عليكم|صباح الخير|مساء الخير|هاي|هالو|مرحبا|عامل ايه|اخبارك|تمام|شكرا|متشكر|تسلم|hi|hello|hey|thanks|thank you)/i.test(norm)) {
    if (/(شكرا|متشكر|تسلم|thanks|thank you)/i.test(norm)) {
      return {
        replyText: isAr
          ? 'العفو تحت أمرك في أي وقت! لو احتجت تحجز أو تسأل عن أي حاجة تانية أنا موجود.'
          : 'You are most welcome! Let me know anytime you need help.',
        actions: [],
        sources: [],
        nextDraft: null,
      };
    }
    return {
      replyText: isAr
        ? `أهلاً بيك! منور موقع **${ctx.eventTitle}**.\nأقدر أساعدك فوراً في:\n- حجز تذكرتك المجانية هنا مباشرة أو الاستعلام بكود التذكرة.\n- فتح تطبيق الهاتف / واتساب / أي موقع خارجي.\n- معرفة الطقس، أسعار العملات، الحسابات، أو البحث في أي معلومة عامة.`
        : `Welcome to **${ctx.eventTitle}**! I can book your ticket right here, look up any 4-digit code, launch your phone app or external websites, check live weather/exchange rates, or answer general knowledge questions.`,
      actions: ctx.isBookingOpen && !ctx.isCapacityFull ? [{ name: 'navigateSiteSection', args: { target: 'book_now' } }] : [],
      sources: [],
      nextDraft: null,
    };
  }

  // 13. Live Wikipedia Encyclopedia Fallback for ANY General Question (Zero API Key!)
  const wikiAnswer = await fetchWikipediaAnswer(raw, isAr || /[\u0600-\u06FF]/.test(raw));
  if (wikiAnswer) {
    return {
      replyText: wikiAnswer.text,
      actions: [
        {
          name: 'openExternalWebsite',
          args: {
            url: `https://www.google.com/search?q=${encodeURIComponent(raw)}`,
            label: isAr ? 'المزيد على جوجل' : 'More on Google',
            description: 'google.com',
          },
        },
      ],
      sources: [wikiAnswer.source],
      nextDraft: null,
    };
  }

  // 14. Smart Final Fallback with Instant Google Search Card
  return {
    replyText: isAr
      ? `سؤالك ممتاز! يمكنك فتح نتيجة البحث المباشرة على **جوجل** للحصول على تفاصيل كاملة حول «${raw.slice(0, 60)}»، أو اكتبلي سؤالك بصيغة أوضح (زي: طقس القاهرة، سعر الدولار، من هو ...، أو احجز لي تذكرة).`
      : `Great question! Tap below to view live **Google Search** results for "${raw.slice(0, 60)}", or ask about weather, exchange rates, encyclopedia facts, or booking your event ticket.`,
    actions: [
      {
        name: 'openExternalWebsite',
        args: {
          url: `https://www.google.com/search?q=${encodeURIComponent(raw)}`,
          label: isAr ? 'ابحث على جوجل الآن' : 'Search Google Now',
          description: raw.slice(0, 42),
        },
      },
    ],
    sources: [],
    nextDraft: null,
  };
}
