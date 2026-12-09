import React from 'react';
import { UserCheck } from 'lucide-react';
import { Button } from './Button';

interface EmptyCustomerStateProps {
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyCustomerState: React.FC<EmptyCustomerStateProps> = ({
  title = 'No Linked Member Record Found',
  description = 'Your account does not have an enrolled membership application yet. Complete member registration or contact administration to link your profile.',
  actionLabel,
  onAction,
}) => {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-10 sm:p-14 text-center max-w-xl mx-auto my-8">
      <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 text-[#065f46] flex items-center justify-center mx-auto mb-4">
        <UserCheck className="w-6 h-6" />
      </div>
      <h3 className="text-lg font-extrabold text-slate-900 font-display">{title}</h3>
      <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <div className="mt-5">
          <Button variant="primary" size="sm" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
};
