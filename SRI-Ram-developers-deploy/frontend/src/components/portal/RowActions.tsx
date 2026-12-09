import React from 'react';
import { Check, Edit3, Eye, Trash2 } from 'lucide-react';
import { cn } from '@/utils/cn';
import { usePt } from './i18n';

/**
 * Icon-only row action buttons, 34px square, tooltip + aria-label.
 * Colours come from the `.action-btn-*` tokens in index.css:
 *   View = blue, Edit = dark, Delete = red, Approve = emerald.
 */
export interface ActionButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /** Optional visible text (turns the icon button into a labelled button). */
  label?: string;
  solid?: boolean;
  icon?: React.ReactNode;
}

type ActionVariant = 'view' | 'edit' | 'delete' | 'approve';

/**
 * Class names MUST be written out in full: Tailwind's scanner cannot see
 * `action-btn-${variant}`, so the old dynamic version was purged from the CSS
 * and View / Edit / Delete lost their blue / dark / red colours.
 */
const VARIANT_CLASS: Record<ActionVariant, string> = {
  view: 'action-btn-view',
  edit: 'action-btn-edit',
  delete: 'action-btn-delete',
  approve: 'action-btn-approve',
};

const build = (variant: ActionVariant, DefaultIcon: React.ElementType, key: string, fallback: string) => {
  const Comp: React.FC<ActionButtonProps> = ({ label, solid, icon, className, title, type = 'button', ...rest }) => {
    const { pt } = usePt();
    const text = title ?? pt(key, fallback);
    return (
      <button
        type={type}
        title={text}
        aria-label={text}
        className={cn(
          'action-btn',
          VARIANT_CLASS[variant],
          label ? 'action-btn-label' : 'action-btn-icon',
          solid && 'action-btn-solid',
          'focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50',
          className,
        )}
        {...rest}
      >
        {icon ?? <DefaultIcon className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden />}
        {label && <span>{label}</span>}
      </button>
    );
  };
  Comp.displayName = `${variant[0].toUpperCase()}${variant.slice(1)}Button`;
  return Comp;
};

export const ViewButton = build('view', Eye, 'portal.common.view', 'View');
export const EditButton = build('edit', Edit3, 'portal.common.edit', 'Edit');
export const DeleteButton = build('delete', Trash2, 'portal.common.delete', 'Delete');
export const ApproveButton = build('approve', Check, 'portal.common.approve', 'Approve');

interface RowActionsProps {
  onView?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onApprove?: () => void;
  disableEdit?: boolean;
  disableDelete?: boolean;
  disableApprove?: boolean;
  /** Extra module-specific buttons, rendered after the standard ones. */
  extra?: React.ReactNode;
  className?: string;
}

/** Fixed order everywhere: View, Edit, Delete (+ Approve). Centred in the last column. */
export const RowActions: React.FC<RowActionsProps> = ({
  onView,
  onEdit,
  onDelete,
  onApprove,
  disableEdit,
  disableDelete,
  disableApprove,
  extra,
  className,
}) => (
  <div className={cn('flex items-center justify-center gap-1.5', className)}>
    {onView && <ViewButton onClick={onView} />}
    {onEdit && <EditButton onClick={onEdit} disabled={disableEdit} />}
    {onDelete && <DeleteButton onClick={onDelete} disabled={disableDelete} />}
    {onApprove && <ApproveButton onClick={onApprove} disabled={disableApprove} />}
    {extra}
  </div>
);
