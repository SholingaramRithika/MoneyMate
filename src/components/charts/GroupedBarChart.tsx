import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatMoney } from '../../utils/format';
import { useChartTheme } from './chartTheme';

export interface GroupedDatum {
  label: string;
  [key: string]: string | number;
}

interface Series {
  key: string;
  name: string;
  color: string;
}

interface GroupedBarChartProps {
  data: GroupedDatum[];
  series: Series[];
  currency: string;
  height?: number;
  showLegend?: boolean;
}

export default function GroupedBarChart({ data, series, currency, height = 260, showLegend = true }: GroupedBarChartProps) {
  const t = useChartTheme();
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barGap={4} barCategoryGap="22%">
          <CartesianGrid strokeDasharray="3 6" stroke={t.grid} vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: t.tick, fontSize: 12 }} dy={6} minTickGap={12} />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={56}
            tick={{ fill: t.tick, fontSize: 12 }}
            tickFormatter={(v: number) => formatMoney(v, currency, { compact: true })}
          />
          <Tooltip
            cursor={{ fill: t.cursor }}
            formatter={(value) => formatMoney(Number(value), currency)}
            contentStyle={{ background: t.tooltipBg, border: `1px solid ${t.tooltipBorder}`, borderRadius: 12, fontSize: 13, color: t.fg }}
            labelStyle={{ color: t.tick, marginBottom: 4 }}
            itemStyle={{ padding: 0 }}
          />
          {showLegend && <Legend iconType="circle" wrapperStyle={{ fontSize: 12, color: t.tick, paddingTop: 8 }} />}
          {series.map((s) => (
            <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color} radius={[6, 6, 0, 0]} maxBarSize={28} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
