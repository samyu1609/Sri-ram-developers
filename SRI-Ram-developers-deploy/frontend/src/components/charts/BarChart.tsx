import React, { useState } from 'react';
import { formatNumber } from '../../utils/formatters';
import { BRAND } from '@/config/theme';

export interface BarChartPoint {
  label: string;
  value: number;
}

interface BarChartProps {
  data: BarChartPoint[];
  height?: number;
  barColor?: string;
  title?: string;
  subtitle?: string;
}

export const BarChart: React.FC<BarChartProps> = ({
  data,
  height = 240,
  barColor = BRAND[400],
  title,
  subtitle,
}) => {
  const [hovered, setHovered] = useState<number | null>(null);

  if (!data || data.length === 0) return null;

  const width = 600;
  const padLeft = 45;
  const padRight = 20;
  const padTop = 25;
  const padBottom = 35;

  const chartWidth = width - padLeft - padRight;
  const chartHeight = height - padTop - padBottom;

  const rawMax = Math.max(...data.map((d) => d.value), 0);
  const maxValue = rawMax > 0 ? rawMax * 1.15 : 10;
  const barWidth = Math.min(32, (chartWidth / data.length) * 0.55);

  const content = (
    <div className="relative w-full select-none">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible">
        <defs>
          <linearGradient id="bar-gradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={BRAND[600]} stopOpacity="1" />
            <stop offset="100%" stopColor={BRAND[600]} stopOpacity="0.8" />
          </linearGradient>
          <linearGradient id="bar-hover-gradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={BRAND[500]} stopOpacity="1" />
            <stop offset="100%" stopColor={BRAND[500]} stopOpacity="0.9" />
          </linearGradient>
        </defs>

        {/* Grid lines */}
        {[0, 0.33, 0.66, 1].map((pct, i) => {
          const y = padTop + chartHeight - pct * chartHeight;
          return (
            <g key={i}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="rgba(0,0,0,0.08)"
                strokeDasharray="4 4"
              />
              <text
                x={padLeft - 10}
                y={y + 3}
                fill="#64748B"
                fontSize="10"
                textAnchor="end"
                fontFamily="Inter, sans-serif"
              >
                {formatNumber(Math.round(maxValue * pct))}
              </text>
            </g>
          );
        })}

        {/* Bars */}
        {data.map((d, i) => {
          const x = padLeft + (i + 0.5) * (chartWidth / data.length);
          const barH = (d.value / maxValue) * chartHeight;
          const y = padTop + chartHeight - barH;
          const isHovered = hovered === i;

          return (
            <g
              key={i}
              className="cursor-pointer transition-all duration-200"
              onMouseEnter={() => setHovered(i)}
              onMouseLeave={() => setHovered(null)}
            >
              {/* Bar background hover column */}
              <rect
                x={x - barWidth}
                y={padTop}
                width={barWidth * 2}
                height={chartHeight}
                fill={isHovered ? 'rgba(255,255,255,0.03)' : 'transparent'}
                rx="4"
              />

              {/* Actual bar */}
              <rect
                x={x - barWidth / 2}
                y={y}
                width={barWidth}
                height={barH}
                fill={isHovered ? 'url(#bar-hover-gradient)' : 'url(#bar-gradient)'}
                rx="4"
                className="transition-all duration-200"
                filter={isHovered ? 'drop-shadow(0 0 8px rgba(212,175,55,0.4))' : undefined}
              />

              {/* Value label above bar on hover */}
              {isHovered && (
                <text
                  x={x}
                  y={y - 8}
                  fill={BRAND[50]}
                  fontSize="11"
                  fontWeight="bold"
                  textAnchor="middle"
                  fontFamily="Inter, sans-serif"
                >
                  +{formatNumber(d.value)}
                </text>
              )}

              {/* Month label */}
              <text
                x={x}
                y={padTop + chartHeight + 20}
                fill={isHovered ? BRAND[400] : '#94A3B8'}
                fontSize="11"
                fontWeight={isHovered ? 'bold' : 'normal'}
                textAnchor="middle"
                fontFamily="Inter, sans-serif"
              >
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );

  if (title) {
    return (
      <div className="p-5 rounded-2xl bg-white border border-emerald-100 shadow-xl">
        <div className="mb-4">
          <h3 className="text-sm font-bold text-slate-900 font-display">{title}</h3>
          {subtitle && <p className="text-xs text-slate-600 mt-0.5">{subtitle}</p>}
        </div>
        {content}
      </div>
    );
  }

  return content;
};
