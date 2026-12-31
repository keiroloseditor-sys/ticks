import { SiteConfig } from '../types/siteConfig';
import { DEFAULT_SITE_CONFIG } from '../data/defaultSiteConfig';

function escapeHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonForScript(obj: unknown): string {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

function buildFooterHtml(copyrightText: string, creditUrl: string, creditName: string): string {
  return `  <footer class="site-footer">
    <div class="footer-inner">
      <p class="footer-copy">${escapeHtml(copyrightText)}</p>
      <div class="footer-credit-wrap group-credit">
        <svg aria-hidden="true" viewBox="0 0 12 12" class="footer-star tiny-star" fill="currentColor">
          <path d="M6 0L7.35 4.65L12 6L7.35 7.35L6 12L4.65 7.35L0 6L4.65 4.65L6 0Z" />
        </svg>
        <span class="whitespace-nowrap">
          تطوير وتصميم
          <a href="${escapeHtml(creditUrl || 'https://www.instagram.com/kero_sfwat/?__pwa=1#')}" target="_blank" rel="noopener noreferrer" aria-label="حساب ${escapeHtml(creditName)}" class="footer-credit-link">
            <span class="footer-credit-name">${escapeHtml(creditName)}</span>
            <span aria-hidden="true" class="footer-credit-marker anim-highlighter"></span>
          </a>
        </span>
        <svg aria-hidden="true" viewBox="0 0 12 12" class="footer-star-delayed tiny-star" fill="currentColor">
          <path d="M6 0L7.35 4.65L12 6L7.35 7.35L6 12L4.65 7.35L0 6L4.65 4.65L6 0Z" />
        </svg>
      </div>
    </div>
  </footer>`;
}

function miniChristmasCardSvg(variant: 'snowy' | 'ivory' | 'sage' | 'polaroid' | 'crimson'): string {
  const palettes = {
    snowy: { bg: '#1B2A38', border: '#EBD392', accent: '#FACC15', win: '#EAE4D8' },
    ivory: { bg: '#F7F3EA', border: '#1E4635', accent: '#C83B45', win: '#DFD8C8' },
    sage: { bg: '#DCE5DA', border: '#2D4F3C', accent: '#D6A84E', win: '#F4F1EA' },
    polaroid: { bg: '#FBF8F1', border: '#B88D38', accent: '#8F1D27', win: '#E3DDD0' },
    crimson: { bg: '#6E141D', border: '#EBD392', accent: '#FACC15', win: '#F3ECE0' },
  }[variant];
  return `<svg viewBox="0 0 120 160" width="100%" style="display:block;border-radius:8px;aspect-ratio:3/4;" aria-hidden="true">
    <rect width="120" height="160" rx="8" fill="${palettes.bg}"/>
    <rect x="6" y="6" width="108" height="148" rx="5" fill="none" stroke="${palettes.border}" stroke-width="1.2" stroke-opacity="0.7"/>
    <circle cx="24" cy="18" r="4" fill="${palettes.accent}"/>
    <circle cx="96" cy="18" r="4" fill="${palettes.border}"/>
    <path d="M60 11 L62 17 L68 19 L62 21 L60 27 L58 21 L52 19 L58 17 Z" fill="${palettes.accent}"/>
    <rect x="18" y="34" width="84" height="82" rx="6" fill="${palettes.win}" stroke="#FFFFFF" stroke-width="2"/>
    <circle cx="60" cy="65" r="14" fill="#111113" fill-opacity="0.14"/>
    <path d="M34 116 C34 94 86 94 86 116 Z" fill="#111113" fill-opacity="0.14"/>
    <rect x="34" y="128" width="52" height="5" rx="2.5" fill="${palettes.border}" fill-opacity="0.65"/>
    <rect x="26" y="138" width="68" height="5" rx="2.5" fill="${palettes.border}" fill-opacity="0.45"/>
  </svg>`;
}

export function buildStandaloneWebsiteHtml(config: SiteConfig): string {
  const s = config.site;
  const p = config.program;
  const f = config.form;
  const festive = { ...DEFAULT_SITE_CONFIG.festive, ...(config.festive || {}) };
  const themePreset = config.theme?.preset || 'default';
  const themeAttr = themePreset !== 'default' ? ` data-site-theme="${escapeHtml(themePreset)}"` : '';
  const liveOrigin =
    typeof window !== 'undefined' && /^https?:\/\//i.test(window.location.origin)
      ? window.location.origin
      : '';
  const christmasWallUrl = liveOrigin ? `${liveOrigin}/christmas-wall` : '#christmas-wall';

  const segmentButtonsHtml = p.segments
    .map(
      (seg, idx) => `            <button type="button" class="seg-btn${idx === 0 ? ' is-active' : ''}" data-seg-idx="${idx}" aria-pressed="${idx === 0 ? 'true' : 'false'}">
              <div class="seg-row-top">
                <div class="seg-title-wrap">
                  <span class="seg-num font-mono tabular-nums">${escapeHtml(seg.number)}</span>
                  <h3 class="seg-title">${escapeHtml(seg.titleAr)}</h3>
                </div>
                <span class="seg-arrow" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>
                </span>
              </div>
              <p class="seg-desc">${escapeHtml(seg.descAr)}</p>
              <span class="prog-bar-fill" aria-hidden="true"></span>
            </button>`
    )
    .join('\n');

  const payloadJson = safeJsonForScript({
    site: s,
    form: f,
    program: p,
    theme: config.theme,
    festive,
    christmasWallUrl,
  });

  const footerBlock = buildFooterHtml(
    s.copyrightTextAr,
    s.developerCreditUrl,
    s.developerCreditNameAr
  );

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl"${themeAttr}>
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(s.heroTitleAr)} | ${escapeHtml(s.churchNameAr)}</title>
  <meta name="description" content="${escapeHtml(s.welcomeDescAr)}" />
  <meta property="og:title" content="${escapeHtml(s.heroTitleAr)} | ${escapeHtml(s.churchNameAr)}" />
  <meta property="og:description" content="${escapeHtml(s.welcomeDescAr)}" />
  <meta property="og:type" content="website" />
  <link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Aref+Ruqaa:wght@400;700&family=El+Messiri:wght@500;600;700&family=IBM+Plex+Sans+Arabic:wght@500;600;700&display=swap" rel="stylesheet" />

  <!--
    ==========================================================================
    النسخة الكاملة والمطابقة 100% للموقع الرسمي — كنيسة الملاك روفائيل بالعشرين فيصل
    تحتوي على نفس الخطوط (SF Arabic + خطوط التهنئة)، نفس الأنيميشن، نفس الألوان والتأثيرات،
    عداد واحتفالية رأس السنة 2027، إعلان وبانر شجرة الكريسماس،
    نفس فقرات برنامج الحفلة المتحركة، نفس صفحة الحجز، ونفس كود التعريف والتذكرة.
    ==========================================================================
  -->

  <style>
    /* ==================== 1. EXACT TYPOGRAPHY & FONTS ==================== */
    @font-face {
      font-family: 'SF Arabic';
      src: url('https://cdn.jsdelivr.net/npm/@fontpkg/sf-arabic/SF-Arabic.ttf') format('truetype');
      font-weight: 100 900;
      font-style: normal;
      font-display: swap;
    }

    @font-face {
      font-family: 'SF Pro Display';
      src: url('https://cdn.jsdelivr.net/npm/@fontpkg/sf-arabic/SF-Arabic.ttf') format('truetype');
      font-weight: 100 900;
      font-style: normal;
      font-display: swap;
    }

    :root {
      --bg: #F8F7F4;
      --ink: #111113;
      --accent: #FACC15;
      --surface: #FFFFFF;
      --surface-alt: #EFECE6;
      --border: rgba(17, 17, 19, 0.12);
      font-family: -apple-system, BlinkMacSystemFont, 'SF Arabic', 'SF Pro Text', 'SF Pro Display', 'SF Pro', 'Geeza Pro', system-ui, sans-serif;
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
    }

    [data-site-theme="royal"] { --bg: #F3F6FA; --accent: #2563EB; }
    [data-site-theme="emerald"] { --bg: #F2FAF6; --accent: #10B981; }
    [data-site-theme="crimson"] { --bg: #FDF5F5; --accent: #E11D48; }
    [data-site-theme="midnight"] { --bg: #F4F4F5; --accent: #18181B; }

    *, *::before, *::after {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    html {
      font-size: 16.5px;
      overflow-x: clip;
      max-width: 100%;
      scroll-behavior: smooth;
    }
    @media (min-width: 640px) {
      html { font-size: 17.5px; }
    }

    body, button, input, select, textarea, h1, h2, h3, h4, h5, h6, p, span, div, a, label, li {
      font-family: -apple-system, BlinkMacSystemFont, 'SF Arabic', 'SF Pro Text', 'SF Pro Display', 'SF Pro', 'Geeza Pro', system-ui, sans-serif !important;
    }

    .font-mono {
      font-family: -apple-system, BlinkMacSystemFont, 'SF Arabic', 'SF Pro', ui-monospace, 'SF Mono', monospace !important;
      font-feature-settings: "tnum" 1;
      font-variant-numeric: tabular-nums;
    }

    .tabular-nums { font-variant-numeric: tabular-nums; }
    .whitespace-nowrap { white-space: nowrap; }
    .hidden { display: none !important; }

    body {
      background-color: var(--bg);
      color: var(--ink);
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      overflow-x: clip;
      max-width: 100%;
    }

    ::selection {
      background: #FACC15;
      color: #111113;
    }

    /* ==================== 2. NEO-BRUTALIST SHADOWS & INTERACTIVE BUTTONS ==================== */
    .shadow-brutal-sm { box-shadow: 3px 3px 0 #111113; }
    .shadow-brutal { box-shadow: 4px 4px 0 #111113; }
    .shadow-brutal-md { box-shadow: 6px 6px 0 #111113; }
    .shadow-brutal-lg { box-shadow: 8px 8px 0 #111113; }
    .shadow-brutal-xl { box-shadow: 10px 10px 0 #111113; }
    @media (max-width: 639px) {
      .shadow-brutal-md { box-shadow: 4px 4px 0 #111113; }
      .shadow-brutal-lg { box-shadow: 5px 5px 0 #111113; }
      .shadow-brutal-xl { box-shadow: 6px 6px 0 #111113; }
    }

    /* Tactile Spring Button + Glossy Hover Sheen */
    .btn-brutal {
      position: relative;
      overflow: hidden;
      transition: transform 0.22s cubic-bezier(0.34, 1.56, 0.64, 1),
                  box-shadow 0.22s cubic-bezier(0.34, 1.56, 0.64, 1),
                  background-color 0.2s ease;
      will-change: transform, box-shadow;
    }
    .btn-brutal::after {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(115deg, transparent 20%, rgba(255,255,255,0.45) 48%, rgba(255,255,255,0.12) 55%, transparent 75%);
      transform: translateX(130%);
      transition: transform 0.55s cubic-bezier(0.22, 1, 0.36, 1);
      pointer-events: none;
    }
    .btn-brutal:hover:not(:disabled)::after { transform: translateX(-130%); }
    .btn-brutal:hover:not(:disabled) {
      transform: translate(-1px, -3px);
      box-shadow: 6px 6px 0 #111113;
    }
    .btn-brutal:active:not(:disabled) {
      transform: translate(2px, 2px) scale(0.96) !important;
      box-shadow: 1px 1px 0 var(--ink) !important;
    }

    /* Editorial Ink-Curtain Wipe CTA */
    .btn-editorial {
      position: relative;
      overflow: hidden;
      background-color: #FACC15;
      color: #111113;
      border: 2px solid #111113;
      box-shadow: 5px 5px 0 #111113;
      transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1),
                  box-shadow 0.25s cubic-bezier(0.22, 1, 0.36, 1),
                  color 0.28s ease;
      will-change: transform, box-shadow;
      cursor: pointer;
    }
    .btn-editorial::before {
      content: '';
      position: absolute;
      inset: 0;
      background-color: #111113;
      transform: scaleX(0);
      transform-origin: right center;
      transition: transform 0.38s cubic-bezier(0.22, 1, 0.36, 1);
      z-index: 0;
    }
    .btn-editorial:hover:not(:disabled)::before { transform: scaleX(1); }
    .btn-editorial:hover:not(:disabled) {
      color: #FACC15;
      transform: translate(-1px, -2px);
      box-shadow: 7px 7px 0 #111113;
    }
    .btn-editorial:active:not(:disabled) {
      transform: translate(3px, 3px) scale(0.985);
      box-shadow: 2px 2px 0 #111113;
    }
    .btn-editorial > * { position: relative; z-index: 1; }

    [data-site-theme="royal"] .btn-editorial { background-color: #2563EB; color: #FFFFFF; }
    [data-site-theme="royal"] .btn-editorial:hover:not(:disabled) { color: #FFFFFF; }
    [data-site-theme="emerald"] .btn-editorial { background-color: #10B981; color: #062E22; }
    [data-site-theme="emerald"] .btn-editorial:hover:not(:disabled) { color: #6EE7B7; }
    [data-site-theme="crimson"] .btn-editorial { background-color: #E11D48; color: #FFFFFF; }
    [data-site-theme="crimson"] .btn-editorial:hover:not(:disabled) { color: #FDA4AF; }
    [data-site-theme="midnight"] .btn-editorial { background-color: #18181B; color: #FACC15; }
    [data-site-theme="midnight"] .btn-editorial::before { background-color: #FACC15; }
    [data-site-theme="midnight"] .btn-editorial:hover:not(:disabled) { color: #111113; }

    /* Pointer Click Ripple Ring */
    .click-ripple-ring {
      position: fixed;
      width: 24px;
      height: 24px;
      border-radius: 9999px;
      border: 2.5px solid #FACC15;
      background: rgba(250, 204, 21, 0.28);
      pointer-events: none;
      z-index: 9999;
      transform: translate(-50%, -50%) scale(0.2);
      animation: rippleExpand 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }

    /* ==================== 3. ALL KEYFRAME ANIMATIONS ==================== */
    @keyframes rippleExpand {
      0% { transform: translate(-50%, -50%) scale(0.25); opacity: 0.95; }
      100% { transform: translate(-50%, -50%) scale(3.2); opacity: 0; }
    }
    @keyframes fadeUpSpring {
      0% { opacity: 0; transform: translateY(26px) scale(0.97); }
      100% { opacity: 1; transform: translateY(0) scale(1); }
    }
    @keyframes popInElastic {
      0% { opacity: 0; transform: scale(0.65); }
      70% { opacity: 1; transform: scale(1.06); }
      100% { opacity: 1; transform: scale(1); }
    }
    @keyframes highlighterSweep {
      0% { transform: scaleX(0); opacity: 0.4; }
      100% { transform: scaleX(1); opacity: 1; }
    }
    @keyframes inviteHighlightSweep {
      0% { transform: scaleX(0); opacity: 0.2; }
      100% { transform: scaleX(1); opacity: 1; }
    }
    @keyframes floatSlow {
      0%, 100% { transform: translateY(0) rotate(0deg); }
      50% { transform: translateY(-14px) rotate(6deg); }
    }
    @keyframes floatReverse {
      0%, 100% { transform: translateY(0) rotate(0deg); }
      50% { transform: translateY(12px) rotate(-7deg); }
    }
    @keyframes digitTick {
      0% { opacity: 0.35; transform: translateY(-8px) scale(1.18); }
      65% { opacity: 1; transform: translateY(2px) scale(0.97); }
      100% { opacity: 1; transform: translateY(0) scale(1); }
    }
    @keyframes pingAnim {
      75%, 100% { transform: scale(2); opacity: 0; }
    }
    @keyframes footerStarPulse {
      0%, 100% { transform: scale(0.85) rotate(0deg); opacity: 0.6; }
      50% { transform: scale(1.18) rotate(45deg); opacity: 1; }
    }
    @keyframes footerCreditBurst {
      0% { transform: scale(0.88); opacity: 0.95; }
      100% { transform: scale(1.38); opacity: 0; }
    }
    @keyframes stageSceneEnter {
      0% { opacity: 0; transform: translateY(14px) scale(0.96); }
      100% { opacity: 1; transform: translateY(0) scale(1); }
    }
    @keyframes stageBeamLeft {
      0%, 100% { transform: rotate(-16deg) scaleX(0.95); opacity: 0.24; }
      50% { transform: rotate(8deg) scaleX(1.06); opacity: 0.42; }
    }
    @keyframes stageBeamRight {
      0%, 100% { transform: rotate(16deg) scaleX(0.95); opacity: 0.22; }
      50% { transform: rotate(-9deg) scaleX(1.06); opacity: 0.38; }
    }
    @keyframes stageFloatSoft {
      0%, 100% { transform: translateY(0); }
      50% { transform: translateY(-7px); }
    }
    @keyframes stageTileTiltA {
      0%, 100% { transform: translateY(0) rotate(-6deg); }
      50% { transform: translateY(-8px) rotate(-1deg); }
    }
    @keyframes stageTileTiltB {
      0%, 100% { transform: translateY(0) rotate(6deg); }
      50% { transform: translateY(-10px) rotate(11deg); }
    }
    @keyframes stageHaloBreath {
      0%, 100% { transform: scale(0.92); opacity: 0.35; }
      50% { transform: scale(1.06); opacity: 0.78; }
    }
    @keyframes stageHaloOuter {
      0%, 100% { transform: scale(0.96); opacity: 0.18; }
      50% { transform: scale(1.1); opacity: 0.45; }
    }
    @keyframes stageStarTwinkle {
      0%, 100% { transform: scale(0.75) rotate(0deg); opacity: 0.55; }
      50% { transform: scale(1.2) rotate(45deg); opacity: 1; }
    }
    @keyframes progBarFill {
      0% { transform: scaleX(0); }
      100% { transform: scaleX(1); }
    }
    @keyframes stepSlideIn {
      0% { opacity: 0; transform: translateY(14px) scale(0.985); }
      100% { opacity: 1; transform: translateY(0) scale(1); }
    }
    @keyframes shakeX {
      0%, 100% { transform: translateX(0); }
      20% { transform: translateX(-6px); }
      40% { transform: translateX(6px); }
      60% { transform: translateX(-4px); }
      80% { transform: translateX(4px); }
    }
    @keyframes checkStrokeDraw {
      0% { stroke-dashoffset: 48; }
      100% { stroke-dashoffset: 0; }
    }
    @keyframes checkCirclePop {
      0% { opacity: 0; transform: scale(0.55); }
      65% { opacity: 1; transform: scale(1.08); }
      100% { opacity: 1; transform: scale(1); }
    }
    @keyframes checkRingWave {
      0% { opacity: 0.75; transform: scale(0.9); }
      100% { opacity: 0; transform: scale(1.55); }
    }
    @keyframes ticketReveal {
      0% { opacity: 0; transform: translateY(28px) scale(0.95); }
      100% { opacity: 1; transform: translateY(0) scale(1); }
    }
    @keyframes scanlineMove {
      0% { top: 8%; opacity: 0; }
      15%, 85% { opacity: 0.9; }
      100% { top: 92%; opacity: 0; }
    }
    @keyframes spinAnim {
      to { transform: rotate(360deg); }
    }

    .anim-fade-up { opacity: 0; animation: fadeUpSpring 0.65s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
    .anim-pop-in { opacity: 0; animation: popInElastic 0.55s cubic-bezier(0.34, 1.56, 0.64, 1) forwards; }
    .anim-highlighter { transform-origin: right center; transform: scaleX(0); animation: highlighterSweep 0.75s cubic-bezier(0.22, 1, 0.36, 1) 0.45s forwards; }
    .invite-highlight { transform-origin: right center; animation: inviteHighlightSweep 0.75s cubic-bezier(0.22, 1, 0.36, 1) 0.55s both; }
    .anim-float-slow { animation: floatSlow 5.5s ease-in-out infinite; }
    .anim-float-reverse { animation: floatReverse 6.5s ease-in-out infinite; }
    .anim-tick { animation: digitTick 0.4s cubic-bezier(0.34, 1.56, 0.64, 1); }
    .anim-step-in { animation: stepSlideIn 0.35s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
    .anim-shake { animation: shakeX 0.4s ease-in-out; }
    .anim-check-circle { animation: checkCirclePop 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) forwards; }
    .anim-check-stroke { stroke-dasharray: 48; stroke-dashoffset: 48; animation: checkStrokeDraw 0.45s cubic-bezier(0.22, 1, 0.36, 1) 0.28s forwards; }
    .anim-check-ring { animation: checkRingWave 0.9s cubic-bezier(0.22, 1, 0.36, 1) 0.2s forwards; }
    .anim-ticket-reveal { opacity: 0; animation: ticketReveal 0.6s cubic-bezier(0.22, 1, 0.36, 1) 0.38s forwards; }
    .anim-scanline { animation: scanlineMove 2.2s ease-in-out infinite; }

    .scroll-reveal {
      opacity: 0;
      transform: translateY(28px) scale(0.98);
      transition: opacity 0.6s cubic-bezier(0.22, 1, 0.36, 1),
                  transform 0.6s cubic-bezier(0.22, 1, 0.36, 1);
      will-change: opacity, transform;
    }
    .scroll-reveal.is-visible { opacity: 1; transform: translateY(0) scale(1); }

    /* ==================== 4. STICKY SCROLL HEADER ==================== */
    .sticky-nav {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      z-index: 40;
      background: rgba(255, 255, 255, 0.95);
      backdrop-filter: blur(4px);
      border-bottom: 2px solid #111113;
      transform: translateY(-100%);
      opacity: 0;
      pointer-events: none;
      transition: all 0.3s ease-out;
    }
    .sticky-nav.is-visible {
      transform: translateY(0);
      opacity: 1;
      pointer-events: auto;
      box-shadow: 3px 3px 0 #111113;
    }
    .sticky-nav-inner {
      max-width: 768px;
      margin: 0 auto;
      padding: 10px 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
    }
    @media (min-width: 640px) {
      .sticky-nav-inner { padding: 12px 24px; gap: 24px; }
    }
    .nav-pill-primary {
      padding: 6px 12px;
      border-radius: 12px;
      font-size: 12px;
      font-weight: 900;
      color: #111113;
      background: #FACC15;
      border: 2px solid #111113;
      box-shadow: 3px 3px 0 #111113;
      cursor: pointer;
      white-space: nowrap;
      transition: transform 0.2s ease;
    }
    .nav-pill-primary:hover { transform: translateY(-2px); }
    .nav-link-btn {
      position: relative;
      padding: 6px 12px;
      border-radius: 12px;
      font-size: 12px;
      font-weight: 900;
      color: #111113;
      background: transparent;
      border: 2px solid transparent;
      cursor: pointer;
      white-space: nowrap;
      transition: all 0.2s ease;
    }
    .nav-link-btn:hover { background: #EFECE6; border-color: #111113; }
    .nav-link-bar {
      position: absolute;
      bottom: 2px;
      left: 12px;
      right: 12px;
      height: 2px;
      background: #FACC15;
      transform: scaleX(0);
      transition: transform 0.3s ease;
      transform-origin: center;
      border-radius: 9999px;
    }
    .nav-link-btn:hover .nav-link-bar { transform: scaleX(1); }
    @media (min-width: 640px) {
      .nav-pill-primary, .nav-link-btn { font-size: 14px; padding: 8px 16px; }
    }

    /* ==================== 5. HERO BANNER ==================== */
    .hero-wrap {
      background: #EFECE6;
      border-bottom: 2px solid #111113;
      padding: 56px 16px 48px;
      position: relative;
      overflow: hidden;
    }
    @media (min-width: 640px) { .hero-wrap { padding: 80px 32px 64px; } }

    .hero-shape-1 {
      position: absolute; top: 16px; right: 4%;
      width: 14px; height: 14px; border-radius: 2px;
      background: #FACC15; border: 1px solid #111113;
      transform: rotate(12deg); opacity: 0.8; pointer-events: none;
      box-shadow: 3px 3px 0 #111113;
    }
    .hero-shape-2 {
      position: absolute; top: 56px; left: 4%;
      width: 12px; height: 12px; border-radius: 9999px;
      background: #FBE165; border: 1px solid #111113; opacity: 0.85; pointer-events: none;
    }
    .hero-shape-3 {
      position: absolute; bottom: 32px; right: 5%;
      width: 10px; height: 10px; border-radius: 2px;
      background: #111113; transform: rotate(45deg); opacity: 0.15; pointer-events: none;
    }
    .hero-shape-4 {
      position: absolute; bottom: 48px; left: 4%;
      width: 16px; height: 16px; border-radius: 9999px;
      background: rgba(250, 204, 21, 0.4); border: 1px solid rgba(17,17,19,0.4); pointer-events: none;
    }
    @media (min-width: 640px) {
      .hero-shape-1 { top: 56px; right: 8%; width: 24px; height: 24px; border-radius: 6px; border-width: 2px; }
      .hero-shape-2 { top: 112px; left: 10%; width: 20px; height: 20px; border-width: 2px; }
      .hero-shape-3 { bottom: 80px; right: 12%; width: 16px; height: 16px; border-radius: 4px; }
      .hero-shape-4 { bottom: 112px; left: 8%; width: 32px; height: 32px; border-width: 2px; }
    }

    .hero-container {
      max-width: 1040px;
      margin: 0 auto;
      text-align: center;
      position: relative;
      z-index: 10;
    }

    .church-badge {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      background: #FFFFFF;
      border: 2px solid #111113;
      padding: 6px 14px;
      border-radius: 9999px;
      margin-bottom: 20px;
      font-size: 11px;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      max-width: 100%;
      transition: transform 0.2s ease;
    }
    .church-badge:hover { transform: translateY(-2px); }
    @media (min-width: 640px) { .church-badge { padding: 8px 20px; font-size: 14px; margin-bottom: 24px; } }

    .ping-wrap { position: relative; display: inline-flex; width: 8px; height: 8px; flex-shrink: 0; }
    @media (min-width: 640px) { .ping-wrap { width: 10px; height: 10px; } }
    .ping-wave {
      position: absolute; inset: 0; border-radius: 9999px; background: #FACC15;
      opacity: 0.75; animation: pingAnim 1.4s cubic-bezier(0, 0, 0.2, 1) infinite;
    }
    .ping-dot { position: relative; width: 100%; height: 100%; border-radius: 9999px; background: #FACC15; border: 1px solid #111113; }

    .hero-h1 {
      font-size: 26px;
      font-weight: 900;
      color: #111113;
      line-height: 1.24;
      margin-bottom: 16px;
      letter-spacing: -0.02em;
      text-wrap: balance;
    }
    @media (min-width: 640px) { .hero-h1 { font-size: 48px; margin-bottom: 20px; } }
    @media (min-width: 1024px) { .hero-h1 { font-size: 60px; } }

    .hl-wrap { position: relative; display: inline-block; isolation: isolate; }
    .hl-text { position: relative; z-index: 10; }
    .hl-bar { position: absolute; left: -0.12em; right: -0.12em; bottom: 0.04em; height: 0.26em; background: #FBE165; z-index: 0; }

    /* Swiss Quote Welcome Card & Attention Notice */
    .swiss-box-outer { max-width: 768px; margin: 0 auto 32px; }
    @media (min-width: 640px) { .swiss-box-outer { margin-bottom: 40px; } }
    .notice-swiss {
      position: relative;
      display: flex;
      align-items: stretch;
      width: 100%;
      background: #FFFFFF;
      border: 2px solid #111113;
      border-radius: 16px;
      overflow: hidden;
      transition: transform 0.3s cubic-bezier(0.22,1,0.36,1), box-shadow 0.3s cubic-bezier(0.22,1,0.36,1);
    }
    .notice-swiss:hover { transform: translateY(-3px); box-shadow: 8px 8px 0 #111113; }
    .notice-icon-col {
      width: 56px; flex-shrink: 0; background: #FACC15; border-inline-end: 2px solid #111113;
      display: flex; align-items: center; justify-content: center; transition: background-color 0.25s ease;
    }
    @media (min-width: 640px) { .notice-icon-col { width: 76px; } }
    @media (min-width: 1024px) { .notice-icon-col { width: 88px; } }
    .notice-swiss:hover .notice-icon-col { background: #F4C409; }
    .notice-icon-col svg { transition: transform 0.3s cubic-bezier(0.22,1,0.36,1); }
    .notice-swiss:hover .notice-icon-col.is-quote svg { transform: rotate(-6deg) scale(1.1); }
    .notice-swiss:hover .notice-icon-col.is-alert svg { transform: scale(1.1); }
    .notice-body { flex: 1; min-width: 0; padding: 16px; text-align: right; display: flex; flex-direction: column; justify-content: center; gap: 6px; }
    @media (min-width: 640px) { .notice-body { padding: 20px 24px; } }
    @media (min-width: 1024px) { .notice-body { padding: 20px 28px; } }
    .notice-swiss-bar {
      position: absolute; bottom: 0; left: 0; right: 0; height: 3px;
      background: #111113; transform: scaleX(0); transform-origin: right;
      transition: transform 0.35s cubic-bezier(0.22,1,0.36,1); pointer-events: none;
    }
    .notice-swiss:hover .notice-swiss-bar { transform: scaleX(1); }

    /* Core Event Information Box */
    .core-card {
      position: relative;
      background: #FFFFFF;
      border: 2px solid #111113;
      border-radius: 16px;
      padding: 14px;
      max-width: 768px;
      margin: 0 auto 24px;
      text-align: center;
      transition: transform 0.3s ease;
    }
    .core-card:hover { transform: translateY(-4px); }
    @media (min-width: 640px) { .core-card { padding: 28px; text-align: right; margin-bottom: 32px; } }
    @media (min-width: 1024px) { .core-card { padding: 32px; } }

    .corner-stamp {
      position: absolute; top: -14px; left: 16px; z-index: 20;
      display: inline-flex; align-items: center; gap: 6px;
      padding: 4px 10px; border-radius: 9999px; background: #FFFFFF; border: 2px solid #111113;
    }
    @media (min-width: 640px) { .corner-stamp { left: 24px; padding: 4px 12px; } }
    .emerald-ping { position: relative; display: flex; width: 8px; height: 8px; flex-shrink: 0; }
    .emerald-wave {
      position: absolute; inset: 0; border-radius: 9999px; background: #10B981;
      opacity: 0.75; animation: pingAnim 1.4s cubic-bezier(0,0,0.2,1) infinite;
    }
    .emerald-dot { position: relative; width: 8px; height: 8px; border-radius: 9999px; background: #059669; }
    .red-dot { position: relative; width: 8px; height: 8px; border-radius: 9999px; background: #DC2626; }

    .info-3col {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 6px;
      padding-bottom: 16px;
      border-bottom: 2px solid rgba(17, 17, 19, 0.15);
    }
    @media (min-width: 640px) { .info-3col { gap: 20px; padding-bottom: 24px; } }
    .info-cell {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      min-width: 0;
      padding: 0 4px;
      border-inline-end: 1px solid rgba(17, 17, 19, 0.12);
    }
    .info-cell:last-child { border-inline-end: 0; }
    @media (min-width: 640px) {
      .info-cell { flex-direction: row; align-items: flex-start; gap: 12px; padding: 0; border-inline-end: 0; }
    }
    .cell-icon {
      width: 32px; height: 32px; border-radius: 8px;
      border: 2px solid #111113; display: flex; align-items: center; justify-content: center; flex-shrink: 0;
    }
    @media (min-width: 640px) { .cell-icon { width: 40px; height: 40px; border-radius: 12px; } }
    .cell-kicker { font-size: 9.5px; font-weight: 700; opacity: 0.6; display: block; line-height: 1.25; }
    .cell-main { font-size: 11.5px; font-weight: 900; display: block; margin-top: 2px; line-height: 1.35; }
    .cell-sub { font-size: 10px; display: block; margin-top: 2px; line-height: 1.35; }
    @media (min-width: 640px) {
      .cell-kicker { font-size: 11px; }
      .cell-main { font-size: 14px; }
      .cell-sub { font-size: 12px; }
    }
    @media (min-width: 1024px) { .cell-main { font-size: 16px; } }

    /* Pointer-Origin Iris-Wipe BookNowButton */
    .book-btn-iris {
      --iris-x: 50%;
      --iris-y: 50%;
      position: relative;
      display: inline-flex;
      width: 100%;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      border-radius: 16px;
      background: #111113;
      color: #F8F7F4;
      border: 2px solid #111113;
      cursor: pointer;
      user-select: none;
      box-shadow: 0 4px 0 #111113;
      transition: transform 0.22s cubic-bezier(0.22,1,0.36,1), box-shadow 0.22s cubic-bezier(0.22,1,0.36,1);
    }
    .book-btn-iris:hover { transform: translateY(-2px); box-shadow: 0 7px 0 #111113; }
    .book-btn-iris:active { transform: translateY(2px) scale(0.99); box-shadow: 0 2px 0 #111113; transition-duration: 0.08s; }
    .book-btn-inner {
      position: relative; z-index: 0; display: flex; align-items: center; justify-content: center;
      gap: 10px; width: 100%; padding: 16px 24px; font-weight: 900; font-size: 16px;
    }
    .book-btn-iris-layer {
      position: absolute; inset: 0; z-index: 10; display: flex; align-items: center; justify-content: center;
      gap: 10px; background: #FACC15; color: #111113; font-weight: 900; font-size: 16px; pointer-events: none;
      clip-path: circle(0% at var(--iris-x) var(--iris-y));
      transition: clip-path 0.52s cubic-bezier(0.22, 1, 0.36, 1);
      will-change: clip-path;
    }
    @media (min-width: 640px) {
      .book-btn-inner, .book-btn-iris-layer { padding: 20px 32px; font-size: 22px; gap: 12px; }
    }
    .book-btn-iris:hover .book-btn-iris-layer,
    .book-btn-iris:focus-visible .book-btn-iris-layer { clip-path: circle(145% at var(--iris-x) var(--iris-y)); }
    .book-btn-arrow { transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1); }
    .book-btn-iris:hover .book-btn-arrow { transform: translateX(-6px); }

    /* Countdown */
    .cd-wrap { max-width: 768px; margin: 0 auto; padding-top: 24px; border-top: 2px dashed rgba(17, 17, 19, 0.25); }
    @media (min-width: 640px) { .cd-wrap { padding-top: 32px; } }
    .cd-card { background: #FFFFFF; border: 2px solid #111113; border-radius: 16px; padding: 16px; transition: transform 0.3s ease; }
    @media (min-width: 640px) { .cd-card { padding: 20px; } }
    .cd-card:hover { transform: translateY(-2px); }
    .cd-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; text-align: center; }
    @media (min-width: 640px) { .cd-grid { gap: 10px; } }
    .cd-cell { padding: 8px 4px; background: #F8F7F4; border: 1px solid #111113; border-radius: 8px; overflow: hidden; }
    @media (min-width: 640px) { .cd-cell { padding: 10px 4px; } }

    /* ==================== 6. PROGRAM PLAYBILL ==================== */
    .program-container { max-width: 1400px; margin: 0 auto; padding: 32px 16px; width: 100%; flex: 1; }
    @media (min-width: 640px) { .program-container { padding: 48px 32px; } }
    .playbill-card { max-width: 768px; margin: 0 auto; background: #FFFFFF; border: 2px solid #111113; border-radius: 16px; overflow: hidden; }
    @media (min-width: 640px) { .playbill-card { border-radius: 24px; } }
    .playbill-header { padding: 16px 20px; border-bottom: 2px solid #111113; display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; text-align: right; }
    @media (min-width: 640px) { .playbill-header { padding: 20px 32px; } }
    .playbill-split { display: grid; grid-template-columns: 1fr; }
    @media (min-width: 640px) { .playbill-split { grid-template-columns: 7fr 5fr; } }

    .stage-panel {
      position: relative;
      height: 220px;
      border-bottom: 2px solid #111113;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      overflow: hidden;
      transition: background-color 0.5s ease;
    }
    @media (min-width: 640px) {
      .stage-panel { order: 2; height: auto; min-height: 340px; border-bottom: 0; border-inline-start: 2px solid #111113; }
    }
    .stage-panel.bg-blacklight { background: #111113; color: #FFFFFF; }
    .stage-panel.bg-sketch { background: #FACC15; color: #111113; }
    .stage-panel.bg-spiritual { background: #EFECE6; color: #111113; }

    .stage-artwork {
      flex: 1;
      width: 100%;
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      user-select: none;
      animation: stageSceneEnter 0.48s cubic-bezier(0.22,1,0.36,1) forwards;
    }
    .stage-footer-bar {
      position: relative; z-index: 10; padding: 14px 20px;
      display: flex; align-items: baseline; justify-content: space-between; gap: 8px;
      border-top: 1px solid rgba(255,255,255,0.12); background: rgba(0,0,0,0.25);
      font-size: 13px; font-weight: 900;
    }
    .stage-panel:not(.bg-blacklight) .stage-footer-bar {
      border-top-color: rgba(17,17,19,0.12); background: rgba(255,255,255,0.30);
    }

    .anim-beam-left { transform-box: fill-box; transform-origin: top center; animation: stageBeamLeft 5.2s ease-in-out infinite; }
    .anim-beam-right { transform-box: fill-box; transform-origin: top center; animation: stageBeamRight 5.8s ease-in-out infinite; }
    .anim-stage-float { animation: stageFloatSoft 3.8s ease-in-out infinite; }
    .anim-tile-a { animation: stageTileTiltA 3.1s ease-in-out infinite; }
    .anim-tile-b { animation: stageTileTiltB 3.6s ease-in-out 0.35s infinite; }
    .anim-halo-inner { transform-box: fill-box; transform-origin: center; animation: stageHaloBreath 3.8s ease-in-out infinite; }
    .anim-halo-outer { transform-box: fill-box; transform-origin: center; animation: stageHaloOuter 3.8s ease-in-out 0.45s infinite; }
    .anim-stage-star { transform-box: fill-box; transform-origin: center; animation: stageStarTwinkle 2.8s ease-in-out infinite; }
    .anim-stage-star-delay { transform-box: fill-box; transform-origin: center; animation: stageStarTwinkle 2.8s ease-in-out 1.4s infinite; }

    .segments-list { display: flex; flex-direction: column; }
    @media (min-width: 640px) { .segments-list { order: 1; } }
    .seg-btn {
      position: relative; flex: 1; width: 100%; padding: 16px 20px; text-align: right;
      background: #FFFFFF; border: 0; border-bottom: 2px solid #111113; cursor: pointer;
      display: flex; flex-direction: column; justify-content: center; transition: background-color 0.25s ease;
    }
    @media (min-width: 640px) { .seg-btn { padding: 20px 28px; } }
    .seg-btn:last-child { border-bottom: 0; }
    .seg-btn:hover { background: rgba(248,247,244,0.6); }
    .seg-btn.is-active { background: #F8F7F4; }
    .seg-row-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; }
    .seg-title-wrap { display: flex; align-items: baseline; gap: 12px; min-width: 0; }
    .seg-num { font-size: 14px; font-weight: 900; color: rgba(17,17,19,0.3); transition: color 0.25s ease; }
    .seg-btn.is-active .seg-num { color: #CA8A04; }
    .seg-title { font-size: 18px; font-weight: 900; color: rgba(17,17,19,0.6); transition: color 0.25s ease; }
    @media (min-width: 640px) { .seg-title { font-size: 21px; } }
    @media (min-width: 1024px) { .seg-title { font-size: 23px; } }
    .seg-btn.is-active .seg-title { color: #111113; }
    .seg-arrow {
      width: 32px; height: 32px; border-radius: 12px; border: 2px solid #111113; background: #FFFFFF;
      color: rgba(17,17,19,0.4); display: flex; align-items: center; justify-content: center; flex-shrink: 0;
      transform: scale(0.9); transition: all 0.3s ease;
    }
    .seg-btn:hover .seg-arrow { transform: scale(1); color: #111113; }
    .seg-btn:hover .seg-arrow svg { transform: translateX(-2px); }
    .seg-btn.is-active .seg-arrow { background: #FACC15; color: #111113; box-shadow: 3px 3px 0 #111113; transform: scale(1); }
    .seg-desc { margin-top: 6px; padding-inline-start: 28px; font-size: 12.5px; font-weight: 600; color: rgba(17,17,19,0.45); line-height: 1.6; }
    @media (min-width: 640px) { .seg-desc { padding-inline-start: 32px; font-size: 13.5px; } }
    .seg-btn.is-active .seg-desc { color: rgba(17,17,19,0.80); }
    .prog-bar-fill {
      display: none; position: absolute; bottom: 0; left: 0; right: 0; height: 4px;
      background: #FACC15; transform-origin: right center; animation: progBarFill 4.8s linear forwards;
    }
    .seg-btn.is-active .prog-bar-fill { display: block; }
    .playbill-card.is-paused .seg-btn.is-active .prog-bar-fill { animation: none; transform: scaleX(1); }

    /* ==================== 7. FULL-PAGE BOOKING, LOOKUP & TICKET VIEWS ==================== */
    .subpage-wrap {
      min-height: 100vh;
      background: #F8F7F4;
      color: #111113;
      display: flex;
      flex-direction: column;
      width: 100%;
    }
    .subpage-intro {
      background: #EFECE6;
      border-bottom: 2px solid #111113;
      padding: 20px 16px 28px;
    }
    @media (min-width: 640px) { .subpage-intro { padding: 32px 32px 40px; } }
    .subpage-inner { max-width: 768px; margin: 0 auto; }
    .subpage-main { flex: 1; width: 100%; max-width: 768px; margin: 0 auto; padding: 32px 16px; }
    @media (min-width: 640px) { .subpage-main { padding: 48px 32px; } }

    .back-btn {
      display: inline-flex; align-items: center; gap: 8px; padding: 8px 14px; border-radius: 12px;
      background: #FFFFFF; border: 2px solid #111113; color: #111113; font-size: 13px; font-weight: 900; cursor: pointer;
    }
    .back-btn:hover { background: #FACC15; }

    .compact-summary {
      background: #FFFFFF; border: 2px solid #111113; border-radius: 16px; padding: 14px;
      display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; text-align: center;
    }
    .compact-cell {
      display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px;
      min-width: 0; border-inline-end: 1px solid rgba(17,17,19,0.12);
    }
    .compact-cell:last-child { border-inline-end: 0; }
    @media (min-width: 640px) { .compact-cell { flex-direction: row; gap: 8px; border-inline-end: 0; } }

    .form-card {
      background: #FFFFFF; padding: 20px; border-radius: 16px; border: 2px solid #111113;
    }
    @media (min-width: 640px) { .form-card { padding: 28px; } }
    .form-card-head {
      font-size: 16px; font-weight: 900; color: #111113; display: flex; align-items: center; gap: 10px;
      padding-bottom: 12px; border-bottom: 2px solid rgba(17,17,19,0.1); margin-bottom: 20px;
    }
    .field-label { display: block; font-size: 13px; font-weight: 900; color: #111113; margin-bottom: 6px; }
    .field-input {
      width: 100%; padding: 14px 16px; border-radius: 12px; border: 2px solid #111113;
      background: #F8F7F4; color: #111113; font-size: 15px; font-weight: 600; outline: none; transition: all 0.2s ease;
    }
    .field-input:focus { background: #FFFFFF; box-shadow: 0 0 0 2px #FACC15; }

    .pill-grid-2 { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
    .toggle-pill {
      padding: 12px 14px; border-radius: 12px; border: 2px solid #111113; font-size: 14px; font-weight: 900;
      cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px; text-align: center;
      background: #F8F7F4; color: rgba(17,17,19,0.85); transition: all 0.2s ease; line-height: 1.35;
    }
    .toggle-pill:hover { background: #FFFFFF; }
    .toggle-pill.is-selected {
      background: #FACC15; color: #111113; box-shadow: 3px 3px 0 #111113; transform: translateY(-2px);
    }
    .toggle-pill.span-2 { grid-column: span 2; }

    .deacon-box {
      padding: 16px; border-radius: 12px; background: rgba(239, 236, 230, 0.7); border: 2px solid #111113;
    }

    /* Animated Ticket Boarding Pass Card */
    .ticket-card {
      max-width: 448px; margin: 0 auto; background: #FFFFFF; border: 2px solid #111113;
      border-radius: 24px; overflow: hidden;
    }
    .ticket-top-band {
      padding: 16px 20px; background: #111113; color: #FFFFFF;
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
    }
    .qr-frame {
      position: relative; width: 192px; height: 192px; padding: 12px; background: #FFFFFF;
      border: 2px solid #111113; border-radius: 16px; overflow: hidden;
    }
    @media (min-width: 640px) { .qr-frame { width: 208px; height: 208px; } }
    .qr-scanline {
      position: absolute; left: 8px; right: 8px; height: 3px; background: #FACC15;
      border-radius: 9999px; opacity: 0.9; pointer-events: none; z-index: 10;
    }
    .ticket-tear-row { position: relative; display: flex; align-items: center; justify-content: space-between; }
    .tear-notch-start { width: 20px; height: 20px; margin-inline-start: -10px; border-radius: 9999px; background: #F8F7F4; border: 2px solid #111113; flex-shrink: 0; }
    .tear-notch-end { width: 20px; height: 20px; margin-inline-end: -10px; border-radius: 9999px; background: #F8F7F4; border: 2px solid #111113; flex-shrink: 0; }
    .tear-dash { flex: 1; border-bottom: 2px dashed rgba(17,17,19,0.35); margin: 0 6px; }

    /* ==================== 8. FOOTER ==================== */
    .site-footer {
      background: #EFECE6;
      color: #111113;
      border-top: 2px solid #111113;
      padding: 20px 14px;
      margin-top: auto;
    }
    @media (min-width: 640px) { .site-footer { padding: 24px 32px; } }
    .footer-inner {
      max-width: 768px;
      margin: 0 auto;
      display: flex;
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .footer-copy { font-size: 11px; font-weight: 700; color: rgba(17,17,19,0.8); font-variant-numeric: tabular-nums; }
    .footer-credit-wrap { display: inline-flex; align-items: center; gap: 6px; font-size: 11px; font-weight: 700; color: rgba(17,17,19,0.9); flex-shrink: 0; }
    @media (min-width: 640px) {
      .footer-copy, .footer-credit-wrap { font-size: 14px; gap: 8px; }
    }
    .tiny-star { width: 10px; height: 10px; flex-shrink: 0; color: #CA8A04; }
    @media (min-width: 640px) { .tiny-star { width: 12px; height: 12px; } }
    .footer-star { animation: footerStarPulse 3.6s ease-in-out infinite; }
    .footer-star-delayed { animation: footerStarPulse 3.6s ease-in-out 1.8s infinite; }
    .footer-credit-link {
      position: relative; display: inline-block; isolation: isolate; font-weight: 900; color: #111113;
      text-decoration: none; margin-inline-start: 2px; cursor: pointer; border-radius: 6px;
      transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
    }
    .footer-credit-link:hover { transform: translateY(-1.5px); }
    .footer-credit-link:active { transform: translateY(1px) scale(0.95); }
    .footer-credit-name { position: relative; z-index: 10; display: inline-block; }
    .footer-credit-marker {
      position: absolute; left: -0.14em; right: -0.14em; bottom: 0.04em; height: 0.28em;
      background: #FBE165; border-radius: 2px; z-index: 0;
      transition: height 0.28s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.24s ease;
    }
    .footer-credit-link:hover .footer-credit-marker,
    .footer-credit-link:focus-visible .footer-credit-marker { height: 0.98em; background: #FACC15; }
    .footer-credit-burst {
      position: absolute; inset: -4px -8px; border-radius: 8px; border: 2px solid #CA8A04; z-index: 20;
      pointer-events: none; animation: footerCreditBurst 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }

    /* ==================== 9. MAINTENANCE MODE SPLIT LAYOUT ==================== */
    @keyframes maintSpin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
    .maint-shell {
      min-height: 100vh;
      background: #EFECE6;
      color: #111113;
      display: flex;
      flex-direction: column;
    }
    .maint-topbar {
      background: rgba(255, 255, 255, 0.95);
      border-bottom: 2px solid #111113;
      padding: 14px 16px;
      position: sticky;
      top: 0;
      z-index: 30;
    }
    @media (min-width: 640px) { .maint-topbar { padding: 14px 32px; } }
    .maint-topbar-inner {
      max-width: 1280px;
      margin: 0 auto;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }
    .maint-main {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 32px 16px;
    }
    @media (min-width: 640px) { .maint-main { padding: 48px 32px; } }
    .maint-grid {
      width: 100%;
      max-width: 1280px;
      display: grid;
      grid-template-columns: 1fr;
      gap: 24px;
      align-items: stretch;
    }
    @media (min-width: 1024px) {
      .maint-grid {
        grid-template-columns: 7fr 5fr;
        gap: 32px;
      }
    }
    .maint-card-light {
      background: #FFFFFF;
      border: 2px solid #111113;
      border-radius: 24px;
      padding: 24px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 28px;
    }
    @media (min-width: 640px) { .maint-card-light { padding: 40px; } }
    .maint-card-dark {
      background: #111113;
      color: #F8F7F4;
      border: 2px solid #111113;
      border-radius: 24px;
      padding: 24px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 24px;
    }
    @media (min-width: 640px) { .maint-card-dark { padding: 32px; } }

    /* ==================== 10. FESTIVE CALLIGRAPHY, NEW YEAR & CHRISTMAS OVERLAYS ==================== */
    .font-christmas-ruqaa { font-family: 'Aref Ruqaa', 'Amiri', serif !important; }
    .font-christmas-el-messiri { font-family: 'El Messiri', 'Cairo', sans-serif !important; }
    .font-christmas-amiri { font-family: 'Amiri', 'Times New Roman', serif !important; }
    .font-christmas-plex { font-family: 'IBM Plex Sans Arabic', 'Cairo', sans-serif !important; }

    @keyframes backdropFadeIn { from { opacity: 0; } to { opacity: 1; } }
    @keyframes modalPopIn {
      0% { opacity: 0; transform: scale(0.9) translateY(24px); }
      100% { opacity: 1; transform: scale(1) translateY(0); }
    }
    .anim-backdrop-in { animation: backdropFadeIn 0.25s ease-out forwards; }
    .anim-modal-in { animation: modalPopIn 0.38s cubic-bezier(0.34, 1.56, 0.64, 1) forwards; }

    @keyframes newFeatureGradient {
      0%, 100% { background-position: 0% 50%; }
      50% { background-position: 100% 50%; }
    }
    @keyframes newFeatureGlow {
      0%, 100% { box-shadow: 0 0 12px rgba(250, 204, 21, 0.38), 0 0 3px rgba(254, 240, 138, 0.55), 2px 2px 0 #CA8A04; }
      50% { box-shadow: 0 0 22px rgba(250, 204, 21, 0.72), 0 0 8px rgba(254, 249, 195, 0.85), 2px 2px 0 #FACC15; }
    }
    @keyframes newFeatureSweep {
      0% { transform: translateX(140%) skewX(-20deg); }
      45%, 100% { transform: translateX(-160%) skewX(-20deg); }
    }
    .new-feature-badge {
      position: relative;
      overflow: hidden;
      background: linear-gradient(120deg, #FACC15 0%, #FEF08A 32%, #FDE047 55%, #F59E0B 80%, #FACC15 100%);
      background-size: 240% 100%;
      animation: newFeatureGradient 4s ease infinite, newFeatureGlow 2.6s ease-in-out infinite;
    }
    .new-feature-badge::after {
      content: '';
      position: absolute;
      top: -20%; bottom: -20%; width: 48%;
      background: linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.72) 50%, transparent 100%);
      transform: translateX(140%) skewX(-20deg);
      animation: newFeatureSweep 3.2s cubic-bezier(0.22, 1, 0.36, 1) infinite;
      pointer-events: none;
    }

    @keyframes nySnowDrift {
      0% { transform: translate3d(0, -12px, 0); opacity: 0; }
      15% { opacity: 0.85; }
      85% { opacity: 0.65; }
      100% { transform: translate3d(18px, 140px, 0); opacity: 0; }
    }
    @keyframes nyDigitTick {
      0% { transform: translateY(-4px) scale(1.04); opacity: 0.65; }
      100% { transform: translateY(0) scale(1); opacity: 1; }
    }
    @keyframes nyGoldShimmer {
      0% { background-position: 0% 50%; }
      100% { background-position: 200% 50%; }
    }
    @keyframes nyStarGlow {
      0%, 100% { transform: scale(0.92); opacity: 0.82; }
      50% { transform: scale(1.08); opacity: 1; }
    }
    .ny-snow-dot { position: absolute; top: -8px; border-radius: 9999px; background: #F5E2AA; animation: nySnowDrift linear infinite; }
    .ny-digit-tick { animation: nyDigitTick 0.34s cubic-bezier(0.22, 1, 0.36, 1) both; }
    .ny-gold-text {
      background: linear-gradient(110deg, #D9AF56 0%, #FFF2C2 32%, #FACC15 55%, #C89B3C 80%, #FFF2C2 100%);
      background-size: 200% 100%;
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
      animation: nyGoldShimmer 5s linear infinite;
    }
    .ny-star-glow { animation: nyStarGlow 2.8s ease-in-out infinite; }

    .ny-banner-outer { background: #EFECE6; padding-top: 8px; }
    .ny-banner-section { max-width: 1024px; margin: 0 auto; padding: 20px 16px 4px; width: 100%; }
    @media (min-width: 640px) { .ny-banner-section { padding: 20px 32px 4px; } }
    .ny-banner-card {
      position: relative; border-radius: 16px; border: 2px solid #111113; overflow: hidden;
      background: #0E2C23; color: #FAF6EE;
    }
    .ny-banner-inner {
      position: relative; z-index: 10; padding: 20px; display: flex; flex-direction: column;
      align-items: center; justify-content: space-between; gap: 20px;
    }
    @media (min-width: 768px) { .ny-banner-inner { flex-direction: row; padding: 24px 36px; } }
    .ny-clock-row { display: flex; align-items: center; justify-content: center; gap: 8px; direction: ltr; }
    @media (min-width: 640px) { .ny-clock-row { gap: 12px; } }
    .ny-clock-box {
      width: 68px; padding: 10px 0; border-radius: 12px; background: #091F18;
      border: 1px solid rgba(235, 211, 146, 0.4); box-shadow: inset 0 1px 0 rgba(255,244,210,0.16);
      display: flex; flex-direction: column; align-items: center; justify-content: center;
    }
    @media (min-width: 640px) { .ny-clock-box { width: 82px; padding: 12px 0; } }
    .ny-clock-num { font-size: 26px; font-weight: 900; line-height: 1; font-variant-numeric: tabular-nums; }
    @media (min-width: 640px) { .ny-clock-num { font-size: 34px; } }
    .ny-clock-lbl { margin-top: 6px; font-size: 10px; font-weight: 700; color: rgba(235,211,146,0.8); line-height: 1; }
    @media (min-width: 640px) { .ny-clock-lbl { font-size: 11px; } }

    .cw-banner-section { max-width: 1024px; margin: 0 auto; padding: 24px 16px 8px; width: 100%; }
    @media (min-width: 640px) { .cw-banner-section { padding: 24px 32px 8px; } }
    .cw-banner-card {
      position: relative; border-radius: 16px; border: 2px solid #111113; overflow: hidden;
      background: #0E2C23; display: grid; grid-template-columns: 1fr; align-items: center;
    }
    @media (min-width: 768px) { .cw-banner-card { grid-template-columns: 5fr 7fr; } }

    .cp-backdrop {
      position: fixed; inset: 0; z-index: 60; display: flex; align-items: center; justify-content: center;
      padding: 16px; background: rgba(17, 17, 19, 0.65); backdrop-filter: blur(4px);
    }
    .cp-dialog {
      position: relative; width: 100%; max-width: 460px; border-radius: 24px;
      background: #F8F7F4; border: 2px solid #111113; overflow: hidden;
    }
    .cp-close-btn {
      position: absolute; top: 14px; inset-inline-end: 14px; z-index: 30;
      width: 36px; height: 36px; border-radius: 9999px; background: #F8F7F4; color: #111113;
      border: 2px solid #111113; display: flex; align-items: center; justify-content: center;
      cursor: pointer; transition: background-color 0.2s ease;
    }
    .cp-close-btn:hover { background: #FACC15; }

    .ny-overlay {
      position: fixed; inset: 0; z-index: 70; display: flex; flex-direction: column;
      align-items: center; justify-content: space-between;
      padding: 56px 20px max(24px, env(safe-area-inset-bottom));
      background: #071913; overflow-y: auto; overflow-x: hidden;
    }
    .ny-skip-btn {
      position: relative; z-index: 20; margin-top: 16px; flex-shrink: 0;
      min-height: 44px; padding: 10px 36px; border-radius: 9999px;
      background: rgba(14, 44, 35, 0.65); color: #EBD392;
      border: 1px solid rgba(235, 211, 146, 0.45);
      font-size: 15px; font-weight: 700; cursor: pointer; backdrop-filter: blur(4px);
      transition: all 0.2s ease;
    }
    .ny-skip-btn:hover { background: #EBD392; color: #0E2C23; }

    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; }
      .scroll-reveal { opacity: 1; transform: none; }
      .ny-snow-dot, .ny-digit-tick, .ny-gold-text, .ny-star-glow { animation: none !important; }
    }
    @media print {
      body * { visibility: hidden; }
      #printable-ticket, #printable-ticket * { visibility: visible; }
      #printable-ticket { position: absolute; left: 0; top: 0; width: 100%; margin: 0; padding: 20px; }
    }
  </style>
</head>
<body>

  <!-- Confetti Burst Canvas Overlay -->
  <canvas id="confettiCanvas" style="position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9998;display:none;"></canvas>

${
  s.isMaintenanceMode
    ? (() => {
        const rawTitle = (s.maintenanceTitleAr || '').trim();
        const words = rawTitle.split(/\s+/).filter(Boolean);
        const titleLead = words.length > 1 ? words.slice(0, -1).join(' ') : '';
        const titleTail = words.length > 1 ? words[words.length - 1] : rawTitle;
        return `  <!-- ==================== MAINTENANCE MODE VIEW ==================== -->
  <div class="maint-shell">
    <header class="maint-topbar">
      <div class="maint-topbar-inner">
        <span style="font-size:15px;font-weight:900;color:#111113;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(s.churchNameAr)}</span>
        <button type="button" onclick="window.location.reload()" class="btn-brutal shadow-brutal-sm" style="padding:7px 14px;border-radius:12px;background:#FACC15;color:#111113;border:2px solid #111113;font-size:12px;font-weight:900;display:inline-flex;align-items:center;gap:6px;cursor:pointer;white-space:nowrap;">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>
          <span>تحديث الحالة</span>
        </button>
      </div>
    </header>

    <main class="maint-main">
      <div class="maint-grid">
        <section class="maint-card-light shadow-brutal-xl">
          <div style="display:flex;flex-direction:column;gap:22px;">
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:13px;font-weight:900;color:#CA8A04;">
              <span>تحديث وصيانة مؤقتة</span>
              <span aria-hidden="true">·</span>
              <span style="color:rgba(17,17,19,0.65);font-weight:700;">${escapeHtml(s.heroSubtitleAr)}</span>
            </div>

            <div style="display:flex;flex-direction:column;gap:14px;">
              <h1 class="anim-fade-up" style="font-size:clamp(28px,4.5vw,46px);font-weight:900;color:#111113;line-height:1.18;letter-spacing:-0.02em;">
                ${titleLead ? `${escapeHtml(titleLead)} ` : ''}<span class="hl-wrap"><span class="hl-text">${escapeHtml(titleTail)}</span><span aria-hidden="true" class="anim-highlighter hl-bar"></span></span>
              </h1>
              <p style="font-size:clamp(14px,1.6vw,16px);font-weight:700;color:rgba(17,17,19,0.75);line-height:1.7;max-width:560px;">${escapeHtml(s.maintenanceMessageAr)}</p>
            </div>

            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:12px;padding-top:4px;">
              <button type="button" onclick="window.location.reload()" class="btn-editorial" style="padding:13px 24px;border-radius:16px;font-size:14px;font-weight:900;display:inline-flex;align-items:center;gap:8px;cursor:pointer;">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>
                <span>تحقق من عودة الموقع</span>
              </button>
            </div>
          </div>

          ${
            s.lookupEnabled
              ? `<div style="padding-top:22px;border-top:2px solid rgba(17,17,19,0.1);display:flex;flex-direction:column;gap:12px;">
            <p style="font-size:13px;font-weight:900;color:#111113;">حجزت قبل كده وعايز تطمن على تذكرتك؟</p>
            <form id="maintLookupFormEl" style="display:flex;flex-wrap:wrap;gap:8px;">
              <input id="maintLookupInput" type="text" inputmode="numeric" maxlength="4" dir="ltr" placeholder="كود التذكرة (4 أرقام)" class="field-input font-mono tabular-nums" style="flex:1;min-width:160px;padding:10px 14px;font-size:14px;font-weight:900;letter-spacing:0.15em;" />
              <button type="submit" class="btn-brutal shadow-brutal-sm" style="padding:10px 18px;border-radius:12px;background:#111113;color:#FACC15;border:2px solid #111113;font-size:12px;font-weight:900;cursor:pointer;white-space:nowrap;">استعلام</button>
            </form>
            <div id="maintLookupResult"></div>
          </div>`
              : ''
          }
        </section>

        <aside class="maint-card-dark shadow-brutal-xl">
          <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;padding:16px 0;">
            <svg viewBox="0 0 280 220" style="width:100%;max-width:280px;height:auto;" aria-hidden="true">
              <g stroke="rgba(255,255,255,0.08)" stroke-width="1">
                <line x1="20" y1="40" x2="260" y2="40"/><line x1="20" y1="110" x2="260" y2="110"/><line x1="20" y1="180" x2="260" y2="180"/>
                <line x1="70" y1="15" x2="70" y2="205"/><line x1="140" y1="15" x2="140" y2="205"/><line x1="210" y1="15" x2="210" y2="205"/>
              </g>
              <circle cx="140" cy="110" r="78" fill="none" stroke="rgba(250, 204, 21, 0.35)" stroke-width="2" stroke-dasharray="8 6" style="transform-origin:140px 110px;animation:maintSpin 28s linear infinite;"/>
              <circle cx="140" cy="110" r="58" fill="rgba(250, 204, 21, 0.06)" stroke="#F8F7F4" stroke-width="2" stroke-dasharray="24 10" style="transform-origin:140px 110px;animation:maintSpin 18s linear infinite reverse;"/>
              <rect x="104" y="74" width="72" height="72" rx="18" fill="#FACC15" stroke="#F8F7F4" stroke-width="2.5"/>
              <g fill="none" stroke="#111113" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M148 96a9.5 9.5 0 0 0-12.4 12.4l-9.2 9.2a3.2 3.2 0 1 0 4.5 4.5l9.2-9.2A9.5 9.5 0 0 0 152.5 100l-5.2 5.2-3.8-3.8 4.5-5.4z"/>
              </g>
              <path d="M24 28 V18 H34" fill="none" stroke="#FACC15" stroke-width="2"/>
              <path d="M256 28 V18 H246" fill="none" stroke="#FACC15" stroke-width="2"/>
              <path d="M24 192 V202 H34" fill="none" stroke="#FACC15" stroke-width="2"/>
              <path d="M256 192 V202 H246" fill="none" stroke="#FACC15" stroke-width="2"/>
            </svg>
            <p style="font-size:12px;font-weight:800;color:#FACC15;text-align:center;margin-top:8px;">${escapeHtml(s.heroTitleAr)}</p>
          </div>

          ${
            s.showCountdown
              ? `<div style="padding:16px;border-radius:16px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.15);display:flex;flex-direction:column;gap:10px;">
            <p style="font-size:11px;font-weight:700;color:rgba(255,255,255,0.65);text-align:center;">العد التنازلي لموعد الحفلة</p>
            <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;text-align:center;" dir="ltr">
              <div style="padding:8px 4px;border-radius:12px;background:rgba(255,255,255,0.1);border:1px solid rgba(255,255,255,0.1);"><span id="cd-days" class="font-mono tabular-nums" style="display:block;font-size:18px;font-weight:900;color:#FACC15;">0</span><span style="display:block;font-size:10px;font-weight:700;color:rgba(255,255,255,0.7);">يوم</span></div>
              <div style="padding:8px 4px;border-radius:12px;background:rgba(255,255,255,0.1);border:1px solid rgba(255,255,255,0.1);"><span id="cd-hours" class="font-mono tabular-nums" style="display:block;font-size:18px;font-weight:900;color:#FACC15;">0</span><span style="display:block;font-size:10px;font-weight:700;color:rgba(255,255,255,0.7);">ساعة</span></div>
              <div style="padding:8px 4px;border-radius:12px;background:rgba(255,255,255,0.1);border:1px solid rgba(255,255,255,0.1);"><span id="cd-mins" class="font-mono tabular-nums" style="display:block;font-size:18px;font-weight:900;color:#FACC15;">0</span><span style="display:block;font-size:10px;font-weight:700;color:rgba(255,255,255,0.7);">دقيقة</span></div>
              <div style="padding:8px 4px;border-radius:12px;background:rgba(255,255,255,0.1);border:1px solid rgba(255,255,255,0.1);"><span id="cd-secs" class="font-mono tabular-nums" style="display:block;font-size:18px;font-weight:900;color:#FACC15;">0</span><span style="display:block;font-size:10px;font-weight:700;color:rgba(255,255,255,0.7);">ثانية</span></div>
            </div>
          </div>`
              : ''
          }

          <div style="padding-top:16px;border-top:1px solid rgba(255,255,255,0.15);display:flex;flex-direction:column;gap:10px;font-size:12px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;"><span style="color:rgba(255,255,255,0.65);font-weight:700;">الموعد</span><span style="font-weight:900;color:#FFFFFF;">${escapeHtml(s.eventDateAr)}</span></div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;"><span style="color:rgba(255,255,255,0.65);font-weight:700;">الوقت</span><span style="font-weight:900;color:#FFFFFF;">${escapeHtml(s.eventTimeAr)} · ${escapeHtml(s.doorsTimeAr)}</span></div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;"><span style="color:rgba(255,255,255,0.65);font-weight:700;">المكان</span><span style="font-weight:900;color:#FFFFFF;">${escapeHtml(s.venueShortAr)}</span></div>
          </div>
        </aside>
      </div>
    </main>

${footerBlock}
  </div>`;
      })()
    : `  <!-- ==================== 1. STICKY SCROLL HEADER (> 120px) ==================== -->
  <header id="stickyHeader" class="sticky-nav">
    <nav aria-label="التنقل الرئيسي" class="sticky-nav-inner">
      <button type="button" class="nav-pill-primary" onclick="scrollToTop()">الصفحة الرئيسية</button>
      ${
        s.isBookingOpen
          ? `<button type="button" class="nav-link-btn" onclick="openBookingView()">صفحة الحجز<span class="nav-link-bar" aria-hidden="true"></span></button>`
          : ''
      }
      ${
        s.lookupEnabled
          ? `<button type="button" class="nav-link-btn" onclick="openLookupView('')">كود التعريف<span class="nav-link-bar" aria-hidden="true"></span></button>`
          : ''
      }
      <a href="${escapeHtml(christmasWallUrl)}" class="nav-link-btn" style="text-decoration:none;color:#0F2A22;">صور الكريسماس<span class="nav-link-bar" style="background:#C99A2E;" aria-hidden="true"></span></a>
    </nav>
  </header>

  <!-- ==================== 2. MAIN PUBLIC LANDING PAGE ==================== -->
  <div id="publicLanding" style="display:flex;flex-direction:column;flex:1;">
    ${
      festive.showNewYearCountdown
        ? `<div class="ny-banner-outer">
      <section aria-label="العد التنازلي للسنة الجديدة 2027" class="ny-banner-section">
        <div class="ny-banner-card shadow-brutal-md">
          <div aria-hidden="true" style="position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 25% 50%, rgba(235,211,146,0.16) 0%, rgba(14,44,35,0) 62%);"></div>
          <div aria-hidden="true" style="position:absolute;inset:0;pointer-events:none;overflow:hidden;">
            <span class="ny-snow-dot" style="left:6%;width:3px;height:3px;animation-duration:7.5s;animation-delay:0s;"></span>
            <span class="ny-snow-dot" style="left:16%;width:2.5px;height:2.5px;animation-duration:9.2s;animation-delay:1.8s;"></span>
            <span class="ny-snow-dot" style="left:28%;width:3.5px;height:3.5px;animation-duration:8.1s;animation-delay:0.6s;"></span>
            <span class="ny-snow-dot" style="left:42%;width:2px;height:2px;animation-duration:10.4s;animation-delay:3.1s;"></span>
            <span class="ny-snow-dot" style="left:57%;width:3px;height:3px;animation-duration:7.8s;animation-delay:1.2s;"></span>
            <span class="ny-snow-dot" style="left:70%;width:2.5px;height:2.5px;animation-duration:9.5s;animation-delay:2.4s;"></span>
            <span class="ny-snow-dot" style="left:83%;width:3.5px;height:3.5px;animation-duration:8.4s;animation-delay:0.9s;"></span>
            <span class="ny-snow-dot" style="left:93%;width:2.5px;height:2.5px;animation-duration:7.2s;animation-delay:3.6s;"></span>
          </div>
          <svg aria-hidden="true" viewBox="0 0 120 80" style="pointer-events:none;position:absolute;top:0;inset-inline-start:0;width:112px;height:auto;opacity:0.35;">
            <path d="M-4 -4 Q30 18 68 8" stroke="#EBD392" stroke-width="1.2" fill="none"/>
            <path d="M12 6 L2 22 M18 8 L12 28 M28 10 L26 28 M38 11 L40 27 M50 10 L56 24" stroke="#EBD392" stroke-width="1" stroke-linecap="round"/>
            <circle cx="24" cy="14" r="2.2" fill="#B82936"/><circle cx="46" cy="12" r="2" fill="#FACC15"/>
          </svg>
          <svg aria-hidden="true" viewBox="0 0 120 80" style="pointer-events:none;position:absolute;bottom:0;inset-inline-end:0;width:112px;height:auto;opacity:0.3;transform:rotate(180deg);">
            <path d="M-4 -4 Q30 18 68 8" stroke="#EBD392" stroke-width="1.2" fill="none"/>
            <path d="M12 6 L2 22 M18 8 L12 28 M28 10 L26 28 M38 11 L40 27 M50 10 L56 24" stroke="#EBD392" stroke-width="1" stroke-linecap="round"/>
            <circle cx="30" cy="14" r="2.2" fill="#FACC15"/>
          </svg>
          <div aria-hidden="true" style="position:absolute;inset-inline:0;top:0;height:2px;background:linear-gradient(90deg, transparent 0%, rgba(235,211,146,0.75) 50%, transparent 100%);"></div>

          <div id="nyCountdownLive" class="ny-banner-inner">
            <div style="text-align:center;">
              <div style="display:flex;align-items:center;justify-content:center;gap:8px;font-size:12px;font-weight:700;color:rgba(235,211,146,0.9);margin-bottom:4px;">
                <span>توقيت القاهرة</span><span aria-hidden="true">·</span><span>ليلة رأس السنة 2027</span>
              </div>
              <h2 id="nyCountdownHeading" class="font-christmas-el-messiri" style="font-size:clamp(20px,2.8vw,26px);font-weight:700;color:#FAF6EE;line-height:1.25;">الساعات الأخيرة من سنة 2026</h2>
            </div>
            <div id="nyClockRow" class="ny-clock-row" aria-live="off">
              <div id="ny-cd-d-wrap" class="ny-clock-box hidden"><span id="ny-cd-d" class="ny-clock-num font-mono" style="color:#FAF6EE;">00</span><span class="ny-clock-lbl">يوم</span></div>
              <span id="ny-cd-d-sep" aria-hidden="true" class="hidden" style="font-size:22px;font-weight:900;color:rgba(235,211,146,0.6);padding-bottom:14px;">:</span>
              <div class="ny-clock-box"><span id="ny-cd-h" class="ny-clock-num font-mono" style="color:#FAF6EE;">00</span><span class="ny-clock-lbl">ساعة</span></div>
              <span aria-hidden="true" style="font-size:22px;font-weight:900;color:rgba(235,211,146,0.6);padding-bottom:14px;">:</span>
              <div class="ny-clock-box"><span id="ny-cd-m" class="ny-clock-num font-mono" style="color:#FAF6EE;">00</span><span class="ny-clock-lbl">دقيقة</span></div>
              <span aria-hidden="true" style="font-size:22px;font-weight:900;color:rgba(235,211,146,0.6);padding-bottom:14px;">:</span>
              <div class="ny-clock-box"><span id="ny-cd-s" class="ny-clock-num font-mono ny-digit-tick" style="color:#FACC15;">00</span><span class="ny-clock-lbl">ثانية</span></div>
            </div>
          </div>

          <div id="nyCountdownDone" class="ny-banner-inner hidden">
            <div style="text-align:center;">
              <p class="font-christmas-el-messiri" style="font-size:13px;font-weight:700;color:#EBD392;margin-bottom:4px;">عيلة البابا أثناسيوس بتقولك · سنة جديدة سعيدة</p>
              <div style="display:flex;flex-wrap:wrap;align-items:baseline;justify-content:center;gap:12px;">
                <span class="ny-gold-text font-mono" style="font-size:36px;font-weight:900;line-height:1;">2027</span>
                <span class="font-christmas-ruqaa" style="font-size:30px;font-weight:700;color:#FAF6EE;">كل سنة وأنت وسطنا</span>
              </div>
            </div>
            ${
              festive.newYearCelebrationEnabled
                ? `<button type="button" onclick="openNyCelebration(false)" class="btn-brutal shadow-brutal-sm" style="display:inline-flex;align-items:center;gap:8px;padding:12px 20px;border-radius:12px;background:#EBD392;color:#0E2C23;border:2px solid #111113;font-size:13px;font-weight:900;cursor:pointer;white-space:nowrap;">
              <span>شغّل الاحتفالية</span>
            </button>`
                : ''
            }
          </div>
        </div>
      </section>
    </div>`
        : ''
    }
    <div id="top" class="hero-wrap">
      <!-- Floating Decorative Accents -->
      <span aria-hidden="true" class="anim-float-slow hero-shape-1"></span>
      <span aria-hidden="true" class="anim-float-reverse hero-shape-2"></span>
      <span aria-hidden="true" class="anim-float-reverse hero-shape-3"></span>
      <span aria-hidden="true" class="anim-float-slow hero-shape-4"></span>

      <div class="hero-container">
        <!-- Pulsing Church Badge -->
        <div class="anim-pop-in church-badge font-mono shadow-brutal-sm" style="animation-delay:60ms;">
          <span class="ping-wrap">
            <span class="ping-wave"></span>
            <span class="ping-dot"></span>
          </span>
          <span style="font-weight:900;line-height:1.25;">${escapeHtml(s.churchNameAr)}</span>
        </div>

        <!-- Main Headline -->
        <h1 class="anim-fade-up hero-h1" style="animation-delay:160ms;">
          ${escapeHtml(s.heroTitleAr)} <br />
          <span class="hl-wrap" style="margin-top:4px;">
            <span class="hl-text">${escapeHtml(s.heroSubtitleAr)}</span>
            <span aria-hidden="true" class="anim-highlighter hl-bar"></span>
          </span>
        </h1>

        <!-- Swiss Quote Welcome Box -->
        <div class="anim-fade-up swiss-box-outer" style="animation-delay:240ms;">
          <div class="notice-swiss shadow-brutal-sm">
            <div class="notice-icon-col is-quote" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="28" height="28" fill="rgba(17,17,19,0.15)" stroke="#111113" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z"/><path d="M5 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z"/></svg>
            </div>
            <div class="notice-body">
              <p style="font-size:clamp(16px,2.4vw,23px);font-weight:900;color:#111113;line-height:1.35;">
                ${escapeHtml(s.welcomeTitleAr)}
                <span class="hl-wrap">
                  <span class="hl-text">${escapeHtml(s.welcomeHighlightAr)}</span>
                  <span aria-hidden="true" class="invite-highlight hl-bar" style="height:0.3em;bottom:0.06em;"></span>
                </span>
              </p>
              <p style="font-size:clamp(12.5px,1.5vw,15.5px);font-weight:600;color:rgba(17,17,19,0.75);line-height:1.6;">${escapeHtml(s.welcomeDescAr)}</p>
            </div>
            <span aria-hidden="true" class="notice-swiss-bar"></span>
          </div>
        </div>

        <!-- Core Event Information Box -->
        <div class="anim-fade-up core-card shadow-brutal-xl" style="animation-delay:360ms;">
          <!-- Floating Corner Stamp -->
          <div class="corner-stamp shadow-brutal-sm">
            <span class="emerald-ping" aria-hidden="true">
              ${
                s.isBookingOpen
                  ? `<span class="emerald-wave"></span><span class="emerald-dot"></span>`
                  : `<span class="red-dot"></span>`
              }
            </span>
            <span style="font-size:11px;font-weight:900;line-height:1;color:${s.isBookingOpen ? '#047857' : '#B91C1C'};">${escapeHtml(s.isBookingOpen ? s.statusBadgeAr : 'الحجز مغلق')}</span>
          </div>

          <!-- Exact 3-Column Info Row (stays 3 columns even on mobile with hairline dividers) -->
          <div class="info-3col">
            <div class="info-cell">
              <div class="cell-icon shadow-brutal-sm" style="background:#FACC15;">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#111113" stroke-width="2.2"><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
              </div>
              <div style="min-width:0;">
                <span class="cell-kicker font-mono">تاريخ الحفلة</span>
                <span class="cell-main">${escapeHtml(s.eventDateAr)}</span>
                <span class="cell-sub font-mono tabular-nums" style="color:#CA8A04;font-weight:700;">${escapeHtml(s.eventDateNumeric)}</span>
              </div>
            </div>

            <div class="info-cell">
              <div class="cell-icon shadow-brutal-sm" style="background:#FFFFFF;">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#111113" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
              </div>
              <div style="min-width:0;">
                <span class="cell-kicker font-mono">موعد الحفل</span>
                <span class="cell-main tabular-nums">${escapeHtml(s.eventTimeAr)}</span>
                <span class="cell-sub tabular-nums" style="opacity:0.75;font-weight:500;">${escapeHtml(s.doorsTimeAr)}</span>
              </div>
            </div>

            <div class="info-cell">
              <div class="cell-icon shadow-brutal-sm" style="background:#EFECE6;">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#CA8A04" stroke-width="2.2"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg>
              </div>
              <div style="min-width:0;">
                <span class="cell-kicker font-mono">المكان والقاعة</span>
                <span class="cell-main">${escapeHtml(s.venueShortAr)}</span>
                <span class="cell-sub" style="opacity:0.75;font-weight:600;">${escapeHtml(s.venueFullAr)}</span>
              </div>
            </div>
          </div>

          <div style="padding-top:24px;display:flex;flex-direction:column;gap:20px;">
            <div style="display:flex;align-items:center;justify-content:center;gap:10px;text-align:center;">
              <span style="font-size:12px;font-weight:700;color:rgba(17,17,19,0.55);">${escapeHtml(s.admissionLabelAr)}</span>
              <span class="hl-wrap" style="font-size:clamp(16px,2.8vw,24px);font-weight:900;line-height:1.25;">
                <span class="hl-text">${escapeHtml(s.admissionValueAr)}</span>
                <span aria-hidden="true" class="hl-bar" style="height:0.32em;bottom:0.06em;"></span>
              </span>
            </div>

            ${
              s.isBookingOpen
                ? `<button type="button" id="heroBookBtn" class="book-btn-iris" onclick="openBookingView()">
              <span class="book-btn-inner">
                <span style="font-weight:900;letter-spacing:0.025em;">حجز الآن</span>
                <svg class="book-btn-arrow" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>
              </span>
              <span class="book-btn-iris-layer" aria-hidden="true">
                <span style="font-weight:900;letter-spacing:0.025em;">حجز الآن</span>
                <svg class="book-btn-arrow" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>
              </span>
            </button>`
                : `<div style="padding:16px;border-radius:16px;background:#FEF2F2;border:2px solid #F87171;color:#7F1D1D;text-align:center;">
              <p style="font-size:15px;font-weight:900;">${escapeHtml(s.bookingClosedTitleAr)}</p>
              <p style="font-size:12px;font-weight:700;opacity:0.8;margin-top:4px;">${escapeHtml(s.bookingClosedMessageAr)}</p>
            </div>`
            }

            ${
              s.lookupEnabled
                ? `<button type="button" onclick="openLookupView('')" class="btn-brutal shadow-brutal-sm" style="width:100%;padding:11px 16px;background:#F8F7F4;border:2px solid #111113;border-radius:12px;font-size:13px;font-weight:900;display:inline-flex;align-items:center;justify-content:center;gap:8px;cursor:pointer;" onmouseover="this.style.background='#FACC15'" onmouseout="this.style.background='#F8F7F4'">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#CA8A04" stroke-width="2.5"><path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"/><circle cx="16.5" cy="7.5" r=".5" fill="#CA8A04"/></svg>
              <span>كود التعريف · عرض التذكرة أو تعديل البيانات</span>
            </button>`
                : ''
            }
          </div>
        </div>

        <!-- Swiss Attention Notice -->
        ${
          s.showAttentionNotice
            ? `<div class="anim-fade-up swiss-box-outer" style="animation-delay:440ms;margin-bottom:28px;">
          <div role="alert" aria-live="polite" class="notice-swiss shadow-brutal-md">
            <div class="notice-icon-col is-alert" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="#111113" stroke-width="2.2"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>
            </div>
            <div class="notice-body">
              <span style="font-size:clamp(11.5px,1.5vw,13.5px);font-weight:800;color:#9A6B00;">${escapeHtml(s.attentionTagAr)}</span>
              <p style="font-size:clamp(15.5px,2.4vw,23px);font-weight:900;color:#111113;letter-spacing:-0.01em;line-height:1.35;">${escapeHtml(s.attentionTitleAr)}</p>
              <p style="font-size:clamp(12.5px,1.5vw,15px);font-weight:600;color:rgba(17,17,19,0.7);line-height:1.6;">${escapeHtml(s.attentionDescAr)}</p>
            </div>
            <span aria-hidden="true" class="notice-swiss-bar"></span>
          </div>
        </div>`
            : ''
        }

        <!-- Live Countdown Box -->
        ${
          s.showCountdown
            ? `<div class="anim-fade-up cd-wrap" style="animation-delay:540ms;">
          <div class="cd-card shadow-brutal-sm">
            <span class="font-mono" style="font-size:11px;font-weight:700;opacity:0.65;display:block;margin-bottom:10px;">${escapeHtml(s.countdownLabelAr)}</span>
            <div class="cd-grid">
              <div class="cd-cell"><span id="cd-days" class="font-mono tabular-nums" style="font-size:clamp(16px,2.2vw,20px);font-weight:900;color:#CA8A04;display:block;">0</span><span style="font-size:11px;font-weight:700;opacity:0.7;">يوم</span></div>
              <div class="cd-cell"><span id="cd-hours" class="font-mono tabular-nums" style="font-size:clamp(16px,2.2vw,20px);font-weight:900;color:#111113;display:block;">0</span><span style="font-size:11px;font-weight:700;opacity:0.7;">ساعة</span></div>
              <div class="cd-cell"><span id="cd-mins" class="font-mono tabular-nums" style="font-size:clamp(16px,2.2vw,20px);font-weight:900;color:#111113;display:block;">0</span><span style="font-size:11px;font-weight:700;opacity:0.7;">دقيقة</span></div>
              <div class="cd-cell"><span id="cd-secs" class="font-mono tabular-nums" style="font-size:clamp(16px,2.2vw,20px);font-weight:900;color:#CA8A04;display:block;">0</span><span style="font-size:11px;font-weight:700;opacity:0.7;">ثانية</span></div>
            </div>
          </div>
        </div>`
            : ''
        }
      </div>
    </div>

    <!-- ==================== 3. PROGRAM PLAYBILL WITH SCROLL-REVEAL ==================== -->
    ${
      p.showProgramSection
        ? `<div class="program-container">
      <div id="programReveal" class="scroll-reveal">
        <section id="program-section" class="playbill-card shadow-brutal-lg">
          <div class="playbill-header">
            <div>
              <span style="font-size:12px;font-weight:900;color:#CA8A04;display:block;margin-bottom:2px;">${escapeHtml(p.sectionKickerAr)}</span>
              <h2 style="font-size:clamp(20px,3vw,30px);font-weight:900;line-height:1.2;">
                <span class="hl-wrap">
                  <span class="hl-text">${escapeHtml(p.sectionTitleAr)}</span>
                  <span aria-hidden="true" class="anim-highlighter hl-bar"></span>
                </span>
              </h2>
            </div>
            <span id="progCounter" class="font-mono tabular-nums" style="font-size:14px;font-weight:900;color:rgba(17,17,19,0.55);padding-bottom:2px;">01 / ${String(p.segments.length).padStart(2, '0')}</span>
          </div>

          <div class="playbill-split">
            <div id="stagePanel" class="stage-panel bg-blacklight">
              <div id="stageArtwork" class="stage-artwork"></div>
              <div class="stage-footer-bar">
                <span id="stageKicker">${escapeHtml(p.segments[0]?.kickerAr || '')}</span>
                <span id="stageNumber" class="font-mono tabular-nums" style="color:#FACC15;">${escapeHtml(p.segments[0]?.number || '01')}</span>
              </div>
            </div>

            <div class="segments-list" id="segmentsList">
${segmentButtonsHtml}
            </div>
          </div>
        </section>
      </div>
    </div>`
        : '<div style="flex:1;"></div>'
    }

    <!-- ==================== CHRISTMAS WALL BANNER ==================== -->
    <section class="cw-banner-section">
      <div class="cw-banner-card shadow-brutal-md">
        <div style="padding:22px;display:flex;align-items:center;justify-content:center;gap:12px;background:#091F18;">
          <div style="width:96px;transform:rotate(-6deg);border-radius:10px;overflow:hidden;box-shadow:0 14px 26px rgba(0,0,0,0.45);">
            ${miniChristmasCardSvg('polaroid')}
          </div>
          <div style="width:96px;transform:rotate(6deg) translateY(8px);border-radius:10px;overflow:hidden;box-shadow:0 14px 26px rgba(0,0,0,0.45);">
            ${miniChristmasCardSvg('crimson')}
          </div>
        </div>
        <div style="padding:24px 28px;display:flex;flex-direction:column;justify-content:center;gap:10px;text-align:right;color:#FAF6EE;">
          <h2 style="font-size:24px;font-weight:900;line-height:1.3;">صور الكريسماس</h2>
          <p style="font-size:14px;font-weight:500;color:rgba(250,246,238,0.85);line-height:1.6;">ارفع صورتك واختار التصميم المناسب وحمّلها مباشرة.</p>
          <div style="padding-top:4px;">
            <a href="${escapeHtml(christmasWallUrl)}" class="btn-brutal" style="display:inline-flex;align-items:center;gap:8px;padding:10px 20px;border-radius:12px;background:#EBD392;color:#0E2C23;text-decoration:none;font-size:14px;font-weight:900;">
              <span>ابدأ الآن</span>
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>
            </a>
          </div>
        </div>
      </div>
    </section>

${footerBlock}
  </div>

  <!-- ==================== CHRISTMAS PROMO MODAL ==================== -->
  <div id="christmasPromoModal" class="cp-backdrop hidden anim-backdrop-in" role="dialog" aria-modal="true" aria-labelledby="christmas-promo-title" onclick="closeChristmasPromo()">
    <div class="cp-dialog shadow-brutal-xl anim-modal-in" onclick="event.stopPropagation()">
      <button type="button" onclick="closeChristmasPromo()" aria-label="تخطي الإعلان" class="cp-close-btn shadow-brutal-sm">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
      </button>
      <div style="position:relative;background:#0E2C23;padding:28px 20px 24px;border-bottom:2px solid #111113;overflow:hidden;">
        <div aria-hidden="true" style="position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 60%, rgba(250,204,21,0.18) 0%, rgba(14,44,35,0) 70%);"></div>
        <div style="position:relative;z-index:10;display:flex;justify-content:center;margin-bottom:20px;">
          <span class="new-feature-badge" style="display:inline-flex;align-items:center;gap:6px;padding:4px 14px;border-radius:9999px;border:2px solid #111113;color:#111113;font-size:12px;font-weight:900;">
            <span>إضافة جديدة</span>
          </span>
        </div>
        <div style="position:relative;z-index:10;display:flex;align-items:flex-end;justify-content:center;gap:10px;padding-top:4px;">
          <div style="width:84px;transform:rotate(-9deg) translateY(8px);border-radius:12px;border:1px solid rgba(235,211,146,0.4);background:#fff;padding:2px;box-shadow:0 14px 26px -8px rgba(0,0,0,0.5);">${miniChristmasCardSvg('ivory')}</div>
          <div style="width:104px;z-index:10;transform:translateY(-4px);border-radius:12px;border:2px solid #FACC15;background:#fff;padding:2px;box-shadow:0 18px 36px -10px rgba(0,0,0,0.62);">${miniChristmasCardSvg('snowy')}</div>
          <div style="width:84px;transform:rotate(9deg) translateY(8px);border-radius:12px;border:1px solid rgba(235,211,146,0.4);background:#fff;padding:2px;box-shadow:0 14px 26px -8px rgba(0,0,0,0.5);">${miniChristmasCardSvg('sage')}</div>
        </div>
      </div>
      <div style="padding:26px;text-align:center;display:flex;flex-direction:column;gap:16px;">
        <div>
          <h2 id="christmas-promo-title" style="font-size:23px;font-weight:900;color:#111113;line-height:1.3;margin-bottom:8px;">جرّب دلوقتي وحط صورتك</h2>
          <p style="font-size:14.5px;font-weight:600;color:rgba(17,17,19,0.75);line-height:1.65;max-width:34ch;margin:0 auto;">حط صورتك وطلّعها في شجرة الكريسماس في اجتماع البابا أثناسيوس، واختار الشكل اللي يعجبك وحمّلها فوراً.</p>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px;padding-top:4px;">
          <a href="${escapeHtml(christmasWallUrl)}" class="btn-editorial" style="width:100%;display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:14px 24px;border-radius:16px;font-size:15px;font-weight:900;text-decoration:none;">
            <span>ودّيني على الشجرة</span>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>
          </a>
          <button type="button" onclick="closeChristmasPromo()" style="width:100%;padding:10px;border-radius:12px;background:transparent;border:0;font-size:13px;font-weight:700;color:rgba(17,17,19,0.65);cursor:pointer;">تخطّي</button>
        </div>
      </div>
    </div>
  </div>

  <!-- ==================== 2027 NEW YEAR CELEBRATION OVERLAY ==================== -->
  <div id="nyCelebrationOverlay" class="ny-overlay hidden anim-backdrop-in" role="dialog" aria-modal="true" aria-labelledby="ny-celebration-heading" onclick="closeNyCelebration()">
    <canvas id="nyFireworksCanvas" aria-hidden="true" style="position:fixed;inset:0;width:100%;height:100%;pointer-events:none;"></canvas>
    <div aria-hidden="true" style="position:fixed;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 48%, rgba(7,25,19,0.52) 0%, rgba(7,25,19,0.12) 55%, rgba(0,0,0,0.55) 100%);"></div>

    <div onclick="event.stopPropagation()" style="position:relative;z-index:10;max-width:576px;width:100%;text-align:center;padding:24px 16px;margin:auto;" class="anim-modal-in">
      <div style="display:flex;align-items:center;justify-content:center;gap:16px;margin-bottom:20px;">
        <span aria-hidden="true" style="height:1px;width:72px;background:linear-gradient(90deg, transparent, rgba(235,211,146,0.75));"></span>
        <svg aria-hidden="true" viewBox="0 0 48 48" style="width:48px;height:48px;" class="ny-star-glow">
          <path d="M24 2 L27.5 18.5 L44 24 L27.5 29.5 L24 46 L20.5 29.5 L4 24 L20.5 18.5 Z" fill="#FACC15" stroke="#FFF2C2" stroke-width="0.9"/>
          <circle cx="24" cy="24" r="3" fill="#FFFDF5"/>
        </svg>
        <span aria-hidden="true" style="height:1px;width:72px;background:linear-gradient(270deg, transparent, rgba(235,211,146,0.75));"></span>
      </div>
      <p class="font-christmas-el-messiri" style="font-size:16px;font-weight:700;color:#EBD392;margin-bottom:8px;">عيلة البابا أثناسيوس بتقولك</p>
      <h2 id="ny-celebration-heading" class="ny-gold-text font-mono" style="font-size:clamp(68px,14vw,98px);font-weight:900;line-height:0.95;filter:drop-shadow(0 10px 28px rgba(0,0,0,0.55));user-select:none;">2027</h2>
      <p class="font-christmas-ruqaa" style="font-size:clamp(38px,8vw,56px);font-weight:700;color:#FAF6EE;line-height:1.3;margin-top:4px;filter:drop-shadow(0 6px 18px rgba(0,0,0,0.55));">كل سنة وأنت وسطنا</p>
      <p style="font-size:clamp(14px,2vw,16px);font-weight:500;color:rgba(250,246,238,0.85);line-height:1.65;max-width:38ch;margin:16px auto 0;">سنة جديدة مليانة سلام وفرح وبركة، وعيد ميلاد مجيد عليك وعلى كل حبايبك.</p>
    </div>

    <button type="button" onclick="event.stopPropagation();closeNyCelebration();" class="ny-skip-btn">تخطي</button>
  </div>

  <!-- ==================== 4. FULL-PAGE BOOKING VIEW (EXACT BookingModal.tsx) ==================== -->
  <div id="bookingView" class="subpage-wrap hidden anim-fade-up">
    <section class="subpage-intro">
      <div class="subpage-inner" style="display:flex;flex-direction:column;gap:16px;">
        <div>
          <button type="button" onclick="closeSubpages()" class="btn-brutal back-btn shadow-brutal-sm">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
            <span>الرجوع للقائمة الرئيسية</span>
          </button>
        </div>

        <div style="text-align:center;display:flex;flex-direction:column;gap:16px;">
          <h1 style="font-size:clamp(24px,4vw,36px);font-weight:900;line-height:1.25;">
            استمارة حجز
            <span class="hl-wrap">
              <span class="hl-text">حفلة العيد 2027</span>
              <span aria-hidden="true" class="anim-highlighter hl-bar"></span>
            </span>
          </h1>
          <p style="font-size:clamp(12px,1.8vw,16px);font-weight:700;color:rgba(17,17,19,0.75);">
            ${escapeHtml(s.heroSubtitleAr)} · ${escapeHtml(s.churchNameAr)}
          </p>

          <div class="compact-summary shadow-brutal-sm">
            <div class="compact-cell">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#CA8A04" stroke-width="2.2"><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
              <span style="font-size:12px;font-weight:900;">${escapeHtml(s.eventDateAr)}</span>
            </div>
            <div class="compact-cell">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#CA8A04" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
              <span class="tabular-nums" style="font-size:12px;font-weight:900;">${escapeHtml(s.eventTimeAr)}</span>
            </div>
            <div class="compact-cell">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#CA8A04" stroke-width="2.2"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg>
              <span style="font-size:12px;font-weight:900;">${escapeHtml(s.venueShortAr)}</span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <main class="subpage-main">
      <!-- Booking Form -->
      <form id="bookingFormEl" class="anim-step-in" style="display:flex;flex-direction:column;gap:24px;">
        <div class="form-card shadow-brutal-md">
          <h2 class="form-card-head">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#CA8A04" stroke-width="2.2"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
            <span>بيانات صاحب الحجز</span>
          </h2>

          <div style="display:flex;flex-direction:column;gap:16px;">
            <div>
              <label class="field-label" for="bkName">الاسم بالكامل *</label>
              <input id="bkName" type="text" required class="field-input" placeholder="مثال: مينا كيرلس يوسف" />
            </div>

            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px;">
              <div>
                <label class="field-label" for="bkPhone">رقم الموبايل *</label>
                <input id="bkPhone" type="tel" required class="field-input tabular-nums" placeholder="010 1234 5678" />
              </div>
              <div id="bkSecondaryPhoneWrap">
                <label class="field-label" for="bkSecondaryPhone">رقم موبايل آخر / واتساب (اختياري)</label>
                <input id="bkSecondaryPhone" type="tel" class="field-input tabular-nums" placeholder="012 1234 5678" />
              </div>
            </div>

            <!-- Gender Toggle Pills -->
            <div>
              <label class="field-label">النوع *</label>
              <div class="pill-grid-2" id="bkGenderGroup">
                <button type="button" class="toggle-pill" data-gender="male">ولد</button>
                <button type="button" class="toggle-pill" data-gender="female">بنت</button>
              </div>
            </div>

            <!-- Conditional Deacon Box -->
            <div id="bkDeaconWrap" class="deacon-box anim-step-in hidden">
              <label class="field-label" style="margin-bottom:8px;">هل أنت شماس؟ *</label>
              <div class="pill-grid-2" id="bkDeaconGroup">
                <button type="button" class="toggle-pill" data-deacon="true">نعم، شماس</button>
                <button type="button" class="toggle-pill" data-deacon="false">لا</button>
              </div>
            </div>

            <!-- Areas Toggle Grid -->
            <div>
              <label class="field-label">المنطقة *</label>
              <div class="pill-grid-2" id="bkAreaGroup"></div>
            </div>

            <div id="bkAgeAddressRow" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:16px;">
              <div id="bkAgeWrap">
                <label class="field-label" for="bkAge">السن *</label>
                <input id="bkAge" type="number" min="${f.minAge}" max="${f.maxAge}" class="field-input tabular-nums" placeholder="مثال: 22" />
              </div>
              <div id="bkAddressWrap" style="grid-column:span 2 / span 2;">
                <label class="field-label" for="bkAddress">العنوان بالتفصيل *</label>
                <input id="bkAddress" type="text" class="field-input" placeholder="اسم الشارع ورقم العمارة والدور" />
              </div>
            </div>

            <!-- Student / Graduate Toggle -->
            <div id="bkStatusWrap">
              <label class="field-label">طالب جامعي أم خريج؟ *</label>
              <div class="pill-grid-2" id="bkStatusGroup">
                <button type="button" class="toggle-pill" data-status="student">طالب جامعي</button>
                <button type="button" class="toggle-pill" data-status="graduate">خريج</button>
              </div>
            </div>
          </div>
        </div>

        <!-- Compact Attention Card -->
        <div class="shadow-brutal-sm" style="display:flex;align-items:stretch;background:#FFFFFF;border:2px solid #111113;border-radius:16px;overflow:hidden;">
          <div style="width:52px;flex-shrink:0;background:#FACC15;border-inline-end:2px solid #111113;display:flex;align-items:center;justify-content:center;">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#111113" stroke-width="2.2"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>
          </div>
          <p style="padding:14px 18px;font-size:13px;font-weight:900;display:flex;align-items:center;">يرجى التأكد من صحة البيانات المُدخلة قبل تأكيد الحجز.</p>
        </div>

        <p id="bookingErrorMsg" class="anim-shake hidden" style="font-size:14px;font-weight:700;color:#BE123C;text-align:center;background:#FFF1F2;border:2px solid #F43F5E;border-radius:12px;padding:10px 16px;"></p>

        <div style="padding-top:8px;display:flex;flex-direction:column;gap:16px;">
          <div style="display:flex;align-items:baseline;justify-content:space-between;padding:0 4px;">
            <span style="font-size:13px;font-weight:700;color:rgba(17,17,19,0.65);">رسوم الدخول</span>
            <span class="hl-wrap" style="font-size:19px;font-weight:900;">
              <span class="hl-text">${escapeHtml(s.admissionValueAr)}</span>
              <span aria-hidden="true" class="hl-bar" style="height:0.3em;bottom:0.06em;"></span>
            </span>
          </div>

          <button type="submit" class="btn-editorial" style="width:100%;padding:16px 32px;border-radius:16px;font-size:17px;font-weight:900;display:flex;align-items:center;justify-content:center;gap:10px;">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20 6 9 17l-5-5"/></svg>
            <span>تأكيد الحجز الآن</span>
          </button>

          <button type="button" onclick="closeSubpages()" class="btn-brutal shadow-brutal-sm" style="width:100%;padding:12px 20px;border-radius:16px;background:#FFFFFF;border:2px solid #111113;font-size:15px;font-weight:900;display:inline-flex;align-items:center;justify-content:center;gap:8px;cursor:pointer;">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
            <span>الرجوع للقائمة الرئيسية</span>
          </button>
        </div>
      </form>

      <!-- Confirmed Animated Ticket View -->
      <div id="bookingConfirmedWrap" class="hidden" style="display:flex;flex-direction:column;gap:24px;">
        <div id="bookingTicketSlot"></div>
        <div style="max-width:448px;width:100%;margin:0 auto;display:flex;flex-direction:column;gap:12px;">
          ${
            s.lookupEnabled
              ? `<button type="button" id="openBookedLookupBtn" class="btn-editorial" style="width:100%;padding:14px 20px;border-radius:16px;font-size:15px;font-weight:900;display:flex;align-items:center;justify-content:center;gap:8px;">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"/><circle cx="16.5" cy="7.5" r=".5" fill="currentColor"/></svg>
            <span>فتح صفحة كود التعريف لتعديل البيانات</span>
          </button>`
              : ''
          }
          <button type="button" onclick="closeSubpages()" class="btn-brutal shadow-brutal-sm" style="width:100%;padding:12px 20px;border-radius:16px;border:2px solid #111113;background:#FFFFFF;font-size:14px;font-weight:900;display:inline-flex;align-items:center;justify-content:center;gap:8px;cursor:pointer;">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
            <span>الرجوع للقائمة الرئيسية</span>
          </button>
        </div>
      </div>
    </main>

${footerBlock}
  </div>

  <!-- ==================== 5. FULL-PAGE LOOKUP VIEW (EXACT LookupPage.tsx) ==================== -->
  <div id="lookupView" class="subpage-wrap hidden anim-fade-up">
    <section class="subpage-intro">
      <div class="subpage-inner" style="display:flex;flex-direction:column;gap:16px;">
        <div>
          <button type="button" onclick="closeSubpages()" class="btn-brutal back-btn shadow-brutal-sm">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
            <span>الرجوع للقائمة الرئيسية</span>
          </button>
        </div>
        <div style="text-align:center;display:flex;flex-direction:column;gap:12px;">
          <h1 style="font-size:clamp(24px,4vw,36px);font-weight:900;line-height:1.25;">
            خانة
            <span class="hl-wrap">
              <span class="hl-text">كود التعريف</span>
              <span aria-hidden="true" class="anim-highlighter hl-bar"></span>
            </span>
          </h1>
          <p style="font-size:clamp(12px,1.8vw,16px);font-weight:700;color:rgba(17,17,19,0.75);max-width:576px;margin:0 auto;">
            اكتب الكود اللي جالك بعد الحجز عشان تشوف تذكرتك والـ QR أو تعدّل بياناتك.
          </p>
        </div>
      </div>
    </section>

    <main class="subpage-main" style="display:flex;flex-direction:column;gap:32px;">
      <form id="lookupFormEl" class="form-card shadow-brutal-md" style="display:flex;flex-direction:column;gap:16px;">
        <label class="field-label" style="display:flex;align-items:center;gap:8px;margin-bottom:0;" for="lookupInput">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#CA8A04" stroke-width="2.5"><path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"/><circle cx="16.5" cy="7.5" r=".5" fill="#CA8A04"/></svg>
          <span>اكتب كود التعريف بتاعك</span>
        </label>
        <div style="display:flex;flex-wrap:wrap;gap:12px;">
          <input id="lookupInput" type="text" inputmode="numeric" maxlength="4" dir="ltr" placeholder="1234" class="field-input font-mono tabular-nums" style="flex:1;min-width:180px;text-align:center;font-size:20px;font-weight:900;letter-spacing:0.25em;" />
          <button type="submit" class="btn-editorial" style="padding:14px 24px;border-radius:12px;font-size:15px;font-weight:900;display:flex;align-items:center;justify-content:center;gap:8px;white-space:nowrap;">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            <span>بحث</span>
          </button>
        </div>
        <div id="lookupMsgBox" class="hidden"></div>
      </form>

      <div id="lookupMatchedWrap" class="hidden anim-step-in" style="display:flex;flex-direction:column;gap:24px;">
        <div id="lookupTabsBar" style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;padding:6px;background:#EFECE6;border:2px solid #111113;border-radius:16px;max-width:448px;width:100%;margin:0 auto;" class="shadow-brutal-sm">
          <button type="button" id="lkTabTicket" style="padding:10px 12px;border-radius:12px;font-size:13px;font-weight:900;background:#111113;color:#FACC15;border:0;cursor:pointer;">تذكرتي والـ QR</button>
          <button type="button" id="lkTabEdit" style="padding:10px 12px;border-radius:12px;font-size:13px;font-weight:900;background:transparent;color:rgba(17,17,19,0.75);border:0;cursor:pointer;">تعديل البيانات</button>
        </div>

        <div id="lookupTicketSlot"></div>

        <form id="lookupEditForm" class="hidden form-card shadow-brutal-md anim-step-in" style="display:flex;flex-direction:column;gap:20px;">
          <div style="display:flex;align-items:center;justify-content:space-between;padding-bottom:12px;border-bottom:2px solid rgba(17,17,19,0.1);">
            <h2 style="font-size:17px;font-weight:900;">تعديل بيانات الحجز</h2>
            <span id="lkEditCodeBadge" class="font-mono tabular-nums" style="font-size:12px;font-weight:900;color:#CA8A04;"></span>
          </div>
          <div style="display:flex;flex-direction:column;gap:16px;">
            <div>
              <label class="field-label" for="lkName">الاسم بالكامل *</label>
              <input id="lkName" type="text" required class="field-input" />
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px;">
              <div>
                <label class="field-label" for="lkPhone">رقم الموبايل *</label>
                <input id="lkPhone" type="tel" required class="field-input tabular-nums" />
              </div>
              <div id="lkSecondaryPhoneWrap">
                <label class="field-label" for="lkSecondaryPhone">رقم موبايل آخر / واتساب (اختياري)</label>
                <input id="lkSecondaryPhone" type="tel" class="field-input tabular-nums" />
              </div>
            </div>
            <div>
              <label class="field-label">النوع</label>
              <div class="pill-grid-2" id="lkGenderGroup">
                <button type="button" class="toggle-pill" data-gender="male">ولد</button>
                <button type="button" class="toggle-pill" data-gender="female">بنت</button>
              </div>
            </div>
            <div id="lkDeaconWrap" class="deacon-box hidden">
              <label class="field-label" style="margin-bottom:8px;">هل أنت شماس؟ *</label>
              <div class="pill-grid-2" id="lkDeaconGroup">
                <button type="button" class="toggle-pill" data-deacon="true">نعم، شماس</button>
                <button type="button" class="toggle-pill" data-deacon="false">لا</button>
              </div>
            </div>
            <div>
              <label class="field-label">المنطقة</label>
              <div class="pill-grid-2" id="lkAreaGroup"></div>
            </div>
            <div id="lkAgeAddressRow" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:16px;">
              <div id="lkAgeWrap">
                <label class="field-label" for="lkAge">السن</label>
                <input id="lkAge" type="number" min="${f.minAge}" max="${f.maxAge}" class="field-input tabular-nums" />
              </div>
              <div id="lkAddressWrap" style="grid-column:span 2 / span 2;">
                <label class="field-label" for="lkAddress">العنوان بالتفصيل</label>
                <input id="lkAddress" type="text" class="field-input" />
              </div>
            </div>
            <div id="lkStatusWrap">
              <label class="field-label">طالب جامعي أم خريج؟</label>
              <div class="pill-grid-2" id="lkStatusGroup">
                <button type="button" class="toggle-pill" data-status="student">طالب جامعي</button>
                <button type="button" class="toggle-pill" data-status="graduate">خريج</button>
              </div>
            </div>
          </div>

          <p id="lkEditError" class="anim-shake hidden" style="font-size:13px;font-weight:700;color:#BE123C;text-align:center;background:#FFF1F2;border:2px solid #F43F5E;border-radius:12px;padding:10px 16px;"></p>
          <div id="lkEditSaved" class="anim-step-in hidden" style="display:flex;align-items:center;justify-content:center;gap:8px;padding:12px;border-radius:12px;background:rgba(250,204,21,0.3);border:2px solid #111113;font-size:13px;font-weight:900;">تم حفظ تعديلاتك وتحديث بيانات التذكرة والـ QR.</div>

          <div style="display:flex;flex-wrap:wrap;gap:12px;padding-top:8px;">
            <button type="submit" class="btn-editorial" style="flex:1;padding:14px 24px;border-radius:12px;font-size:15px;font-weight:900;display:flex;align-items:center;justify-content:center;gap:8px;">حفظ التعديلات</button>
            <button type="button" onclick="switchLookupTab('ticket')" class="btn-brutal shadow-brutal-sm" style="padding:14px 20px;border-radius:12px;background:#FFFFFF;border:2px solid #111113;font-size:14px;font-weight:900;cursor:pointer;">عرض التذكرة</button>
          </div>
        </form>
      </div>
    </main>

${footerBlock}
  </div>`
}

  <!-- ==================== 6. INTERACTIVE WEBSITE SCRIPT ==================== -->
  <script>
    const SITE_CONFIG = ${payloadJson};
    const STORAGE_KEY = 'tazkarti_church_bookings';

    /* ----------------------------------------------------------------------
       1. Pointer Click Ripple Effect + Footer Developer Credit Burst Ring
       ---------------------------------------------------------------------- */
    window.addEventListener('pointerdown', function (e) {
      const interactive = e.target && e.target.closest ? e.target.closest('button, a, [role="button"]') : null;
      if (!interactive) return;
      const ring = document.createElement('span');
      ring.className = 'click-ripple-ring';
      ring.style.left = e.clientX + 'px';
      ring.style.top = e.clientY + 'px';
      document.body.appendChild(ring);
      ring.addEventListener('animationend', function () { ring.remove(); });
    }, { passive: true });

    document.querySelectorAll('.footer-credit-link').forEach(function (link) {
      link.addEventListener('click', function () {
        const burst = document.createElement('span');
        burst.className = 'footer-credit-burst';
        burst.setAttribute('aria-hidden', 'true');
        link.appendChild(burst);
        burst.addEventListener('animationend', function () { burst.remove(); });
      });
    });

    /* ----------------------------------------------------------------------
       2. Scroll-Reveal Sticky Header & IntersectionObserver ScrollReveal
       ---------------------------------------------------------------------- */
    const stickyHeader = document.getElementById('stickyHeader');
    function syncStickyHeader() {
      if (!stickyHeader) return;
      stickyHeader.classList.toggle('is-visible', window.scrollY > 120);
    }
    window.addEventListener('scroll', syncStickyHeader, { passive: true });
    syncStickyHeader();

    const progReveal = document.getElementById('programReveal');
    if (progReveal && 'IntersectionObserver' in window) {
      const obs = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            progReveal.classList.add('is-visible');
            obs.unobserve(entry.target);
          }
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
      obs.observe(progReveal);
    } else if (progReveal) {
      progReveal.classList.add('is-visible');
    }

    /* ----------------------------------------------------------------------
       3. Pointer-Origin Iris Wipe on Hero CTA Button
       ---------------------------------------------------------------------- */
    const heroBookBtn = document.getElementById('heroBookBtn');
    if (heroBookBtn) {
      function updateIrisOrigin(e) {
        const rect = heroBookBtn.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 100;
        const y = ((e.clientY - rect.top) / rect.height) * 100;
        heroBookBtn.style.setProperty('--iris-x', x + '%');
        heroBookBtn.style.setProperty('--iris-y', y + '%');
      }
      heroBookBtn.addEventListener('pointerenter', updateIrisOrigin);
      heroBookBtn.addEventListener('pointerleave', updateIrisOrigin);
    }

    /* ----------------------------------------------------------------------
       4. Live Ticking Countdown with Elastic Digit Pop
       ---------------------------------------------------------------------- */
    function tickCountdown() {
      const target = new Date(SITE_CONFIG.site.countdownTargetIso || '2027-01-14T18:30:00+02:00').getTime();
      const diff = Math.max(0, target - Date.now());
      const vals = {
        'cd-days': Math.floor(diff / (1000 * 60 * 60 * 24)),
        'cd-hours': Math.floor((diff / (1000 * 60 * 60)) % 24),
        'cd-mins': Math.floor((diff / (1000 * 60)) % 60),
        'cd-secs': Math.floor((diff / 1000) % 60)
      };
      Object.keys(vals).forEach(function (id) {
        const el = document.getElementById(id);
        if (!el) return;
        const nextVal = String(vals[id]);
        if (el.textContent !== nextVal) {
          el.textContent = nextVal;
          el.classList.remove('anim-tick');
          void el.offsetWidth;
          el.classList.add('anim-tick');
        }
      });
    }
    tickCountdown();
    setInterval(tickCountdown, 1000);

    /* ----------------------------------------------------------------------
       5. Program Playbill Stage Scenes (Exact SVGs & 4.8s Auto-Cycle)
       ---------------------------------------------------------------------- */
    const STAGE_SVGS = {
      blacklight: '<svg aria-hidden="true" viewBox="0 0 320 260" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;" preserveAspectRatio="xMidYMid slice"><g stroke="#FACC15" stroke-opacity="0.16" stroke-width="1"><line x1="20" y1="215" x2="300" y2="215"/><line x1="0" y1="242" x2="320" y2="242"/><line x1="65" y1="215" x2="25" y2="260"/><line x1="125" y1="215" x2="105" y2="260"/><line x1="195" y1="215" x2="215" y2="260"/><line x1="255" y1="215" x2="295" y2="260"/></g><g class="anim-beam-left"><polygon points="88,-10 18,225 170,225" fill="#FACC15"/></g><g class="anim-beam-right"><polygon points="232,-10 150,225 302,225" fill="#FEF08A"/></g><ellipse cx="160" cy="215" rx="76" ry="12" fill="#FACC15" fill-opacity="0.22"/><rect x="78" y="0" width="20" height="8" rx="2" fill="#FACC15"/><rect x="222" y="0" width="20" height="8" rx="2" fill="#FACC15"/></svg><div class="anim-stage-float" style="position:relative;z-index:10;display:flex;flex-direction:column;align-items:center;"><svg aria-hidden="true" viewBox="0 0 120 120" width="108" height="108" style="filter:drop-shadow(0 12px 20px rgba(0,0,0,0.5));"><circle cx="60" cy="60" r="50" fill="#18181B" stroke="#FACC15" stroke-width="3"/><path d="M34 38 C34 32, 86 32, 86 38 L86 58 C86 80, 68 92, 60 95 C52 92, 34 80, 34 58 Z" fill="#111113" stroke="#FACC15" stroke-width="2.8" stroke-linejoin="round"/><path d="M44 54 Q50 48 55 54" fill="none" stroke="#FACC15" stroke-width="3" stroke-linecap="round"/><path d="M65 54 Q70 48 76 54" fill="none" stroke="#FACC15" stroke-width="3" stroke-linecap="round"/><path d="M47 69 Q60 80 73 69" fill="none" stroke="#FEF08A" stroke-width="3" stroke-linecap="round"/></svg></div><svg aria-hidden="true" viewBox="0 0 24 24" class="anim-stage-star" style="position:absolute;top:32px;right:36px;width:20px;height:20px;color:#FACC15;"><path d="M12 0 L14.5 9.5 L24 12 L14.5 14.5 L12 24 L9.5 14.5 L0 12 L9.5 9.5 Z" fill="currentColor"/></svg><svg aria-hidden="true" viewBox="0 0 24 24" class="anim-stage-star-delay" style="position:absolute;bottom:48px;left:36px;width:16px;height:16px;color:#FEF08A;"><path d="M12 0 L14.5 9.5 L24 12 L14.5 14.5 L12 24 L9.5 14.5 L0 12 L9.5 9.5 Z" fill="currentColor"/></svg>',
      sketch: '<svg aria-hidden="true" viewBox="0 0 320 260" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:0.20;" preserveAspectRatio="xMidYMid slice"><pattern id="sketch-dots" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="1.8" fill="#111113"/></pattern><rect width="320" height="260" fill="url(#sketch-dots)"/></svg><div style="position:relative;z-index:10;display:flex;align-items:center;justify-content:center;gap:14px;"><div class="anim-tile-a" style="width:88px;height:88px;border-radius:16px;background:#111113;border:2px solid #111113;box-shadow:5px 5px 0 #FFFFFF;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;position:relative;"><span style="width:40px;height:6px;border-radius:99px;background:#FACC15;"></span><span style="width:48px;height:6px;border-radius:99px;background:#FFFFFF;"></span><span style="width:28px;height:6px;border-radius:99px;background:#FACC15;align-self:flex-end;margin-inline-end:18px;"></span><span aria-hidden="true" style="position:absolute;bottom:-10px;right:16px;width:16px;height:16px;background:#111113;transform:rotate(45deg);border-inline-end:2px solid #111113;border-bottom:2px solid #111113;"></span></div><div class="anim-tile-b" style="width:74px;height:74px;border-radius:16px;background:#FFFFFF;border:2px solid #111113;box-shadow:5px 5px 0 #111113;display:grid;grid-template-columns:1fr 1fr;place-items:center;padding:14px;margin-top:28px;"><span style="width:12px;height:12px;border-radius:99px;background:#111113;"></span><span style="width:12px;height:12px;border-radius:99px;background:#CA8A04;"></span><span style="width:12px;height:12px;border-radius:99px;background:#CA8A04;"></span><span style="width:12px;height:12px;border-radius:99px;background:#111113;"></span></div></div><svg aria-hidden="true" viewBox="0 0 24 24" class="anim-stage-star" style="position:absolute;top:28px;left:36px;width:20px;height:20px;color:#111113;"><path d="M12 0 L14.5 9.5 L24 12 L14.5 14.5 L12 24 L9.5 14.5 L0 12 L9.5 9.5 Z" fill="currentColor"/></svg><svg aria-hidden="true" viewBox="0 0 24 24" class="anim-stage-star-delay" style="position:absolute;bottom:36px;right:40px;width:16px;height:16px;color:#FFFFFF;"><path d="M12 0 L14.5 9.5 L24 12 L14.5 14.5 L12 24 L9.5 14.5 L0 12 L9.5 9.5 Z" fill="currentColor"/></svg>',
      spiritual: '<svg aria-hidden="true" viewBox="0 0 260 260" style="position:absolute;width:260px;height:260px;pointer-events:none;"><circle cx="130" cy="130" r="98" fill="none" stroke="#FACC15" stroke-width="2" stroke-dasharray="6 8" class="anim-halo-outer"/><circle cx="130" cy="130" r="70" fill="#FBE165" fill-opacity="0.45" stroke="#111113" stroke-width="1.5" stroke-opacity="0.2" class="anim-halo-inner"/></svg><div class="anim-stage-float" style="position:relative;z-index:10;display:flex;flex-direction:column;align-items:center;"><svg aria-hidden="true" viewBox="0 0 120 124" width="108" height="108"><g fill="#111113"><rect x="55" y="10" width="10" height="52" rx="2"/><rect x="40" y="25" width="40" height="10" rx="2"/></g><path d="M18 76 C32 70, 48 72, 60 80 L60 108 C48 100, 32 98, 18 104 Z" fill="#FFFFFF" stroke="#111113" stroke-width="3" stroke-linejoin="round"/><path d="M102 76 C88 70, 72 72, 60 80 L60 108 C72 100, 88 98, 102 104 Z" fill="#FACC15" stroke="#111113" stroke-width="3" stroke-linejoin="round"/><line x1="28" y1="84" x2="50" y2="87" stroke="#111113" stroke-width="2.2" stroke-linecap="round" stroke-opacity="0.45"/><line x1="28" y1="93" x2="48" y2="96" stroke="#111113" stroke-width="2.2" stroke-linecap="round" stroke-opacity="0.45"/><line x1="70" y1="87" x2="92" y2="84" stroke="#111113" stroke-width="2.2" stroke-linecap="round" stroke-opacity="0.45"/><line x1="72" y1="96" x2="92" y2="93" stroke="#111113" stroke-width="2.2" stroke-linecap="round" stroke-opacity="0.45"/></svg></div><svg aria-hidden="true" viewBox="0 0 24 24" class="anim-stage-star" style="position:absolute;top:32px;right:40px;width:16px;height:16px;color:#CA8A04;"><path d="M12 0 L14.5 9.5 L24 12 L14.5 14.5 L12 24 L9.5 14.5 L0 12 L9.5 9.5 Z" fill="currentColor"/></svg><svg aria-hidden="true" viewBox="0 0 24 24" class="anim-stage-star-delay" style="position:absolute;bottom:40px;left:40px;width:14px;height:14px;color:rgba(17,17,19,0.6);"><path d="M12 0 L14.5 9.5 L24 12 L14.5 14.5 L12 24 L9.5 14.5 L0 12 L9.5 9.5 Z" fill="currentColor"/></svg>'
    };

    let activeSeg = 0;
    const segments = SITE_CONFIG.program.segments || [];
    function activateSegment(idx) {
      if (!segments.length) return;
      activeSeg = idx % segments.length;
      const seg = segments[activeSeg];
      const panel = document.getElementById('stagePanel');
      const artwork = document.getElementById('stageArtwork');
      if (panel && artwork) {
        panel.className = 'stage-panel bg-' + seg.visualType;
        artwork.innerHTML = STAGE_SVGS[seg.visualType] || STAGE_SVGS.blacklight;
        artwork.style.animation = 'none';
        void artwork.offsetWidth;
        artwork.style.animation = '';
        document.getElementById('stageKicker').textContent = seg.kickerAr;
        document.getElementById('stageNumber').textContent = seg.number;
        document.getElementById('stageNumber').style.color =
          seg.visualType === 'blacklight' ? '#FACC15' : seg.visualType === 'sketch' ? 'rgba(17,17,19,0.75)' : '#CA8A04';
        document.getElementById('progCounter').textContent = seg.number + ' / ' + String(segments.length).padStart(2, '0');
      }
      document.querySelectorAll('.seg-btn').forEach(function (btn, i) {
        btn.classList.toggle('is-active', i === activeSeg);
        btn.setAttribute('aria-pressed', i === activeSeg ? 'true' : 'false');
      });
    }
    activateSegment(0);
    document.querySelectorAll('.seg-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activateSegment(Number(btn.getAttribute('data-seg-idx') || 0));
      });
    });

    let progPaused = false;
    const progCard = document.getElementById('program-section');
    if (progCard) {
      progCard.addEventListener('mouseenter', function () { progPaused = true; progCard.classList.add('is-paused'); });
      progCard.addEventListener('mouseleave', function () { progPaused = false; progCard.classList.remove('is-paused'); });
      setInterval(function () { if (!progPaused) activateSegment(activeSeg + 1); }, 4800);
    }

    /* ----------------------------------------------------------------------
       6. Offline Spec-Compliant QR Matrix Generator (Verified with jsQR)
       ---------------------------------------------------------------------- */
    function makeQrMatrix(text) {
      const bytes = Array.from(new TextEncoder().encode(text));
      const VTABLE = [
        null,
        [16, 10, 1, 16, 0, 0], [28, 16, 1, 28, 0, 0], [44, 26, 1, 44, 0, 0],
        [64, 18, 2, 32, 0, 0], [86, 24, 2, 43, 0, 0], [108, 16, 4, 27, 0, 0],
        [124, 18, 4, 31, 0, 0], [154, 22, 2, 38, 2, 39], [182, 22, 3, 36, 2, 37],
        [216, 26, 4, 43, 1, 44], [254, 30, 1, 50, 4, 51], [290, 22, 6, 36, 2, 37],
        [334, 22, 8, 37, 1, 38], [365, 24, 4, 40, 5, 41], [415, 24, 5, 41, 5, 42]
      ];
      const ALIGN = [
        null, [], [6,18], [6,22], [6,26], [6,30], [6,34],
        [6,22,38], [6,24,42], [6,26,46], [6,28,50],
        [6,30,54], [6,32,58], [6,34,62], [6,26,46,66], [6,26,48,70]
      ];
      let ver = 1;
      while (ver <= 15) {
        const ccBits = ver < 10 ? 8 : 16;
        if (4 + ccBits + bytes.length * 8 <= VTABLE[ver][0] * 8) break;
        ver++;
      }
      if (ver > 15) ver = 15;
      const spec = VTABLE[ver];
      const size = ver * 4 + 17;

      const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
      let x = 1;
      for (let i = 0; i < 255; i++) {
        EXP[i] = x; EXP[i + 255] = x; LOG[x] = i;
        x <<= 1; if (x & 0x100) x ^= 0x11d;
      }
      function gfMul(a, b) { return (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]]; }
      function rsEncode(data, ecLen) {
        let g = [1];
        for (let i = 0; i < ecLen; i++) {
          const next = new Array(g.length + 1).fill(0);
          for (let j = 0; j < g.length; j++) { next[j] ^= g[j]; next[j + 1] ^= gfMul(g[j], EXP[i]); }
          g = next;
        }
        const res = data.concat(new Array(ecLen).fill(0));
        for (let i = 0; i < data.length; i++) {
          const c = res[i];
          if (c !== 0) for (let j = 0; j < g.length; j++) res[i + j] ^= gfMul(g[j], c);
        }
        return res.slice(data.length);
      }

      const bits = [];
      function pushBits(val, len) { for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); }
      pushBits(4, 4);
      pushBits(bytes.length, ver < 10 ? 8 : 16);
      bytes.forEach(function (b) { pushBits(b, 8); });
      const capBits = spec[0] * 8;
      for (let i = 0; i < 4 && bits.length < capBits; i++) bits.push(0);
      while (bits.length % 8 !== 0) bits.push(0);
      const codewords = [];
      for (let i = 0; i < bits.length; i += 8) {
        let v = 0; for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
        codewords.push(v);
      }
      for (let p = 0; codewords.length < spec[0]; p++) codewords.push(p % 2 === 0 ? 0xEC : 0x11);

      const blocks = [], ecs = [];
      let offset = 0;
      const ecLen = spec[1], b1 = spec[2], c1 = spec[3], b2 = spec[4], c2 = spec[5];
      for (let i = 0; i < b1; i++) { const blk = codewords.slice(offset, offset + c1); offset += c1; blocks.push(blk); ecs.push(rsEncode(blk, ecLen)); }
      for (let i = 0; i < b2; i++) { const blk = codewords.slice(offset, offset + c2); offset += c2; blocks.push(blk); ecs.push(rsEncode(blk, ecLen)); }
      const finalCw = [];
      for (let i = 0; i < Math.max(c1, c2); i++) blocks.forEach(function (blk) { if (i < blk.length) finalCw.push(blk[i]); });
      for (let i = 0; i < ecLen; i++) ecs.forEach(function (ec) { finalCw.push(ec[i]); });
      const finalBits = [];
      finalCw.forEach(function (cw) { for (let b = 7; b >= 0; b--) finalBits.push((cw >> b) & 1); });

      const mat = Array.from({ length: size }, function () { return new Int8Array(size).fill(0); });
      const isFunc = Array.from({ length: size }, function () { return new Uint8Array(size); });
      function setFunc(r, c, v) { if (r >= 0 && r < size && c >= 0 && c < size) { mat[r][c] = v ? 1 : 0; isFunc[r][c] = 1; } }

      function drawFinder(top, left) {
        for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
          const dark = r >= 0 && r <= 6 && c >= 0 && c <= 6 && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
          setFunc(top + r, left + c, dark ? 1 : 0);
        }
      }
      drawFinder(0, 0); drawFinder(0, size - 7); drawFinder(size - 7, 0);

      const centers = ALIGN[ver];
      for (let i = 0; i < centers.length; i++) for (let j = 0; j < centers.length; j++) {
        if ((i === 0 && j === 0) || (i === 0 && j === centers.length - 1) || (i === centers.length - 1 && j === 0)) continue;
        const cr = centers[i], cc = centers[j];
        for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
          setFunc(cr + dr, cc + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1 ? 1 : 0);
        }
      }
      for (let i = 8; i < size - 8; i++) { setFunc(6, i, i % 2 === 0 ? 1 : 0); setFunc(i, 6, i % 2 === 0 ? 1 : 0); }
      setFunc(size - 8, 8, 1);

      for (let i = 0; i <= 8; i++) { if (i !== 6) { isFunc[8][i] = 1; isFunc[i][8] = 1; } }
      for (let i = 0; i < 8; i++) { isFunc[8][size - 1 - i] = 1; isFunc[size - 1 - i][8] = 1; }
      if (ver >= 7) {
        let vrem = ver;
        for (let i = 0; i < 12; i++) vrem = (vrem << 1) ^ ((vrem >> 11) * 0x1F25);
        const vbits = (ver << 12) | vrem;
        for (let i = 0; i < 18; i++) {
          const bit = (vbits >> i) & 1;
          const a = Math.floor(i / 3), b = size - 11 + (i % 3);
          setFunc(a, b, bit); setFunc(b, a, bit);
        }
      }

      let bitIdx = 0;
      for (let right = size - 1; right >= 1; right -= 2) {
        if (right === 6) right = 5;
        for (let vert = 0; vert < size; vert++) {
          const upward = ((right + 1) & 2) === 0;
          const r = upward ? size - 1 - vert : vert;
          for (let j = 0; j < 2; j++) {
            const c = right - j;
            if (!isFunc[r][c]) { mat[r][c] = bitIdx < finalBits.length ? finalBits[bitIdx++] : 0; }
          }
        }
      }

      let rem = 0;
      const fmtBits = 0 ^ 0x5412;
      for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
        if (!isFunc[r][c] && (r + c) % 2 === 0) mat[r][c] ^= 1;
      }
      function fbit(i) { return (fmtBits >> i) & 1; }
      for (let i = 0; i <= 5; i++) mat[i][8] = fbit(i);
      mat[7][8] = fbit(6); mat[8][8] = fbit(7); mat[8][7] = fbit(8);
      for (let i = 9; i < 15; i++) mat[8][14 - i] = fbit(i);
      for (let i = 0; i < 8; i++) mat[8][size - 1 - i] = fbit(i);
      for (let i = 8; i < 15; i++) mat[size - 15 + i][8] = fbit(i);
      mat[size - 8][8] = 1;
      return mat;
    }

    function renderQrToDataUrl(text, sizePx) {
      const mat = makeQrMatrix(text);
      const margin = 2;
      const totalModules = mat.length + margin * 2;
      const scale = Math.max(4, Math.floor(sizePx / totalModules));
      const dim = totalModules * scale;
      const cv = document.createElement('canvas');
      cv.width = dim; cv.height = dim;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, dim, dim);
      ctx.fillStyle = '#111113';
      for (let r = 0; r < mat.length; r++) {
        for (let c = 0; c < mat.length; c++) {
          if (mat[r][c]) ctx.fillRect((c + margin) * scale, (r + margin) * scale, scale, scale);
        }
      }
      return cv.toDataURL('image/png');
    }

    function buildBookingQRPayload(b) {
      const gLabel = b.attendee.gender === 'male' ? (b.attendee.isDeacon ? 'ولد (شماس)' : 'ولد') : (b.attendee.gender === 'female' ? 'بنت' : '');
      return [
        'CODE: ' + b.bookingId,
        'NAME: ' + b.attendee.fullName,
        'PHONE: ' + b.attendee.phone,
        gLabel ? 'TYPE: ' + gLabel : '',
        'EVENT: ' + b.eventTitle,
        'DATE: ' + b.date,
        'TIME: ' + b.time,
        'VENUE: ' + b.venue
      ].filter(Boolean).join('\\n');
    }

    function fireConfettiBurst() {
      const cv = document.getElementById('confettiCanvas');
      if (!cv) return;
      cv.style.display = 'block';
      cv.width = window.innerWidth;
      cv.height = window.innerHeight;
      const ctx = cv.getContext('2d');
      const colors = ['#FACC15', '#111113', '#FBE165'];
      const parts = Array.from({ length: 110 }, function () {
        const ang = (Math.random() * Math.PI) + Math.PI;
        const spd = 6 + Math.random() * 10;
        return {
          x: cv.width / 2,
          y: cv.height * 0.5,
          vx: Math.cos(ang) * spd * (Math.random() > 0.5 ? 1 : -1) + (Math.random() - 0.5) * 8,
          vy: (Math.random() * -14) - 2,
          w: 7 + Math.random() * 6,
          h: 5 + Math.random() * 5,
          rot: Math.random() * 360,
          vr: (Math.random() - 0.5) * 14,
          color: colors[Math.floor(Math.random() * colors.length)]
        };
      });
      let frame = 0;
      function step() {
        ctx.clearRect(0, 0, cv.width, cv.height);
        let alive = false;
        parts.forEach(function (pt) {
          pt.vy += 0.35; pt.x += pt.vx; pt.y += pt.vy; pt.rot += pt.vr;
          if (pt.y < cv.height + 30) alive = true;
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.rotate((pt.rot * Math.PI) / 180);
          ctx.fillStyle = pt.color;
          ctx.fillRect(-pt.w / 2, -pt.h / 2, pt.w, pt.h);
          ctx.restore();
        });
        frame++;
        if (alive && frame < 150) requestAnimationFrame(step);
        else { ctx.clearRect(0, 0, cv.width, cv.height); cv.style.display = 'none'; }
      }
      requestAnimationFrame(step);
    }

    function downloadTicketPng(booking) {
      const qrImg = new Image();
      qrImg.onload = function () {
        const W = 900, H = 1150;
        const canvas = document.createElement('canvas');
        canvas.width = W; canvas.height = H;
        const ctx = canvas.getContext('2d');
        const fontStack = "-apple-system, BlinkMacSystemFont, 'SF Arabic', 'Geeza Pro', 'Segoe UI', Tahoma, sans-serif";
        ctx.fillStyle = '#EFECE6';
        ctx.fillRect(0, 0, W, H);

        function roundRectPath(x, y, w, h, r) {
          ctx.beginPath(); ctx.moveTo(x + r, y);
          ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
          ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
        }
        const cardX = 60, cardY = 56, cardW = W - 120, cardH = H - 124;
        ctx.fillStyle = '#111113'; roundRectPath(cardX + 12, cardY + 12, cardW, cardH, 36); ctx.fill();
        ctx.save();
        roundRectPath(cardX, cardY, cardW, cardH, 36); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.clip();
        ctx.fillStyle = '#111113'; ctx.fillRect(cardX, cardY, cardW, 136);
        roundRectPath(cardX + 36, cardY + 34, 68, 68, 18); ctx.fillStyle = '#FACC15'; ctx.fill();
        ctx.fillStyle = '#111113'; ctx.font = '900 34px ' + fontStack; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('✝', cardX + 70, cardY + 70);
        ctx.direction = 'rtl'; ctx.textAlign = 'right';
        ctx.fillStyle = '#FACC15'; ctx.font = '800 22px ' + fontStack;
        ctx.fillText('تذكرة دخول إلكترونية · حفلة العيد 2027', cardX + cardW - 40, cardY + 50);
        ctx.fillStyle = '#FFFFFF'; ctx.font = '900 29px ' + fontStack;
        ctx.fillText(SITE_CONFIG.site.churchNameAr, cardX + cardW - 40, cardY + 94);

        const qrBoxSize = 510, qrBoxX = (W - qrBoxSize) / 2, qrBoxY = cardY + 190;
        ctx.fillStyle = '#111113'; roundRectPath(qrBoxX + 8, qrBoxY + 8, qrBoxSize, qrBoxSize, 28); ctx.fill();
        ctx.fillStyle = '#FFFFFF'; roundRectPath(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 28); ctx.fill();
        ctx.lineWidth = 4; ctx.strokeStyle = '#111113'; ctx.stroke();
        ctx.drawImage(qrImg, qrBoxX + 28, qrBoxY + 28, qrBoxSize - 56, qrBoxSize - 56);

        ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(17,17,19,0.58)'; ctx.font = '700 21px ' + fontStack;
        ctx.fillText('امسح الكود بكاميرا الموبايل عند الدخول', W / 2, qrBoxY + qrBoxSize + 44);
        const divY = qrBoxY + qrBoxSize + 86;
        ctx.setLineDash([12, 10]); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(17,17,19,0.28)';
        ctx.beginPath(); ctx.moveTo(cardX + 36, divY); ctx.lineTo(cardX + cardW - 36, divY); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#F8F7F4'; ctx.fillRect(cardX, divY + 1, cardW, cardY + cardH - divY);
        ctx.fillStyle = '#111113'; ctx.font = '900 32px ' + fontStack;
        ctx.fillText(booking.attendee.fullName + '  ·  #' + booking.bookingId, W / 2, divY + 95, cardW - 100);
        ctx.fillStyle = 'rgba(17,17,19,0.72)'; ctx.font = '700 21px ' + fontStack;
        ctx.fillText(SITE_CONFIG.site.eventDateAr + ' · ' + SITE_CONFIG.site.eventTimeAr + ' · ' + SITE_CONFIG.site.venueShortAr, W / 2, cardY + cardH - 42);
        ctx.restore();
        roundRectPath(cardX, cardY, cardW, cardH, 36); ctx.lineWidth = 5; ctx.strokeStyle = '#111113'; ctx.stroke();

        const link = document.createElement('a');
        link.href = canvas.toDataURL('image/png');
        link.download = 'ticket-' + booking.bookingId + '.png';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      };
      qrImg.src = renderQrToDataUrl(buildBookingQRPayload(booking), 640);
    }

    /* ----------------------------------------------------------------------
       7. Safe DOM Renderer for Exact AnimatedTicketCard
       ---------------------------------------------------------------------- */
    function renderAnimatedTicketCard(container, booking, showSuccessBanner) {
      container.replaceChildren();
      const wrap = document.createElement('div');
      wrap.style.cssText = 'width:100%;display:flex;flex-direction:column;gap:24px;';

      if (showSuccessBanner) {
        const banner = document.createElement('div');
        banner.style.cssText = 'text-align:center;display:flex;flex-direction:column;gap:12px;';
        banner.innerHTML =
          '<div style="position:relative;width:80px;height:80px;margin:0 auto;display:flex;align-items:center;justify-content:center;">' +
          '<span aria-hidden="true" class="anim-check-ring" style="position:absolute;inset:0;border-radius:9999px;border:4px solid #FACC15;"></span>' +
          '<div class="anim-check-circle shadow-brutal" style="position:relative;width:80px;height:80px;border-radius:9999px;background:#FACC15;border:3px solid #111113;display:flex;align-items:center;justify-content:center;">' +
          '<svg viewBox="0 0 48 48" width="40" height="40" fill="none"><path d="M12 25 L21 34 L37 15" stroke="#111113" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" class="anim-check-stroke"/></svg>' +
          '</div></div>' +
          '<div><h2 style="font-size:26px;font-weight:900;">تم الحجز بنجاح!</h2>' +
          '<p style="font-size:13px;font-weight:700;color:rgba(17,17,19,0.7);margin-top:4px;">احتفظ بالكود والـ QR ده — هتحتاجهم عند الدخول أو لو حبيت تعدّل بياناتك.</p></div>';
        wrap.appendChild(banner);
      }

      const card = document.createElement('article');
      card.id = 'printable-ticket';
      card.className = 'ticket-card anim-ticket-reveal shadow-brutal-xl';

      const topBand = document.createElement('div');
      topBand.className = 'ticket-top-band';
      topBand.innerHTML =
        '<div><span style="font-size:10.5px;font-weight:700;color:#FACC15;display:block;">تذكرة دخول إلكترونية</span>' +
        '<h3 style="font-size:16px;font-weight:900;color:#FFFFFF;margin-top:2px;">حفلة العيد 2027</h3></div>' +
        '<span style="width:36px;height:36px;border-radius:12px;background:#FACC15;color:#111113;font-weight:900;font-size:16px;display:flex;align-items:center;justify-content:center;">✝</span>';
      card.appendChild(topBand);

      const qrSection = document.createElement('div');
      qrSection.style.cssText = 'padding:24px 20px 20px;display:flex;flex-direction:column;align-items:center;text-align:center;background:#FFFFFF;';

      const qrFrame = document.createElement('div');
      qrFrame.className = 'qr-frame shadow-brutal-sm';
      const scanline = document.createElement('span');
      scanline.className = 'qr-scanline anim-scanline';
      const qrImg = document.createElement('img');
      qrImg.src = renderQrToDataUrl(buildBookingQRPayload(booking), 400);
      qrImg.alt = 'Ticket QR ' + booking.bookingId;
      qrImg.style.cssText = 'display:block;width:100%;height:100%;object-fit:contain;';
      qrFrame.appendChild(scanline);
      qrFrame.appendChild(qrImg);
      qrSection.appendChild(qrFrame);

      const hint = document.createElement('span');
      hint.style.cssText = 'font-size:11px;font-weight:700;color:rgba(17,17,19,0.55);margin-top:12px;';
      hint.textContent = 'امسح الكود بكاميرا الموبايل عند الدخول';
      qrSection.appendChild(hint);

      const nameCodeStrip = document.createElement('div');
      nameCodeStrip.style.cssText = 'width:100%;margin-top:16px;padding:14px;border-radius:16px;background:#EFECE6;border:2px solid #111113;display:flex;align-items:center;justify-content:space-between;gap:12px;';
      const nameWrap = document.createElement('div');
      nameWrap.style.cssText = 'text-align:right;min-width:0;flex:1;';
      const nameLbl = document.createElement('span');
      nameLbl.style.cssText = 'font-size:10px;font-weight:700;color:rgba(17,17,19,0.6);display:block;margin-bottom:2px;';
      nameLbl.textContent = 'الاسم';
      const nameHl = document.createElement('span');
      nameHl.className = 'hl-wrap';
      const nameVal = document.createElement('span');
      nameVal.className = 'hl-text';
      nameVal.style.cssText = 'font-size:15px;font-weight:900;';
      nameVal.textContent = booking.attendee.fullName;
      const nameBar = document.createElement('span');
      nameBar.className = 'hl-bar';
      nameBar.style.cssText = 'height:0.38em;bottom:0.06em;';
      nameHl.appendChild(nameVal); nameHl.appendChild(nameBar);
      nameWrap.appendChild(nameLbl); nameWrap.appendChild(nameHl);

      const codeCol = document.createElement('div');
      codeCol.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:4px;flex-shrink:0;';
      const codePill = document.createElement('span');
      codePill.className = 'font-mono tabular-nums shadow-brutal-sm';
      codePill.style.cssText = 'font-size:16px;font-weight:900;background:#FACC15;border:2px solid #111113;border-radius:8px;padding:4px 10px;letter-spacing:0.05em;';
      codePill.textContent = booking.bookingId;
      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.style.cssText = 'font-size:10.5px;font-weight:900;color:rgba(17,17,19,0.7);background:transparent;border:0;cursor:pointer;';
      copyBtn.textContent = 'نسخ الكود';
      copyBtn.addEventListener('click', function () {
        if (navigator.clipboard) navigator.clipboard.writeText(booking.bookingId).catch(function () {});
        copyBtn.textContent = '✓ اتنسخ الكود';
        setTimeout(function () { copyBtn.textContent = 'نسخ الكود'; }, 2000);
      });
      codeCol.appendChild(codePill); codeCol.appendChild(copyBtn);
      nameCodeStrip.appendChild(nameWrap); nameCodeStrip.appendChild(codeCol);
      qrSection.appendChild(nameCodeStrip);
      card.appendChild(qrSection);

      const tear = document.createElement('div');
      tear.className = 'ticket-tear-row';
      tear.innerHTML = '<span class="tear-notch-start"></span><div class="tear-dash"></div><span class="tear-notch-end"></span>';
      card.appendChild(tear);

      const details = document.createElement('div');
      details.style.cssText = 'padding:20px;background:#F8F7F4;display:flex;flex-direction:column;gap:12px;font-size:13px;text-align:right;';

      function detailBlock(label, val, ltr) {
        const d = document.createElement('div');
        const l = document.createElement('span');
        l.style.cssText = 'font-size:10px;font-weight:700;color:rgba(17,17,19,0.55);display:block;';
        l.textContent = label;
        const v = document.createElement('span');
        v.style.cssText = 'font-weight:900;color:#111113;display:block;';
        if (ltr) v.dir = 'ltr';
        v.textContent = val;
        d.appendChild(l); d.appendChild(v);
        return d;
      }

      details.appendChild(detailBlock('الاسم بالكامل', booking.attendee.fullName));
      const dtGrid = document.createElement('div');
      dtGrid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:12px;';
      dtGrid.appendChild(detailBlock('التاريخ', SITE_CONFIG.site.eventDateAr));
      dtGrid.appendChild(detailBlock('المعاد', SITE_CONFIG.site.eventTimeAr));
      details.appendChild(dtGrid);
      details.appendChild(detailBlock('المكان', SITE_CONFIG.site.venueFullAr));
      details.appendChild(detailBlock('رقم الموبايل', booking.attendee.phone + (booking.attendee.secondaryPhone ? ' / ' + booking.attendee.secondaryPhone : ''), true));

      const gText = booking.attendee.gender === 'male' ? ('ولد' + (booking.attendee.isDeacon ? ' (شماس)' : '')) : (booking.attendee.gender === 'female' ? 'بنت' : '');
      const sText = booking.attendee.statusType === 'student' ? 'طالب جامعي' : (booking.attendee.statusType === 'graduate' ? 'خريج' : '');
      const metaLine = [gText, booking.attendee.age ? booking.attendee.age + ' سنة' : '', sText, booking.attendee.area].filter(Boolean).join(' · ');
      if (metaLine) {
        const metaDiv = document.createElement('div');
        metaDiv.style.cssText = 'padding-top:10px;border-top:1px solid rgba(17,17,19,0.12);font-size:12px;font-weight:700;color:rgba(17,17,19,0.85);';
        metaDiv.textContent = metaLine;
        details.appendChild(metaDiv);
      }
      if (booking.attendee.address) {
        const addrP = document.createElement('p');
        addrP.style.cssText = 'font-size:11.5px;font-weight:600;color:rgba(17,17,19,0.65);';
        addrP.textContent = 'العنوان: ' + booking.attendee.address;
        details.appendChild(addrP);
      }
      card.appendChild(details);

      const footerActions = document.createElement('div');
      footerActions.style.cssText = 'padding:14px 20px;background:#FFFFFF;border-top:2px solid #111113;display:grid;grid-template-columns:1fr 1fr;gap:10px;';
      const saveQrBtn = document.createElement('button');
      saveQrBtn.type = 'button';
      saveQrBtn.className = 'btn-brutal shadow-brutal-sm';
      saveQrBtn.style.cssText = 'padding:10px 12px;border-radius:12px;background:#FACC15;border:2px solid #111113;font-size:12px;font-weight:900;cursor:pointer;';
      saveQrBtn.textContent = 'حفظ الـ QR';
      saveQrBtn.addEventListener('click', function () { downloadTicketPng(booking); });

      const printBtn = document.createElement('button');
      printBtn.type = 'button';
      printBtn.className = 'btn-brutal shadow-brutal-sm';
      printBtn.style.cssText = 'padding:10px 12px;border-radius:12px;background:#FFFFFF;border:2px solid #111113;font-size:12px;font-weight:900;cursor:pointer;';
      printBtn.textContent = 'طباعة';
      printBtn.addEventListener('click', function () { window.print(); });

      footerActions.appendChild(saveQrBtn);
      footerActions.appendChild(printBtn);
      card.appendChild(footerActions);

      wrap.appendChild(card);
      container.appendChild(wrap);
    }

    /* ----------------------------------------------------------------------
       8. LocalStorage Persistence, Navigation, Booking & Lookup Flows
       ---------------------------------------------------------------------- */
    function readBookings() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
      } catch (_e) { return []; }
    }
    function writeBookings(list) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    }

    function scrollToTop() {
      closeSubpages();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    function openBookingView() {
      const land = document.getElementById('publicLanding');
      const bk = document.getElementById('bookingView');
      const lk = document.getElementById('lookupView');
      if (land) land.classList.add('hidden');
      if (lk) lk.classList.add('hidden');
      if (bk) bk.classList.remove('hidden');
      document.getElementById('bookingFormEl').classList.remove('hidden');
      document.getElementById('bookingConfirmedWrap').classList.add('hidden');
      window.scrollTo({ top: 0 });
    }
    function openLookupView(prefillCode) {
      const land = document.getElementById('publicLanding');
      const bk = document.getElementById('bookingView');
      const lk = document.getElementById('lookupView');
      if (land) land.classList.add('hidden');
      if (bk) bk.classList.add('hidden');
      if (lk) lk.classList.remove('hidden');
      if (prefillCode) {
        document.getElementById('lookupInput').value = prefillCode;
        runLookupSearch(prefillCode);
      }
      window.scrollTo({ top: 0 });
    }
    function closeSubpages() {
      const land = document.getElementById('publicLanding');
      const bk = document.getElementById('bookingView');
      const lk = document.getElementById('lookupView');
      if (bk) bk.classList.add('hidden');
      if (lk) lk.classList.add('hidden');
      if (land) land.classList.remove('hidden');
    }

    /* Populate form toggle buttons from SITE_CONFIG.form */
    const bkState = { gender: null, isDeacon: null, area: '', statusType: null };
    const lkState = { booking: null, gender: null, isDeacon: null, area: '', statusType: null };

    function renderAreaPills(containerId, currentVal, onSelect) {
      const el = document.getElementById(containerId);
      if (!el) return;
      el.replaceChildren();
      const areas = SITE_CONFIG.form.areas || [];
      areas.forEach(function (opt, idx) {
        const btn = document.createElement('button');
        btn.type = 'button';
        const isLastOdd = idx === areas.length - 1 && areas.length % 2 === 1;
        btn.className = 'toggle-pill' + (isLastOdd ? ' span-2' : '') + (currentVal === opt.value ? ' is-selected' : '');
        btn.textContent = opt.labelAr;
        btn.addEventListener('click', function () {
          onSelect(opt.value);
          renderAreaPills(containerId, opt.value, onSelect);
        });
        el.appendChild(btn);
      });
    }

    (function initBookingFormVisibility() {
      if (!document.getElementById('bookingFormEl')) return;
      const f = SITE_CONFIG.form;
      if (!f.showSecondaryPhone) document.getElementById('bkSecondaryPhoneWrap').classList.add('hidden');
      if (!f.showAgeField) document.getElementById('bkAgeWrap').classList.add('hidden');
      if (!f.showAddressField) document.getElementById('bkAddressWrap').classList.add('hidden');
      if (!f.showAgeField && !f.showAddressField) document.getElementById('bkAgeAddressRow').classList.add('hidden');
      if (!f.showStatusTypeField) document.getElementById('bkStatusWrap').classList.add('hidden');

      renderAreaPills('bkAreaGroup', '', function (v) { bkState.area = v; });

      document.querySelectorAll('#bkGenderGroup .toggle-pill').forEach(function (btn) {
        btn.addEventListener('click', function () {
          bkState.gender = btn.getAttribute('data-gender');
          document.querySelectorAll('#bkGenderGroup .toggle-pill').forEach(function (b) {
            b.classList.toggle('is-selected', b === btn);
          });
          const dWrap = document.getElementById('bkDeaconWrap');
          if (bkState.gender === 'male' && f.showDeaconQuestion) {
            dWrap.classList.remove('hidden');
          } else {
            dWrap.classList.add('hidden');
            bkState.isDeacon = null;
          }
        });
      });

      document.querySelectorAll('#bkDeaconGroup .toggle-pill').forEach(function (btn) {
        btn.addEventListener('click', function () {
          bkState.isDeacon = btn.getAttribute('data-deacon') === 'true';
          document.querySelectorAll('#bkDeaconGroup .toggle-pill').forEach(function (b) {
            b.classList.toggle('is-selected', b === btn);
          });
        });
      });

      document.querySelectorAll('#bkStatusGroup .toggle-pill').forEach(function (btn) {
        btn.addEventListener('click', function () {
          bkState.statusType = btn.getAttribute('data-status');
          document.querySelectorAll('#bkStatusGroup .toggle-pill').forEach(function (b) {
            b.classList.toggle('is-selected', b === btn);
          });
        });
      });
    })();

    const bookingFormEl = document.getElementById('bookingFormEl');
    if (bookingFormEl) {
      bookingFormEl.addEventListener('submit', function (e) {
        e.preventDefault();
        const errEl = document.getElementById('bookingErrorMsg');
        errEl.classList.add('hidden');
        const f = SITE_CONFIG.form;
        const name = document.getElementById('bkName').value.trim();
        const phone = document.getElementById('bkPhone').value.trim();
        const secPhone = document.getElementById('bkSecondaryPhone').value.trim();
        const age = document.getElementById('bkAge').value.trim();
        const addr = document.getElementById('bkAddress').value.trim();

        if (!name || !phone || !bkState.gender || !bkState.area ||
            (bkState.gender === 'male' && f.showDeaconQuestion && bkState.isDeacon === null) ||
            (f.showAgeField && !age) || (f.showAddressField && !addr) || (f.showStatusTypeField && !bkState.statusType)) {
          errEl.textContent = 'يرجى استكمال جميع البيانات المطلوبة لإتمام الحجز';
          errEl.classList.remove('hidden');
          return;
        }

        const code = String(Math.floor(1000 + Math.random() * 9000));
        const booking = {
          bookingId: code,
          eventId: 'church-eid-2027',
          eventTitle: SITE_CONFIG.site.heroTitleAr,
          date: SITE_CONFIG.site.eventDateAr,
          time: SITE_CONFIG.site.eventTimeAr,
          venue: SITE_CONFIG.site.venueFullAr,
          seats: 1,
          totalPrice: 0,
          status: 'confirmed',
          createdAt: new Date().toISOString(),
          attendee: {
            fullName: name,
            phone: phone,
            secondaryPhone: f.showSecondaryPhone ? secPhone : '',
            gender: bkState.gender,
            isDeacon: bkState.gender === 'male' && f.showDeaconQuestion ? Boolean(bkState.isDeacon) : false,
            area: bkState.area,
            address: f.showAddressField ? addr : 'غير محدد',
            age: f.showAgeField ? age : '20',
            statusType: f.showStatusTypeField ? bkState.statusType : 'student'
          }
        };

        const list = readBookings();
        list.unshift(booking);
        writeBookings(list);

        bookingFormEl.classList.add('hidden');
        document.getElementById('bookingConfirmedWrap').classList.remove('hidden');
        renderAnimatedTicketCard(document.getElementById('bookingTicketSlot'), booking, true);
        const lkBtn = document.getElementById('openBookedLookupBtn');
        if (lkBtn) lkBtn.onclick = function () { openLookupView(code); };
        window.scrollTo({ top: 0, behavior: 'smooth' });
        fireConfettiBurst();
      });
    }

    function switchLookupTab(tab) {
      const tBtn = document.getElementById('lkTabTicket');
      const eBtn = document.getElementById('lkTabEdit');
      const tSlot = document.getElementById('lookupTicketSlot');
      const eForm = document.getElementById('lookupEditForm');
      if (tab === 'ticket') {
        tBtn.style.background = '#111113'; tBtn.style.color = '#FACC15'; tBtn.style.border = '0';
        eBtn.style.background = 'transparent'; eBtn.style.color = 'rgba(17,17,19,0.75)'; eBtn.style.border = '0';
        tSlot.classList.remove('hidden'); eForm.classList.add('hidden');
      } else {
        eBtn.style.background = '#FACC15'; eBtn.style.color = '#111113'; eBtn.style.border = '1px solid #111113';
        tBtn.style.background = 'transparent'; tBtn.style.color = 'rgba(17,17,19,0.75)';
        tSlot.classList.add('hidden'); eForm.classList.remove('hidden');
      }
    }
    document.getElementById('lkTabTicket')?.addEventListener('click', function () { switchLookupTab('ticket'); });
    document.getElementById('lkTabEdit')?.addEventListener('click', function () { switchLookupTab('edit'); });

    function populateLookupEdit(booking) {
      lkState.booking = booking;
      lkState.gender = booking.attendee.gender || null;
      lkState.isDeacon = booking.attendee.gender === 'male' ? Boolean(booking.attendee.isDeacon) : null;
      lkState.area = booking.attendee.area || '';
      lkState.statusType = booking.attendee.statusType || null;

      document.getElementById('lkEditCodeBadge').textContent = booking.bookingId;
      document.getElementById('lkName').value = booking.attendee.fullName || '';
      document.getElementById('lkPhone').value = booking.attendee.phone || '';
      document.getElementById('lkSecondaryPhone').value = booking.attendee.secondaryPhone || '';
      document.getElementById('lkAge').value = booking.attendee.age || '';
      document.getElementById('lkAddress').value = booking.attendee.address || '';

      const f = SITE_CONFIG.form;
      document.getElementById('lkSecondaryPhoneWrap').classList.toggle('hidden', !f.showSecondaryPhone);
      document.getElementById('lkAgeWrap').classList.toggle('hidden', !f.showAgeField);
      document.getElementById('lkAddressWrap').classList.toggle('hidden', !f.showAddressField);
      document.getElementById('lkAgeAddressRow').classList.toggle('hidden', !f.showAgeField && !f.showAddressField);
      document.getElementById('lkStatusWrap').classList.toggle('hidden', !f.showStatusTypeField);

      document.querySelectorAll('#lkGenderGroup .toggle-pill').forEach(function (b) {
        b.classList.toggle('is-selected', b.getAttribute('data-gender') === lkState.gender);
      });
      const lkDeaconWrap = document.getElementById('lkDeaconWrap');
      lkDeaconWrap.classList.toggle('hidden', lkState.gender !== 'male' || !f.showDeaconQuestion);
      document.querySelectorAll('#lkDeaconGroup .toggle-pill').forEach(function (b) {
        b.classList.toggle('is-selected', (b.getAttribute('data-deacon') === 'true') === lkState.isDeacon);
      });
      renderAreaPills('lkAreaGroup', lkState.area, function (v) { lkState.area = v; });
      document.querySelectorAll('#lkStatusGroup .toggle-pill').forEach(function (b) {
        b.classList.toggle('is-selected', b.getAttribute('data-status') === lkState.statusType);
      });
    }

    document.querySelectorAll('#lkGenderGroup .toggle-pill').forEach(function (btn) {
      btn.addEventListener('click', function () {
        lkState.gender = btn.getAttribute('data-gender');
        document.querySelectorAll('#lkGenderGroup .toggle-pill').forEach(function (b) { b.classList.toggle('is-selected', b === btn); });
        document.getElementById('lkDeaconWrap').classList.toggle('hidden', lkState.gender !== 'male' || !SITE_CONFIG.form.showDeaconQuestion);
        if (lkState.gender !== 'male') lkState.isDeacon = null;
      });
    });
    document.querySelectorAll('#lkDeaconGroup .toggle-pill').forEach(function (btn) {
      btn.addEventListener('click', function () {
        lkState.isDeacon = btn.getAttribute('data-deacon') === 'true';
        document.querySelectorAll('#lkDeaconGroup .toggle-pill').forEach(function (b) { b.classList.toggle('is-selected', b === btn); });
      });
    });
    document.querySelectorAll('#lkStatusGroup .toggle-pill').forEach(function (btn) {
      btn.addEventListener('click', function () {
        lkState.statusType = btn.getAttribute('data-status');
        document.querySelectorAll('#lkStatusGroup .toggle-pill').forEach(function (b) { b.classList.toggle('is-selected', b === btn); });
      });
    });

    function runLookupSearch(rawCode) {
      const msgBox = document.getElementById('lookupMsgBox');
      const matchedWrap = document.getElementById('lookupMatchedWrap');
      msgBox.classList.add('hidden');
      const q = String(rawCode || '').replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); }).replace(/\\D/g, '').slice(0, 4);
      if (!/^[0-9]{4}$/.test(q)) {
        matchedWrap.classList.add('hidden');
        msgBox.style.cssText = 'padding:12px;border-radius:12px;background:#FFF1F2;border:2px solid #F43F5E;color:#BE123C;font-size:13px;font-weight:700;';
        msgBox.textContent = 'كود التعريف لازم يكون 4 أرقام إنجليزي.';
        msgBox.classList.remove('hidden');
        return;
      }
      const found = readBookings().find(function (b) { return b && b.bookingId === q; });
      if (!found) {
        matchedWrap.classList.add('hidden');
        msgBox.style.cssText = 'padding:12px;border-radius:12px;background:#FFF1F2;border:2px solid #F43F5E;color:#BE123C;font-size:13px;font-weight:700;';
        msgBox.textContent = 'مفيش حجز مسجّل بالكود ده في النسخة المحلية، اتأكد من الكود وحاول تاني.';
        msgBox.classList.remove('hidden');
        return;
      }
      matchedWrap.classList.remove('hidden');
      document.getElementById('lookupTabsBar').classList.toggle('hidden', !SITE_CONFIG.form.allowUserEditBooking);
      switchLookupTab('ticket');
      renderAnimatedTicketCard(document.getElementById('lookupTicketSlot'), found, false);
      populateLookupEdit(found);
    }

    const lookupInputEl = document.getElementById('lookupInput');
    if (lookupInputEl) {
      lookupInputEl.addEventListener('input', function () {
        lookupInputEl.value = lookupInputEl.value
          .replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); })
          .replace(/\\D/g, '')
          .slice(0, 4);
      });
    }

    const lookupFormEl = document.getElementById('lookupFormEl');
    if (lookupFormEl) {
      lookupFormEl.addEventListener('submit', function (e) {
        e.preventDefault();
        runLookupSearch(document.getElementById('lookupInput').value);
      });
    }

    const lookupEditForm = document.getElementById('lookupEditForm');
    if (lookupEditForm) {
      lookupEditForm.addEventListener('submit', function (e) {
        e.preventDefault();
        if (!lkState.booking) return;
        const name = document.getElementById('lkName').value.trim();
        const phone = document.getElementById('lkPhone').value.trim();
        const err = document.getElementById('lkEditError');
        err.classList.add('hidden');
        if (name.length < 2 || phone.length < 8) {
          err.textContent = 'يرجى كتابة الاسم بالكامل ورقم الموبايل بشكل صحيح.';
          err.classList.remove('hidden');
          return;
        }
        const updated = Object.assign({}, lkState.booking, {
          attendee: Object.assign({}, lkState.booking.attendee, {
            fullName: name,
            phone: phone,
            secondaryPhone: document.getElementById('lkSecondaryPhone').value.trim(),
            gender: lkState.gender || lkState.booking.attendee.gender,
            isDeacon: lkState.gender === 'male' ? Boolean(lkState.isDeacon) : false,
            area: lkState.area || lkState.booking.attendee.area,
            address: document.getElementById('lkAddress').value.trim(),
            age: document.getElementById('lkAge').value.trim(),
            statusType: lkState.statusType || lkState.booking.attendee.statusType
          })
        });
        const list = readBookings().map(function (b) { return b.bookingId === updated.bookingId ? updated : b; });
        writeBookings(list);
        lkState.booking = updated;
        renderAnimatedTicketCard(document.getElementById('lookupTicketSlot'), updated, false);
        const saved = document.getElementById('lkEditSaved');
        saved.classList.remove('hidden');
        setTimeout(function () { saved.classList.add('hidden'); }, 3000);
      });
    }
    const maintLookupFormEl = document.getElementById('maintLookupFormEl');
    if (maintLookupFormEl) {
      const mInput = document.getElementById('maintLookupInput');
      const mRes = document.getElementById('maintLookupResult');
      mInput?.addEventListener('input', function () {
        mInput.value = mInput.value
          .replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); })
          .replace(/\\D/g, '')
          .slice(0, 4);
      });
      maintLookupFormEl.addEventListener('submit', function (e) {
        e.preventDefault();
        if (!mRes) return;
        const q = String(mInput ? mInput.value : '')
          .replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); })
          .replace(/\\D/g, '')
          .slice(0, 4);
        mRes.replaceChildren();
        if (!/^[0-9]{4}$/.test(q)) {
          const p = document.createElement('p');
          p.style.cssText = 'font-size:12px;font-weight:900;color:#B91C1C;';
          p.textContent = 'اكتب كود التذكرة من 4 أرقام صح.';
          mRes.appendChild(p);
          return;
        }
        const found = readBookings().find(function (b) { return b && b.bookingId === q; });
        if (!found) {
          const p = document.createElement('p');
          p.style.cssText = 'font-size:12px;font-weight:900;color:#B91C1C;';
          p.textContent = 'مفيش حجز مسجّل بالكود #' + q + ' في النسخة المحلية.';
          mRes.appendChild(p);
          return;
        }
        const card = document.createElement('div');
        card.style.cssText = 'padding:14px;border-radius:16px;background:#F8F7F4;border:2px solid #111113;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;';
        const info = document.createElement('div');
        info.innerHTML = '<div style="font-size:12px;font-weight:900;color:#047857;">' + (found.status === 'cancelled' ? 'التذكرة ملغية' : 'تذكرتك مؤكدة وجاهزة ✓') + '</div>';
        const nameEl = document.createElement('p');
        nameEl.style.cssText = 'font-size:14px;font-weight:900;color:#111113;margin-top:2px;';
        nameEl.textContent = '#' + found.bookingId + ' · ' + found.attendee.fullName;
        info.appendChild(nameEl);
        const qrImg = document.createElement('img');
        qrImg.src = renderQrToDataUrl(buildBookingQRPayload(found), 160);
        qrImg.alt = 'QR #' + found.bookingId;
        qrImg.style.cssText = 'width:72px;height:72px;padding:4px;background:#FFFFFF;border:2px solid #111113;border-radius:10px;';
        card.appendChild(info);
        card.appendChild(qrImg);
        mRes.appendChild(card);
      });
    }
    /* ----------------------------------------------------------------------
       New Year 2027 Countdown, Live Fireworks Celebration & Promo Sequence
       ---------------------------------------------------------------------- */
    const NY_TARGET_MS = new Date('2027-01-01T00:00:00+02:00').getTime();
    let nyShowPromoAfterIntro = false;
    let nyDidAutoCelebrate = false;
    let nyRafId = 0;
    let nyResizeHandler = null;

    function pad2(n) { return String(n).padStart(2, '0'); }

    function stopNyFireworks() {
      if (nyRafId) {
        window.cancelAnimationFrame(nyRafId);
        nyRafId = 0;
      }
      if (nyResizeHandler) {
        window.removeEventListener('resize', nyResizeHandler);
        nyResizeHandler = null;
      }
    }

    function startNyFireworks() {
      const canvas = document.getElementById('nyFireworksCanvas');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      stopNyFireworks();

      const palette = ['#FACC15', '#FFF2C2', '#EBD392', '#FFFFFF', '#D6A84E', '#E14B56', '#34D399'];
      const particles = [];
      let w = window.innerWidth;
      let h = window.innerHeight;
      const resize = function () {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        w = window.innerWidth; h = window.innerHeight;
        canvas.width = Math.floor(w * dpr); canvas.height = Math.floor(h * dpr);
        canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };
      nyResizeHandler = resize;
      window.addEventListener('resize', nyResizeHandler);
      resize();
      const snow = Array.from({ length: 58 }, function () {
        return { x: Math.random() * w, y: Math.random() * h, r: 0.9 + Math.random() * 2.1, vx: (Math.random() - 0.5) * 0.45, vy: 0.45 + Math.random() * 0.95, alpha: 0.28 + Math.random() * 0.55 };
      });
      const spawnBurst = function (count) {
        for (let b = 0; b < count; b++) {
          const cx = w * (0.14 + Math.random() * 0.72);
          const cy = h * (0.14 + Math.random() * 0.42);
          const color = palette[Math.floor(Math.random() * palette.length)];
          for (let i = 0; i < 46; i++) {
            const angle = (Math.PI * 2 * i) / 46 + (Math.random() - 0.5) * 0.14;
            const speed = 1.6 + Math.random() * 4.4;
            particles.push({ x: cx, y: cy, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, alpha: 1, decay: 0.01 + Math.random() * 0.012, color: i % 3 === 0 ? '#FFF7D6' : color, size: 1.4 + Math.random() * 2.1, gravity: 0.055 });
          }
        }
      };
      ctx.fillStyle = '#071913';
      ctx.fillRect(0, 0, w, h);
      spawnBurst(3);
      let lastBurst = performance.now();
      const loop = function (now) {
        ctx.fillStyle = 'rgba(7, 25, 19, 0.26)';
        ctx.fillRect(0, 0, w, h);
        for (let sIdx = 0; sIdx < snow.length; sIdx++) {
          const f = snow[sIdx];
          f.x += f.vx; f.y += f.vy;
          if (f.y > h + 6) { f.y = -6; f.x = Math.random() * w; }
          if (f.x > w + 6) f.x = -6;
          if (f.x < -6) f.x = w + 6;
          ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 245, 214, ' + f.alpha + ')'; ctx.fill();
        }
        if (now - lastBurst > 1150) { lastBurst = now; spawnBurst(Math.random() > 0.55 ? 2 : 1); }
        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          p.vx *= 0.982; p.vy = p.vy * 0.982 + p.gravity;
          p.x += p.vx; p.y += p.vy; p.alpha -= p.decay;
          if (p.alpha <= 0.02) { particles.splice(i, 1); continue; }
          ctx.globalAlpha = p.alpha; ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        nyRafId = window.requestAnimationFrame(loop);
      };
      nyRafId = window.requestAnimationFrame(loop);
    }

    window.openNyCelebration = function (autoTriggered) {
      const f = SITE_CONFIG.festive || {};
      if (!f.newYearCelebrationEnabled) return;
      if (autoTriggered && nyDidAutoCelebrate) return;
      if (autoTriggered) nyDidAutoCelebrate = true;
      else nyShowPromoAfterIntro = false;
      const pm = document.getElementById('christmasPromoModal');
      if (pm) pm.classList.add('hidden');
      const ov = document.getElementById('nyCelebrationOverlay');
      if (ov) {
        ov.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
        startNyFireworks();
      }
    };

    window.closeNyCelebration = function () {
      stopNyFireworks();
      const ov = document.getElementById('nyCelebrationOverlay');
      if (ov) ov.classList.add('hidden');
      document.body.style.overflow = '';
      if (nyShowPromoAfterIntro) {
        nyShowPromoAfterIntro = false;
        const pm = document.getElementById('christmasPromoModal');
        if (pm) pm.classList.remove('hidden');
      }
    };

    window.closeChristmasPromo = function () {
      const pm = document.getElementById('christmasPromoModal');
      if (pm) pm.classList.add('hidden');
    };

    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        const ov = document.getElementById('nyCelebrationOverlay');
        if (ov && !ov.classList.contains('hidden')) window.closeNyCelebration();
        else window.closeChristmasPromo();
      }
    });

    function updateNyCountdown() {
      const diff = NY_TARGET_MS - Date.now();
      const liveEl = document.getElementById('nyCountdownLive');
      const doneEl = document.getElementById('nyCountdownDone');
      if (diff <= 0) {
        if (liveEl) liveEl.classList.add('hidden');
        if (doneEl) doneEl.classList.remove('hidden');
        if (SITE_CONFIG.festive && SITE_CONFIG.festive.newYearCelebrationEnabled && !nyDidAutoCelebrate) {
          window.openNyCelebration(true);
        }
        return;
      }
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff % 86400000) / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      const dWrap = document.getElementById('ny-cd-d-wrap');
      const dSep = document.getElementById('ny-cd-d-sep');
      if (dWrap) dWrap.classList.toggle('hidden', d <= 0);
      if (dSep) dSep.classList.toggle('hidden', d <= 0);
      const dEl = document.getElementById('ny-cd-d');
      const hEl = document.getElementById('ny-cd-h');
      const mEl = document.getElementById('ny-cd-m');
      const sEl = document.getElementById('ny-cd-s');
      if (dEl) dEl.textContent = pad2(d);
      if (hEl) hEl.textContent = pad2(h);
      if (mEl) mEl.textContent = pad2(m);
      if (sEl) sEl.textContent = pad2(s);
      const head = document.getElementById('nyCountdownHeading');
      if (head) head.textContent = diff <= 60000 ? 'اللحظات الأخيرة قبل 2027' : 'الساعات الأخيرة من سنة 2026';
    }

    if (!SITE_CONFIG.site.isMaintenanceMode) {
      const ff = SITE_CONFIG.festive || {};
      const shouldCelebrateNow = ff.newYearCelebrationEnabled && (ff.forceShowNewYearCelebration || Date.now() >= NY_TARGET_MS);
      if (shouldCelebrateNow) {
        nyDidAutoCelebrate = true;
        nyShowPromoAfterIntro = Boolean(ff.showChristmasPromo);
        const ov = document.getElementById('nyCelebrationOverlay');
        if (ov) {
          ov.classList.remove('hidden');
          document.body.style.overflow = 'hidden';
          startNyFireworks();
        }
      } else if (ff.showChristmasPromo) {
        const pm = document.getElementById('christmasPromoModal');
        if (pm) pm.classList.remove('hidden');
      }
      updateNyCountdown();
      window.setInterval(updateNyCountdown, 1000);
    }
  </script>
</body>
</html>
`;
}

export function downloadStandaloneWebsiteHtml(config: SiteConfig): void {
  const html = buildStandaloneWebsiteHtml(config);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'raphael-feast-2027-website.html';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
