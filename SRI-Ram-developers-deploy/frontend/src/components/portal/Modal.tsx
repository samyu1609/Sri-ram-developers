import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '@/utils/cn';
import { Button, type PortalButtonVariant } from './Button';
import { usePt } from './i18n';

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl' | 'full';

const SIZE_CLASS: Record<ModalSize, string> = {
  sm: 'sm:max-w-md',
  md: 'sm:max-w-xl',
  lg: 'sm:max-w-3xl',
  xl: 'sm:max-w-5xl',
  full: 'sm:max-w-[96vw]',
};

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  size?: ModalSize;
  footer?: React.ReactNode;
  /** While true ESC / backdrop / X cannot close the modal (a save is in flight). */
  busy?: boolean;
  closeOnBackdrop?: boolean;
  bodyClassName?: string;
  children: React.ReactNode;
}

/**
 * THE portal modal. Emerald gradient header (icon + title + close), scrolling
 * body, fixed footer, max height 92vh. Mobile (<sm) = full-width bottom sheet.
 * Use for 1 to 6 field quick edits and previews; big forms get a route-level screen.
 */
export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  size = 'md',
  footer,
  busy = false,
  closeOnBackdrop = true,
  bodyClassName,
  children,
}) => {
  const { pt } = usePt();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panelRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus?.();
    };
  }, [isOpen, busy]);

  if (!isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-4"
      role="presentation"
    >
      <div
        className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm animate-backdrop-in"
        onClick={() => closeOnBackdrop && !busy && onClose()}
        aria-hidden
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        className={cn(
          'relative z-10 flex max-h-[92vh] w-full flex-col overflow-hidden bg-white shadow-2xl outline-none',
          'rounded-t-2xl sm:rounded-2xl border border-line animate-sheet-up sm:animate-scale-in',
          SIZE_CLASS[size],
        )}
      >
        <header className="flex shrink-0 items-center justify-between gap-3 border-b-[3px] border-brand-500 bg-gradient-to-r from-brand-950 via-brand-900 to-brand-700 px-4 py-3.5 text-white sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            {icon && (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-brand-400/40 bg-white/10 text-brand-300">
                {icon}
              </div>
            )}
            <div className="min-w-0">
              <h2 className="break-words font-sans text-[15px] font-bold leading-tight text-white">{title}</h2>
              {subtitle && <p className="mt-0.5 break-words text-[11px] leading-snug text-brand-100/85">{subtitle}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label={pt('portal.common.close', 'Close')}
            title={pt('portal.common.close', 'Close')}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white/80 transition-colors hover:bg-white/15 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/50 disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className={cn('portal-scroll min-w-0 flex-1 overflow-y-auto p-4 text-slate-800 sm:p-5', bodyClassName)}>
          {children}
        </div>

        {footer && (
          <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-line bg-slate-50 px-4 py-3 sm:px-5">
            {footer}
          </footer>
        )}
      </div>
    </div>,
    document.body,
  );
};

interface ModalFooterProps {
  onCancel: () => void;
  onConfirm?: () => void;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: PortalButtonVariant;
  confirmIcon?: React.ReactNode;
  busy?: boolean;
  confirmDisabled?: boolean;
  /** Use type="submit" so the primary button submits the surrounding <form id=...>. */
  formId?: string;
}

/** Standard footer: Cancel (secondary) to the LEFT of the primary action, right aligned. */
export const ModalFooter: React.FC<ModalFooterProps> = ({
  onCancel,
  onConfirm,
  confirmLabel,
  cancelLabel,
  confirmVariant = 'primary',
  confirmIcon,
  busy,
  confirmDisabled,
  formId,
}) => {
  const { pt } = usePt();
  return (
    <>
      <Button variant="secondary" onClick={onCancel} disabled={busy}>
        {cancelLabel ?? pt('portal.common.cancel', 'Cancel')}
      </Button>
      <Button
        variant={confirmVariant}
        type={formId ? 'submit' : 'button'}
        form={formId}
        onClick={formId ? undefined : onConfirm}
        isLoading={busy}
        disabled={confirmDisabled}
        leftIcon={confirmIcon}
      >
        {confirmLabel ?? pt('portal.common.save', 'Save')}
      </Button>
    </>
  );
};
