import { SiteConfig } from '../types/siteConfig';

function escapeHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonForScript(obj: unknown): string {
  return JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
}

function getThemePalette(preset: SiteConfig['theme']['preset']) {
  switch (preset) {
    case 'royal':
      return { bg: '#F3F6FA', accent: '#2563EB', btnText: '#FFFFFF', hoverText: '#FFFFFF' };
    case 'emerald':
      return { bg: '#F2FAF6', accent: '#10B981', btnText: '#062E22', hoverText: '#6EE7B7' };
    case 'crimson':
      return { bg: '#FDF5F5', accent: '#E11D48', btnText: '#FFFFFF', hoverText: '#FDA4AF' };
    case 'midnight':
      return { bg: '#F4F4F5', accent: '#18181B', btnText: '#FACC15', hoverText: '#111113' };
    default:
      return { bg: '#F8F7F4', accent: '#FACC15', btnText: '#111113', hoverText: '#FACC15' };
  }
}

export function buildStandaloneWebsiteHtml(config: SiteConfig): string {
  const s = config.site;
  const p = config.program;
  const f = config.form;
  const palette = getThemePalette(config.theme.preset);

  const areasOptionsHtml = f.areas
    .map(
      (a) =>
        `              <option value="${escapeHtml(a.value)}">${escapeHtml(a.labelAr)}</option>`
    )
    .join('\n');

  const segmentButtonsHtml = p.segments
    .map(
      (seg, idx) => `            <button type="button" class="seg-btn${idx === 0 ? ' is-active' : ''}" data-seg-idx="${idx}" aria-pressed="${idx === 0 ? 'true' : 'false'}">
              <div class="seg-row-top">
                <div class="seg-title-wrap">
                  <span class="seg-num">${escapeHtml(seg.number)}</span>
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
  });

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(s.heroTitleAr)} | ${escapeHtml(s.churchNameAr)}</title>
  <meta name="description" content="${escapeHtml(s.welcomeDescAr)}" />

  <!--
    ==========================================================================
    نسخة كاملة ومطابقة لموقع حجز حفلة العيد — كنيسة الملاك روفائيل بالعشرين فيصل
    تفتح في VS Code ككود برمجي منظم (HTML5 + CSS3 + JavaScript)
    وتعمل مباشرة في المتصفح أو Live Server بنفس التصميم والتأثيرات والأنيميشن كاملة.
    ==========================================================================
  -->

  <style>
    :root {
      --bg: ${palette.bg};
      --ink: #111113;
      --accent: ${palette.accent};
      --surface: #FFFFFF;
      --surface-alt: #EFECE6;
      --border: rgba(17, 17, 19, 0.12);
    }

    *, *::before, *::after {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    html {
      font-size: 16.5px;
      overflow-x: clip;
      scroll-behavior: smooth;
    }
    @media (min-width: 640px) {
      html { font-size: 17.5px; }
    }

    body, button, input, select, textarea, h1, h2, h3, p, span, div, a, label {
      font-family: -apple-system, BlinkMacSystemFont, "SF Arabic", "SF Pro Text", "SF Pro Display", "Geeza Pro", system-ui, sans-serif;
    }

    body {
      background-color: var(--bg);
      color: var(--ink);
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      overflow-x: clip;
      -webkit-font-smoothing: antialiased;
    }

    ::selection {
      background: #FACC15;
      color: #111113;
    }

    .font-mono {
      font-family: ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-variant-numeric: tabular-nums;
    }
    .tabular-nums { font-variant-numeric: tabular-nums; }

    /* Neo-Brutalist Shadows */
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
    }
    .btn-brutal::after {
      content: "";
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
      box-shadow: 1px 1px 0 #111113 !important;
    }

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

    /* ==================== KEYFRAMES ==================== */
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

    .anim-fade-up {
      opacity: 0;
      animation: fadeUpSpring 0.65s cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }
    .anim-pop-in {
      opacity: 0;
      animation: popInElastic 0.55s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
    }
    .anim-highlighter {
      transform-origin: right center;
      transform: scaleX(0);
      animation: highlighterSweep 0.75s cubic-bezier(0.22, 1, 0.36, 1) 0.45s forwards;
    }
    .invite-highlight {
      transform-origin: right center;
      animation: inviteHighlightSweep 0.75s cubic-bezier(0.22, 1, 0.36, 1) 0.55s both;
    }
    .anim-float-slow { animation: floatSlow 5.5s ease-in-out infinite; }
    .anim-float-reverse { animation: floatReverse 6.5s ease-in-out infinite; }
    .anim-tick { animation: digitTick 0.4s cubic-bezier(0.34, 1.56, 0.64, 1); }
    .anim-step-in { animation: stepSlideIn 0.35s cubic-bezier(0.22, 1, 0.36, 1) forwards; }

    /* ==================== 1. SCROLL-REVEAL STICKY HEADER ==================== */
    .sticky-nav {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      z-index: 40;
      background: rgba(255, 255, 255, 0.95);
      backdrop-filter: blur(8px);
      border-bottom: 2px solid #111113;
      transform: translateY(-100%);
      opacity: 0;
      pointer-events: none;
      transition: transform 0.3s ease-out, opacity 0.3s ease-out, box-shadow 0.3s ease-out;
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
      padding: 6px 14px;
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
      padding: 6px 14px;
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
    .nav-link-btn:hover {
      background: #EFECE6;
      border-color: #111113;
    }
    @media (min-width: 640px) {
      .nav-pill-primary, .nav-link-btn { font-size: 14px; padding: 8px 16px; }
    }

    /* ==================== 2. HERO BANNER ==================== */
    .hero-wrap {
      background: #EFECE6;
      border-bottom: 2px solid #111113;
      padding: 56px 16px 48px;
      position: relative;
      overflow: hidden;
    }
    @media (min-width: 640px) {
      .hero-wrap { padding: 80px 32px 64px; }
    }
    .hero-shape-1 {
      position: absolute; top: 16px; right: 4%;
      width: 14px; height: 14px; border-radius: 3px;
      background: #FACC15; border: 1.5px solid #111113;
      transform: rotate(12deg); opacity: 0.8; pointer-events: none;
    }
    .hero-shape-2 {
      position: absolute; top: 56px; left: 4%;
      width: 12px; height: 12px; border-radius: 9999px;
      background: #FBE165; border: 1.5px solid #111113; opacity: 0.85; pointer-events: none;
    }
    .hero-shape-3 {
      position: absolute; bottom: 32px; right: 5%;
      width: 10px; height: 10px; border-radius: 2px;
      background: #111113; transform: rotate(45deg); opacity: 0.15; pointer-events: none;
    }
    .hero-shape-4 {
      position: absolute; bottom: 48px; left: 4%;
      width: 16px; height: 16px; border-radius: 9999px;
      background: rgba(250, 204, 21, 0.4); border: 1.5px solid rgba(17,17,19,0.4); pointer-events: none;
    }
    @media (min-width: 640px) {
      .hero-shape-1 { top: 56px; right: 8%; width: 24px; height: 24px; border-radius: 6px; border-width: 2px; box-shadow: 3px 3px 0 #111113; }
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

    /* Church Badge */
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
      transition: transform 0.2s ease;
    }
    .church-badge:hover { transform: translateY(-2px); }
    @media (min-width: 640px) {
      .church-badge { padding: 8px 20px; font-size: 14px; margin-bottom: 24px; }
    }
    .ping-wrap {
      position: relative;
      display: inline-flex;
      width: 9px;
      height: 9px;
      flex-shrink: 0;
    }
    .ping-wave {
      position: absolute;
      inset: 0;
      border-radius: 9999px;
      background: #FACC15;
      opacity: 0.75;
      animation: pingAnim 1.4s cubic-bezier(0, 0, 0.2, 1) infinite;
    }
    .ping-dot {
      position: relative;
      width: 100%;
      height: 100%;
      border-radius: 9999px;
      background: #FACC15;
      border: 1px solid #111113;
    }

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

    .hl-wrap { position: relative; display: inline-block; isolation: isolate; margin-top: 4px; }
    .hl-text { position: relative; z-index: 10; }
    .hl-bar {
      position: absolute; left: -0.12em; right: -0.12em; bottom: 0.04em;
      height: 0.26em; background: #FBE165; z-index: 0;
    }

    /* Swiss Quote Welcome Card & Attention Notice */
    .swiss-box-outer { max-width: 768px; margin: 0 auto 28px; }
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
      width: 56px;
      flex-shrink: 0;
      background: #FACC15;
      border-inline-end: 2px solid #111113;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: background-color 0.25s ease;
    }
    @media (min-width: 640px) { .notice-icon-col { width: 76px; } }
    @media (min-width: 1024px) { .notice-icon-col { width: 88px; } }
    .notice-swiss:hover .notice-icon-col { background: #F4C409; }
    .notice-icon-col svg {
      transition: transform 0.3s cubic-bezier(0.22,1,0.36,1);
    }
    .notice-swiss:hover .notice-icon-col svg { transform: rotate(-6deg) scale(1.1); }
    .notice-body {
      flex: 1;
      padding: 16px;
      text-align: right;
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 6px;
    }
    @media (min-width: 640px) { .notice-body { padding: 20px 24px; } }
    .notice-swiss-bar {
      position: absolute; bottom: 0; left: 0; right: 0; height: 3px;
      background: #111113; transform: scaleX(0); transform-origin: right;
      transition: transform 0.35s cubic-bezier(0.22,1,0.36,1); pointer-events: none;
    }
    .notice-swiss:hover .notice-swiss-bar { transform: scaleX(1); }

    /* Core Event Card */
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

    .corner-stamp {
      position: absolute;
      top: -14px;
      left: 16px;
      z-index: 20;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 12px;
      border-radius: 9999px;
      background: #FFFFFF;
      border: 2px solid #111113;
    }
    .emerald-ping { position: relative; display: flex; width: 8px; height: 8px; }
    .emerald-wave {
      position: absolute; inset: 0; border-radius: 9999px; background: #10B981;
      opacity: 0.75; animation: pingAnim 1.4s cubic-bezier(0,0,0.2,1) infinite;
    }
    .emerald-dot { position: relative; width: 8px; height: 8px; border-radius: 9999px; background: #059669; }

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
      padding: 0 4px;
    }
    @media (min-width: 640px) { .info-cell { flex-direction: row; align-items: flex-start; gap: 12px; } }
    .cell-icon {
      width: 32px; height: 32px; border-radius: 8px;
      border: 2px solid #111113; display: flex; align-items: center; justify-content: center; flex-shrink: 0;
    }
    @media (min-width: 640px) { .cell-icon { width: 40px; height: 40px; border-radius: 12px; } }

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
      box-shadow: 0 4px 0 #111113;
      transition: transform 0.22s cubic-bezier(0.22,1,0.36,1), box-shadow 0.22s cubic-bezier(0.22,1,0.36,1);
    }
    .book-btn-iris:hover { transform: translateY(-2px); box-shadow: 0 7px 0 #111113; }
    .book-btn-iris:active { transform: translateY(2px) scale(0.99); box-shadow: 0 2px 0 #111113; }
    .book-btn-inner {
      position: relative;
      z-index: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      width: 100%;
      padding: 16px 24px;
      font-weight: 900;
      font-size: 16px;
    }
    @media (min-width: 640px) { .book-btn-inner { padding: 20px 32px; font-size: 22px; } }
    .book-btn-iris-layer {
      position: absolute;
      inset: 0;
      z-index: 10;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      background: #FACC15;
      color: #111113;
      font-weight: 900;
      font-size: 16px;
      pointer-events: none;
      clip-path: circle(0% at var(--iris-x) var(--iris-y));
      transition: clip-path 0.52s cubic-bezier(0.22, 1, 0.36, 1);
    }
    @media (min-width: 640px) { .book-btn-iris-layer { font-size: 22px; } }
    .book-btn-iris:hover .book-btn-iris-layer {
      clip-path: circle(145% at var(--iris-x) var(--iris-y));
    }

    /* Countdown */
    .cd-wrap {
      max-width: 768px;
      margin: 0 auto;
      padding-top: 24px;
      border-top: 2px dashed rgba(17, 17, 19, 0.25);
    }
    .cd-card {
      background: #FFFFFF;
      border: 2px solid #111113;
      border-radius: 16px;
      padding: 16px 20px;
      transition: transform 0.3s ease;
    }
    .cd-card:hover { transform: translateY(-2px); }
    .cd-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
      text-align: center;
    }
    .cd-cell {
      padding: 8px 4px;
      background: #F8F7F4;
      border: 1px solid #111113;
      border-radius: 8px;
      overflow: hidden;
    }

    /* ==================== 3. PROGRAM PLAYBILL ==================== */
    .program-container {
      max-width: 1400px;
      margin: 0 auto;
      padding: 32px 16px;
      width: 100%;
      flex: 1;
    }
    @media (min-width: 640px) { .program-container { padding: 48px 32px; } }
    .playbill-card {
      max-width: 768px;
      margin: 0 auto;
      background: #FFFFFF;
      border: 2px solid #111113;
      border-radius: 24px;
      overflow: hidden;
    }
    .playbill-header {
      padding: 16px 20px;
      border-bottom: 2px solid #111113;
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 16px;
    }
    @media (min-width: 640px) { .playbill-header { padding: 20px 32px; } }
    .playbill-split {
      display: grid;
      grid-template-columns: 1fr;
    }
    @media (min-width: 640px) {
      .playbill-split { grid-template-columns: 7fr 5fr; }
    }
    .stage-panel {
      position: relative;
      min-height: 240px;
      border-bottom: 2px solid #111113;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      overflow: hidden;
      transition: background-color 0.5s ease;
    }
    @media (min-width: 640px) {
      .stage-panel {
        order: 2;
        min-height: 340px;
        border-bottom: 0;
        border-inline-start: 2px solid #111113;
      }
    }
    .stage-panel.bg-blacklight { background: #111113; color: #FFFFFF; }
    .stage-panel.bg-sketch { background: #FACC15; color: #111113; }
    .stage-panel.bg-spiritual { background: #EFECE6; color: #111113; }

    .stage-artwork {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
      padding: 18px;
      animation: stageSceneEnter 0.48s cubic-bezier(0.22,1,0.36,1) forwards;
    }
    .stage-footer-bar {
      position: relative;
      z-index: 10;
      padding: 14px 20px;
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      border-top: 1px solid rgba(255,255,255,0.14);
      background: rgba(0,0,0,0.22);
      font-size: 13px;
      font-weight: 900;
    }
    .stage-panel:not(.bg-blacklight) .stage-footer-bar {
      border-top-color: rgba(17,17,19,0.14);
      background: rgba(255,255,255,0.32);
    }

    .anim-beam-left { transform-box: fill-box; transform-origin: top center; animation: stageBeamLeft 5.2s ease-in-out infinite; }
    .anim-beam-right { transform-box: fill-box; transform-origin: top center; animation: stageBeamRight 5.8s ease-in-out infinite; }
    .anim-stage-float { animation: stageFloatSoft 3.8s ease-in-out infinite; }
    .anim-tile-a { animation: stageTileTiltA 3.1s ease-in-out infinite; }
    .anim-tile-b { animation: stageTileTiltB 3.6s ease-in-out 0.35s infinite; }
    .anim-halo-inner { transform-box: fill-box; transform-origin: center; animation: stageHaloBreath 3.8s ease-in-out infinite; }
    .anim-halo-outer { transform-box: fill-box; transform-origin: center; animation: stageHaloOuter 3.8s ease-in-out 0.45s infinite; }
    .anim-stage-star { transform-box: fill-box; transform-origin: center; animation: stageStarTwinkle 2.8s ease-in-out infinite; }

    .segments-list { display: flex; flex-direction: column; }
    @media (min-width: 640px) { .segments-list { order: 1; } }
    .seg-btn {
      position: relative;
      flex: 1;
      width: 100%;
      padding: 18px 20px;
      text-align: right;
      background: #FFFFFF;
      border: 0;
      border-bottom: 2px solid #111113;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      justify-content: center;
      transition: background-color 0.25s ease;
    }
    .seg-btn:last-child { border-bottom: 0; }
    .seg-btn:hover { background: rgba(248,247,244,0.6); }
    .seg-btn.is-active { background: #F8F7F4; }
    .seg-row-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; }
    .seg-title-wrap { display: flex; align-items: baseline; gap: 12px; }
    .seg-num { font-family: ui-monospace, monospace; font-size: 15px; font-weight: 900; color: rgba(17,17,19,0.3); }
    .seg-btn.is-active .seg-num { color: #CA8A04; }
    .seg-title { font-size: 19px; font-weight: 900; color: rgba(17,17,19,0.6); }
    .seg-btn.is-active .seg-title { color: #111113; }
    .seg-arrow {
      width: 32px; height: 32px; border-radius: 12px; border: 2px solid #111113;
      background: #FFFFFF; color: rgba(17,17,19,0.4);
      display: flex; align-items: center; justify-content: center; flex-shrink: 0;
      transition: all 0.3s ease;
    }
    .seg-btn.is-active .seg-arrow { background: #FACC15; color: #111113; box-shadow: 3px 3px 0 #111113; }
    .seg-desc { margin-top: 6px; padding-inline-start: 30px; font-size: 13px; font-weight: 600; color: rgba(17,17,19,0.48); line-height: 1.55; }
    .seg-btn.is-active .seg-desc { color: rgba(17,17,19,0.82); }
    .prog-bar-fill {
      display: none;
      position: absolute; bottom: 0; left: 0; right: 0; height: 4px;
      background: #FACC15; transform-origin: right center;
      animation: progBarFill 4.8s linear forwards;
    }
    .seg-btn.is-active .prog-bar-fill { display: block; }

    /* ==================== 4. INTERACTIVE BOOKING & LOOKUP OVERLAYS ==================== */
    .view-overlay {
      display: none;
      min-height: 100vh;
      background: #EFECE6;
      padding: 24px 16px 48px;
    }
    .view-overlay.is-open {
      display: block;
      animation: stepSlideIn 0.35s cubic-bezier(0.22,1,0.36,1) forwards;
    }
    .hidden { display: none !important; }
    .overlay-card {
      max-width: 680px;
      margin: 0 auto;
      background: #FFFFFF;
      border: 2px solid #111113;
      border-radius: 24px;
      padding: 24px;
    }
    .field-label { display: block; font-size: 12px; font-weight: 900; margin-bottom: 6px; }
    .field-input {
      width: 100%; padding: 11px 14px; border-radius: 12px;
      border: 2px solid rgba(17,17,19,0.22); background: #F8F7F4;
      font-size: 14px; font-weight: 700; color: #111113; outline: none;
    }
    .field-input:focus { border-color: #111113; background: #FFFFFF; }

    /* ==================== 5. FOOTER ==================== */
    .site-footer {
      background: #EFECE6;
      color: #111113;
      border-top: 2px solid #111113;
      padding: 20px 16px;
      margin-top: auto;
    }
    .footer-inner {
      max-width: 768px;
      margin: 0 auto;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      font-size: 13px;
      font-weight: 700;
    }
    .footer-star { animation: footerStarPulse 3.6s ease-in-out infinite; color: #CA8A04; }
    .footer-star-delayed { animation: footerStarPulse 3.6s ease-in-out 1.8s infinite; color: #CA8A04; }
    .footer-credit-link {
      position: relative;
      display: inline-block;
      font-weight: 900;
      color: #111113;
      text-decoration: none;
      margin-inline-start: 4px;
    }
    .footer-credit-marker {
      position: absolute;
      left: -0.14em; right: -0.14em; bottom: 0.04em; height: 0.28em;
      background: #FBE165; border-radius: 2px; z-index: 0;
      transition: height 0.28s ease, background-color 0.24s ease;
    }
    .footer-credit-link:hover .footer-credit-marker { height: 0.98em; background: #FACC15; }
  </style>
</head>
<body>

  <!-- 1. STICKY SCROLL HEADER (Appears when scrolling > 120px) -->
  <header id="stickyHeader" class="sticky-nav">
    <nav class="sticky-nav-inner">
      <button type="button" class="nav-pill-primary" onclick="scrollToTop()">الصفحة الرئيسية</button>
      <button type="button" class="nav-link-btn" onclick="openBookingView()">صفحة الحجز</button>
      <button type="button" class="nav-link-btn" onclick="openLookupView()">كود التعريف</button>
    </nav>
  </header>

  <!-- 2. MAIN PUBLIC WEBSITE VIEW -->
  <div id="publicLanding" style="display:flex; flex-direction:column; flex:1;">
    <div id="top" class="hero-wrap">
      <!-- Floating Geometric Accents -->
      <span class="anim-float-slow hero-shape-1" aria-hidden="true"></span>
      <span class="anim-float-reverse hero-shape-2" aria-hidden="true"></span>
      <span class="anim-float-reverse hero-shape-3" aria-hidden="true"></span>
      <span class="anim-float-slow hero-shape-4" aria-hidden="true"></span>

      <div class="hero-container">
        <!-- Pulsing Church Badge -->
        <div class="anim-pop-in church-badge shadow-brutal-sm" style="animation-delay: 60ms;">
          <span class="ping-wrap">
            <span class="ping-wave"></span>
            <span class="ping-dot"></span>
          </span>
          <span>${escapeHtml(s.churchNameAr)}</span>
        </div>

        <!-- Main Title & Highlighted Subtitle -->
        <h1 class="anim-fade-up hero-h1" style="animation-delay: 160ms;">
          ${escapeHtml(s.heroTitleAr)} <br />
          <span class="hl-wrap">
            <span class="hl-text">${escapeHtml(s.heroSubtitleAr)}</span>
            <span class="anim-highlighter hl-bar" aria-hidden="true"></span>
          </span>
        </h1>

        <!-- Swiss Quote Welcome Box -->
        <div class="anim-fade-up swiss-box-outer" style="animation-delay: 240ms;">
          <div class="notice-swiss shadow-brutal-sm">
            <div class="notice-icon-col" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="28" height="28" fill="rgba(17,17,19,0.15)" stroke="#111113" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z"/><path d="M5 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z"/></svg>
            </div>
            <div class="notice-body">
              <p style="font-size:clamp(16px,2.4vw,23px); font-weight:900; color:#111113; line-height:1.35;">
                ${escapeHtml(s.welcomeTitleAr)}
                <span class="hl-wrap">
                  <span class="hl-text">${escapeHtml(s.welcomeHighlightAr)}</span>
                  <span class="invite-highlight hl-bar" aria-hidden="true"></span>
                </span>
              </p>
              <p style="font-size:14px; font-weight:600; color:rgba(17,17,19,0.75);">${escapeHtml(s.welcomeDescAr)}</p>
            </div>
            <span class="notice-swiss-bar" aria-hidden="true"></span>
          </div>
        </div>

        <!-- Core Event Information Box -->
        <div class="anim-fade-up core-card shadow-brutal-xl" style="animation-delay: 360ms;">
          <div class="corner-stamp shadow-brutal-sm">
            <span class="emerald-ping">
              <span class="emerald-wave"></span>
              <span class="emerald-dot"></span>
            </span>
            <span style="font-size:11px; font-weight:900; color:#047857;">${escapeHtml(s.statusBadgeAr)}</span>
          </div>

          <div class="info-3col">
            <!-- Date -->
            <div class="info-cell">
              <div class="cell-icon shadow-brutal-sm" style="background:#FACC15;">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#111113" stroke-width="2.2"><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
              </div>
              <div>
                <span class="font-mono" style="font-size:11px; font-weight:700; opacity:0.6; display:block;">تاريخ الحفلة</span>
                <span style="font-size:15px; font-weight:900; display:block;">${escapeHtml(s.eventDateAr)}</span>
                <span class="font-mono" style="font-size:12px; font-weight:700; color:#CA8A04; display:block;">${escapeHtml(s.eventDateNumeric)}</span>
              </div>
            </div>

            <!-- Time -->
            <div class="info-cell">
              <div class="cell-icon shadow-brutal-sm" style="background:#FFFFFF;">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#111113" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
              </div>
              <div>
                <span class="font-mono" style="font-size:11px; font-weight:700; opacity:0.6; display:block;">موعد الحفل</span>
                <span class="tabular-nums" style="font-size:15px; font-weight:900; display:block;">${escapeHtml(s.eventTimeAr)}</span>
                <span class="tabular-nums" style="font-size:12px; font-weight:600; opacity:0.75; display:block;">${escapeHtml(s.doorsTimeAr)}</span>
              </div>
            </div>

            <!-- Venue -->
            <div class="info-cell">
              <div class="cell-icon shadow-brutal-sm" style="background:#EFECE6;">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#CA8A04" stroke-width="2.2"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg>
              </div>
              <div>
                <span class="font-mono" style="font-size:11px; font-weight:700; opacity:0.6; display:block;">المكان والقاعة</span>
                <span style="font-size:15px; font-weight:900; display:block;">${escapeHtml(s.venueShortAr)}</span>
                <span style="font-size:12px; font-weight:600; opacity:0.75; display:block;">${escapeHtml(s.venueFullAr)}</span>
              </div>
            </div>
          </div>

          <div style="padding-top:22px; display:flex; flex-direction:column; gap:18px;">
            <div style="display:flex; align-items:center; justify-content:center; gap:10px;">
              <span style="font-size:12px; font-weight:700; color:rgba(17,17,19,0.55);">${escapeHtml(s.admissionLabelAr)}</span>
              <span class="hl-wrap" style="font-size:22px; font-weight:900;">
                <span class="hl-text">${escapeHtml(s.admissionValueAr)}</span>
                <span class="hl-bar" aria-hidden="true"></span>
              </span>
            </div>

            <!-- Pointer-Origin Iris-Wipe CTA -->
            <button type="button" id="heroBookBtn" class="book-btn-iris" onclick="openBookingView()">
              <span class="book-btn-inner">
                <span>حجز الآن</span>
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>
              </span>
              <span class="book-btn-iris-layer" aria-hidden="true">
                <span>حجز الآن</span>
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>
              </span>
            </button>

            <button type="button" onclick="openLookupView()" class="btn-brutal shadow-brutal-sm" style="width:100%; padding:11px 16px; background:#F8F7F4; border:2px solid #111113; border-radius:12px; font-size:13px; font-weight:900; display:inline-flex; align-items:center; justify-content:center; gap:8px; cursor:pointer;">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#CA8A04" stroke-width="2.5"><path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"/><circle cx="16.5" cy="7.5" r=".5" fill="#CA8A04"/></svg>
              <span>كود التعريف · عرض التذكرة أو تعديل البيانات</span>
            </button>
          </div>
        </div>

        <!-- Swiss Attention Notice -->
        ${
          s.showAttentionNotice
            ? `<div class="anim-fade-up swiss-box-outer" style="animation-delay: 440ms;">
          <div role="alert" class="notice-swiss shadow-brutal-md">
            <div class="notice-icon-col" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="#111113" stroke-width="2.2"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>
            </div>
            <div class="notice-body">
              <span style="font-size:13px; font-weight:800; color:#9A6B00;">${escapeHtml(s.attentionTagAr)}</span>
              <p style="font-size:clamp(16px,2.4vw,22px); font-weight:900; color:#111113;">${escapeHtml(s.attentionTitleAr)}</p>
              <p style="font-size:14px; font-weight:600; color:rgba(17,17,19,0.7);">${escapeHtml(s.attentionDescAr)}</p>
            </div>
            <span class="notice-swiss-bar" aria-hidden="true"></span>
          </div>
        </div>`
            : ''
        }

        <!-- Live Countdown Box -->
        ${
          s.showCountdown
            ? `<div class="anim-fade-up cd-wrap" style="animation-delay: 540ms;">
          <div class="cd-card shadow-brutal-sm">
            <span class="font-mono" style="font-size:11px; font-weight:700; opacity:0.65; display:block; margin-bottom:10px;">${escapeHtml(s.countdownLabelAr)}</span>
            <div class="cd-grid">
              <div class="cd-cell"><span id="cd-days" class="font-mono" style="font-size:20px; font-weight:900; color:#CA8A04; display:block;">00</span><span style="font-size:11px; font-weight:700; opacity:0.7;">يوم</span></div>
              <div class="cd-cell"><span id="cd-hours" class="font-mono" style="font-size:20px; font-weight:900; color:#111113; display:block;">00</span><span style="font-size:11px; font-weight:700; opacity:0.7;">ساعة</span></div>
              <div class="cd-cell"><span id="cd-mins" class="font-mono" style="font-size:20px; font-weight:900; color:#111113; display:block;">00</span><span style="font-size:11px; font-weight:700; opacity:0.7;">دقيقة</span></div>
              <div class="cd-cell"><span id="cd-secs" class="font-mono" style="font-size:20px; font-weight:900; color:#CA8A04; display:block;">00</span><span style="font-size:11px; font-weight:700; opacity:0.7;">ثانية</span></div>
            </div>
          </div>
        </div>`
            : ''
        }
      </div>
    </div>

    <!-- Event Program Playbill -->
    ${
      p.showProgramSection
        ? `<div class="program-container">
      <section id="program-section" class="playbill-card shadow-brutal-lg">
        <div class="playbill-header">
          <div>
            <span style="font-size:12px; font-weight:900; color:#CA8A04; display:block; margin-bottom:2px;">${escapeHtml(p.sectionKickerAr)}</span>
            <h2 style="font-size:clamp(20px,3vw,30px); font-weight:900; line-height:1.2;">
              <span class="hl-wrap">
                <span class="hl-text">${escapeHtml(p.sectionTitleAr)}</span>
                <span class="anim-highlighter hl-bar" aria-hidden="true"></span>
              </span>
            </h2>
          </div>
          <span id="progCounter" class="font-mono" style="font-size:14px; font-weight:900; color:rgba(17,17,19,0.55);">01 / ${String(p.segments.length).padStart(2, '0')}</span>
        </div>

        <div class="playbill-split">
          <div id="stagePanel" class="stage-panel bg-blacklight">
            <div id="stageArtwork" class="stage-artwork"></div>
            <div class="stage-footer-bar">
              <span id="stageKicker">${escapeHtml(p.segments[0]?.kickerAr || '')}</span>
              <span id="stageNumber" class="font-mono" style="color:#FACC15;">${escapeHtml(p.segments[0]?.number || '01')}</span>
            </div>
          </div>

          <div class="segments-list" id="segmentsList">
${segmentButtonsHtml}
          </div>
        </div>
      </section>
    </div>`
        : '<div style="flex:1;"></div>'
    }

    <!-- Exact Booking Website Footer -->
    <footer class="site-footer">
      <div class="footer-inner">
        <p style="color:rgba(17,17,19,0.8);">${escapeHtml(s.copyrightTextAr)}</p>
        <div style="display:inline-flex; align-items:center; gap:8px;">
          <svg class="footer-star" viewBox="0 0 12 12" width="12" height="12" fill="currentColor"><path d="M6 0L7.35 4.65L12 6L7.35 7.35L6 12L4.65 7.35L0 6L4.65 4.65L6 0Z"/></svg>
          <span>
            تطوير وتصميم
            <a href="${escapeHtml(s.developerCreditUrl)}" target="_blank" rel="noopener noreferrer" class="footer-credit-link">
              <span style="position:relative; z-index:1;">${escapeHtml(s.developerCreditNameAr)}</span>
              <span class="footer-credit-marker" aria-hidden="true"></span>
            </a>
          </span>
          <svg class="footer-star-delayed" viewBox="0 0 12 12" width="12" height="12" fill="currentColor"><path d="M6 0L7.35 4.65L12 6L7.35 7.35L6 12L4.65 7.35L0 6L4.65 4.65L6 0Z"/></svg>
        </div>
      </div>
    </footer>
  </div>

  <!-- 3. FULL-PAGE INTERACTIVE BOOKING MODAL VIEW -->
  <div id="bookingOverlay" class="view-overlay">
    <div class="overlay-card shadow-brutal-xl">
      <div style="display:flex; align-items:center; justify-content:space-between; border-bottom:2px solid rgba(17,17,19,0.12); padding-bottom:14px; margin-bottom:20px;">
        <h2 style="font-size:20px; font-weight:900;">نموذج تسجيل الحجز</h2>
        <button type="button" onclick="closeOverlays()" class="btn-brutal shadow-brutal-sm" style="padding:8px 14px; background:#F8F7F4; font-size:12px;">رجوع للموقع</button>
      </div>

      <form id="bookingFormEl" style="display:flex; flex-direction:column; gap:14px;">
        <div>
          <label class="field-label" for="bkName">الاسم بالكامل *</label>
          <input id="bkName" type="text" required class="field-input" placeholder="اكتب اسمك ثلاثي أو رباعي" />
        </div>
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:12px;">
          <div>
            <label class="field-label" for="bkPhone">رقم الموبايل *</label>
            <input id="bkPhone" type="tel" dir="ltr" required class="field-input" placeholder="01xxxxxxxxx" />
          </div>
          <div>
            <label class="field-label" for="bkAge">السن</label>
            <input id="bkAge" type="number" dir="ltr" min="${f.minAge}" max="${f.maxAge}" value="20" class="field-input" />
          </div>
        </div>
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:12px;">
          <div>
            <label class="field-label" for="bkGender">النوع</label>
            <select id="bkGender" class="field-input">
              <option value="male">ولد</option>
              <option value="female">بنت</option>
            </select>
          </div>
          <div>
            <label class="field-label" for="bkArea">المنطقة</label>
            <select id="bkArea" class="field-input">
${areasOptionsHtml}
            </select>
          </div>
        </div>
        <div>
          <label class="field-label" for="bkAddress">العنوان بالتفصيل</label>
          <input id="bkAddress" type="text" class="field-input" placeholder="اسم الشارع / علامة مميزة" />
        </div>
        <button type="submit" class="btn-brutal shadow-brutal" style="padding:14px 20px; background:#FACC15; font-size:15px; margin-top:6px;">تأكيد الحجز وإصدار التذكرة</button>
      </form>

      <div id="bookingSuccessBox" class="hidden" style="margin-top:20px; padding:20px; background:#EFECE6; border:2px solid #111113; border-radius:18px; text-align:center;">
        <p style="font-size:17px; font-weight:900; color:#047857;">تم تأكيد الحجز وحفظ التذكرة بنجاح ✓</p>
        <div id="issuedCode" class="font-mono shadow-brutal-sm" style="display:inline-block; margin:12px 0; padding:8px 22px; background:#FACC15; border:2px solid #111113; border-radius:12px; font-size:24px; font-weight:900; letter-spacing:4px;">0000</div>
        <p id="issuedSummary" style="font-size:13px; font-weight:700;"></p>
      </div>
    </div>
  </div>

  <!-- 4. FULL-PAGE LOOKUP CODE VIEW -->
  <div id="lookupOverlay" class="view-overlay">
    <div class="overlay-card shadow-brutal-xl">
      <div style="display:flex; align-items:center; justify-content:space-between; border-bottom:2px solid rgba(17,17,19,0.12); padding-bottom:14px; margin-bottom:20px;">
        <h2 style="font-size:20px; font-weight:900;">كود التعريف · الاستعلام عن التذكرة</h2>
        <button type="button" onclick="closeOverlays()" class="btn-brutal shadow-brutal-sm" style="padding:8px 14px; background:#F8F7F4; font-size:12px;">رجوع للموقع</button>
      </div>

      <form id="lookupFormEl" style="display:flex; gap:10px;">
        <input id="lookupInput" type="text" maxlength="4" dir="ltr" placeholder="أدخل الكود (4 أرقام)" class="field-input font-mono" style="text-align:center; font-size:18px; font-weight:900;" />
        <button type="submit" class="btn-brutal shadow-brutal-sm" style="padding:10px 22px; background:#FACC15; font-size:14px; white-space:nowrap;">بحث</button>
      </form>
      <div id="lookupResultBox" style="margin-top:18px; font-size:14px; font-weight:800;"></div>
    </div>
  </div>

  <!-- ==================== 5. INTERACTIVE EFFECTS SCRIPT ==================== -->
  <script>
    const SITE_CONFIG = ${payloadJson};

    // 1. Click Ripple Ring across all buttons/links (exact MotionEffects.tsx behavior)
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

    // 2. Scroll-Reveal Sticky Header (> 120px)
    const stickyHeader = document.getElementById('stickyHeader');
    function syncStickyHeader() {
      stickyHeader.classList.toggle('is-visible', window.scrollY > 120);
    }
    window.addEventListener('scroll', syncStickyHeader, { passive: true });
    syncStickyHeader();

    // 3. Pointer-Origin Iris Wipe on Book Now Button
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

    // 4. Live Ticking Countdown with digit pop animation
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

    // 5. Animated Program Playbill Artwork + 4.8s Auto-Cycle
    const STAGE_SVGS = {
      blacklight: '<svg viewBox="0 0 320 260" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;" preserveAspectRatio="xMidYMid slice"><g stroke="#FACC15" stroke-opacity="0.16" stroke-width="1"><line x1="20" y1="215" x2="300" y2="215"/><line x1="0" y1="242" x2="320" y2="242"/><line x1="65" y1="215" x2="25" y2="260"/><line x1="125" y1="215" x2="105" y2="260"/><line x1="195" y1="215" x2="215" y2="260"/><line x1="255" y1="215" x2="295" y2="260"/></g><g class="anim-beam-left"><polygon points="88,-10 18,225 170,225" fill="#FACC15"/></g><g class="anim-beam-right"><polygon points="232,-10 150,225 302,225" fill="#FEF08A"/></g><ellipse cx="160" cy="215" rx="76" ry="12" fill="#FACC15" fill-opacity="0.22"/></svg><div class="anim-stage-float" style="position:relative;z-index:10;"><svg viewBox="0 0 120 120" width="108" height="108"><circle cx="60" cy="60" r="50" fill="#18181B" stroke="#FACC15" stroke-width="3"/><path d="M34 38 C34 32, 86 32, 86 38 L86 58 C86 80, 68 92, 60 95 C52 92, 34 80, 34 58 Z" fill="#111113" stroke="#FACC15" stroke-width="2.8"/><path d="M44 54 Q50 48 55 54" fill="none" stroke="#FACC15" stroke-width="3" stroke-linecap="round"/><path d="M65 54 Q70 48 76 54" fill="none" stroke="#FACC15" stroke-width="3" stroke-linecap="round"/><path d="M47 69 Q60 80 73 69" fill="none" stroke="#FEF08A" stroke-width="3" stroke-linecap="round"/></svg></div>',
      sketch: '<div style="position:relative;z-index:10;display:flex;align-items:center;gap:14px;"><div class="anim-tile-a" style="width:88px;height:88px;border-radius:16px;background:#111113;border:2px solid #111113;box-shadow:5px 5px 0 #FFFFFF;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;"><span style="width:40px;height:6px;border-radius:99px;background:#FACC15;"></span><span style="width:48px;height:6px;border-radius:99px;background:#FFFFFF;"></span><span style="width:28px;height:6px;border-radius:99px;background:#FACC15;"></span></div><div class="anim-tile-b" style="width:74px;height:74px;border-radius:16px;background:#FFFFFF;border:2px solid #111113;box-shadow:5px 5px 0 #111113;display:grid;grid-template-columns:1fr 1fr;place-items:center;padding:14px;margin-top:24px;"><span style="width:12px;height:12px;border-radius:99px;background:#111113;"></span><span style="width:12px;height:12px;border-radius:99px;background:#CA8A04;"></span><span style="width:12px;height:12px;border-radius:99px;background:#CA8A04;"></span><span style="width:12px;height:12px;border-radius:99px;background:#111113;"></span></div></div>',
      spiritual: '<svg viewBox="0 0 260 260" style="position:absolute;width:240px;height:240px;pointer-events:none;"><circle cx="130" cy="130" r="98" fill="none" stroke="#FACC15" stroke-width="2" stroke-dasharray="6 8" class="anim-halo-outer"/><circle cx="130" cy="130" r="70" fill="#FBE165" fill-opacity="0.45" stroke="#111113" stroke-width="1.5" stroke-opacity="0.2" class="anim-halo-inner"/></svg><div class="anim-stage-float" style="position:relative;z-index:10;"><svg viewBox="0 0 120 124" width="108" height="108"><g fill="#111113"><rect x="55" y="10" width="10" height="52" rx="2"/><rect x="40" y="25" width="40" height="10" rx="2"/></g><path d="M18 76 C32 70, 48 72, 60 80 L60 108 C48 100, 32 98, 18 104 Z" fill="#FFFFFF" stroke="#111113" stroke-width="3" stroke-linejoin="round"/><path d="M102 76 C88 70, 72 72, 60 80 L60 108 C72 100, 88 98, 102 104 Z" fill="#FACC15" stroke="#111113" stroke-width="3" stroke-linejoin="round"/></svg></div>'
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
        document.getElementById('stageKicker').textContent = seg.kickerAr;
        document.getElementById('stageNumber').textContent = seg.number;
        document.getElementById('stageNumber').style.color = seg.visualType === 'blacklight' ? '#FACC15' : '#CA8A04';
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
    const progSec = document.getElementById('program-section');
    if (progSec) {
      progSec.addEventListener('mouseenter', function () { progPaused = true; });
      progSec.addEventListener('mouseleave', function () { progPaused = false; });
      setInterval(function () { if (!progPaused) activateSegment(activeSeg + 1); }, 4800);
    }

    // 6. Full-Page Booking & Lookup Views (Stored locally in browser localStorage)
    const LOCAL_KEY = 'standalone_church_bookings';
    function scrollToTop() { closeOverlays(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    function openBookingView() {
      document.getElementById('publicLanding').classList.add('hidden');
      document.getElementById('lookupOverlay').classList.remove('is-open');
      document.getElementById('bookingOverlay').classList.add('is-open');
      window.scrollTo({ top: 0 });
    }
    function openLookupView() {
      document.getElementById('publicLanding').classList.add('hidden');
      document.getElementById('bookingOverlay').classList.remove('is-open');
      document.getElementById('lookupOverlay').classList.add('is-open');
      window.scrollTo({ top: 0 });
    }
    function closeOverlays() {
      document.getElementById('bookingOverlay').classList.remove('is-open');
      document.getElementById('lookupOverlay').classList.remove('is-open');
      document.getElementById('publicLanding').classList.remove('hidden');
    }

    function readLocalBookings() {
      try {
        const raw = localStorage.getItem(LOCAL_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
      } catch (_err) {
        return [];
      }
    }

    document.getElementById('bookingFormEl').addEventListener('submit', function (e) {
      e.preventDefault();
      const code = String(Math.floor(1000 + Math.random() * 9000));
      const record = {
        code: code,
        name: document.getElementById('bkName').value.trim(),
        phone: document.getElementById('bkPhone').value.trim(),
        area: document.getElementById('bkArea').value
      };
      const existing = readLocalBookings();
      existing.unshift(record);
      localStorage.setItem(LOCAL_KEY, JSON.stringify(existing));

      document.getElementById('issuedCode').textContent = code;
      document.getElementById('issuedSummary').textContent = record.name + ' · ' + record.phone + ' · ' + record.area;
      document.getElementById('bookingSuccessBox').classList.remove('hidden');
    });

    document.getElementById('lookupFormEl').addEventListener('submit', function (e) {
      e.preventDefault();
      const q = document.getElementById('lookupInput').value.trim();
      const list = readLocalBookings();
      const found = list.find(function (item) { return item && item.code === q; });
      const box = document.getElementById('lookupResultBox');
      box.replaceChildren();
      const card = document.createElement('div');
      if (found) {
        card.className = 'shadow-brutal-sm';
        card.style.cssText = 'padding:16px;background:#ECFDF5;border:2px solid #047857;border-radius:14px;';
        card.textContent = 'تم العثور على التذكرة #' + String(found.code || '') + ' — ' + String(found.name || '') + ' (' + String(found.area || '') + ')';
      } else {
        card.style.cssText = 'padding:14px;background:#FEF2F2;border:2px solid #DC2626;border-radius:14px;color:#991B1B;';
        card.textContent = 'لا توجد تذكرة مسجلة بهذا الكود في النسخة المحلية.';
      }
      box.appendChild(card);
    });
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
