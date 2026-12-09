import React from 'react';
import { AlertCircle, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useErpLang } from '@/utils/erpI18n';
import { getAccessToken } from '../../services/session';

interface ErpSessionNoticeProps {
  errorMessage?: string | null;
}

export const ErpSessionNotice: React.FC<ErpSessionNoticeProps> = ({ errorMessage }) => {
  const { L } = useErpLang();
  const navigate = useNavigate();
  const hasToken = Boolean(getAccessToken());

  if (hasToken && !errorMessage) return null;

  return (
    <div className="rounded-2xl bg-amber-50 border border-amber-300 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-950 shadow-xs">
      <div className="flex items-start gap-2.5">
        <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold block">
            {!hasToken
              ? L(
                  'Offline / Local Preview Session — Backend API Token Not Active',
                  'இணைப்பற்ற முன்னோட்ட அமர்வு — சர்வர் JWT டோக்கன் இல்லை'
                )
              : L('Live Backend Notice', 'சர்வர் அறிவிப்பு')}
          </span>
          <span className="text-amber-900">
            {!hasToken
              ? L(
                  'Start FastAPI and sign in with a database account to view and save live records.',
                  'நேரடி தரவுகளைப் பார்க்க மற்றும் சேமிக்க FastAPI சர்வரை இயக்கி கணக்கில் உள்நுழையவும்.'
                )
              : errorMessage}
          </span>
        </div>
      </div>

      {!hasToken && (
        <button
          type="button"
          onClick={() => navigate('/auth/login')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-900 text-white font-bold text-xs hover:bg-amber-950 transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
        >
          <span>{L('Sign In Again', 'மீண்டும் உள்நுழைக')}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
