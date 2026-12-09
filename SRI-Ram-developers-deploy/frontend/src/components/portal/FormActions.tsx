import React, { useEffect, useRef } from 'react';
import { FileText, Plus, Printer, Save } from 'lucide-react';
import { cn } from '@/utils/cn';
import { usePt } from './i18n';

type Handler = () => void | Promise<unknown>;

interface FormActionsProps {
  onSave?: Handler;
  onDraftPrint?: Handler;
  onSavePrint?: Handler;
  onSaveNew?: Handler;
  /** Disables all four buttons and shows "Saving..." on Save. */
  busy?: boolean;
  disabled?: boolean;
  /** Ctrl+S, Ctrl+Enter, Ctrl+Shift+Enter. On by default. */
  shortcuts?: boolean;
  className?: string;
}

const btn =
  'inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 text-xs font-bold text-white shadow-sm transition-all ' +
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60 disabled:cursor-not-allowed disabled:opacity-60 active:scale-[0.98]';

/**
 * The SAME four buttons on every form, in this order and never changing:
 *   Save | Draft & Print | Save & Print | Save & New
 *
 * Shortcuts:  Ctrl+S = Save,  Ctrl+Enter = Save & Print,  Ctrl+Shift+Enter = Draft & Print.
 * A page without a print handler falls back to a plain save so a button is never dead.
 */
export const FormActions: React.FC<FormActionsProps> = ({
  onSave,
  onDraftPrint,
  onSavePrint,
  onSaveNew,
  busy = false,
  disabled = false,
  shortcuts = true,
  className,
}) => {
  const { pt } = usePt();
  const save = onSave;
  const savePrint = onSavePrint ?? onSave;
  const draftPrint = onDraftPrint ?? onSavePrint ?? onSave;
  const saveNew = onSaveNew ?? onSave;
  const off = busy || disabled;

  // Keep latest handlers in a ref so the key listener is attached once.
  const latest = useRef({ save, savePrint, draftPrint, off });
  latest.current = { save, savePrint, draftPrint, off };

  useEffect(() => {
    if (!shortcuts) return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || latest.current.off) return;
      let fn: Handler | undefined;
      if (e.key === 'Enter') fn = e.shiftKey ? latest.current.draftPrint : latest.current.savePrint;
      else if (e.key.toLowerCase() === 's' && !e.shiftKey) fn = latest.current.save;
      if (fn) {
        e.preventDefault();
        void fn();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shortcuts]);

  return (
    <div className={cn('grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center', className)}>
      <button
        type="button"
        disabled={off}
        onClick={() => void save?.()}
        title={`${pt('portal.common.save', 'Save')} (Ctrl+S)`}
        className={cn(btn, 'border border-white/30 bg-white/20 hover:bg-white/30')}
      >
        <Save className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden />
        <span>{busy ? pt('portal.common.saving', 'Saving...') : pt('portal.common.save', 'Save')}</span>
      </button>
      <button
        type="button"
        disabled={off}
        onClick={() => void draftPrint?.()}
        title={`${pt('portal.common.draftPrint', 'Draft & Print')} (Ctrl+Shift+Enter)`}
        className={cn(btn, 'bg-amber-500 hover:bg-amber-600')}
      >
        <FileText className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden />
        <span>{pt('portal.common.draftPrint', 'Draft & Print')}</span>
      </button>
      <button
        type="button"
        disabled={off}
        onClick={() => void savePrint?.()}
        title={`${pt('portal.common.savePrint', 'Save & Print')} (Ctrl+Enter)`}
        className={cn(btn, 'bg-brand-500 hover:bg-brand-600')}
      >
        <Printer className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden />
        <span>{pt('portal.common.savePrint', 'Save & Print')}</span>
      </button>
      <button
        type="button"
        disabled={off}
        onClick={() => void saveNew?.()}
        title={pt('portal.common.saveNew', 'Save & New')}
        className={cn(btn, 'bg-amber-600 hover:bg-amber-700')}
      >
        <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden />
        <span>{pt('portal.common.saveNew', 'Save & New')}</span>
      </button>
    </div>
  );
};
