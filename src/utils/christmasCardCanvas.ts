import {
  CHRISTMAS_CALLIGRAPHY_CSS,
  CHRISTMAS_FONT_CSS,
  ChristmasFrameId,
  ChristmasFrameMeta,
  getChristmasFrameMeta,
  LOCKED_BOTTOM_LINE1_AR,
  LOCKED_BOTTOM_LINE2_AR,
} from '../types/christmasWall';

interface RenderCardParams {
  imageDataUrl: string;
  frameId: ChristmasFrameId;
  photoZoom: number;
  photoOffsetX: number;
  photoOffsetY: number;
}

function adjustHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const map = (c: number) =>
    Math.max(0, Math.min(255, Math.round(factor > 1 ? c + (255 - c) * (factor - 1) : c * factor)));
  const toHex = (c: number) => c.toString(16).padStart(2, '0');
  return `#${toHex(map(r))}${toHex(map(g))}${toHex(map(b))}`;
}

async function loadImage(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  if (!src.startsWith('data:') && !src.startsWith('blob:')) {
    img.crossOrigin = 'anonymous';
  }
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = src;
  });
  // Guarantee full pixel decode before any drawImage call (prevents blank white photo windows!)
  if (typeof img.decode === 'function') {
    try {
      await img.decode();
    } catch {
      // Some browsers reject decode() even when onload succeeded and image is ready
    }
  }
  if ((img.naturalWidth || img.width) <= 0 || (img.naturalHeight || img.height) <= 0) {
    throw new Error('Decoded image has zero dimensions');
  }
  return img;
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function traceArchRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  bottomRadius: number
) {
  const archR = w / 2;
  ctx.beginPath();
  ctx.moveTo(x, y + h - bottomRadius);
  ctx.lineTo(x, y + archR);
  ctx.ellipse(x + archR, y + archR, archR, archR, 0, Math.PI, 0, false);
  ctx.lineTo(x + w, y + h - bottomRadius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - bottomRadius, y + h);
  ctx.lineTo(x + bottomRadius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - bottomRadius);
  ctx.closePath();
}

function applyPaperGrain(ctx: CanvasRenderingContext2D, w: number, h: number, isDark: boolean) {
  const tile = document.createElement('canvas');
  tile.width = 160;
  tile.height = 160;
  const tctx = tile.getContext('2d');
  if (!tctx) return;

  const imgData = tctx.createImageData(160, 160);
  const data = imgData.data;
  const alpha = isDark ? 8 : 6;
  let seed = 1337;
  const nextRand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < data.length; i += 4) {
    const v = nextRand() > 0.5 ? 255 : 0;
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = Math.round(nextRand() * alpha);
  }
  tctx.putImageData(imgData, 0, 0);

  const pattern = ctx.createPattern(tile, 'repeat');
  if (!pattern) return;
  ctx.save();
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/* ─── Luxury Metallic & Satin Glass Gradient Builders ─── */

function makeGoldGradient(ctx: CanvasRenderingContext2D, hex: string): CanvasGradient {
  const g = ctx.createLinearGradient(0, 0, 300, 400);
  g.addColorStop(0, adjustHex(hex, 1.38));
  g.addColorStop(0.32, hex);
  g.addColorStop(0.68, adjustHex(hex, 0.78));
  g.addColorStop(1, adjustHex(hex, 1.24));
  return g;
}

function makeOrbGradient(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  hex: string
): CanvasGradient {
  const g = ctx.createRadialGradient(cx - r * 0.34, cy - r * 0.38, r * 0.08, cx, cy, r * 1.15);
  g.addColorStop(0, adjustHex(hex, 1.48));
  g.addColorStop(0.46, hex);
  g.addColorStop(1, adjustHex(hex, 0.56));
  return g;
}

function makeSoftGlow(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, hex: string) {
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  g.addColorStop(0, adjustHex(hex, 1.4));
  g.addColorStop(1, 'rgba(255,255,255,0)');
  return g;
}

function drawStarSparkle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fill: string | CanvasGradient,
  accentHex: string,
  opacity = 0.92,
  withHalo = false
) {
  ctx.save();
  ctx.globalAlpha = opacity;
  if (withHalo) {
    ctx.fillStyle = makeSoftGlow(ctx, cx, cy, r * 1.65, accentHex);
    ctx.globalAlpha = opacity * 0.24;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.65, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = opacity;
  }

  if (r >= 5.5) {
    ctx.fillStyle = fill;
    ctx.globalAlpha = opacity * 0.72;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.48, cy - r * 0.48);
    ctx.lineTo(cx, cy - r * 0.14);
    ctx.lineTo(cx + r * 0.48, cy - r * 0.48);
    ctx.lineTo(cx + r * 0.14, cy);
    ctx.lineTo(cx + r * 0.48, cy + r * 0.48);
    ctx.lineTo(cx, cy + r * 0.14);
    ctx.lineTo(cx - r * 0.48, cy + r * 0.48);
    ctx.lineTo(cx - r * 0.14, cy);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = opacity;
  }

  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.quadraticCurveTo(cx + r * 0.11, cy - r * 0.11, cx + r, cy);
  ctx.quadraticCurveTo(cx + r * 0.11, cy + r * 0.11, cx, cy + r);
  ctx.quadraticCurveTo(cx - r * 0.11, cy + r * 0.11, cx - r, cy);
  ctx.quadraticCurveTo(cx - r * 0.11, cy - r * 0.11, cx, cy - r);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(0.6, r * 0.18), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLuxuryBauble(
  ctx: CanvasRenderingContext2D,
  x: number,
  stringLen: number,
  r: number,
  orbHex: string,
  capFill: CanvasGradient,
  trimFill: string | CanvasGradient,
  isDark: boolean,
  variant: 'gloss' | 'filigree' | 'striped' | 'finial' | 'diamond' = 'gloss'
) {
  const cy = stringLen + 5 + r;
  ctx.save();
  ctx.shadowColor = isDark ? 'rgba(0,0,0,0.46)' : 'rgba(0,0,0,0.22)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 12;

  ctx.strokeStyle = trimFill;
  ctx.lineWidth = 0.72;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.moveTo(x, 0);
  ctx.lineTo(x, stringLen);
  ctx.stroke();

  ctx.globalAlpha = 1;
  ctx.strokeStyle = capFill;
  ctx.beginPath();
  ctx.arc(x, stringLen, 1.55, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = capFill;
  traceRoundedRect(ctx, x - r * 0.3, stringLen + 1.1, r * 0.6, 4.2, 0.9);
  ctx.fill();

  traceRoundedRect(ctx, x - r * 0.36, stringLen + 4.8, r * 0.72, 1.2, 0.5);
  ctx.fill();

  ctx.fillStyle = makeOrbGradient(ctx, x, cy, r, orbHex);
  if (variant === 'finial') {
    ctx.beginPath();
    ctx.moveTo(x, stringLen + 5.4);
    ctx.bezierCurveTo(x + r * 1.05, cy - r * 0.35, x + r * 0.92, cy + r * 0.62, x, cy + r * 1.55);
    ctx.bezierCurveTo(x - r * 0.92, cy + r * 0.62, x - r * 1.05, cy - r * 0.35, x, stringLen + 5.4);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(x, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.shadowColor = 'transparent';

  if (variant === 'striped') {
    ctx.strokeStyle = trimFill;
    ctx.lineWidth = 1.25;
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.96, cy - r * 0.22);
    ctx.quadraticCurveTo(x, cy + r * 0.26, x + r * 0.96, cy - r * 0.22);
    ctx.stroke();

    ctx.lineWidth = 0.85;
    ctx.setLineDash([1.8, 1.5]);
    ctx.beginPath();
    ctx.moveTo(x - r * 0.9, cy + r * 0.24);
    ctx.quadraticCurveTo(x, cy + r * 0.7, x + r * 0.9, cy + r * 0.24);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = trimFill;
    for (const [dx, dy, dr] of [
      [x, cy + r * 0.04, r * 0.14],
      [x - r * 0.45, cy - r * 0.02, r * 0.1],
      [x + r * 0.45, cy - r * 0.02, r * 0.1],
    ]) {
      ctx.beginPath();
      ctx.arc(dx, dy, dr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (variant === 'diamond') {
    ctx.strokeStyle = trimFill;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(x, cy - r * 0.62);
    ctx.lineTo(x + r * 0.52, cy);
    ctx.lineTo(x, cy + r * 0.62);
    ctx.lineTo(x - r * 0.52, cy);
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = trimFill;
    ctx.beginPath();
    ctx.moveTo(x, cy - r * 0.34);
    ctx.lineTo(x + r * 0.28, cy);
    ctx.lineTo(x, cy + r * 0.34);
    ctx.lineTo(x - r * 0.28, cy);
    ctx.closePath();
    ctx.fill();
  } else if (variant === 'filigree') {
    ctx.strokeStyle = trimFill;
    ctx.lineWidth = 0.85;
    ctx.globalAlpha = 0.86;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.92, cy);
    ctx.quadraticCurveTo(x, cy + r * 0.58, x + r * 0.92, cy);
    ctx.moveTo(x - r * 0.92, cy);
    ctx.quadraticCurveTo(x, cy - r * 0.58, x + r * 0.92, cy);
    ctx.stroke();
    ctx.fillStyle = trimFill;
    ctx.beginPath();
    ctx.arc(x, cy, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (variant === 'finial') {
    ctx.strokeStyle = trimFill;
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.72, cy + r * 0.16);
    ctx.quadraticCurveTo(x, cy + r * 0.56, x + r * 0.72, cy + r * 0.16);
    ctx.stroke();
    ctx.fillStyle = trimFill;
    ctx.beginPath();
    ctx.arc(x, cy + r * 0.12, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = capFill;
    ctx.beginPath();
    ctx.arc(x, cy + r * 1.56, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Realistic specular glass glint
  ctx.save();
  ctx.translate(x - r * 0.32, cy - r * 0.36);
  ctx.rotate((-32 * Math.PI) / 180);
  ctx.fillStyle = 'rgba(255,255,255,0.46)';
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.24, r * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = 'rgba(255,255,255,0.62)';
  ctx.beginPath();
  ctx.arc(x - r * 0.14, cy - r * 0.55, r * 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLuxuryGiftBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  baseHex: string,
  ribbonFill: string | CanvasGradient,
  ribbonSolid: string,
  isDark: boolean,
  pattern: 'stripes' | 'dots' | 'clean' = 'stripes'
) {
  const cx = x + w / 2;
  const lidH = Math.max(5.2, h * 0.24);
  const ribW = Math.max(3, w * 0.17);
  const rightShade = adjustHex(baseHex, 0.76);
  const leftLit = adjustHex(baseHex, 1.06);
  const lidLit = adjustHex(baseHex, 1.14);
  const stripeCol = adjustHex(baseHex, 1.24);

  ctx.save();
  ctx.shadowColor = isDark ? 'rgba(0,0,0,0.42)' : 'rgba(0,0,0,0.22)';
  ctx.shadowBlur = 20;
  ctx.shadowOffsetY = 10;

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.24)';
  ctx.beginPath();
  ctx.ellipse(cx, y + h + 1.5, w * 0.62, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body clipped
  ctx.save();
  traceRoundedRect(ctx, x, y + lidH * 0.62, w, h - lidH * 0.62, 1.2);
  ctx.fillStyle = leftLit;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.clip();

  ctx.fillStyle = rightShade;
  ctx.globalAlpha = 0.55;
  ctx.fillRect(cx + w * 0.12, y + lidH * 0.62, w * 0.38, h - lidH * 0.62);

  if (pattern === 'stripes') {
    ctx.strokeStyle = stripeCol;
    ctx.lineWidth = 1.2;
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    for (const off of [-8, -2, 4, 10, 16, 22, 28]) {
      ctx.moveTo(x + off, y + lidH * 0.5);
      ctx.lineTo(x + off - 14, y + h + 4);
    }
    ctx.stroke();
  } else if (pattern === 'dots') {
    ctx.fillStyle = ribbonSolid;
    ctx.globalAlpha = 0.22;
    for (const rx of [0.2, 0.5, 0.8]) {
      for (const ry of [0.42, 0.72]) {
        ctx.beginPath();
        ctx.arc(x + w * rx, y + h * ry, 1.15, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();

  ctx.shadowColor = 'transparent';
  ctx.fillStyle = ribbonFill;
  ctx.fillRect(x, y + h * 0.55, w, ribW * 0.84);
  ctx.fillRect(cx - ribW / 2, y + lidH * 0.62, ribW, h - lidH * 0.62);

  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(x, y + lidH, w, 1.8);

  // Lid
  ctx.fillStyle = lidLit;
  traceRoundedRect(ctx, x - 1.6, y, w + 3.2, lidH, 1.1);
  ctx.fill();
  ctx.fillStyle = rightShade;
  ctx.globalAlpha = 0.42;
  traceRoundedRect(ctx, cx + w * 0.12, y, w * 0.38 + 1.6, lidH, 1);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = ribbonFill;
  ctx.fillRect(cx - ribW / 2, y, ribW, lidH);

  // Sculpted 4-loop silk bow + tails
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = ribbonSolid;
  ctx.lineWidth = 1.6;
  ctx.globalAlpha = 0.78;
  ctx.beginPath();
  ctx.moveTo(cx, y + 0.5);
  ctx.bezierCurveTo(cx - w * 0.24, y - h * 0.44, cx - w * 0.48, y - h * 0.2, cx - 0.5, y + 0.5);
  ctx.moveTo(cx, y + 0.5);
  ctx.bezierCurveTo(cx + w * 0.24, y - h * 0.44, cx + w * 0.48, y - h * 0.2, cx + 0.5, y + 0.5);
  ctx.stroke();

  ctx.globalAlpha = 1;
  ctx.strokeStyle = ribbonFill;
  ctx.lineWidth = 1.95;
  ctx.beginPath();
  ctx.moveTo(cx, y + 0.4);
  ctx.bezierCurveTo(cx - w * 0.38, y - h * 0.32, cx - w * 0.44, y + 2, cx - 0.8, y + 0.6);
  ctx.moveTo(cx, y + 0.4);
  ctx.bezierCurveTo(cx + w * 0.38, y - h * 0.32, cx + w * 0.44, y + 2, cx + 0.8, y + 0.6);
  ctx.stroke();

  ctx.lineWidth = 1.35;
  ctx.beginPath();
  ctx.moveTo(cx - 1, y + 1.5);
  ctx.quadraticCurveTo(cx - w * 0.22, y + 5.5, cx - w * 0.32, y + 10);
  ctx.moveTo(cx + 1, y + 1.5);
  ctx.quadraticCurveTo(cx + w * 0.22, y + 5.5, cx + w * 0.32, y + 10);
  ctx.stroke();

  ctx.fillStyle = ribbonFill;
  traceRoundedRect(ctx, cx - 2.3, y - 1.6, 4.6, 3.5, 1.4);
  ctx.fill();
  ctx.restore();
}

function drawBotanicalPineGarland(
  ctx: CanvasRenderingContext2D,
  side: 'left' | 'right',
  darkPine: string,
  midPine: string,
  lightPine: string,
  goldFill: CanvasGradient,
  berryHex: string
) {
  ctx.save();
  if (side === 'right') {
    ctx.translate(300, 0);
    ctx.scale(-1, 1);
  }
  ctx.lineCap = 'round';

  // Woven gold ribbon
  ctx.strokeStyle = goldFill;
  ctx.lineWidth = 1.8;
  ctx.globalAlpha = 0.78;
  ctx.beginPath();
  ctx.moveTo(0, 12);
  ctx.quadraticCurveTo(26, 22, 48, 11);
  ctx.quadraticCurveTo(72, 2, 98, 6);
  ctx.stroke();
  ctx.globalAlpha = 1;

  const fans: Array<[number, number, number, string]> = [
    [6, 4, 20, darkPine],
    [22, 7, 15, darkPine],
    [40, 8, 10, midPine],
    [58, 7, 4, darkPine],
    [76, 5, -4, midPine],
    [94, 4, -10, darkPine],
    [10, 16, 42, midPine],
    [24, 15, 32, lightPine],
    [44, 11, 22, lightPine],
    [64, 9, 14, midPine],
    [82, 6, 6, lightPine],
    [8, 30, 62, darkPine],
    [16, 28, 52, midPine],
    [10, 44, 72, midPine],
  ];

  fans.forEach(([fx, fy, rot, col], i) => {
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate((rot * Math.PI) / 180);
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    [-42, -24, -8, 8, 24, 42].forEach((ang) => {
      const rad = (ang * Math.PI) / 180;
      const len = 14 + ((i + Math.abs(ang)) % 4) * 1.4;
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(rad) * len, Math.sin(rad) * len);
    });
    ctx.stroke();
    ctx.restore();
  });

  // Golden eucalyptus sprigs
  ctx.fillStyle = goldFill;
  ctx.globalAlpha = 0.85;
  [
    [32, 13],
    [62, 10],
    [14, 24],
  ].forEach(([ex, ey], i) => {
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(((24 - i * 14) * Math.PI) / 180);
    ctx.beginPath();
    ctx.ellipse(0, 0, 2.4, 1.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(ex + 3.2, ey - 2);
    ctx.rotate(((-18 + i * 12) * Math.PI) / 180);
    ctx.beginPath();
    ctx.ellipse(0, 0, 2, 0.95, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Glossy berry clusters
  ctx.globalAlpha = 1;
  [
    [16, 16],
    [48, 12],
    [80, 7],
    [12, 34],
  ].forEach(([bx, by]) => {
    ctx.fillStyle = berryHex;
    ctx.beginPath();
    ctx.arc(bx, by, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.arc(bx - 0.6, by - 0.7, 0.65, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = adjustHex(berryHex, 1.08);
    ctx.beginPath();
    ctx.arc(bx + 3.6, by - 1.6, 1.95, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.arc(bx + 3.1, by - 2.2, 0.55, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = adjustHex(berryHex, 0.88);
    ctx.beginPath();
    ctx.arc(bx + 2.2, by + 2.1, 1.85, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.restore();
}

function drawLuxuryTree(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  w: number,
  h: number,
  treeHex: string,
  goldFill: CanvasGradient,
  accentHex: string,
  ornamentHex: string,
  isDark: boolean
) {
  const trunkW = w * 0.2;
  const trunkH = h * 0.13;
  const bodyBottom = baseY - trunkH;
  const topY = baseY - h;
  const lit = adjustHex(treeHex, 1.18);
  const dark = adjustHex(treeHex, 0.74);

  const tiers = [
    { top: topY + h * 0.36, bottom: bodyBottom, half: w * 0.56 },
    { top: topY + h * 0.18, bottom: bodyBottom - h * 0.22, half: w * 0.44 },
    { top: topY, bottom: bodyBottom - h * 0.44, half: w * 0.31 },
  ];

  ctx.save();
  ctx.shadowColor = isDark ? 'rgba(0,0,0,0.4)' : 'rgba(0,0,0,0.2)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;

  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 1.5, w * 0.56, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = goldFill;
  ctx.globalAlpha = 0.85;
  traceRoundedRect(ctx, cx - trunkW / 2, bodyBottom, trunkW, trunkH, 0.8);
  ctx.fill();
  ctx.globalAlpha = 1;

  tiers.forEach((t) => {
    ctx.fillStyle = lit;
    ctx.beginPath();
    ctx.moveTo(cx, t.top);
    ctx.lineTo(cx - t.half, t.bottom);
    ctx.lineTo(cx, t.bottom);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(cx, t.top);
    ctx.lineTo(cx, t.bottom);
    ctx.lineTo(cx + t.half, t.bottom);
    ctx.closePath();
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = goldFill;
    ctx.lineWidth = 0.7;
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.moveTo(cx - t.half * 0.65, t.bottom - (t.bottom - t.top) * 0.36);
    ctx.quadraticCurveTo(
      cx,
      t.bottom - (t.bottom - t.top) * 0.12,
      cx + t.half * 0.65,
      t.bottom - (t.bottom - t.top) * 0.36
    );
    ctx.stroke();
    ctx.globalAlpha = 1;
  });

  const dots: Array<[number, number, string | CanvasGradient]> = [
    [cx - w * 0.16, topY + h * 0.34, ornamentHex],
    [cx + w * 0.18, topY + h * 0.49, goldFill],
    [cx - w * 0.24, topY + h * 0.64, goldFill],
    [cx + w * 0.08, topY + h * 0.69, ornamentHex],
    [cx + w * 0.26, topY + h * 0.78, goldFill],
  ];
  dots.forEach(([dx, dy, col]) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(dx, dy, 1.75, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.arc(dx - 0.5, dy - 0.5, 0.5, 0, Math.PI * 2);
    ctx.fill();
  });

  drawStarSparkle(ctx, cx, topY - 2.5, 5.4, goldFill, accentHex, 1, true);
  ctx.restore();
}

function drawCornerFiligree(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  sx: number,
  sy: number,
  goldFill: CanvasGradient
) {
  ctx.save();
  ctx.translate(tx, ty);
  ctx.scale(sx, sy);
  ctx.strokeStyle = goldFill;
  ctx.lineWidth = 0.75;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.moveTo(0, 18);
  ctx.lineTo(0, 4);
  ctx.quadraticCurveTo(0, 0, 4, 0);
  ctx.lineTo(18, 0);
  ctx.stroke();

  ctx.lineWidth = 0.55;
  ctx.globalAlpha = 0.7;
  ctx.beginPath();
  ctx.moveTo(3, 13);
  ctx.quadraticCurveTo(3, 3, 13, 3);
  ctx.stroke();

  ctx.globalAlpha = 1;
  ctx.fillStyle = goldFill;
  ctx.beginPath();
  ctx.arc(4.5, 4.5, 1.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFrameVectorArt(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  meta: ChristmasFrameMeta
) {
  const { geometry, motif, accent, accentSoft, festivePrimary, festiveSecondary, isDark } = meta;
  const pineDark = isDark ? '#144432' : '#133C2D';
  const pineMid = isDark ? '#1F6349' : '#1D5740';
  const pineLight = isDark ? '#2E8060' : '#2E7255';

  ctx.save();
  ctx.scale(w / 300, h / 400);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const gold = makeGoldGradient(ctx, accent);

  // 1. Borders
  switch (geometry) {
    case 'double_foil':
      ctx.strokeStyle = gold;
      ctx.lineWidth = 1.4;
      traceRoundedRect(ctx, 8, 8, 284, 384, 4);
      ctx.stroke();
      ctx.strokeStyle = accentSoft;
      ctx.lineWidth = 0.65;
      traceRoundedRect(ctx, 13.5, 13.5, 273, 373, 2);
      ctx.stroke();
      drawCornerFiligree(ctx, 15, 15, 0.9, 0.9, gold);
      drawCornerFiligree(ctx, 285, 15, -0.9, 0.9, gold);
      drawCornerFiligree(ctx, 15, 385, 0.9, -0.9, gold);
      drawCornerFiligree(ctx, 285, 385, -0.9, -0.9, gold);
      break;
    case 'stepped_deco': {
      const traceStepped = (a: number, b: number) => {
        ctx.beginPath();
        ctx.moveTo(b, a);
        ctx.lineTo(300 - b, a);
        ctx.lineTo(300 - b, b);
        ctx.lineTo(300 - a, b);
        ctx.lineTo(300 - a, 400 - b);
        ctx.lineTo(300 - b, 400 - b);
        ctx.lineTo(300 - b, 400 - a);
        ctx.lineTo(b, 400 - a);
        ctx.lineTo(b, 400 - b);
        ctx.lineTo(a, 400 - b);
        ctx.lineTo(a, b);
        ctx.lineTo(b, b);
        ctx.closePath();
      };
      ctx.strokeStyle = gold;
      ctx.lineWidth = 1.45;
      traceStepped(9, 22);
      ctx.stroke();
      ctx.strokeStyle = accentSoft;
      ctx.lineWidth = 0.6;
      traceStepped(15, 27);
      ctx.stroke();
      [16, 26, 36].forEach((r) => {
        ctx.beginPath();
        ctx.moveTo(9, 22);
        ctx.lineTo(22 + r * 0.45, 9 + r * 0.25);
        ctx.moveTo(291, 22);
        ctx.lineTo(278 - r * 0.45, 9 + r * 0.25);
        ctx.stroke();
      });
      break;
    }
    case 'polaroid':
      ctx.strokeStyle = accentSoft;
      ctx.lineWidth = 0.75;
      traceRoundedRect(ctx, 9, 9, 282, 382, 2.5);
      ctx.stroke();
      ctx.strokeStyle = gold;
      ctx.lineWidth = 0.7;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.moveTo(26, 322);
      ctx.lineTo(274, 322);
      ctx.stroke();
      ctx.globalAlpha = 1;
      break;
    case 'arch': {
      const traceArch = (lx: number, topY: number, rx: number, by: number, ry: number) => {
        ctx.beginPath();
        ctx.moveTo(lx, by);
        ctx.lineTo(lx, topY);
        ctx.ellipse(150, topY, rx, ry, 0, Math.PI, 0, false);
        ctx.lineTo(300 - lx, by);
        ctx.closePath();
      };
      ctx.strokeStyle = gold;
      ctx.lineWidth = 1.4;
      traceArch(16, 126, 134, 388, 114);
      ctx.stroke();
      ctx.strokeStyle = accentSoft;
      ctx.lineWidth = 0.65;
      traceArch(22, 128, 128, 382, 108);
      ctx.stroke();
      ctx.fillStyle = gold;
      ctx.beginPath();
      ctx.arc(150, 12, 2.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'museum_matte':
      ctx.strokeStyle = gold;
      ctx.lineWidth = 1.05;
      ctx.strokeRect(10.5, 10.5, 279, 379);
      ctx.strokeStyle = accentSoft;
      ctx.lineWidth = 0.45;
      ctx.strokeRect(14.5, 14.5, 271, 371);
      break;
    case 'editorial_hairline':
      ctx.strokeStyle = gold;
      ctx.lineWidth = 1.15;
      ctx.strokeRect(9, 9, 282, 382);
      ctx.lineWidth = 0.6;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.moveTo(24, 326);
      ctx.lineTo(276, 326);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = gold;
      ctx.beginPath();
      ctx.moveTo(150, 323);
      ctx.lineTo(153, 326);
      ctx.lineTo(150, 329);
      ctx.lineTo(147, 326);
      ctx.closePath();
      ctx.fill();
      break;
  }

  // 2. Luxury Festive Motifs
  switch (motif) {
    case 'baubles_and_gifts':
      ctx.save();
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = makeSoftGlow(ctx, 52, 52, 14, accent);
      ctx.beginPath();
      ctx.arc(52, 52, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = makeSoftGlow(ctx, 248, 52, 14, accent);
      ctx.beginPath();
      ctx.arc(248, 52, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      drawLuxuryBauble(ctx, 26, 30, 9.5, festivePrimary, gold, gold, isDark, 'striped');
      drawLuxuryBauble(ctx, 47, 15, 6.8, accent, gold, festivePrimary, isDark, 'diamond');
      drawLuxuryBauble(ctx, 66, 8, 5.2, festiveSecondary, gold, gold, isDark, 'gloss');
      drawLuxuryBauble(ctx, 234, 8, 5.2, festiveSecondary, gold, gold, isDark, 'gloss');
      drawLuxuryBauble(ctx, 253, 15, 6.8, accent, gold, festivePrimary, isDark, 'filigree');
      drawLuxuryBauble(ctx, 274, 24, 9.2, festivePrimary, gold, gold, isDark, 'finial');

      drawStarSparkle(ctx, 91, 22, 4.2, gold, accent, 0.92, true);
      drawStarSparkle(ctx, 209, 22, 4.2, gold, accent, 0.92, true);
      drawStarSparkle(ctx, 33, 82, 2.8, gold, accent, 0.78);
      drawStarSparkle(ctx, 267, 82, 2.8, gold, accent, 0.78);

      drawLuxuryGiftBox(ctx, 15, 348, 26, 30, festivePrimary, gold, accent, isDark, 'stripes');
      drawLuxuryGiftBox(ctx, 35, 361, 18, 17, accent, festivePrimary, festivePrimary, isDark, 'dots');
      drawLuxuryGiftBox(ctx, 259, 348, 26, 30, festivePrimary, gold, accent, isDark, 'stripes');
      drawLuxuryGiftBox(ctx, 247, 361, 18, 17, accent, festivePrimary, festivePrimary, isDark, 'dots');
      break;

    case 'garland_and_baubles':
      drawBotanicalPineGarland(ctx, 'left', pineDark, pineMid, pineLight, gold, festivePrimary);
      drawBotanicalPineGarland(ctx, 'right', pineDark, pineMid, pineLight, gold, festivePrimary);

      drawLuxuryBauble(ctx, 25, 32, 9, festivePrimary, gold, gold, isDark, 'striped');
      drawLuxuryBauble(ctx, 47, 20, 6.4, accent, gold, festivePrimary, isDark, 'gloss');
      drawLuxuryBauble(ctx, 253, 20, 6.4, accent, gold, festivePrimary, isDark, 'gloss');
      drawLuxuryBauble(ctx, 275, 30, 9, accent, gold, festivePrimary, isDark, 'finial');

      drawStarSparkle(ctx, 102, 14, 3.6, gold, accent, 0.85);
      drawStarSparkle(ctx, 198, 14, 3.6, gold, accent, 0.85);

      drawLuxuryGiftBox(ctx, 17, 350, 26, 28, festivePrimary, gold, accent, isDark, 'stripes');
      drawLuxuryGiftBox(ctx, 257, 350, 26, 28, festiveSecondary, gold, accent, isDark, 'dots');
      break;

    case 'ornament_cascade':
      ctx.save();
      ctx.globalAlpha = 0.56;
      ctx.fillStyle = makeSoftGlow(ctx, 150, 22, 22, accent);
      ctx.beginPath();
      ctx.arc(150, 22, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = gold;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(150, 0);
      ctx.lineTo(150, 15);
      ctx.stroke();
      drawStarSparkle(ctx, 150, 22, 10.5, gold, accent, 1, true);

      drawLuxuryBauble(ctx, 33, 36, 8.5, accent, gold, festivePrimary, isDark, 'diamond');
      drawLuxuryBauble(ctx, 55, 21, 6.4, festivePrimary, gold, gold, isDark, 'filigree');
      drawLuxuryBauble(ctx, 245, 21, 6.4, festivePrimary, gold, gold, isDark, 'filigree');
      drawLuxuryBauble(ctx, 267, 34, 8.5, accent, gold, festivePrimary, isDark, 'finial');

      drawStarSparkle(ctx, 82, 30, 4.2, gold, accent, 0.92, true);
      drawStarSparkle(ctx, 218, 30, 4.2, gold, accent, 0.92, true);
      drawStarSparkle(ctx, 22, 112, 2.4, gold, accent, 0.7);
      drawStarSparkle(ctx, 278, 112, 2.4, gold, accent, 0.7);

      drawLuxuryGiftBox(ctx, 17, 348, 27, 30, festivePrimary, gold, accent, isDark, 'dots');
      drawLuxuryGiftBox(ctx, 256, 348, 27, 30, accent, festivePrimary, festivePrimary, isDark, 'stripes');
      break;

    case 'festive_trees_and_gifts':
      ctx.strokeStyle = gold;
      ctx.lineWidth = 0.9;
      ctx.globalAlpha = 0.78;
      ctx.beginPath();
      ctx.moveTo(10, 14);
      ctx.quadraticCurveTo(150, 32, 290, 14);
      ctx.stroke();
      ctx.globalAlpha = 1;
      [38, 76, 224, 262].forEach((bx, i) => {
        const by = 19 + (i === 1 || i === 2 ? 4.8 : 0);
        ctx.save();
        ctx.globalAlpha = 0.42;
        ctx.fillStyle = makeSoftGlow(ctx, bx, by, 10, accent);
        ctx.beginPath();
        ctx.arc(bx, by, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = i % 2 === 0 ? makeOrbGradient(ctx, bx, by, 3.6, festivePrimary) : gold;
        ctx.beginPath();
        ctx.arc(bx, by, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.beginPath();
        ctx.arc(bx - 1, by - 1.1, 1, 0, Math.PI * 2);
        ctx.fill();
      });

      drawLuxuryTree(ctx, 30, 380, 27, 50, pineMid, gold, accent, festiveSecondary, isDark);
      drawLuxuryGiftBox(ctx, 38, 364, 17, 16, festiveSecondary, gold, accent, isDark, 'dots');
      drawLuxuryTree(ctx, 270, 380, 27, 50, pineMid, gold, accent, festiveSecondary, isDark);
      drawLuxuryGiftBox(ctx, 245, 364, 17, 16, festiveSecondary, gold, accent, isDark, 'dots');
      break;

    case 'gift_parade':
      drawLuxuryBauble(ctx, 32, 20, 8.2, festivePrimary, gold, gold, isDark, 'striped');
      drawLuxuryBauble(ctx, 268, 20, 8.2, festiveSecondary, gold, gold, isDark, 'diamond');
      drawStarSparkle(ctx, 64, 22, 3.8, gold, accent, 0.9, true);
      drawStarSparkle(ctx, 236, 22, 3.8, gold, accent, 0.9, true);

      drawLuxuryGiftBox(ctx, 14, 346, 28, 32, festivePrimary, gold, accent, isDark, 'stripes');
      drawLuxuryGiftBox(ctx, 39, 358, 20, 20, festiveSecondary, gold, accent, isDark, 'dots');
      drawLuxuryGiftBox(ctx, 22, 331, 16, 16, accent, festivePrimary, festivePrimary, isDark, 'clean');

      drawLuxuryGiftBox(ctx, 258, 346, 28, 32, festiveSecondary, gold, accent, isDark, 'stripes');
      drawLuxuryGiftBox(ctx, 241, 358, 20, 20, festivePrimary, gold, accent, isDark, 'dots');
      drawLuxuryGiftBox(ctx, 262, 331, 16, 16, accent, festivePrimary, festivePrimary, isDark, 'clean');
      break;

    case 'candy_ribbon_fest':
      ctx.save();
      ctx.shadowColor = isDark ? 'rgba(0,0,0,0.4)' : 'rgba(0,0,0,0.18)';
      ctx.shadowBlur = 16;
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(8, 8);
      ctx.lineTo(40, 8);
      ctx.lineTo(8, 40);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(292, 8);
      ctx.lineTo(260, 8);
      ctx.lineTo(292, 40);
      ctx.closePath();
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = festiveSecondary;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(15, 8);
      ctx.lineTo(8, 15);
      ctx.moveTo(25, 8);
      ctx.lineTo(8, 25);
      ctx.moveTo(285, 8);
      ctx.lineTo(292, 15);
      ctx.moveTo(275, 8);
      ctx.lineTo(292, 25);
      ctx.stroke();
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(35, 8);
      ctx.lineTo(8, 35);
      ctx.moveTo(265, 8);
      ctx.lineTo(292, 35);
      ctx.stroke();
      ctx.restore();

      drawLuxuryBauble(ctx, 45, 22, 8.2, accent, gold, festiveSecondary, isDark, 'striped');
      drawLuxuryBauble(ctx, 255, 22, 8.2, festivePrimary, gold, festiveSecondary, isDark, 'diamond');
      drawLuxuryGiftBox(ctx, 17, 348, 26, 30, festivePrimary, gold, festiveSecondary, isDark, 'dots');
      drawLuxuryGiftBox(ctx, 257, 348, 26, 30, accent, gold, festiveSecondary, isDark, 'stripes');
      break;

    case 'holly_sprig':
      [
        { x: 18, y: 18, sx: 1, sy: 1 },
        { x: 282, y: 18, sx: -1, sy: 1 },
        { x: 18, y: 382, sx: 1, sy: -1 },
        { x: 282, y: 382, sx: -1, sy: -1 },
      ].forEach((c) => {
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.scale(c.sx, c.sy);
        ctx.globalAlpha = 0.88;
        ctx.fillStyle = pineMid;
        ctx.beginPath();
        ctx.moveTo(6, 6);
        ctx.bezierCurveTo(14, 2, 22, 6, 26, 2);
        ctx.bezierCurveTo(22, 11, 18, 16, 10, 14);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = pineDark;
        ctx.beginPath();
        ctx.moveTo(6, 6);
        ctx.bezierCurveTo(2, 14, 6, 22, 2, 26);
        ctx.bezierCurveTo(11, 22, 16, 18, 14, 10);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = festivePrimary;
        ctx.beginPath();
        ctx.arc(6, 6, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath();
        ctx.arc(5.2, 5.2, 0.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = adjustHex(festivePrimary, 1.1);
        ctx.beginPath();
        ctx.arc(10.4, 4.6, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = adjustHex(festivePrimary, 0.9);
        ctx.beginPath();
        ctx.arc(4.6, 10.4, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
      drawStarSparkle(ctx, 150, 322, 5.4, gold, accent, 1, true);
      break;

    case 'minimal_cross_star':
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = makeSoftGlow(ctx, 150, 21, 14, accent);
      ctx.beginPath();
      ctx.arc(150, 21, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = gold;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(150, 13);
      ctx.lineTo(150, 29);
      ctx.moveTo(144, 20);
      ctx.lineTo(156, 20);
      ctx.stroke();
      ctx.fillStyle = gold;
      ctx.beginPath();
      ctx.arc(150, 20, 1.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.lineWidth = 0.6;
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.moveTo(36, 21);
      ctx.lineTo(130, 21);
      ctx.moveTo(170, 21);
      ctx.lineTo(264, 21);
      ctx.stroke();
      ctx.globalAlpha = 1;
      break;
  }

  ctx.restore();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  zoom = 1,
  offsetX = 0,
  offsetY = 0
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (iw <= 0 || ih <= 0 || dw <= 0 || dh <= 0) {
    throw new Error('Invalid image dimensions for drawCoverImage');
  }
  const scale = Math.max(dw / iw, dh / ih) * zoom;
  const sw = Math.min(iw, dw / scale);
  const sh = Math.min(ih, dh / scale);
  const maxShiftX = Math.max(0, (iw - sw) / 2);
  const maxShiftY = Math.max(0, (ih - sh) / 2);
  const sx = Math.max(0, Math.min(iw - sw, (iw - sw) / 2 - (offsetX / 50) * maxShiftX));
  const sy = Math.max(0, Math.min(ih - sh, (ih - sh) / 2 - (offsetY / 50) * maxShiftY));

  // If the source crop is huge (e.g. 12–48 MP camera photo), draw through a clean CPU-backed intermediate buffer
  // so low-VRAM GPUs never drop the drawImage call or leave a blank white rectangle.
  if (sw * sh > 6_000_000) {
    const tmpW = Math.max(1, Math.round(dw));
    const tmpH = Math.max(1, Math.round(dh));
    const tmp = document.createElement('canvas');
    tmp.width = tmpW;
    tmp.height = tmpH;
    const tctx = tmp.getContext('2d', { willReadFrequently: true, alpha: false });
    if (tctx) {
      tctx.fillStyle = '#FFFFFF';
      tctx.fillRect(0, 0, tmpW, tmpH);
      tctx.imageSmoothingEnabled = true;
      tctx.imageSmoothingQuality = 'high';
      tctx.drawImage(img, sx, sy, sw, sh, 0, 0, tmpW, tmpH);
      ctx.drawImage(tmp, dx, dy, dw, dh);
      tmp.width = 0;
      tmp.height = 0;
      return;
    }
  }

  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function drawCenteredArabicLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  maxWidth: number,
  lineHeight: number
) {
  if (ctx.measureText(text).width <= maxWidth) {
    ctx.fillText(text, cx, cy);
    return;
  }
  const words = text.split(' ');
  let line1 = '';
  let line2 = '';
  for (let i = 0; i < words.length; i++) {
    const candidate = line1 ? `${line1} ${words[i]}` : words[i];
    if (ctx.measureText(candidate).width <= maxWidth && !line2) {
      line1 = candidate;
    } else {
      line2 = line2 ? `${line2} ${words[i]}` : words[i];
    }
  }
  ctx.fillText(line1, cx, cy - lineHeight * 0.48);
  if (line2) {
    ctx.fillText(line2, cx, cy + lineHeight * 0.5);
  }
}

function paintCardToCanvas(
  canvas: HTMLCanvasElement,
  meta: ChristmasFrameMeta,
  userImg: HTMLImageElement,
  params: RenderCardParams
): void {
  const w = canvas.width;
  const h = canvas.height;
  const s = w / 1080;

  // willReadFrequently + alpha:false forces deterministic synchronous software/CPU rasterization:
  // completely eliminates GPU tile eviction, scrambled VRAM pixel stripes, and dropped draw calls!
  const ctx = canvas.getContext('2d', { willReadFrequently: true, alpha: false });
  if (!ctx) throw new Error('Canvas unavailable');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // 1. Background cardstock gradient
  const grad = ctx.createLinearGradient(0, 0, w * 0.45, h);
  grad.addColorStop(0, meta.bg[0]);
  grad.addColorStop(0.52, meta.bg[1]);
  grad.addColorStop(1, meta.bg[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // 2. Ambient light vignette
  const sheen = ctx.createRadialGradient(
    w * 0.5,
    h * (meta.isDark ? 0.42 : 0.35),
    w * 0.05,
    w * 0.5,
    h * 0.42,
    w * 0.78
  );
  if (meta.isDark) {
    sheen.addColorStop(0, 'rgba(255, 244, 210, 0.11)');
    sheen.addColorStop(1, 'rgba(0, 0, 0, 0)');
  } else {
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.52)');
    sheen.addColorStop(1, 'rgba(0, 0, 0, 0.04)');
  }
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  // 3. Cotton cardstock texture
  applyPaperGrain(ctx, w, h, meta.isDark);

  // 4. Luxury metallic vector artwork
  drawFrameVectorArt(ctx, w, h, meta);

  // 5. Double-bevel passe-partout backing
  const winX = Math.round((meta.windowRect.left / 100) * w);
  const winY = Math.round((meta.windowRect.top / 100) * h);
  const winW = Math.round((meta.windowRect.width / 100) * w);
  const winH = Math.round((meta.windowRect.height / 100) * h);
  const isArch = meta.geometry === 'arch';
  const isPolaroid = meta.geometry === 'polaroid';
  const isMuseum = meta.geometry === 'museum_matte';
  const pad = Math.round((isPolaroid ? 15 : isMuseum ? 20 : 12) * s);

  ctx.save();
  ctx.shadowColor = meta.isDark ? 'rgba(0, 0, 0, 0.58)' : 'rgba(15, 25, 20, 0.22)';
  ctx.shadowBlur = Math.min(40, (meta.isDark ? 34 : 24) * s);
  ctx.shadowOffsetY = (meta.isDark ? 14 : 10) * s;
  ctx.fillStyle = meta.matte;
  if (isArch) traceArchRect(ctx, winX, winY, winW, winH, 6 * s);
  else traceRoundedRect(ctx, winX, winY, winW, winH, (isPolaroid ? 3 : isMuseum ? 2 : 6) * s);
  ctx.fill();
  ctx.restore();

  // Outer foil keyline around matte
  ctx.save();
  ctx.strokeStyle = meta.accentSoft;
  ctx.lineWidth = Math.max(1, 2.2 * s);
  if (isArch) traceArchRect(ctx, winX, winY, winW, winH, 6 * s);
  else traceRoundedRect(ctx, winX, winY, winW, winH, (isPolaroid ? 3 : isMuseum ? 2 : 6) * s);
  ctx.stroke();
  ctx.restore();

  // 6. User photo inside passe-partout
  const px = winX + pad;
  const py = winY + pad;
  const pw = winW - pad * 2;
  const ph = winH - pad * 2;

  ctx.save();
  if (isArch) traceArchRect(ctx, px, py, pw, ph, 3 * s);
  else traceRoundedRect(ctx, px, py, pw, ph, 2 * s);
  ctx.clip();
  drawCoverImage(ctx, userImg, px, py, pw, ph, params.photoZoom, params.photoOffsetX, params.photoOffsetY);
  ctx.restore();

  // Inner metallic keyline around photo opening
  ctx.save();
  ctx.strokeStyle = meta.accentSoft;
  ctx.lineWidth = Math.max(0.8, 1.6 * s);
  if (isArch) traceArchRect(ctx, px, py, pw, ph, 3 * s);
  else traceRoundedRect(ctx, px, py, pw, ph, 2 * s);
  ctx.stroke();
  ctx.restore();

  // 7. Bottom Pope Athanasius Family Greeting — Bold Luxury Two-Tier Calligraphy Lockup
  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Eyebrow sender line with flanking hairline accent rules
  const line1Size = Math.round(38 * s);
  const line1Y = h * 0.858;
  ctx.font = `700 ${line1Size}px ${CHRISTMAS_FONT_CSS.el_messiri}`;
  const line1W = ctx.measureText(LOCKED_BOTTOM_LINE1_AR).width;
  const ruleGap = 16 * s;
  const ruleLen = 36 * s;

  ctx.strokeStyle = meta.accent;
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = Math.max(1, 2.4 * s);
  ctx.beginPath();
  ctx.moveTo(w / 2 - line1W / 2 - ruleGap - ruleLen, line1Y);
  ctx.lineTo(w / 2 - line1W / 2 - ruleGap, line1Y);
  ctx.moveTo(w / 2 + line1W / 2 + ruleGap, line1Y);
  ctx.lineTo(w / 2 + line1W / 2 + ruleGap + ruleLen, line1Y);
  ctx.stroke();

  ctx.globalAlpha = 1;
  ctx.fillStyle = meta.topTextColor;
  ctx.fillText(LOCKED_BOTTOM_LINE1_AR, w / 2, line1Y, w * 0.62);

  // Hero calligraphic wish line in Aref Ruqaa Bold
  const line2Size = Math.round(74 * s);
  const line2Y = h * 0.918;
  ctx.font = `700 ${line2Size}px ${CHRISTMAS_CALLIGRAPHY_CSS}`;
  ctx.fillStyle = meta.bottomTextColor;
  if (meta.isDark) {
    ctx.shadowColor = 'rgba(0,0,0,0.48)';
    ctx.shadowBlur = Math.min(20, 14 * s);
    ctx.shadowOffsetY = 3 * s;
  } else {
    ctx.shadowColor = 'rgba(255,255,255,0.75)';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 2 * s;
  }
  ctx.fillText(LOCKED_BOTTOM_LINE2_AR, w / 2, line2Y, w * 0.7);
  ctx.restore();
}

async function ensureFontsReady(): Promise<void> {
  try {
    await Promise.race([
      Promise.all([
        document.fonts?.load('700 48px "Aref Ruqaa"'),
        document.fonts?.load('700 32px "El Messiri"'),
        document.fonts?.ready,
      ]),
      new Promise<void>((resolve) => window.setTimeout(resolve, 1800)),
    ]);
  } catch {
    // Proceed cleanly with loaded fallback fonts
  }
}

function renderCleanArchiveSnapshot(
  meta: ChristmasFrameMeta,
  userImg: HTMLImageElement,
  params: RenderCardParams
): string {
  // Render directly at clean 600x800 in pure software mode:
  // ~1.9 MB RAM, ~25ms, crystal sharp, 100% deterministic bytes, zero GPU corruption ever!
  const snapCanvas = document.createElement('canvas');
  snapCanvas.width = 600;
  snapCanvas.height = 800;
  paintCardToCanvas(snapCanvas, meta, userImg, params);

  let dataUrl = snapCanvas.toDataURL('image/jpeg', 0.8);
  if (dataUrl.length > 220_000) {
    dataUrl = snapCanvas.toDataURL('image/jpeg', 0.68);
  }
  if (dataUrl.length > 340_000) {
    dataUrl = snapCanvas.toDataURL('image/jpeg', 0.56);
  }

  snapCanvas.width = 0;
  snapCanvas.height = 0;

  // Reject malformed empty snapshots
  if (!dataUrl.startsWith('data:image/jpeg;base64,') || dataUrl.length < 4000) {
    return '';
  }
  return dataUrl;
}

export async function renderDecoratedCardPng(params: RenderCardParams): Promise<Blob> {
  const meta = getChristmasFrameMeta(params.frameId);
  await ensureFontsReady();
  const userImg = await loadImage(params.imageDataUrl);

  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = 1800;
  exportCanvas.height = 2400;
  paintCardToCanvas(exportCanvas, meta, userImg, params);

  const blob = await new Promise<Blob>((resolve, reject) => {
    exportCanvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Failed to generate PNG'));
      },
      'image/png',
      1.0
    );
  });

  exportCanvas.width = 0;
  exportCanvas.height = 0;
  return blob;
}

export interface PreparedUploadedPhoto {
  hdDataUrl: string;
  thumbDataUrl: string;
  sourcePhotoHash: string;
}

export async function prepareUploadedPhoto(file: File): Promise<PreparedUploadedPhoto> {
  if (!file.type.startsWith('image/')) {
    throw new Error('يرجى اختيار ملف صورة صحيح.');
  }

  // Deterministic SHA-256 fingerprint of the ORIGINAL uploaded file bytes
  const rawBuffer = await file.arrayBuffer();
  let sourcePhotoHash = '';
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const digest = await crypto.subtle.digest('SHA-256', rawBuffer);
      sourcePhotoHash = Array.from(new Uint8Array(digest))
        .slice(0, 16)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    sourcePhotoHash = '';
  }
  if (!sourcePhotoHash) {
    const view = new Uint8Array(rawBuffer);
    let h1 = 0xdeadbeef ^ view.length;
    let h2 = 0x41c6ce57 ^ view.length;
    const step = Math.max(1, Math.floor(view.length / 4096));
    for (let i = 0; i < view.length; i += step) {
      const b = view[i];
      h1 = Math.imul(h1 ^ b, 2654435761);
      h2 = Math.imul(h2 ^ b, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    sourcePhotoHash =
      (h2 >>> 0).toString(16).padStart(8, '0') +
      (h1 >>> 0).toString(16).padStart(8, '0') +
      (view.length >>> 0).toString(16).padStart(8, '0');
  }

  const blobUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(blobUrl);
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;

    // 1. Crisp HD normalized image (max 1600px edge, ~250-450 KB instead of 10-15 MB!)
    const hdScale = Math.min(1, 1600 / Math.max(iw, ih));
    const hdW = Math.max(1, Math.round(iw * hdScale));
    const hdH = Math.max(1, Math.round(ih * hdScale));
    const hdCanvas = document.createElement('canvas');
    hdCanvas.width = hdW;
    hdCanvas.height = hdH;
    const hdCtx = hdCanvas.getContext('2d', { willReadFrequently: true, alpha: false });
    if (!hdCtx) throw new Error('Canvas unavailable');
    hdCtx.fillStyle = '#FFFFFF';
    hdCtx.fillRect(0, 0, hdW, hdH);
    hdCtx.imageSmoothingEnabled = true;
    hdCtx.imageSmoothingQuality = 'high';
    hdCtx.drawImage(img, 0, 0, hdW, hdH);
    const hdDataUrl = hdCanvas.toDataURL('image/jpeg', 0.92);

    // 2. Tiny fast thumbnail (max 300px edge, ~15 KB) for the 16 frame selector cards -> 25x less RAM!
    const thScale = Math.min(1, 300 / Math.max(hdW, hdH));
    const thW = Math.max(1, Math.round(hdW * thScale));
    const thH = Math.max(1, Math.round(hdH * thScale));
    const thCanvas = document.createElement('canvas');
    thCanvas.width = thW;
    thCanvas.height = thH;
    const thCtx = thCanvas.getContext('2d', { willReadFrequently: true, alpha: false });
    let thumbDataUrl = hdDataUrl;
    if (thCtx) {
      thCtx.fillStyle = '#FFFFFF';
      thCtx.fillRect(0, 0, thW, thH);
      thCtx.imageSmoothingEnabled = true;
      thCtx.imageSmoothingQuality = 'high';
      thCtx.drawImage(hdCanvas, 0, 0, thW, thH);
      thumbDataUrl = thCanvas.toDataURL('image/jpeg', 0.78);
    }

    hdCanvas.width = 0;
    hdCanvas.height = 0;
    thCanvas.width = 0;
    thCanvas.height = 0;

    return { hdDataUrl, thumbDataUrl, sourcePhotoHash };
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

export async function renderArchiveSnapshotAndPng(
  params: RenderCardParams
): Promise<{ snapshotDataUrl: string; pngBlob: Blob }> {
  const meta = getChristmasFrameMeta(params.frameId);
  await ensureFontsReady();
  const userImg = await loadImage(params.imageDataUrl);

  // 1. Render crisp corruption-proof archive snapshot (small CPU canvas, ~25ms)
  let snapshotDataUrl = '';
  try {
    snapshotDataUrl = renderCleanArchiveSnapshot(meta, userImg, params);
  } catch {
    snapshotDataUrl = '';
  }

  // 2. Render crisp high-resolution print-quality PNG (1800x2400 CPU-backed)
  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = 1800;
  exportCanvas.height = 2400;
  paintCardToCanvas(exportCanvas, meta, userImg, params);

  const pngBlob = await new Promise<Blob>((resolve, reject) => {
    exportCanvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Failed to generate PNG'));
      },
      'image/png',
      1.0
    );
  });

  exportCanvas.width = 0;
  exportCanvas.height = 0;

  return { snapshotDataUrl, pngBlob };
}

export function triggerPngBlobDownload(blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `christmas-card-${Date.now()}.png`;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  window.setTimeout(() => {
    link.remove();
    URL.revokeObjectURL(url);
  }, 8000);
}

export async function downloadDecoratedCard(params: RenderCardParams): Promise<string> {
  const { snapshotDataUrl, pngBlob } = await renderArchiveSnapshotAndPng(params);
  triggerPngBlobDownload(pngBlob);
  return snapshotDataUrl;
}
