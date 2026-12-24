import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface PortalModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  maxWidth?: string;
  variant?: 'modal' | 'drawer' | 'sheet';
  hideHeader?: boolean;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const PortalModal: React.FC<PortalModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  maxWidth = 'max-w-lg',
  variant = 'modal',
  hideHeader = false,
  children,
  footer,
}) => {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  if (variant === 'drawer') {
    return createPortal(
      <div
        className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[2px] animate-fade-in"
        role="dialog"
        aria-modal="true"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div
          className={`relative flex h-full w-full ${maxWidth} flex-col bg-white shadow-2xl animate-slide-left`}
          onMouseDown={(e) => e.stopPropagation()}
        >
          {!hideHeader && (
            <div className="flex items-start justify-between gap-4 border-b border-zinc-200 px-5 py-4 shrink-0">
              <div className="min-w-0">
                {title && <h2 className="font-display text-lg font-bold text-zinc-900 truncate">{title}</h2>}
                {subtitle && <p className="text-xs text-zinc-500 mt-0.5 truncate">{subtitle}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close panel"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 active:scale-95 transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          )}
          <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4">{children}</div>
          {footer && (
            <div className="border-t border-zinc-200 bg-white px-5 py-3.5 safe-pb shrink-0">
              {footer}
            </div>
          )}
        </div>
      </div>,
      document.body
    );
  }

  return createPortal(
    <div
      className={`fixed inset-0 z-50 flex ${
        variant === 'sheet' ? 'items-end sm:items-center' : 'items-center'
      } justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:p-4 animate-fade-in`}
      role="dialog"
      aria-modal="true"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`relative flex w-full ${maxWidth} flex-col bg-white shadow-2xl overflow-hidden animate-sheet-up ${
          variant === 'sheet'
            ? 'max-h-[92dvh] rounded-t-3xl sm:rounded-2xl'
            : 'max-h-[90dvh] rounded-2xl mx-3 sm:mx-0'
        }`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {!hideHeader && (
          <div className="flex items-start justify-between gap-4 border-b border-zinc-200 px-5 py-4 shrink-0">
            <div className="min-w-0">
              {title && <h2 className="font-display text-lg font-bold text-zinc-900 truncate">{title}</h2>}
              {subtitle && <p className="text-xs text-zinc-500 mt-0.5 truncate">{subtitle}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 active:scale-95 transition"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        )}
        <div className={`flex-1 overflow-y-auto overscroll-contain ${hideHeader ? '' : 'px-5 py-4'}`}>
          {children}
        </div>
        {footer && (
          <div className="border-t border-zinc-200 bg-white px-4 py-3 safe-pb shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
