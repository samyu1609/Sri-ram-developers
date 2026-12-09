import React from 'react';
import { Calculator, Coins, MapPin, Users } from 'lucide-react';
import { formatINR, formatNumber } from '../../utils/formatters';
import { calculateReferralCommission } from '../../services/referralCommission';

interface ReferralCommissionPreviewProps {
  referralLevels: number;
  memberName?: string;
}

export const ReferralCommissionPreview: React.FC<ReferralCommissionPreviewProps> = ({
  referralLevels,
  memberName,
}) => {
  const projection = calculateReferralCommission(referralLevels);
  const lastAvailableLevel = Math.min(2, referralLevels);

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Calculator className="w-4 h-4 text-brand-800" />
            Individual Member Projection{memberName ? ` · ${memberName}` : ''}
          </h3>
          <p className="text-xs text-slate-600 mt-1">
            ₹10,000 joining fee · {referralLevels} referral level{referralLevels === 1 ? '' : 's'} available below this member
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-[10px] font-bold text-amber-800 uppercase tracking-wide shrink-0">
          Illustrative Estimate · Full Occupancy
        </span>
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="rounded-xl bg-slate-50 border border-slate-200 border-l-4 border-l-slate-700 p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wide text-slate-600 flex items-center gap-1.5">
            <Coins className="w-3.5 h-3.5 text-slate-700" /> Total Commission
          </div>
          <div className="text-lg font-extrabold text-slate-900 mt-1">
            {formatINR(projection.grossCommission)}
          </div>
        </div>
        <div className="rounded-xl bg-amber-50/70 border border-amber-200 border-l-4 border-l-amber-600 p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wide text-amber-900 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-amber-700" /> Land Allocation (35%)
          </div>
          <div className="text-lg font-extrabold text-amber-900 mt-1">
            {formatINR(projection.landReserve)}
          </div>
        </div>
        <div className="rounded-xl bg-emerald-50/80 border border-emerald-200 border-l-4 border-l-brand-800 p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wide text-emerald-900">
            Member Cash Payout
          </div>
          <div className="text-lg font-extrabold text-brand-800 mt-1">
            {formatINR(projection.cashPayout)}
          </div>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200 border-l-4 border-l-emerald-600 p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wide text-slate-600 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-emerald-700" /> Downline Members
          </div>
          <div className="text-lg font-extrabold text-slate-900 mt-1">
            {formatNumber(projection.totalMembers)}
          </div>
          <div className="text-[10px] font-medium text-slate-600 mt-0.5">
            {formatINR(projection.totalJoiningAmount)} downline volume
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="w-full min-w-[700px] text-left text-xs border-collapse">
          <thead>
            <tr className="bg-gradient-to-r from-brand-50 via-page to-brand-50 border-y-2 border-brand-800/20 text-brand-800 uppercase text-[11px] font-extrabold tracking-wider">
              <th className="py-3 px-4">Referral Level</th>
              <th className="py-3 px-4 text-right">Members</th>
              <th className="py-3 px-4 text-right">Rate / Head</th>
              <th className="py-3 px-4 text-right">Gross Commission</th>
              <th className="py-3 px-4 text-right">Land Reserve (35%)</th>
              <th className="py-3 px-4 text-right">Cash Payout (65%)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {projection.levels.map((row, idx) => (
              <tr
                key={row.level}
                className={idx % 2 === 1 ? 'bg-slate-50/70 hover:bg-brand-50/60' : 'hover:bg-brand-50/60'}
              >
                <td className="py-3 px-4 font-bold text-slate-900">Level {row.level}</td>
                <td className="py-3 px-4 text-right font-semibold text-slate-700">
                  {formatNumber(row.memberCount)}
                </td>
                <td className="py-3 px-4 text-right text-slate-700">
                  {formatINR(row.commissionPerMember)}
                </td>
                <td className="py-3 px-4 text-right font-bold text-slate-900">
                  {formatINR(row.grossCommission)}
                </td>
                <td className="py-3 px-4 text-right font-semibold text-amber-800">
                  {row.landReserve ? formatINR(row.landReserve) : '—'}
                </td>
                <td className="py-3 px-4 text-right font-bold text-emerald-800">
                  {formatINR(row.cashPayout)}
                </td>
              </tr>
            ))}
            <tr className="bg-brand-50 font-extrabold border-t-2 border-brand-800/20">
              <td className="py-3 px-4 text-brand-800">Total</td>
              <td className="py-3 px-4 text-right text-brand-800">
                {formatNumber(projection.totalMembers)}
              </td>
              <td className="py-3 px-4" />
              <td className="py-3 px-4 text-right text-slate-900">
                {formatINR(projection.grossCommission)}
              </td>
              <td className="py-3 px-4 text-right text-amber-900">
                {formatINR(projection.landReserve)}
              </td>
              <td className="py-3 px-4 text-right text-brand-800">
                {formatINR(projection.cashPayout)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <p className="text-[11px] leading-relaxed text-slate-600">
        {referralLevels === 0
          ? `${memberName || 'This member'} has no referral levels remaining in this displayed tree. `
          : `Levels 1–${lastAvailableLevel} accrue ₹750 per joining member in cash. ${
              referralLevels >= 3
                ? `Levels 3–${referralLevels} allocate 35% to residential land reserve and 65% as net member cash entitlement. `
                : ''
            }`}
        The joining member acts as root and is excluded from downline totals. Calculations are illustrative only and are not an operational payout schedule.
      </p>
    </div>
  );
};
