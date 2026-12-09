import React, { useMemo } from 'react';
import { encodeQr } from '@/utils/qrcode';

interface Props {
  /** Text to encode (e.g. the Leader invitation link). Encoded in the browser only. */
  value: string;
  /** Rendered size in CSS pixels. */
  size?: number;
  label: string;
  className?: string;
}

/** Inline-SVG QR code with a 4-module quiet zone. No network request is made. */
export const QrCode: React.FC<Props> = ({ value, size = 192, label, className }) => {
  const result = useMemo(() => {
    try {
      return { matrix: encodeQr(value), error: false };
    } catch {
      return { matrix: null, error: true };
    }
  }, [value]);

  if (!result.matrix) {
    return <div role="alert" className="text-xs text-rose-700">QR unavailable</div>;
  }
  const n = result.matrix.length;
  const quiet = 4;
  const total = n + quiet * 2;
  let path = '';
  result.matrix.forEach((row, y) => {
    let x = 0;
    while (x < n) {
      if (!row[x]) { x++; continue; }
      let run = 1;
      while (x + run < n && row[x + run]) run++;
      path += `M${x + quiet} ${y + quiet}h${run}v1h-${run}z`;
      x += run;
    }
  });
  return (
    <svg
      role="img"
      aria-label={label}
      width={size}
      height={size}
      viewBox={`0 0 ${total} ${total}`}
      shapeRendering="crispEdges"
      className={className}
    >
      <rect width={total} height={total} fill="#ffffff" />
      <path d={path} fill="#000000" />
    </svg>
  );
};
