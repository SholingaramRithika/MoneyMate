import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { formatMoney } from '../../utils/format';
import { useChartTheme } from './chartTheme';

export interface DonutSlice {
  name: string;
  value: number;
  color: string;
}

interface DonutChartProps {
  data: DonutSlice[];
  currency: string;
  height?: number;
  centerLabel?: string;
  centerValue?: string;
}

export default function DonutChart({ data, currency, height = 220, centerLabel, centerValue }: DonutChartProps) {
  const t = useChartTheme();
  return (
    <div className="relative" style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius="66%" outerRadius="94%" paddingAngle={2} stroke="none" isAnimationActive>
            {data.map((d) => (
              <Cell key={d.name} fill={d.color} />
            ))}
          </Pie>
          <Tooltip
            formatter={(value) => formatMoney(Number(value), currency)}
            contentStyle={{ background: t.tooltipBg, border: `1px solid ${t.tooltipBorder}`, borderRadius: 12, fontSize: 13, color: t.fg }}
          />
        </PieChart>
      </ResponsiveContainer>
      {(centerLabel || centerValue) && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          {centerLabel && <span className="text-xs text-fg-muted">{centerLabel}</span>}
          {centerValue && <span className="text-lg font-semibold text-fg tabular-nums">{centerValue}</span>}
        </div>
      )}
    </div>
  );
}
