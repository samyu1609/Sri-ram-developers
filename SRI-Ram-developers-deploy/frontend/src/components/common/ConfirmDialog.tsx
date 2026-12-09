import React from 'react';
import { ConfirmModal } from '../portal/ConfirmModal';

interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<unknown>;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'warning' | 'primary';
  isLoading?: boolean;
}

/**
 * Thin wrapper kept for backwards compatibility (UsersPage, InvestmentsPage).
 * Renders the single portal ConfirmModal; new code should use ConfirmModal directly.
 */
export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText,
  cancelText,
  variant = 'danger',
  isLoading = false,
}) => {
  const looksLikeDelete = /delet|remov/i.test(`${title} ${message} ${confirmText ?? ''}`);
  return (
    <ConfirmModal
      isOpen={isOpen}
      type={variant === 'danger' && looksLikeDelete ? 'delete' : variant === 'primary' ? 'info' : 'warning'}
      title={title}
      message={message}
      confirmLabel={confirmText}
      cancelLabel={cancelText}
      confirmVariant={variant === 'danger' ? 'danger' : undefined}
      showCancel
      busy={isLoading}
      onConfirm={onConfirm}
      onClose={onClose}
    />
  );
};
