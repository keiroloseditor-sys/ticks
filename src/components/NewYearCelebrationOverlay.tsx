import React, { useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { Language } from '../types';

interface NewYearCelebrationOverlayProps {
  isOpen: boolean;
  lang: Language;
  onClose: () => void;
}

interface FireworkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  decay: number;
  color: string;
  size: number;
  gravity: number;
}

interface SnowFlake {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
}

const CELEBRATION_PALETTE = [
  '#FACC15',
  '#FFF2C2',
  '#EBD392',
  '#FFFFFF',
  '#D6A84E',
  '#E14B56',
  '#34D399',
];

function fireCelebrationConfetti() {
  const colors = ['#FACC15', '#EBD392', '#FFFFFF', '#B82936', '#0E2C23'];
  confetti({
    particleCount: 55,
    angle: 60,
    spread: 62,
    origin: { x: 0.08, y: 0.72 },
    colors,
    zIndex: 100,
  });
  confetti({
    particleCount: 55,
    angle: 120,
    spread: 62,
    origin: { x: 0.92, y: 0.72 },
    colors,
    zIndex: 100,
  });
}

export const NewYearCelebrationOverlay: React.FC<NewYearCelebrationOverlayProps> = ({
  isOpen,
  lang,
  onClose,
}) => {
  const isAr = lang === 'ar';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let width = 0;
    let height = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const particles: FireworkParticle[] = [];
    const snow: SnowFlake[] = Array.from({ length: 58 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.9 + Math.random() * 2.1,
      vx: (Math.random() - 0.5) * 0.45,
      vy: 0.45 + Math.random() * 0.95,
      alpha: 0.28 + Math.random() * 0.55,
    }));

    const spawnBurst = (count = 1) => {
      for (let b = 0; b < count; b++) {
        const cx = width * (0.14 + Math.random() * 0.72);
        const cy = height * (0.14 + Math.random() * 0.42);
        const primaryColor =
          CELEBRATION_PALETTE[Math.floor(Math.random() * CELEBRATION_PALETTE.length)];
        const sparkCount = 46;

        for (let i = 0; i < sparkCount; i++) {
          const angle = (Math.PI * 2 * i) / sparkCount + (Math.random() - 0.5) * 0.14;
          const speed = 1.6 + Math.random() * 4.4;
          particles.push({
            x: cx,
            y: cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            alpha: 1,
            decay: 0.01 + Math.random() * 0.012,
            color: i % 3 === 0 ? '#FFF7D6' : primaryColor,
            size: 1.4 + Math.random() * 2.1,
            gravity: 0.055,
          });
        }
      }
    };

    if (!prefersReduced) {
      fireCelebrationConfetti();
      spawnBurst(3);
    }

    let lastAutoBurst = performance.now();

    const loop = (now: number) => {
      // Deep velvet midnight evergreen fade for soft glowing firework trails
      ctx.fillStyle = 'rgba(7, 25, 19, 0.26)';
      ctx.fillRect(0, 0, width, height);

      // Gentle falling snow
      for (const f of snow) {
        if (!prefersReduced) {
          f.x += f.vx;
          f.y += f.vy;
          if (f.y > height + 6) {
            f.y = -6;
            f.x = Math.random() * width;
          }
          if (f.x > width + 6) f.x = -6;
          if (f.x < -6) f.x = width + 6;
        }
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 245, 214, ${f.alpha})`;
        ctx.fill();
      }

      if (!prefersReduced && now - lastAutoBurst > 1150) {
        lastAutoBurst = now;
        spawnBurst(Math.random() > 0.55 ? 2 : 1);
      }

      // Update & draw firework sparks
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.vx *= 0.982;
        p.vy = p.vy * 0.982 + p.gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= p.decay;

        if (p.alpha <= 0.02) {
          particles.splice(i, 1);
          continue;
        }

        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      rafId = window.requestAnimationFrame(loop);
    };

    ctx.fillStyle = '#071913';
    ctx.fillRect(0, 0, width, height);
    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ny-celebration-heading"
      onClick={onClose}
      className="fixed inset-0 z-[70] flex flex-col items-center justify-between px-5 pt-14 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-8 sm:pt-16 sm:pb-8 bg-[#071913] overflow-y-auto overflow-x-hidden anim-backdrop-in"
    >
      {/* Full-screen live fireworks & golden snow canvas */}
      <canvas ref={canvasRef} aria-hidden="true" className="fixed inset-0 w-full h-full pointer-events-none" />

      {/* Warm central radial vignette so typography stays crystal legible */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 50% 48%, rgba(7, 25, 19, 0.52) 0%, rgba(7, 25, 19, 0.12) 55%, rgba(0, 0, 0, 0.55) 100%)',
        }}
      />

      {/* Centerpiece Editorial Celebration Lockup */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 max-w-xl w-full text-center px-4 py-6 sm:py-8 my-auto anim-modal-in"
      >
        {/* Minimal gold Bethlehem Star & Pine Sprig Emblem */}
        <div className="flex items-center justify-center gap-4 mb-5">
          <span
            aria-hidden="true"
            className="h-[1px] w-12 sm:w-20"
            style={{ background: 'linear-gradient(90deg, transparent, rgba(235,211,146,0.75))' }}
          />
          <svg
            aria-hidden="true"
            viewBox="0 0 48 48"
            className="w-11 h-11 sm:w-13 sm:h-13 ny-star-glow"
          >
            <path
              d="M24 2 L27.5 18.5 L44 24 L27.5 29.5 L24 46 L20.5 29.5 L4 24 L20.5 18.5 Z"
              fill="#FACC15"
              stroke="#FFF2C2"
              strokeWidth="0.9"
            />
            <circle cx="24" cy="24" r="3" fill="#FFFDF5" />
          </svg>
          <span
            aria-hidden="true"
            className="h-[1px] w-12 sm:w-20"
            style={{ background: 'linear-gradient(270deg, transparent, rgba(235,211,146,0.75))' }}
          />
        </div>

        {/* Eyebrow Sender */}
        <p className="font-christmas-el-messiri text-sm sm:text-base font-bold text-[#EBD392] tracking-wide mb-2">
          {isAr ? 'عيلة البابا أثناسيوس بتقولك' : 'Pope Athanasius Family wishes you'}
        </p>

        {/* Monumental Metallic Gold Year */}
        <h2
          id="ny-celebration-heading"
          className="ny-gold-text font-mono text-[68px] sm:text-[98px] font-black leading-[0.95] tracking-tight drop-shadow-[0_10px_28px_rgba(0,0,0,0.55)] select-none"
        >
          2027
        </h2>

        {/* Hero Arabic Calligraphy Wish */}
        <p className="font-christmas-ruqaa text-[38px] sm:text-[56px] font-bold text-[#FAF6EE] leading-[1.3] mt-1 drop-shadow-[0_6px_18px_rgba(0,0,0,0.55)]">
          {isAr ? 'كل سنة وأنت وسطنا' : 'Happy New Year & Merry Christmas'}
        </p>

        {/* Warm Supporting Copy */}
        <p className="text-sm sm:text-base font-medium text-[#FAF6EE]/85 leading-relaxed max-w-[38ch] mx-auto mt-4">
          {isAr
            ? 'سنة جديدة مليانة سلام وفرح وبركة، وعيد ميلاد مجيد عليك وعلى كل حبايبك.'
            : 'A year filled with peace, joy, and blessings, and a Merry Christmas to you and everyone you love.'}
        </p>
      </div>

      {/* Bottom-pinned Skip control */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        className="relative z-20 mt-4 shrink-0 min-h-[44px] px-9 py-2.5 rounded-full bg-[#0E2C23]/65 hover:bg-[#EBD392] text-[#EBD392] hover:text-[#0E2C23] border border-[#EBD392]/45 text-sm sm:text-base font-bold transition-colors cursor-pointer backdrop-blur-sm"
      >
        {isAr ? 'تخطي' : 'Skip'}
      </button>
    </div>
  );
};
