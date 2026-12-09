import React, { useState } from 'react';
import { formatINR, formatNumber } from '../../utils/formatters';

export interface ReferralLevelDistributionItem {
  label: string;
  count: number;
  percentage: number;
  amount: number;
  color: string;
}

interface DonutChartProps {
  data: ReferralLevelDistributionItem[];
  size?: number;
}

export const DonutChart: React.FC<DonutChartProps> = ({ data, size = 220 }) => {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const totalMembers = data.reduce((sum, item) => sum + item.count, 0);
  const totalCommission = data.reduce((sum, item) => sum + item.amount, 0);

  const center = size / 2;
  const radius = size * 0.42;
  const strokeWidth = size * 0.16;
  let cumulativeAngle = -90;

  const segments = data.map((item, index) => {
    const angle = totalMembers > 0 ? (item.count / totalMembers) * 360 : 0;
    const startAngle = cumulativeAngle;
    const endAngle = cumulativeAngle + angle;
    cumulativeAngle += angle;

    const startRad = (startAngle * Math.PI) / 180;
    const endRad = (endAngle * Math.PI) / 180;
    const x1 = center + radius * Math.cos(startRad);
    const y1 = center + radius * Math.sin(startRad);
    const x2 = center + radius * Math.cos(endRad);
    const y2 = center + radius * Math.sin(endRad);
    const largeArcFlag = angle > 180 ? 1 : 0;

    return {
      ...item,
      pathD: `M ${x1} ${y1} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2}`,
      index,
    };
  });

  const activeItem = activeIndex !== null ? data[activeIndex] : null;

  return (
    <div className="flex flex-col lg:flex-row items-center gap-8 w-full">
      <div className="relative shrink-0 flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="overflow-visible">
          {segments.map((segment) => {
            const isActive = activeIndex === segment.index;
            return (
              <path
                key={segment.label}
                d={segment.pathD}
                fill="none"
                stroke={segment.color}
                strokeWidth={isActive ? strokeWidth + 6 : strokeWidth}
                className="cursor-pointer transition-all duration-200"
                style={{
                  filter: isActive ? `drop-shadow(0 0 10px ${segment.color})` : 'none',
                  opacity: activeIndex === null || isActive ? 1 : 0.4,
                }}
                onMouseEnter={() => setActiveIndex(segment.index)}
                onMouseLeave={() => setActiveIndex(null)}
              />
            );
          })}
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none p-4">
          {activeItem ? (
            <>
              <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider">{activeItem.label}</span>
              <span className="text-xl font-extrabold text-slate-900 font-display mt-0.5">{activeItem.percentage}%</span>
              <span className="text-[10px] text-emerald-700 font-semibold font-medium">{formatNumber(activeItem.count)} members</span>
            </>
          ) : (
            <>
              <span className="text-[10px] uppercase tracking-widest text-slate-600 font-semibold">Downline Members</span>
              <span className="text-2xl font-black text-slate-900 font-display mt-0.5">{formatNumber(totalMembers)}</span>
              <span className="text-[10px] text-emerald-700 font-semibold font-medium">7 referral levels</span>
            </>
          )}
        </div>
      </div>

      <div className="flex-1 w-full space-y-2.5">
        {data.map((item, index) => {
          const isSelected = activeIndex === index;
          return (
            <div
              key={item.label}
              onMouseEnter={() => setActiveIndex(index)}
              onMouseLeave={() => setActiveIndex(null)}
              className={`flex items-center justify-between p-2.5 px-3.5 rounded-xl border transition-all cursor-pointer ${
                isSelected ? 'bg-white/10 border-emerald-500/50 shadow-gold-sm' : 'bg-white border-emerald-100 hover:border-emerald-100'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="w-3 h-3 rounded-full shrink-0 shadow-sm" style={{ backgroundColor: item.color }} />
                <div>
                  <div className="text-xs font-bold text-slate-900 flex items-center gap-2">
                    <span>{item.label}</span>
                    <span className="text-[10px] font-normal text-slate-600">({item.percentage}%)</span>
                  </div>
                  <div className="text-[11px] text-slate-600">{formatNumber(item.count)} members</div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs font-bold text-emerald-700 font-semibold">{formatINR(item.amount, true)}</div>
                <div className="text-[10px] text-slate-500">Commission total</div>
              </div>
            </div>
          );
        })}
        <div className="flex items-center justify-between border-t border-emerald-100 pt-3 px-3 text-xs">
          <span className="font-semibold text-slate-700">Full-tree commission</span>
          <span className="font-bold text-slate-900">{formatINR(totalCommission)}</span>
        </div>
      </div>
    </div>
  );
};
