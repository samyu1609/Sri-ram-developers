import React from 'react';
import { ConfirmModal } from '../portal/ConfirmModal';

export interface ConfirmationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'info' | 'success';
  isLoading?: boolean;
}

/** Thin wrapper kept for backwards compatibility. Use components/portal ConfirmModal in new code. */
export const ConfirmationDialog: React.FC<ConfirmationDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  cancelLabel,
  variant = 'warning',
  isLoading = false,
}) => (
  <ConfirmModal
    isOpen={isOpen}
    type={variant === 'danger' ? 'delete' : variant}
    title={title}
    message={description}
    confirmLabel={confirmLabel}
    cancelLabel={cancelLabel}
    showCancel
    busy={isLoading}
    onConfirm={onConfirm}
    onClose={onClose}
  />
);
