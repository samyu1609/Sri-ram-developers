import { AreaChartPoint } from '../components/charts/AreaChart';
import { BarChartPoint } from '../components/charts/BarChart';
import { CommissionRecord, Customer, Investment } from '../types';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const buildMonthlyFinancialSeries = (
  investments: Investment[],
  commissions: CommissionRecord[],
  monthsBack = 6
): AreaChartPoint[] => {
  const now = new Date();
  const buckets: { key: string; label: string; investments: number; commission: number }[] = [];

  for (let i = monthsBack - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    buckets.push({
      key,
      label: MONTH_NAMES[d.getMonth()],
      investments: 0,
      commission: 0,
    });
  }

  const byKey = new Map(buckets.map((b) => [b.key, b]));
  for (const inv of investments) {
    const bucket = byKey.get(inv.date.slice(0, 7));
    if (bucket) bucket.investments += inv.amount;
  }
  for (const com of commissions) {
    const bucket = byKey.get(com.date.slice(0, 7));
    if (bucket) bucket.commission += com.amount;
  }

  return buckets.map((b) => ({
    label: b.label,
    investments: b.investments,
    commission: b.commission,
    earnings: Math.max(0, b.investments - b.commission),
  }));
};

export const buildWeeklyFinancialSeries = (
  investments: Investment[],
  commissions: CommissionRecord[]
): AreaChartPoint[] => {
  const now = new Date();
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const buckets: { key: string; label: string; investments: number; commission: number }[] = [];

  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    buckets.push({
      key: d.toISOString().slice(0, 10),
      label: days[d.getDay()],
      investments: 0,
      commission: 0,
    });
  }

  const byKey = new Map(buckets.map((b) => [b.key, b]));
  for (const inv of investments) {
    const bucket = byKey.get(inv.date.slice(0, 10));
    if (bucket) bucket.investments += inv.amount;
  }
  for (const com of commissions) {
    const bucket = byKey.get(com.date.slice(0, 10));
    if (bucket) bucket.commission += com.amount;
  }

  return buckets.map((b) => ({
    label: b.label,
    investments: b.investments,
    commission: b.commission,
    earnings: Math.max(0, b.investments - b.commission),
  }));
};

export const buildYearlyFinancialSeries = (
  investments: Investment[],
  commissions: CommissionRecord[]
): AreaChartPoint[] => {
  const currentYear = new Date().getFullYear();
  const years = [currentYear - 2, currentYear - 1, currentYear];
  const byYear = new Map<string, { investments: number; commission: number }>(
    years.map((y) => [String(y), { investments: 0, commission: 0 }])
  );

  for (const inv of investments) {
    const y = inv.date.slice(0, 4);
    const bucket = byYear.get(y);
    if (bucket) bucket.investments += inv.amount;
  }
  for (const com of commissions) {
    const y = com.date.slice(0, 4);
    const bucket = byYear.get(y);
    if (bucket) bucket.commission += com.amount;
  }

  return years.map((y) => {
    const entry = byYear.get(String(y))!;
    return {
      label: y === currentYear ? `${y} YTD` : String(y),
      investments: entry.investments,
      commission: entry.commission,
      earnings: Math.max(0, entry.investments - entry.commission),
    };
  });
};

export const buildMemberGrowthSeries = (customers: Customer[], monthsBack = 6): BarChartPoint[] => {
  const now = new Date();
  const buckets: { key: string; label: string; value: number }[] = [];

  for (let i = monthsBack - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    buckets.push({
      key,
      label: MONTH_NAMES[d.getMonth()],
      value: 0,
    });
  }

  const byKey = new Map(buckets.map((b) => [b.key, b]));
  for (const c of customers) {
    const bucket = byKey.get(c.joinedDate.slice(0, 7));
    if (bucket) bucket.value += 1;
  }

  return buckets.map(({ label, value }) => ({ label, value }));
};
