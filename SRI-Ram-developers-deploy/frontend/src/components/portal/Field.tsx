import React, { useId } from 'react';
import { cn } from '@/utils/cn';

export type FieldVariant = 'editable' | 'readonly' | 'auto';

interface FieldProps {
  label: React.ReactNode;
  required?: boolean;
  hint?: React.ReactNode;
  error?: string;
  /** Grid span inside FormSection. */
  span?: 1 | 2 | 3 | 'full';
  className?: string;
  /** Exactly one control: FieldInput / FieldSelect / FieldTextarea (or any element accepting id). */
  children: React.ReactElement;
}

const SPAN: Record<NonNullable<FieldProps['span']>, string> = {
  1: '',
  2: 'md:col-span-2',
  3: 'md:col-span-2 xl:col-span-3',
  full: 'col-span-full',
};

/**
 * Label above control, required `*`, helper text and an inline error under the field.
 * Wires `id`, `aria-invalid` and `aria-describedby` into the child for accessibility.
 */
export const Field: React.FC<FieldProps> = ({ label, required, hint, error, span = 1, className, children }) => {
  const autoId = useId();
  const child = children as React.ReactElement<Record<string, unknown>>;
  const id = (child.props.id as string | undefined) ?? autoId;
  const describedBy = error ? `${id}-err` : hint ? `${id}-hint` : undefined;

  return (
    <div className={cn('min-w-0', SPAN[span], className)}>
      <label
        htmlFor={id}
        className="portal-label mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-600"
      >
        {label}
        {required && (
          <span className="ml-0.5 text-rose-500" aria-hidden>
            *
          </span>
        )}
      </label>
      {React.cloneElement(child, {
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': describedBy,
        'aria-required': required || undefined,
      })}
      {error ? (
        <p id={`${id}-err`} role="alert" className="mt-1 text-[11px] font-semibold text-rose-600">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1 text-[11px] text-slate-500">
          {hint}
        </p>
      ) : null}
    </div>
  );
};

/** editable = white + emerald focus ring | readonly = slate-100 | auto (auto-filled) = brand-50 */
const variantProps = (variant: FieldVariant | undefined, readOnly?: boolean) => {
  const v: FieldVariant = readOnly ? 'readonly' : (variant ?? 'editable');
  return { 'data-variant': v, readOnly: v === 'readonly' ? true : readOnly } as const;
};

type InputProps = React.InputHTMLAttributes<HTMLInputElement> & { variant?: FieldVariant };
export const FieldInput = React.forwardRef<HTMLInputElement, InputProps>(
  ({ variant, className, readOnly, ...rest }, ref) => (
    <input ref={ref} className={cn('portal-field h-9', className)} {...variantProps(variant, readOnly)} {...rest} />
  ),
);
FieldInput.displayName = 'FieldInput';

type SelectProps = React.SelectHTMLAttributes<HTMLSelectElement> & { variant?: FieldVariant };
export const FieldSelect = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ variant, className, disabled, ...rest }, ref) => (
    <select
      ref={ref}
      className={cn('portal-field h-9 cursor-pointer py-0', className)}
      data-variant={disabled ? 'readonly' : (variant ?? 'editable')}
      disabled={disabled}
      {...rest}
    />
  ),
);
FieldSelect.displayName = 'FieldSelect';

type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement> & { variant?: FieldVariant };
export const FieldTextarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ variant, className, readOnly, rows = 3, ...rest }, ref) => (
    <textarea
      ref={ref}
      rows={rows}
      className={cn('portal-field resize-y', className)}
      {...variantProps(variant, readOnly)}
      {...rest}
    />
  ),
);
FieldTextarea.displayName = 'FieldTextarea';
