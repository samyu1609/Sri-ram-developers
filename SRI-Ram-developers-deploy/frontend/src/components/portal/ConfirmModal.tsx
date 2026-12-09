import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  LogOut,
  RefreshCw,
  Save,
  ThumbsUp,
  Trash2,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/utils/cn';
import { Button, type PortalButtonVariant } from './Button';
import { usePt } from './i18n';

export type ConfirmType =
  | 'delete'
  | 'warning'
  | 'success'
  | 'error'
  | 'info'
  | 'save'
  | 'update'
  | 'approve'
  | 'reject'
  | 'logout';

interface TypeConfig {
  icon: LucideIcon;
  /** icon tile colours */
  tile: string;
  confirmVariant: PortalButtonVariant;
  titleKey: string;
  titleFallback: string;
  confirmKey: string;
  confirmFallback: string;
}

const CONFIG: Record<ConfirmType, TypeConfig> = {
  delete: {
    icon: Trash2,
    tile: 'bg-red-50 text-red-500 border-red-100',
    confirmVariant: 'danger',
    titleKey: 'portal.confirm.delete.title',
    titleFallback: 'Confirm Deletion',
    confirmKey: 'portal.common.delete',
    confirmFallback: 'Delete',
  },
  warning: {
    icon: AlertTriangle,
    tile: 'bg-amber-50 text-amber-500 border-amber-100',
    confirmVariant: 'primary',
    titleKey: 'portal.confirm.warning.title',
    titleFallback: 'Are you sure?',
    confirmKey: 'portal.common.confirm',
    confirmFallback: 'Confirm',
  },
  success: {
    icon: CheckCircle2,
    tile: 'bg-brand-50 text-brand-600 border-brand-100',
    confirmVariant: 'primary',
    titleKey: 'portal.confirm.success.title',
    titleFallback: 'Success',
    confirmKey: 'portal.common.ok',
    confirmFallback: 'OK',
  },
  error: {
    icon: XCircle,
    tile: 'bg-rose-50 text-rose-500 border-rose-100',
    confirmVariant: 'danger',
    titleKey: 'portal.confirm.error.title',
    titleFallback: 'Something went wrong',
    confirmKey: 'portal.common.ok',
    confirmFallback: 'OK',
  },
  info: {
    icon: Info,
    tile: 'bg-blue-50 text-blue-500 border-blue-100',
    confirmVariant: 'primary',
    titleKey: 'portal.confirm.info.title',
    titleFallback: 'Information',
    confirmKey: 'portal.common.ok',
    confirmFallback: 'OK',
  },
  save: {
    icon: Save,
    tile: 'bg-brand-50 text-brand-600 border-brand-100',
    confirmVariant: 'primary',
    titleKey: 'portal.confirm.save.title',
    titleFallback: 'Save Changes',
    confirmKey: 'portal.common.save',
    confirmFallback: 'Save',
  },
  update: {
    icon: RefreshCw,
    tile: 'bg-brand-50 text-brand-600 border-brand-100',
    confirmVariant: 'primary',
    titleKey: 'portal.confirm.update.title',
    titleFallback: 'Update Record',
    confirmKey: 'portal.common.update',
    confirmFallback: 'Update',
  },
  approve: {
    icon: ThumbsUp,
    tile: 'bg-brand-50 text-brand-600 border-brand-100',
    confirmVariant: 'accent',
    titleKey: 'portal.confirm.approve.title',
    titleFallback: 'Approve',
    confirmKey: 'portal.common.approve',
    confirmFallback: 'Approve',
  },
  reject: {
    icon: XCircle,
    tile: 'bg-rose-50 text-rose-500 border-rose-100',
    confirmVariant: 'danger',
    titleKey: 'portal.confirm.reject.title',
    titleFallback: 'Reject',
    confirmKey: 'portal.common.reject',
    confirmFallback: 'Reject',
  },
  logout: {
    icon: LogOut,
    tile: 'bg-slate-100 text-slate-600 border-slate-200',
    confirmVariant: 'primary',
    titleKey: 'portal.confirm.logout.title',
    titleFallback: 'Sign out',
    confirmKey: 'portal.common.logout',
    confirmFallback: 'Sign out',
  },
};

export interface ConfirmModalProps {
  isOpen: boolean;
  type?: ConfirmType;
  title?: React.ReactNode;
  message?: React.ReactNode;
  /** Name of the record, shown in bold under the message (delete confirmations). */
  itemName?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Override the confirm button style (defaults per `type`). */
  confirmVariant?: PortalButtonVariant;
  /** Hide Cancel for pure notices (success / error / info). */
  showCancel?: boolean;
  closeOnBackdrop?: boolean;
  /** Externally controlled busy state (e.g. react-query `isPending`). */
  busy?: boolean;
  /** May return a promise: the confirm button shows a busy state until it settles, then the modal closes. */
  onConfirm: () => void | Promise<unknown>;
  onClose: () => void;
}

/**
 * THE portal confirmation dialog. One component, ten `type`s.
 * Blurred dark backdrop, scale-in animation, ESC / backdrop close (blocked while busy).
 */
export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  type = 'warning',
  title,
  message,
  itemName,
  confirmLabel,
  cancelLabel,
  confirmVariant,
  showCancel,
  closeOnBackdrop = true,
  busy: busyProp = false,
  onConfirm,
  onClose,
}) => {
  const { pt } = usePt();
  const [busyInternal, setBusyInternal] = useState(false);
  const busy = busyProp || busyInternal;
  const cfg = CONFIG[type];
  const Icon = cfg.icon;
  const noticeOnly = type === 'success' || type === 'error' || type === 'info';
  const withCancel = showCancel ?? !noticeOnly;

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) {
      setBusyInternal(false);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        e.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, busy]);

  if (!isOpen) return null;

  const handleConfirm = async () => {
    if (busy) return;
    try {
      const result = onConfirm();
      if (result && typeof (result as Promise<unknown>).then === 'function') {
        setBusyInternal(true);
        await result;
      }
      onClose();
    } catch {
      // Keep the dialog open so the caller can surface the error (toast etc.).
    } finally {
      setBusyInternal(false);
    }
  };

  const heading = title ?? pt(cfg.titleKey, cfg.titleFallback);

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4" role="presentation">
      <div
        className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm animate-backdrop-in"
        onClick={() => closeOnBackdrop && !busy && onClose()}
        aria-hidden
      />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        className="relative z-10 w-full max-w-md rounded-2xl border border-line bg-white p-6 text-center shadow-2xl animate-scale-in"
      >
        <div
          className={cn(
            'mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border',
            cfg.tile,
          )}
        >
          <Icon className="h-7 w-7" strokeWidth={1.8} aria-hidden />
        </div>
        <h3
          id="confirm-modal-title"
          className={cn(
            'font-sans text-base font-extrabold text-slate-950',
            type === 'delete' && 'portal-label uppercase tracking-wide',
          )}
        >
          {heading}
        </h3>
        {message && <div className="mx-auto mt-2 max-w-sm text-[13px] leading-relaxed text-slate-600">{message}</div>}
        {itemName && (
          <p className="mx-auto mt-2 max-w-sm truncate text-[13px] font-bold text-slate-900" title={itemName}>
            {itemName}
          </p>
        )}
        <div className="mt-6 flex items-center justify-center gap-3">
          {withCancel && (
            <Button variant="secondary" onClick={onClose} disabled={busy} className="min-w-[96px]">
              {cancelLabel ?? pt('portal.common.cancel', 'Cancel')}
            </Button>
          )}
          <Button variant={confirmVariant ?? cfg.confirmVariant} onClick={handleConfirm} isLoading={busy} className="min-w-[96px]">
            {confirmLabel ?? pt(cfg.confirmKey, cfg.confirmFallback)}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
};
