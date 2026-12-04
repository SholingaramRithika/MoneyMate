import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useId } from 'react';
import { formatMoney } from '../../utils/format';
import { useChartTheme } from './chartTheme';

interface TrendAreaChartProps {
  data: { label: string; value: number }[];
  currency: string;
  color?: string;
  height?: number;
  seriesName?: string;
}

export default function TrendAreaChart({ data, currency, color, height = 260, seriesName = 'Spent' }: TrendAreaChartProps) {
  const t = useChartTheme();
  const stroke = color ?? t.primary;
  const gradientId = `trend-${useId().replace(/:/g, '')}`;
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={stroke} stopOpacity={0.32} />
              <stop offset="100%" stopColor={stroke} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 6" stroke={t.grid} vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: t.tick, fontSize: 12 }} dy={6} minTickGap={18} />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={56}
            tick={{ fill: t.tick, fontSize: 12 }}
            tickFormatter={(v: number) => formatMoney(v, currency, { compact: true })}
          />
          <Tooltip
            cursor={{ stroke: t.grid, strokeWidth: 1 }}
            formatter={(value) => [formatMoney(Number(value), currency), seriesName]}
            contentStyle={{ background: t.tooltipBg, border: `1px solid ${t.tooltipBorder}`, borderRadius: 12, fontSize: 13, color: t.fg }}
            labelStyle={{ color: t.tick, marginBottom: 4 }}
          />
          <Area type="monotone" dataKey="value" stroke={stroke} strokeWidth={2.25} fill={`url(#${gradientId})`} dot={false} activeDot={{ r: 4 }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
