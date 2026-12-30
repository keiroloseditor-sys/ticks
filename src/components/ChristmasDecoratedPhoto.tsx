import React, { useId } from 'react';
import { ImagePlus } from 'lucide-react';
import {
  CHRISTMAS_FONT_CSS,
  ChristmasFrameId,
  ChristmasFrameMeta,
  getChristmasFrameMeta,
  LOCKED_BOTTOM_LINE1_AR,
  LOCKED_BOTTOM_LINE1_EN,
  LOCKED_BOTTOM_LINE2_AR,
  LOCKED_BOTTOM_LINE2_EN,
} from '../types/christmasWall';

interface ChristmasDecoratedPhotoProps {
  imageDataUrl?: string;
  frameId: ChristmasFrameId;
  photoZoom?: number;
  photoOffsetX?: number;
  photoOffsetY?: number;
  thumbnailMode?: boolean;
  isAr?: boolean;
  onEmptyClick?: () => void;
  className?: string;
  draggablePhoto?: boolean;
  onPhotoPointerDown?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPhotoPointerMove?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPhotoPointerUp?: (e: React.PointerEvent<HTMLDivElement>) => void;
}

/* ─── Helpers to lighten / darken hex for multi-stop luxury glass & foil gradients ─── */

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

/* ─── Luxury Graphic Components (300×400 coordinate space) ─── */

const StarSparkle: React.FC<{
  cx: number;
  cy: number;
  r: number;
  fill: string;
  opacity?: number;
  withHalo?: boolean;
}> = ({ cx, cy, r, fill, opacity = 0.92, withHalo = false }) => (
  <g opacity={opacity}>
    {withHalo && <circle cx={cx} cy={cy} r={r * 1.45} fill={fill} opacity={0.14} />}
    {/* Subtle secondary diagonal rays for larger stars */}
    {r >= 5.5 && (
      <path
        d={`M ${cx - r * 0.48} ${cy - r * 0.48} L ${cx} ${cy - r * 0.14} L ${cx + r * 0.48} ${cy - r * 0.48} L ${cx + r * 0.14} ${cy} L ${cx + r * 0.48} ${cy + r * 0.48} L ${cx} ${cy + r * 0.14} L ${cx - r * 0.48} ${cy + r * 0.48} L ${cx - r * 0.14} ${cy} Z`}
        fill={fill}
        opacity={0.72}
      />
    )}
    <path
      d={`M ${cx} ${cy - r} Q ${cx + r * 0.11} ${cy - r * 0.11} ${cx + r} ${cy} Q ${cx + r * 0.11} ${cy + r * 0.11} ${cx} ${cy + r} Q ${cx - r * 0.11} ${cy + r * 0.11} ${cx - r} ${cy} Q ${cx - r * 0.11} ${cy - r * 0.11} ${cx} ${cy - r} Z`}
      fill={fill}
    />
    <circle cx={cx} cy={cy} r={Math.max(0.6, r * 0.18)} fill="#FFFFFF" opacity={0.85} />
  </g>
);

const LuxuryBauble: React.FC<{
  x: number;
  stringLen: number;
  r: number;
  orbFill: string;
  capFill: string;
  trimColor: string;
  shadowId: string;
  variant?: 'gloss' | 'filigree' | 'striped' | 'finial' | 'diamond';
}> = ({ x, stringLen, r, orbFill, capFill, trimColor, shadowId, variant = 'gloss' }) => {
  const cy = stringLen + 5 + r;
  return (
    <g filter={`url(#${shadowId})`}>
      {/* Delicate metallic hanging cord */}
      <line x1={x} y1="0" x2={x} y2={stringLen} stroke={trimColor} strokeWidth="0.72" opacity={0.9} />
      {/* Ring eyelet */}
      <circle cx={x} cy={stringLen} r="1.55" fill="none" stroke={capFill} strokeWidth="0.72" />
      {/* Fluted brass crown cap */}
      <rect x={x - r * 0.3} y={stringLen + 1.1} width={r * 0.6} height={4.2} rx="0.9" fill={capFill} />
      <line x1={x - r * 0.12} y1={stringLen + 1.3} x2={x - r * 0.12} y2={stringLen + 5.1} stroke="#000" strokeOpacity="0.18" strokeWidth="0.45" />
      <line x1={x + r * 0.12} y1={stringLen + 1.3} x2={x + r * 0.12} y2={stringLen + 5.1} stroke="#FFF" strokeOpacity="0.28" strokeWidth="0.45" />
      {/* Delicate collar */}
      <rect x={x - r * 0.36} y={stringLen + 4.8} width={r * 0.72} height={1.2} rx="0.5" fill={capFill} />

      {/* Satin glass orb / teardrop finial */}
      {variant === 'finial' ? (
        <path
          d={`M ${x} ${stringLen + 5.4} C ${x + r * 1.05} ${cy - r * 0.35}, ${x + r * 0.92} ${cy + r * 0.62}, ${x} ${cy + r * 1.55} C ${x - r * 0.92} ${cy + r * 0.62}, ${x - r * 1.05} ${cy - r * 0.35}, ${x} ${stringLen + 5.4} Z`}
          fill={orbFill}
        />
      ) : (
        <circle cx={x} cy={cy} r={r} fill={orbFill} />
      )}

      {/* Designer surface detailing */}
      {variant === 'striped' && (
        <g fill="none" stroke={trimColor} opacity={0.92}>
          <path d={`M ${x - r * 0.96} ${cy - r * 0.22} Q ${x} ${cy + r * 0.26} ${x + r * 0.96} ${cy - r * 0.22}`} strokeWidth="1.25" />
          <path d={`M ${x - r * 0.9} ${cy + r * 0.24} Q ${x} ${cy + r * 0.7} ${x + r * 0.9} ${cy + r * 0.24}`} strokeWidth="0.85" strokeDasharray="1.8 1.5" />
          <circle cx={x} cy={cy + r * 0.04} r={r * 0.14} fill={trimColor} stroke="none" />
          <circle cx={x - r * 0.45} cy={cy - r * 0.02} r={r * 0.1} fill={trimColor} stroke="none" />
          <circle cx={x + r * 0.45} cy={cy - r * 0.02} r={r * 0.1} fill={trimColor} stroke="none" />
        </g>
      )}

      {variant === 'diamond' && (
        <g opacity={0.92}>
          <polygon
            points={`${x},${cy - r * 0.62} ${x + r * 0.52},${cy} ${x},${cy + r * 0.62} ${x - r * 0.52},${cy}`}
            fill="none"
            stroke={trimColor}
            strokeWidth="0.9"
          />
          <polygon
            points={`${x},${cy - r * 0.34} ${x + r * 0.28},${cy} ${x},${cy + r * 0.34} ${x - r * 0.28},${cy}`}
            fill={trimColor}
          />
        </g>
      )}

      {variant === 'filigree' && (
        <g stroke={trimColor} fill="none" opacity={0.86}>
          <path d={`M ${x - r * 0.92} ${cy} Q ${x} ${cy + r * 0.58} ${x + r * 0.92} ${cy}`} strokeWidth="0.85" />
          <path d={`M ${x - r * 0.92} ${cy} Q ${x} ${cy - r * 0.58} ${x + r * 0.92} ${cy}`} strokeWidth="0.85" />
          <circle cx={x} cy={cy} r={r * 0.2} fill={trimColor} stroke="none" />
        </g>
      )}

      {variant === 'finial' && (
        <g>
          <path
            d={`M ${x - r * 0.72} ${cy + r * 0.16} Q ${x} ${cy + r * 0.56} ${x + r * 0.72} ${cy + r * 0.16}`}
            fill="none"
            stroke={trimColor}
            strokeWidth="0.95"
            opacity={0.9}
          />
          <circle cx={x} cy={cy + r * 0.12} r={r * 0.2} fill={trimColor} />
          <circle cx={x} cy={cy + r * 1.56} r="1.2" fill={capFill} />
        </g>
      )}

      {/* Realistic crisp soft window specular highlight */}
      <ellipse
        cx={x - r * 0.32}
        cy={cy - r * 0.36}
        rx={r * 0.24}
        ry={r * 0.13}
        transform={`rotate(-32 ${x - r * 0.32} ${cy - r * 0.36})`}
        fill="#FFFFFF"
        opacity={0.46}
      />
      <circle cx={x - r * 0.14} cy={cy - r * 0.55} r={r * 0.08} fill="#FFFFFF" opacity={0.62} />
    </g>
  );
};

const LuxuryGiftBox: React.FC<{
  x: number;
  y: number;
  w: number;
  h: number;
  baseHex: string;
  ribbonFill: string;
  ribbonSolid: string;
  shadowId: string;
  uid: string;
  pattern?: 'stripes' | 'dots' | 'clean';
}> = ({ x, y, w, h, baseHex, ribbonFill, ribbonSolid, shadowId, uid, pattern = 'stripes' }) => {
  const cx = x + w / 2;
  const lidH = Math.max(5.2, h * 0.24);
  const ribW = Math.max(3, w * 0.17);
  const rightShade = adjustHex(baseHex, 0.76);
  const leftLit = adjustHex(baseHex, 1.06);
  const lidLit = adjustHex(baseHex, 1.14);
  const stripeCol = adjustHex(baseHex, 1.24);
  const clipKey = `${uid}-gb-${Math.round(x)}-${Math.round(y)}-${Math.round(w)}`;

  return (
    <g filter={`url(#${shadowId})`}>
      {/* Soft ambient floor shadow */}
      <ellipse cx={cx} cy={y + h + 1.5} rx={w * 0.62} ry="2.2" fill="#000000" opacity={0.24} />

      {/* Main box front with subtle two-tone dimensional face shading */}
      <defs>
        <clipPath id={clipKey}>
          <rect x={x} y={y + lidH * 0.62} width={w} height={h - lidH * 0.62} rx="1.2" />
        </clipPath>
      </defs>
      <rect x={x} y={y + lidH * 0.62} width={w} height={h - lidH * 0.62} rx="1.2" fill={leftLit} />
      {/* Subtle shaded right side panel for authentic 3D depth */}
      <rect x={cx + w * 0.12} y={y + lidH * 0.62} width={w * 0.38} height={h - lidH * 0.62} fill={rightShade} opacity={0.55} />

      {/* Foil wrapping pattern clipped cleanly inside box */}
      {pattern === 'stripes' && (
        <g clipPath={`url(#${clipKey})`} stroke={stripeCol} strokeWidth="1.2" opacity={0.22}>
          {[-8, -2, 4, 10, 16, 22, 28].map((offset) => (
            <line key={offset} x1={x + offset} y1={y + lidH * 0.5} x2={x + offset - 14} y2={y + h + 4} />
          ))}
        </g>
      )}
      {pattern === 'dots' && (
        <g clipPath={`url(#${clipKey})`} fill={ribbonSolid} opacity={0.22}>
          {[0.2, 0.5, 0.8].map((rx) =>
            [0.42, 0.72].map((ry) => (
              <circle key={`${rx}-${ry}`} cx={x + w * rx} cy={y + h * ry} r="1.15" />
            ))
          )}
        </g>
      )}

      {/* Horizontal & Vertical metallic satin ribbon */}
      <rect x={x} y={y + h * 0.55} width={w} height={ribW * 0.84} fill={ribbonFill} />
      <rect x={cx - ribW / 2} y={y + lidH * 0.62} width={ribW} height={h - lidH * 0.62} fill={ribbonFill} />

      {/* Subtle shadow directly underneath overhanging lid */}
      <rect x={x} y={y + lidH} width={w} height={1.8} fill="#000000" opacity={0.22} />

      {/* Overhanging box lid */}
      <rect x={x - 1.6} y={y} width={w + 3.2} height={lidH} rx="1.1" fill={lidLit} />
      <rect x={cx + w * 0.12} y={y} width={w * 0.38 + 1.6} height={lidH} rx="1" fill={rightShade} opacity={0.42} />
      <rect x={cx - ribW / 2} y={y} width={ribW} height={lidH} fill={ribbonFill} />

      {/* Sculpted 4-loop silk bow + curling ribbon tails */}
      <g stroke={ribbonSolid} fill="none" strokeLinecap="round" strokeLinejoin="round">
        {/* Back smaller loops */}
        <path
          d={`M ${cx} ${y + 0.5} C ${cx - w * 0.24} ${y - h * 0.44}, ${cx - w * 0.48} ${y - h * 0.2}, ${cx - 0.5} ${y + 0.5}`}
          strokeWidth="1.6"
          opacity={0.78}
        />
        <path
          d={`M ${cx} ${y + 0.5} C ${cx + w * 0.24} ${y - h * 0.44}, ${cx + w * 0.48} ${y - h * 0.2}, ${cx + 0.5} ${y + 0.5}`}
          strokeWidth="1.6"
          opacity={0.78}
        />
        {/* Front plush loops */}
        <path
          d={`M ${cx} ${y + 0.4} C ${cx - w * 0.38} ${y - h * 0.32}, ${cx - w * 0.44} ${y + 2}, ${cx - 0.8} ${y + 0.6}`}
          fill={ribbonFill}
          fillOpacity={0.35}
          stroke={ribbonFill}
          strokeWidth="1.95"
        />
        <path
          d={`M ${cx} ${y + 0.4} C ${cx + w * 0.38} ${y - h * 0.32}, ${cx + w * 0.44} ${y + 2}, ${cx + 0.8} ${y + 0.6}`}
          fill={ribbonFill}
          fillOpacity={0.35}
          stroke={ribbonFill}
          strokeWidth="1.95"
        />
        {/* Fluttering tails */}
        <path d={`M ${cx - 1} ${y + 1.5} Q ${cx - w * 0.22} ${y + 5.5} ${cx - w * 0.32} ${y + 10}`} stroke={ribbonFill} strokeWidth="1.35" />
        <path d={`M ${cx + 1} ${y + 1.5} Q ${cx + w * 0.22} ${y + 5.5} ${cx + w * 0.32} ${y + 10}`} stroke={ribbonFill} strokeWidth="1.35" />
      </g>
      {/* Center silk knot */}
      <rect x={cx - 2.3} y={y - 1.6} width={4.6} height={3.5} rx="1.4" fill={ribbonFill} />
    </g>
  );
};

/* Layered botanical evergreen pine needle fan cluster — NOT a plain thick line! */
const BotanicalPineGarland: React.FC<{
  side: 'left' | 'right';
  darkPine: string;
  midPine: string;
  lightPine: string;
  goldFill: string;
  berryHex: string;
}> = ({ side, darkPine, midPine, lightPine, goldFill, berryHex }) => {
  const tx = side === 'left' ? 0 : 300;
  const sx = side === 'left' ? 1 : -1;

  // Fan origins gracefully cascading along upper edge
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

  const berryClusters: Array<[number, number]> = [
    [16, 16],
    [48, 12],
    [80, 7],
    [12, 34],
  ];

  return (
    <g transform={`translate(${tx}, 0) scale(${sx}, 1)`}>
      {/* Soft woven gold silk ribbon threading through the evergreen swag */}
      <path
        d="M 0 12 Q 26 22 48 11 T 98 6"
        fill="none"
        stroke={goldFill}
        strokeWidth="1.8"
        strokeLinecap="round"
        opacity={0.78}
      />

      {/* Individual overlapping botanical pine needle fans */}
      {fans.map(([fx, fy, rot, col], i) => (
        <g key={i} transform={`translate(${fx}, ${fy}) rotate(${rot})`}>
          {[-42, -24, -8, 8, 24, 42].map((ang) => {
            const rad = (ang * Math.PI) / 180;
            const len = 14 + ((i + Math.abs(ang)) % 4) * 1.4;
            return (
              <line
                key={ang}
                x1="0"
                y1="0"
                x2={Math.cos(rad) * len}
                y2={Math.sin(rad) * len}
                stroke={col}
                strokeWidth="1.15"
                strokeLinecap="round"
              />
            );
          })}
        </g>
      ))}

      {/* Delicate golden eucalyptus dot sprigs */}
      {[
        [32, 13],
        [62, 10],
        [14, 24],
      ].map(([ex, ey], i) => (
        <g key={i} fill={goldFill} opacity={0.85}>
          <ellipse cx={ex} cy={ey} rx="2.4" ry="1.1" transform={`rotate(${24 - i * 14} ${ex} ${ey})`} />
          <ellipse cx={ex + 3.2} cy={ey - 2} rx="2" ry="0.95" transform={`rotate(${-18 + i * 12} ${ex + 3.2} ${ey - 2})`} />
        </g>
      ))}

      {/* Glossy holly berry trios with tiny specular dots */}
      {berryClusters.map(([bx, by], i) => (
        <g key={i}>
          <circle cx={bx} cy={by} r="2.2" fill={berryHex} />
          <circle cx={bx - 0.6} cy={by - 0.7} r="0.65" fill="#FFFFFF" opacity={0.55} />
          <circle cx={bx + 3.6} cy={by - 1.6} r="1.95" fill={adjustHex(berryHex, 1.08)} />
          <circle cx={bx + 3.1} cy={by - 2.2} r="0.55" fill="#FFFFFF" opacity={0.5} />
          <circle cx={bx + 2.2} cy={by + 2.1} r="1.85" fill={adjustHex(berryHex, 0.88)} />
        </g>
      ))}
    </g>
  );
};

/* Architectural Scandinavian Christmas Tree with layered lit/shaded cones & gold trim */
const LuxuryGraphicTree: React.FC<{
  cx: number;
  baseY: number;
  w: number;
  h: number;
  treeHex: string;
  goldFill: string;
  ornamentHex: string;
  shadowId: string;
}> = ({ cx, baseY, w, h, treeHex, goldFill, ornamentHex, shadowId }) => {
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

  return (
    <g filter={`url(#${shadowId})`}>
      <ellipse cx={cx} cy={baseY + 1.5} rx={w * 0.56} ry="2.2" fill="#000000" opacity={0.2} />
      {/* Trunk */}
      <rect x={cx - trunkW / 2} y={bodyBottom} width={trunkW} height={trunkH} rx="0.8" fill={goldFill} opacity={0.85} />
      {/* Layered boughs with left-lit / right-shaded split */}
      {tiers.map((t, i) => (
        <g key={i}>
          <polygon points={`${cx},${t.top} ${cx - t.half},${t.bottom} ${cx},${t.bottom}`} fill={lit} />
          <polygon points={`${cx},${t.top} ${cx},${t.bottom} ${cx + t.half},${t.bottom}`} fill={dark} />
          {/* Delicate gold garland swoop across tier */}
          <path
            d={`M ${cx - t.half * 0.65} ${t.bottom - (t.bottom - t.top) * 0.36} Q ${cx} ${t.bottom - (t.bottom - t.top) * 0.12} ${cx + t.half * 0.65} ${t.bottom - (t.bottom - t.top) * 0.36}`}
            fill="none"
            stroke={goldFill}
            strokeWidth="0.7"
            opacity={0.78}
          />
        </g>
      ))}
      {/* Crisp satin ornament dots */}
      {[
        [cx - w * 0.16, topY + h * 0.34, ornamentHex],
        [cx + w * 0.18, topY + h * 0.49, goldFill],
        [cx - w * 0.24, topY + h * 0.64, goldFill],
        [cx + w * 0.08, topY + h * 0.69, ornamentHex],
        [cx + w * 0.26, topY + h * 0.78, goldFill],
      ].map(([dx, dy, col], i) => (
        <g key={i}>
          <circle cx={dx as number} cy={dy as number} r="1.75" fill={col as string} />
          <circle cx={(dx as number) - 0.5} cy={(dy as number) - 0.5} r="0.5" fill="#FFFFFF" opacity={0.7} />
        </g>
      ))}
      <StarSparkle cx={cx} cy={topY - 2.5} r={5.4} fill={goldFill} withHalo={true} />
    </g>
  );
};

/* Delicate ornate corner filigree bracket */
const CornerFiligree: React.FC<{ tx: number; ty: number; sx: number; sy: number; stroke: string }> = ({
  tx,
  ty,
  sx,
  sy,
  stroke,
}) => (
  <g transform={`translate(${tx}, ${ty}) scale(${sx}, ${sy})`} stroke={stroke} fill="none" strokeWidth="0.75" opacity={0.85}>
    <path d="M 0 18 L 0 4 Q 0 0 4 0 L 18 0" />
    <path d="M 3 13 Q 3 3 13 3" strokeWidth="0.55" opacity={0.7} />
    <circle cx="4.5" cy="4.5" r="1.1" fill={stroke} stroke="none" />
  </g>
);

const FrameSvgLayer: React.FC<{ meta: ChristmasFrameMeta; uid: string }> = ({ meta, uid }) => {
  const { geometry, motif, accent, accentSoft, festivePrimary, festiveSecondary, isDark } = meta;

  const goldId = `${uid}-gold`;
  const primaryOrbId = `${uid}-orb-p`;
  const accentOrbId = `${uid}-orb-a`;
  const secOrbId = `${uid}-orb-s`;
  const shadowId = `${uid}-sh`;
  const softGlowId = `${uid}-glow`;

  const pineDark = isDark ? '#144432' : '#133C2D';
  const pineMid = isDark ? '#1F6349' : '#1D5740';
  const pineLight = isDark ? '#2E8060' : '#2E7255';

  const goldUrl = `url(#${goldId})`;
  const primaryOrbUrl = `url(#${primaryOrbId})`;
  const accentOrbUrl = `url(#${accentOrbId})`;
  const secOrbUrl = `url(#${secOrbId})`;

  const renderBorder = () => {
    switch (geometry) {
      case 'double_foil':
        return (
          <>
            <rect x="8" y="8" width="284" height="384" rx="4" fill="none" stroke={goldUrl} strokeWidth="1.4" />
            <rect x="13.5" y="13.5" width="273" height="373" rx="2" fill="none" stroke={accentSoft} strokeWidth="0.65" />
            <CornerFiligree tx={15} ty={15} sx={0.9} sy={0.9} stroke={goldUrl} />
            <CornerFiligree tx={285} ty={15} sx={-0.9} sy={0.9} stroke={goldUrl} />
            <CornerFiligree tx={15} ty={385} sx={0.9} sy={-0.9} stroke={goldUrl} />
            <CornerFiligree tx={285} ty={385} sx={-0.9} sy={-0.9} stroke={goldUrl} />
          </>
        );
      case 'stepped_deco':
        return (
          <>
            <path
              d="M 22 9 H 278 V 22 H 291 V 378 H 278 V 391 H 22 V 378 H 9 V 22 H 22 Z"
              fill="none"
              stroke={goldUrl}
              strokeWidth="1.45"
            />
            <path
              d="M 27 15 H 273 V 27 H 285 V 373 H 273 V 385 H 27 V 373 H 15 V 27 H 27 Z"
              fill="none"
              stroke={accentSoft}
              strokeWidth="0.6"
            />
            {/* Art-deco fan rays tucked inside top corners */}
            {[16, 26, 36].map((r) => (
              <line key={r} x1="9" y1="22" x2={22 + r * 0.45} y2={9 + r * 0.25} stroke={accentSoft} strokeWidth="0.5" />
            ))}
            {[16, 26, 36].map((r) => (
              <line key={r} x1="291" y1="22" x2={278 - r * 0.45} y2={9 + r * 0.25} stroke={accentSoft} strokeWidth="0.5" />
            ))}
          </>
        );
      case 'polaroid':
        return (
          <>
            <rect x="9" y="9" width="282" height="382" rx="2.5" fill="none" stroke={accentSoft} strokeWidth="0.75" />
            <line x1="26" y1="322" x2="274" y2="322" stroke={goldUrl} strokeWidth="0.7" opacity={0.7} />
          </>
        );
      case 'arch':
        return (
          <>
            <path
              d="M 16 388 V 126 A 134 114 0 0 1 284 126 V 388 Z"
              fill="none"
              stroke={goldUrl}
              strokeWidth="1.4"
            />
            <path
              d="M 22 382 V 128 A 128 108 0 0 1 278 128 V 382 Z"
              fill="none"
              stroke={accentSoft}
              strokeWidth="0.65"
            />
            {/* Keystone ornament dot */}
            <circle cx="150" cy="12" r="2.2" fill={goldUrl} />
          </>
        );
      case 'museum_matte':
        return (
          <>
            <rect x="10.5" y="10.5" width="279" height="379" fill="none" stroke={goldUrl} strokeWidth="1.05" />
            <rect x="14.5" y="14.5" width="271" height="371" fill="none" stroke={accentSoft} strokeWidth="0.45" />
          </>
        );
      case 'editorial_hairline':
        return (
          <>
            <rect x="9" y="9" width="282" height="382" fill="none" stroke={goldUrl} strokeWidth="1.15" />
            <line x1="24" y1="326" x2="276" y2="326" stroke={goldUrl} strokeWidth="0.6" opacity={0.7} />
            <polygon points="150,323 153,326 150,329 147,326" fill={goldUrl} />
          </>
        );
    }
  };

  const renderMotif = () => {
    switch (motif) {
      case 'baubles_and_gifts':
        return (
          <>
            {/* Ambient subtle bokeh lights in upper margins */}
            <circle cx="52" cy="52" r="14" fill={`url(#${softGlowId})`} opacity={0.45} />
            <circle cx="248" cy="52" r="14" fill={`url(#${softGlowId})`} opacity={0.45} />

            {/* Rich glass baubles with fluted brass caps & soft drop shadows */}
            <LuxuryBauble x={26} stringLen={30} r={9.5} orbFill={primaryOrbUrl} capFill={goldUrl} trimColor={goldUrl} shadowId={shadowId} variant="striped" />
            <LuxuryBauble x={47} stringLen={15} r={6.8} orbFill={accentOrbUrl} capFill={goldUrl} trimColor={festivePrimary} shadowId={shadowId} variant="diamond" />
            <LuxuryBauble x={66} stringLen={8} r={5.2} orbFill={secOrbUrl} capFill={goldUrl} trimColor={goldUrl} shadowId={shadowId} variant="gloss" />

            <LuxuryBauble x={234} stringLen={8} r={5.2} orbFill={secOrbUrl} capFill={goldUrl} trimColor={goldUrl} shadowId={shadowId} variant="gloss" />
            <LuxuryBauble x={253} stringLen={15} r={6.8} orbFill={accentOrbUrl} capFill={goldUrl} trimColor={festivePrimary} shadowId={shadowId} variant="filigree" />
            <LuxuryBauble x={274} stringLen={24} r={9.2} orbFill={primaryOrbUrl} capFill={goldUrl} trimColor={goldUrl} shadowId={shadowId} variant="finial" />

            <StarSparkle cx={91} cy={22} r={4.2} fill={goldUrl} withHalo={true} />
            <StarSparkle cx={209} cy={22} r={4.2} fill={goldUrl} withHalo={true} />
            <StarSparkle cx={33} cy={82} r={2.8} fill={goldUrl} opacity={0.78} />
            <StarSparkle cx={267} cy={82} r={2.8} fill={goldUrl} opacity={0.78} />

            {/* Luxury shaded gift boxes with foil stripes & 4-loop silk bows */}
            <LuxuryGiftBox x={15} y={348} w={26} h={30} baseHex={festivePrimary} ribbonFill={goldUrl} ribbonSolid={accent} shadowId={shadowId} uid={uid} pattern="stripes" />
            <LuxuryGiftBox x={35} y={361} w={18} h={17} baseHex={accent} ribbonFill={primaryOrbUrl} ribbonSolid={festivePrimary} shadowId={shadowId} uid={uid} pattern="dots" />

            <LuxuryGiftBox x={259} y={348} w={26} h={30} baseHex={festivePrimary} ribbonFill={goldUrl} ribbonSolid={accent} shadowId={shadowId} uid={uid} pattern="stripes" />
            <LuxuryGiftBox x={247} y={361} w={18} h={17} baseHex={accent} ribbonFill={primaryOrbUrl} ribbonSolid={festivePrimary} shadowId={shadowId} uid={uid} pattern="dots" />
          </>
        );

      case 'garland_and_baubles':
        return (
          <>
            <BotanicalPineGarland side="left" darkPine={pineDark} midPine={pineMid} lightPine={pineLight} goldFill={goldUrl} berryHex={festivePrimary} />
            <BotanicalPineGarland side="right" darkPine={pineDark} midPine={pineMid} lightPine={pineLight} goldFill={goldUrl} berryHex={festivePrimary} />

            <LuxuryBauble x={25} stringLen={32} r={9} orbFill={primaryOrbUrl} capFill={goldUrl} trimColor={goldUrl} shadowId={shadowId} variant="striped" />
            <LuxuryBauble x={47} stringLen={20} r={6.4} orbFill={accentOrbUrl} capFill={goldUrl} trimColor={festivePrimary} shadowId={shadowId} variant="gloss" />
            <LuxuryBauble x={253} stringLen={20} r={6.4} orbFill={accentOrbUrl} capFill={goldUrl} trimColor={festivePrimary} shadowId={shadowId} variant="gloss" />
            <LuxuryBauble x={275} stringLen={30} r={9} orbFill={accentOrbUrl} capFill={goldUrl} trimColor={festivePrimary} shadowId={shadowId} variant="finial" />

            <StarSparkle cx={102} cy={14} r={3.6} fill={goldUrl} opacity={0.85} />
            <StarSparkle cx={198} cy={14} r={3.6} fill={goldUrl} opacity={0.85} />

            <LuxuryGiftBox x={17} y={350} w={26} h={28} baseHex={festivePrimary} ribbonFill={goldUrl} ribbonSolid={accent} shadowId={shadowId} uid={uid} pattern="stripes" />
            <LuxuryGiftBox x={257} y={350} w={26} h={28} baseHex={festiveSecondary} ribbonFill={goldUrl} ribbonSolid={accent} shadowId={shadowId} uid={uid} pattern="dots" />
          </>
        );

      case 'ornament_cascade':
        return (
          <>
            {/* Radiant Bethlehem crown star with subtle light rays */}
            <circle cx="150" cy="22" r="22" fill={`url(#${softGlowId})`} opacity={0.62} />
            <line x1="150" y1="0" x2="150" y2="15" stroke={goldUrl} strokeWidth="0.9" />
            <StarSparkle cx={150} cy={22} r={10.5} fill={goldUrl} withHalo={true} />

            <LuxuryBauble x={33} stringLen={36} r={8.5} orbFill={accentOrbUrl} capFill={goldUrl} trimColor={festivePrimary} shadowId={shadowId} variant="diamond" />
            <LuxuryBauble x={55} stringLen={21} r={6.4} orbFill={primaryOrbUrl} capFill={goldUrl} trimColor={goldUrl} shadowId={shadowId} variant="filigree" />
            <LuxuryBauble x={245} stringLen={21} r={6.4} orbFill={primaryOrbUrl} capFill={goldUrl} trimColor={goldUrl} shadowId={shadowId} variant="filigree" />
            <LuxuryBauble x={267} stringLen={34} r={8.5} orbFill={accentOrbUrl} capFill={goldUrl} trimColor={festivePrimary} shadowId={shadowId} variant="finial" />

            <StarSparkle cx={82} cy={30} r={4.2} fill={goldUrl} withHalo={true} />
            <StarSparkle cx={218} cy={30} r={4.2} fill={goldUrl} withHalo={true} />
            <StarSparkle cx={22} cy={112} r={2.4} fill={goldUrl} opacity={0.7} />
            <StarSparkle cx={278} cy={112} r={2.4} fill={goldUrl} opacity={0.7} />

            <LuxuryGiftBox x={17} y={348} w={27} h={30} baseHex={festivePrimary} ribbonFill={goldUrl} ribbonSolid={accent} shadowId={shadowId} uid={uid} pattern="dots" />
            <LuxuryGiftBox x={256} y={348} w={27} h={30} baseHex={accent} ribbonFill={primaryOrbUrl} ribbonSolid={festivePrimary} shadowId={shadowId} uid={uid} pattern="stripes" />
          </>
        );

      case 'festive_trees_and_gifts':
        return (
          <>
            {/* Warm festoon string lights draped gracefully */}
            <path d="M 10 14 Q 150 32 290 14" fill="none" stroke={goldUrl} strokeWidth="0.9" opacity={0.78} />
            {[38, 76, 224, 262].map((bx, i) => {
              const by = 19 + (i === 1 || i === 2 ? 4.8 : 0);
              return (
                <g key={bx}>
                  <circle cx={bx} cy={by} r="10" fill={`url(#${softGlowId})`} opacity={0.48} />
                  <circle cx={bx} cy={by} r="3.6" fill={i % 2 === 0 ? primaryOrbUrl : goldUrl} />
                  <circle cx={bx - 1} cy={by - 1.1} r="1" fill="#FFFFFF" opacity={0.7} />
                </g>
              );
            })}

            <LuxuryGraphicTree cx={30} baseY={380} w={27} h={50} treeHex={pineMid} goldFill={goldUrl} ornamentHex={festiveSecondary} shadowId={shadowId} />
            <LuxuryGiftBox x={38} y={364} w={17} h={16} baseHex={festiveSecondary} ribbonFill={goldUrl} ribbonSolid={accent} shadowId={shadowId} uid={uid} pattern="dots" />

            <LuxuryGraphicTree cx={270} baseY={380} w={27} h={50} treeHex={pineMid} goldFill={goldUrl} ornamentHex={festiveSecondary} shadowId={shadowId} />
            <LuxuryGiftBox x={245} y={364} w={17} h={16} baseHex={festiveSecondary} ribbonFill={goldUrl} ribbonSolid={accent} shadowId={shadowId} uid={uid} pattern="dots" />
          </>
        );

      case 'gift_parade':
        return (
          <>
            <LuxuryBauble x={32} stringLen={20} r={8.2} orbFill={primaryOrbUrl} capFill={goldUrl} trimColor={goldUrl} shadowId={shadowId} variant="striped" />
            <LuxuryBauble x={268} stringLen={20} r={8.2} orbFill={secOrbUrl} capFill={goldUrl} trimColor={goldUrl} shadowId={shadowId} variant="diamond" />
            <StarSparkle cx={64} cy={22} r={3.8} fill={goldUrl} withHalo={true} />
            <StarSparkle cx={236} cy={22} r={3.8} fill={goldUrl} withHalo={true} />

            {/* Tiered designer stacked gift boxes with floor shadows */}
            <LuxuryGiftBox x={14} y={346} w={28} h={32} baseHex={festivePrimary} ribbonFill={goldUrl} ribbonSolid={accent} shadowId={shadowId} uid={uid} pattern="stripes" />
            <LuxuryGiftBox x={39} y={358} w={20} h={20} baseHex={festiveSecondary} ribbonFill={goldUrl} ribbonSolid={accent} shadowId={shadowId} uid={uid} pattern="dots" />
            <LuxuryGiftBox x={22} y={331} w={16} h={16} baseHex={accent} ribbonFill={primaryOrbUrl} ribbonSolid={festivePrimary} shadowId={shadowId} uid={uid} pattern="clean" />

            <LuxuryGiftBox x={258} y={346} w={28} h={32} baseHex={festiveSecondary} ribbonFill={goldUrl} ribbonSolid={accent} shadowId={shadowId} uid={uid} pattern="stripes" />
            <LuxuryGiftBox x={241} y={358} w={20} h={20} baseHex={festivePrimary} ribbonFill={goldUrl} ribbonSolid={accent} shadowId={shadowId} uid={uid} pattern="dots" />
            <LuxuryGiftBox x={262} y={331} w={16} h={16} baseHex={accent} ribbonFill={primaryOrbUrl} ribbonSolid={festivePrimary} shadowId={shadowId} uid={uid} pattern="clean" />
          </>
        );

      case 'candy_ribbon_fest':
        return (
          <>
            {/* Crisp European satin diagonal striped corners */}
            <g filter={`url(#${shadowId})`}>
              <polygon points="8,8 40,8 8,40" fill={accent} />
              <line x1="15" y1="8" x2="8" y2="15" stroke={festiveSecondary} strokeWidth="3.2" />
              <line x1="25" y1="8" x2="8" y2="25" stroke={festiveSecondary} strokeWidth="3.2" />
              <line x1="35" y1="8" x2="8" y2="35" stroke={festiveSecondary} strokeWidth="2.4" />

              <polygon points="292,8 260,8 292,40" fill={accent} />
              <line x1="285" y1="8" x2="292" y2="15" stroke={festiveSecondary} strokeWidth="3.2" />
              <line x1="275" y1="8" x2="292" y2="25" stroke={festiveSecondary} strokeWidth="3.2" />
              <line x1="265" y1="8" x2="292" y2="35" stroke={festiveSecondary} strokeWidth="2.4" />
            </g>

            <LuxuryBauble x={45} stringLen={22} r={8.2} orbFill={accentOrbUrl} capFill={goldUrl} trimColor={festiveSecondary} shadowId={shadowId} variant="striped" />
            <LuxuryBauble x={255} stringLen={22} r={8.2} orbFill={primaryOrbUrl} capFill={goldUrl} trimColor={festiveSecondary} shadowId={shadowId} variant="diamond" />

            <LuxuryGiftBox x={17} y={348} w={26} h={30} baseHex={festivePrimary} ribbonFill={goldUrl} ribbonSolid={festiveSecondary} shadowId={shadowId} uid={uid} pattern="dots" />
            <LuxuryGiftBox x={257} y={348} w={26} h={30} baseHex={accent} ribbonFill={goldUrl} ribbonSolid={festiveSecondary} shadowId={shadowId} uid={uid} pattern="stripes" />
          </>
        );

      case 'holly_sprig':
        return (
          <>
            {[
              { x: 18, y: 18, sx: 1, sy: 1 },
              { x: 282, y: 18, sx: -1, sy: 1 },
              { x: 18, y: 382, sx: 1, sy: -1 },
              { x: 282, y: 382, sx: -1, sy: -1 },
            ].map((c, idx) => (
              <g key={idx} transform={`translate(${c.x}, ${c.y}) scale(${c.sx}, ${c.sy})`}>
                <path d="M 6 6 C 14 2, 22 6, 26 2 C 22 11, 18 16, 10 14 Z" fill={pineMid} opacity={0.88} />
                <path d="M 6 6 C 2 14, 6 22, 2 26 C 11 22, 16 18, 14 10 Z" fill={pineDark} opacity={0.88} />
                <circle cx="6" cy="6" r="2.5" fill={festivePrimary} />
                <circle cx="5.2" cy="5.2" r="0.7" fill="#FFFFFF" opacity={0.65} />
                <circle cx="10.4" cy="4.6" r="2" fill={adjustHex(festivePrimary, 1.1)} />
                <circle cx="4.6" cy="10.4" r="2" fill={adjustHex(festivePrimary, 0.9)} />
              </g>
            ))}
            <StarSparkle cx={150} cy={322} r={5.4} fill={goldUrl} withHalo={true} />
          </>
        );

      case 'minimal_cross_star':
        return (
          <>
            <circle cx="150" cy="21" r="14" fill={`url(#${softGlowId})`} opacity={0.5} />
            <g transform="translate(150, 21)" stroke={goldUrl} strokeWidth="1.3" strokeLinecap="round">
              <line x1="0" y1="-8" x2="0" y2="8" />
              <line x1="-6" y1="-1" x2="6" y2="-1" />
              <circle cx="0" cy="-1" r="1.4" fill={goldUrl} stroke="none" />
            </g>
            <line x1="36" y1="21" x2="130" y2="21" stroke={goldUrl} strokeWidth="0.6" opacity={0.65} />
            <line x1="170" y1="21" x2="264" y2="21" stroke={goldUrl} strokeWidth="0.6" opacity={0.65} />
          </>
        );
    }
  };

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 300 400"
      className="absolute inset-0 w-full h-full pointer-events-none"
      preserveAspectRatio="none"
    >
      <defs>
        {/* Brushed 24k Gold Foil Metallic Gradient */}
        <linearGradient id={goldId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={adjustHex(accent, 1.38)} />
          <stop offset="32%" stopColor={accent} />
          <stop offset="68%" stopColor={adjustHex(accent, 0.78)} />
          <stop offset="100%" stopColor={adjustHex(accent, 1.24)} />
        </linearGradient>

        {/* Satin Glass Spherical Radial Gradients */}
        <radialGradient id={primaryOrbId} cx="32%" cy="28%" r="72%">
          <stop offset="0%" stopColor={adjustHex(festivePrimary, 1.48)} />
          <stop offset="46%" stopColor={festivePrimary} />
          <stop offset="100%" stopColor={adjustHex(festivePrimary, 0.56)} />
        </radialGradient>

        <radialGradient id={accentOrbId} cx="32%" cy="28%" r="72%">
          <stop offset="0%" stopColor={adjustHex(accent, 1.5)} />
          <stop offset="48%" stopColor={accent} />
          <stop offset="100%" stopColor={adjustHex(accent, 0.58)} />
        </radialGradient>

        <radialGradient id={secOrbId} cx="32%" cy="28%" r="72%">
          <stop offset="0%" stopColor={adjustHex(festiveSecondary, 1.45)} />
          <stop offset="50%" stopColor={festiveSecondary} />
          <stop offset="100%" stopColor={adjustHex(festiveSecondary, 0.62)} />
        </radialGradient>

        {/* Soft Ambient Golden Halo */}
        <radialGradient id={softGlowId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={adjustHex(accent, 1.4)} stopOpacity="0.85" />
          <stop offset="100%" stopColor={accent} stopOpacity="0" />
        </radialGradient>

        {/* Subtle Studio Drop Shadow Filter */}
        <filter id={shadowId} x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="1.8" stdDeviation="1.6" floodColor="#000000" floodOpacity={isDark ? '0.42' : '0.22'} />
        </filter>
      </defs>

      {renderBorder()}
      {renderMotif()}
    </svg>
  );
};

export const ChristmasDecoratedPhoto: React.FC<ChristmasDecoratedPhotoProps> = ({
  imageDataUrl,
  frameId,
  photoZoom = 1,
  photoOffsetX = 0,
  photoOffsetY = 0,
  thumbnailMode = false,
  isAr = true,
  onEmptyClick,
  className = '',
  draggablePhoto = false,
  onPhotoPointerDown,
  onPhotoPointerMove,
  onPhotoPointerUp,
}) => {
  const reactId = useId();
  const uid = reactId.replace(/:/g, '');
  const meta = getChristmasFrameMeta(frameId);
  const fontCss = CHRISTMAS_FONT_CSS[meta.fontFamily];
  const isArch = meta.geometry === 'arch';
  const isPolaroid = meta.geometry === 'polaroid';
  const isMuseum = meta.geometry === 'museum_matte';

  const bottomLine1 = isAr ? LOCKED_BOTTOM_LINE1_AR : LOCKED_BOTTOM_LINE1_EN;
  const bottomLine2 = isAr ? LOCKED_BOTTOM_LINE2_AR : LOCKED_BOTTOM_LINE2_EN;

  const outerMatteRadius = isArch
    ? '999px 999px 4px 4px'
    : isPolaroid
    ? '2px'
    : isMuseum
    ? '1px'
    : '4px';

  const innerPhotoRadius = isArch ? '999px 999px 2px 2px' : '1px';

  return (
    <div
      className={`relative w-full aspect-[3/4] overflow-hidden select-none ${
        thumbnailMode
          ? 'rounded-xl'
          : 'rounded-xl sm:rounded-2xl shadow-[0_28px_64px_-20px_rgba(10,16,14,0.42)]'
      } ${className}`}
      style={{
        background: `linear-gradient(162deg, ${meta.bg[0]} 0%, ${meta.bg[1]} 52%, ${meta.bg[2]} 100%)`,
        fontFamily: fontCss,
      }}
    >
      {/* Subtle studio lighting vignette */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background: meta.isDark
            ? 'radial-gradient(ellipse at 50% 42%, rgba(255,244,210,0.11) 0%, rgba(0,0,0,0) 66%)'
            : 'radial-gradient(ellipse at 50% 35%, rgba(255,255,255,0.52) 0%, rgba(0,0,0,0.04) 100%)',
        }}
      />

      {/* Luxury metallic foil borders, glass baubles, botanical garlands & shaded gifts */}
      <FrameSvgLayer meta={meta} uid={uid} />

      {/* Double-Bevel Museum Passe-Partout Window */}
      <div
        className="absolute transition-all duration-200"
        style={{
          left: `${meta.windowRect.left}%`,
          top: `${meta.windowRect.top}%`,
          width: `${meta.windowRect.width}%`,
          height: `${meta.windowRect.height}%`,
          backgroundColor: meta.matte,
          borderRadius: outerMatteRadius,
          padding: thumbnailMode
            ? '2px'
            : isPolaroid
            ? '6px'
            : isMuseum
            ? '8px'
            : '5px',
          boxShadow: meta.isDark
            ? `0 18px 34px -10px rgba(0,0,0,0.62), 0 0 0 1px ${meta.accentSoft}`
            : `0 10px 24px -10px rgba(15,25,20,0.24), 0 0 0 1px ${meta.accentSoft}`,
        }}
      >
        <div
          className={`relative w-full h-full overflow-hidden ${
            meta.isDark ? 'bg-[#ECE8E0]' : 'bg-[#EFECE5]'
          } ${draggablePhoto && imageDataUrl ? 'cursor-grab active:cursor-grabbing touch-none' : ''}`}
          style={{
            borderRadius: innerPhotoRadius,
            boxShadow: `inset 0 1px 5px rgba(0,0,0,0.16), 0 0 0 0.75px ${meta.accentSoft}`,
          }}
          onPointerDown={draggablePhoto && imageDataUrl ? onPhotoPointerDown : undefined}
          onPointerMove={draggablePhoto && imageDataUrl ? onPhotoPointerMove : undefined}
          onPointerUp={draggablePhoto && imageDataUrl ? onPhotoPointerUp : undefined}
          onPointerCancel={draggablePhoto && imageDataUrl ? onPhotoPointerUp : undefined}
        >
          {imageDataUrl ? (
            <img
              src={imageDataUrl}
              alt={isAr ? 'صورتك' : 'Portrait'}
              referrerPolicy="no-referrer"
              draggable={false}
              className="absolute inset-0 w-full h-full object-cover pointer-events-none"
              style={{
                objectPosition: `${50 - photoOffsetX}% ${50 - photoOffsetY}%`,
                transform: `scale(${photoZoom})`,
                transformOrigin: 'center',
              }}
            />
          ) : thumbnailMode ? (
            <div className="w-full h-full flex flex-col items-center justify-end overflow-hidden bg-gradient-to-b from-[#EDE9E0] to-[#DDD6C9]">
              <div className="w-[34%] aspect-square rounded-full bg-[#B9B1A2]/60 mb-[6%]" />
              <div className="w-[72%] h-[34%] rounded-t-full bg-[#B9B1A2]/60" />
            </div>
          ) : (
            <button
              type="button"
              onClick={onEmptyClick}
              className="absolute inset-0 w-full h-full flex flex-col items-center justify-center gap-3 p-5 text-center bg-gradient-to-b from-[#FAF8F4] to-[#EDE8DE] hover:from-white hover:to-[#E6DFD2] transition-colors cursor-pointer"
            >
              <div
                className="w-12 h-12 rounded-full flex items-center justify-center border"
                style={{
                  borderColor: meta.accentSoft,
                  color: '#1A2B24',
                  backgroundColor: 'rgba(255,255,255,0.78)',
                }}
              >
                <ImagePlus className="w-5 h-5" />
              </div>
              <span className="text-sm font-bold text-[#1A2B24]">
                {isAr ? 'اضغط لرفع صورتك' : 'Tap to upload photo'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Bottom Pope Athanasius Family Greeting — Bold Luxury Two-Tier Calligraphy Lockup */}
      <div
        className="absolute inset-x-[14.5%] z-10 flex flex-col items-center justify-center text-center pointer-events-none"
        style={{ bottom: '3.6%', height: '15.2%' }}
      >
        {thumbnailMode ? (
          <div className="flex flex-col items-center gap-1 opacity-55">
            <span
              className="block h-[2px] w-11 rounded-full"
              style={{ backgroundColor: meta.topTextColor }}
            />
            <span
              className="block h-[2px] w-14 rounded-full"
              style={{ backgroundColor: meta.bottomTextColor }}
            />
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-0.5 sm:gap-1 w-full">
            <div className="flex items-center justify-center gap-1.5 sm:gap-2 w-full">
              <span
                aria-hidden="true"
                className="h-px w-3 sm:w-5 shrink-0 rounded-full opacity-60"
                style={{ backgroundColor: meta.accent }}
              />
              <span
                className="font-christmas-el-messiri font-bold leading-tight text-[11.5px] sm:text-[14px] lg:text-[15px] whitespace-nowrap"
                style={{
                  color: meta.topTextColor,
                  letterSpacing: '0.01em',
                }}
              >
                {bottomLine1}
              </span>
              <span
                aria-hidden="true"
                className="h-px w-3 sm:w-5 shrink-0 rounded-full opacity-60"
                style={{ backgroundColor: meta.accent }}
              />
            </div>

            <p
              className="font-christmas-ruqaa font-bold leading-[1.25] text-[22px] sm:text-[28px] lg:text-[31px] whitespace-nowrap"
              style={{
                color: meta.bottomTextColor,
                textShadow: meta.isDark
                  ? '0 2px 12px rgba(0,0,0,0.48)'
                  : '0 1px 0 rgba(255,255,255,0.75)',
              }}
            >
              {bottomLine2}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
