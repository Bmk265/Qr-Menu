import React from 'react';
import { CheckCircle2, Info, AlertTriangle, XCircle, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

export const ToastStack: React.FC = () => {
  const { toasts, dismissToast } = useAppStore();

  if (toasts.length === 0) return null;

  const toneStyles = {
    success: { box: 'bg-[#0F3D2E] text-white border-[#0F3D2E]', icon: CheckCircle2 },
    info: { box: 'bg-zinc-900 text-white border-zinc-800', icon: Info },
    warning: { box: 'bg-amber-600 text-white border-amber-700', icon: AlertTriangle },
    error: { box: 'bg-red-600 text-white border-red-700', icon: XCircle },
  };

  // Strictly z-40 so toasts always sit underneath z-50 modals/drawers
  return (
    <div
      className="fixed bottom-20 right-4 z-40 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] sm:w-auto pointer-events-none print-hide"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const cfg = toneStyles[t.tone];
        const Icon = cfg.icon;
        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center gap-3 rounded-xl border px-3.5 py-2.5 shadow-lg text-sm font-medium animate-sheet-up ${cfg.box}`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="flex-1 leading-snug">{t.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-white/15 transition shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
