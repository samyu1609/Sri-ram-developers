import React, { useState } from 'react';
import { formatINR } from '../../utils/formatters';
import { BRAND } from '@/config/theme';

export interface AreaChartPoint {
  label: string;
  investments: number;
  commission: number;
  earnings: number;
}

interface AreaChartProps {
  data: AreaChartPoint[];
  height?: number;
}

export const AreaChart: React.FC<AreaChartProps> = ({ data, height = 300 }) => {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  if (!data || data.length === 0) return null;

  const width = 800; // virtual viewBox width
  const padLeft = 70;
  const padRight = 30;
  const padTop = 30;
  const padBottom = 40;

  const chartWidth = width - padLeft - padRight;
  const chartHeight = height - padTop - padBottom;

  // Find max value across all series (guard against empty/all-zero datasets)
  const allValues = data.flatMap((d) => [d.investments, d.commission, d.earnings]);
  const rawMax = Math.max(...allValues, 0);
  const maxValue = rawMax > 0 ? rawMax * 1.15 : 100;

  const getX = (index: number) =>
    data.length > 1 ? padLeft + (index / (data.length - 1)) * chartWidth : padLeft + chartWidth / 2;
  const getY = (value: number) => padTop + chartHeight - (value / maxValue) * chartHeight;

  // Build SVG paths for the 3 series
  const buildPath = (key: keyof Omit<AreaChartPoint, 'label'>) => {
    const points = data.map((d, i) => `${getX(i).toFixed(1)},${getY(d[key] as number).toFixed(1)}`);
    return `M ${points.join(' L ')}`;
  };

  const buildArea = (key: keyof Omit<AreaChartPoint, 'label'>) => {
    const line = buildPath(key);
    return `${line} L ${getX(data.length - 1)},${padTop + chartHeight} L ${padLeft},${padTop + chartHeight} Z`;
  };

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((pct) => ({
    val: maxValue * pct,
    y: padTop + chartHeight - pct * chartHeight,
  }));

  const activePoint = hoverIndex !== null ? data[hoverIndex] : null;

  return (
    <div className="relative w-full select-none">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        onMouseLeave={() => setHoverIndex(null)}
      >
        <defs>
          {/* Gradients aligned with Indigo-Orange Executive Theme */}
          <linearGradient id="inv-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={BRAND[500]} stopOpacity="0.28" />
            <stop offset="100%" stopColor={BRAND[500]} stopOpacity="0.0" />
          </linearGradient>
          <linearGradient id="com-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={BRAND[500]} stopOpacity="0.24" />
            <stop offset="100%" stopColor={BRAND[500]} stopOpacity="0.0" />
          </linearGradient>
          <linearGradient id="earn-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={BRAND[600]} stopOpacity="0.25" />
            <stop offset="100%" stopColor={BRAND[600]} stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Grid lines */}
        {yTicks.map((tick, i) => (
          <g key={i}>
            <line
              x1={padLeft}
              y1={tick.y}
              x2={width - padRight}
              y2={tick.y}
              stroke="rgba(0,0,0,0.08)"
              strokeDasharray="4 4"
            />
            <text
              x={padLeft - 12}
              y={tick.y + 4}
              fill="#64748B"
              fontSize="10"
              textAnchor="end"
              fontFamily="Inter, sans-serif"
            >
              {formatINR(tick.val, true)}
            </text>
          </g>
        ))}

        {/* Area Fills */}
        <path d={buildArea('investments')} fill="url(#inv-grad)" />
        <path d={buildArea('commission')} fill="url(#com-grad)" />
        <path d={buildArea('earnings')} fill="url(#earn-grad)" />

        {/* Stroke Lines */}
        <path d={buildPath('investments')} fill="none" stroke={BRAND[500]} strokeWidth="2.5" />
        <path d={buildPath('commission')} fill="none" stroke={BRAND[500]} strokeWidth="2.5" />
        <path d={buildPath('earnings')} fill="none" stroke={BRAND[600]} strokeWidth="2.5" />

        {/* X Axis Labels */}
        {data.map((d, i) => (
          <text
            key={i}
            x={getX(i)}
            y={padTop + chartHeight + 22}
            fill="#94A3B8"
            fontSize="11"
            textAnchor="middle"
            fontFamily="Inter, sans-serif"
          >
            {d.label}
          </text>
        ))}

        {/* Interactive Hover Columns */}
        {data.map((_, i) => {
          const x = getX(i);
          const colWidth = chartWidth / (data.length - 1);
          return (
            <rect
              key={i}
              x={x - colWidth / 2}
              y={padTop}
              width={colWidth}
              height={chartHeight}
              fill="transparent"
              className="cursor-pointer"
              onMouseEnter={() => setHoverIndex(i)}
            />
          );
        })}

        {/* Hover Highlight Marker Line & Dots */}
        {hoverIndex !== null && activePoint && (
          <g>
            <line
              x1={getX(hoverIndex)}
              y1={padTop}
              x2={getX(hoverIndex)}
              y2={padTop + chartHeight}
              stroke={BRAND[500]}
              strokeWidth="1.5"
              strokeDasharray="3 3"
            />
            {/* Investments dot */}
            <circle
              cx={getX(hoverIndex)}
              cy={getY(activePoint.investments)}
              r="5"
              fill={BRAND[500]}
              stroke="#ffffff"
              strokeWidth="2.5"
            />
            {/* Commission dot */}
            <circle
              cx={getX(hoverIndex)}
              cy={getY(activePoint.commission)}
              r="5"
              fill={BRAND[500]}
              stroke="#ffffff"
              strokeWidth="2.5"
            />
            {/* Earnings dot */}
            <circle
              cx={getX(hoverIndex)}
              cy={getY(activePoint.earnings)}
              r="5"
              fill={BRAND[600]}
              stroke="#ffffff"
              strokeWidth="2.5"
            />
          </g>
        )}
      </svg>

      {/* Hover Floating Tooltip */}
      {hoverIndex !== null && activePoint && (
        <div
          className="absolute z-20 pointer-events-none p-3 rounded-xl bg-white/95 border border-slate-200 shadow-xl backdrop-blur-md text-xs space-y-1.5 transition-all text-slate-800"
          style={{
            left: `${Math.min(Math.max(10, (getX(hoverIndex) / width) * 100), 75)}%`,
            top: '15px',
          }}
        >
          <div className="font-bold text-slate-900 border-b border-slate-200 pb-1 flex items-center justify-between gap-4">
            <span>{activePoint.label}</span>
            <span className="text-[10px] text-slate-500">Sri Ram City Performance</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-700">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              Investments:
            </span>
            <span className="font-bold text-emerald-600">{formatINR(activePoint.investments)}</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-700">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              Commission:
            </span>
            <span className="font-bold text-emerald-700">{formatINR(activePoint.commission)}</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-700">
              <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
              Company Earnings:
            </span>
            <span className="font-bold text-emerald-700">{formatINR(activePoint.earnings)}</span>
          </div>
        </div>
      )}
    </div>
  );
};
