import React, { useEffect } from 'react';
import { CheckCircle2, Info, Sparkles, X } from 'lucide-react';

export interface ToastItem {
  id: number;
  message: string;
  type?: 'success' | 'info' | 'warning';
}

/**
 * Spawns a crisp expanding yellow ripple ring wherever the user clicks
 * on any button, link, or interactive element across the site.
 */
export const ClickRippleLayer: React.FC = () => {
  useEffect(() => {
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const interactive = target.closest('button, a, [role="button"]');
      if (!interactive) return;

      const ring = document.createElement('span');
      ring.className = 'click-ripple-ring';
      ring.style.left = `${e.clientX}px`;
      ring.style.top = `${e.clientY}px`;
      document.body.appendChild(ring);

      ring.addEventListener('animationend', () => {
        ring.remove();
      });
    };

    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    return () => window.removeEventListener('pointerdown', handlePointerDown);
  }, []);

  return null;
};

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
  isAr: boolean;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({
  toasts,
  onDismiss,
  isAr,
}) => {
  if (toasts.length === 0) return null;

  return (
    <div
      className={`fixed bottom-5 ${
        isAr ? 'left-4 sm:left-6' : 'right-4 sm:right-6'
      } z-[100] flex flex-col gap-2.5 max-w-xs sm:max-w-sm w-full pointer-events-none px-2`}
    >
      {toasts.map((toast) => {
        const bgClass =
          toast.type === 'success'
            ? 'bg-[#FACC15] text-[#111113]'
            : toast.type === 'warning'
            ? 'bg-[#111113] text-[#FACC15]'
            : 'bg-white text-[#111113]';

        return (
          <div
            key={toast.id}
            className={`anim-toast-in pointer-events-auto relative overflow-hidden rounded-xl border-2 border-[#111113] shadow-brutal px-4 py-3 flex items-center gap-2.5 font-bold text-xs sm:text-sm ${bgClass}`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : toast.type === 'warning' ? (
              <Info className="w-4 h-4 shrink-0" />
            ) : (
              <Sparkles className="w-4 h-4 text-[#CA8A04] shrink-0" />
            )}

            <span className="flex-1 leading-snug">{toast.message}</span>

            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="opacity-60 hover:opacity-100 cursor-pointer transition-opacity shrink-0"
              aria-label="Close notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>

            <span
              className={`anim-toast-progress absolute bottom-0 inset-x-0 h-1 ${
                toast.type === 'warning' ? 'bg-[#FACC15]' : 'bg-[#111113]/35'
              }`}
            />
          </div>
        );
      })}
    </div>
  );
};
