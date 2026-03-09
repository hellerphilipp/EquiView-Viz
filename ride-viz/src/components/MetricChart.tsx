import {
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceArea,
  CartesianGrid,
} from 'recharts';
import type { ProcessedSecond, MetricKey, Gait } from '../types';

const GAIT_COLOR: Record<Gait, string> = {
  stand: 'rgba(100,116,139,0.25)',
  walk: 'rgba(34,197,94,0.25)',
  trot: 'rgba(234,179,8,0.25)',
  gallop: 'rgba(239,68,68,0.25)',
};

const METRIC_LABELS: Record<MetricKey, string> = {
  meanAccG: 'Mean Acceleration (G)',
  accX: 'Accel X (G)',
  accY: 'Accel Y (G)',
  accZ: 'Accel Z (G)',
  stepFreq: 'Step Frequency (Hz)',
  heartRate: 'Heart Rate (bpm)',
};

interface GaitSpan {
  start: number;
  end: number;
  gait: Gait;
}

function buildGaitSpans(seconds: ProcessedSecond[]): GaitSpan[] {
  if (seconds.length === 0) return [];
  const spans: GaitSpan[] = [];
  let spanStart = seconds[0].t;
  let spanGait = seconds[0].gait;
  for (let i = 1; i < seconds.length; i++) {
    if (seconds[i].gait !== spanGait) {
      spans.push({ start: spanStart, end: seconds[i - 1].t + 1, gait: spanGait });
      spanStart = seconds[i].t;
      spanGait = seconds[i].gait;
    }
  }
  spans.push({ start: spanStart, end: seconds[seconds.length - 1].t + 1, gait: spanGait });
  return spans;
}

const ACC_METRICS = new Set<MetricKey>(['meanAccG', 'accX', 'accY', 'accZ', 'stepFreq']);

interface Props {
  seconds: ProcessedSecond[];
  selectedMetric: MetricKey;
  onMetricChange: (m: MetricKey) => void;
  hasAccData: boolean;
  hasHRData: boolean;
  onHoverTime?: (t: number | null) => void;
}

export default function MetricChart({ seconds, selectedMetric, onMetricChange, hasAccData, hasHRData, onHoverTime }: Props) {
  const availableMetrics = (Object.keys(METRIC_LABELS) as MetricKey[]).filter(k =>
    ACC_METRICS.has(k) ? hasAccData : hasHRData
  );

  if (availableMetrics.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-slate-400 text-sm">
        No sensor data — map view only
      </div>
    );
  }

  const spans = buildGaitSpans(seconds);

  const chartData = seconds.map(s => ({
    t: s.t,
    value: s[selectedMetric as keyof ProcessedSecond] as number | null,
  }));

  const validValues = chartData.map(d => d.value).filter((v): v is number => v !== null && isFinite(v));
  const minVal = validValues.length ? Math.min(...validValues) : 0;
  const maxVal = validValues.length ? Math.max(...validValues) : 1;
  const pad = (maxVal - minVal) * 0.1 || 0.1;

  return (
    <div className="flex flex-col gap-3 h-full">
      <div className="flex items-center gap-3">
        <label className="text-sm text-slate-400 font-medium whitespace-nowrap">Metric:</label>
        <select
          value={selectedMetric}
          onChange={e => onMetricChange(e.target.value as MetricKey)}
          className="bg-slate-700 border border-slate-600 text-white text-sm rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {availableMetrics.map(k => (
            <option key={k} value={k}>{METRIC_LABELS[k]}</option>
          ))}
        </select>
      </div>

      <div className="flex-1 min-h-0">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={chartData}
            margin={{ top: 4, right: 8, bottom: 20, left: 10 }}
            onMouseMove={(state) => {
              if (onHoverTime && state.isTooltipActive && state.activeLabel != null) {
                onHoverTime(Number(state.activeLabel));
              }
            }}
            onMouseLeave={() => onHoverTime?.(null)}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis
              dataKey="t"
              type="number"
              domain={['dataMin', 'dataMax']}
              tickFormatter={(v: number) => `${v}s`}
              stroke="#64748b"
              tick={{ fill: '#94a3b8', fontSize: 11 }}
              label={{ value: 'Time (s)', position: 'insideBottom', offset: -10, fill: '#64748b', fontSize: 12 }}
            />
            <YAxis
              domain={[minVal - pad, maxVal + pad]}
              stroke="#64748b"
              tick={{ fill: '#94a3b8', fontSize: 11 }}
              width={55}
              tickFormatter={(v: number) => v.toFixed(2)}
            />
            <Tooltip
              contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#e2e8f0' }}
              labelFormatter={(v: unknown) => `t = ${v}s`}
              formatter={(v: unknown) => {
                const num = typeof v === 'number' ? v : null;
                return [num?.toFixed(3) ?? 'N/A', METRIC_LABELS[selectedMetric]];
              }}
            />
            {spans.map((span, i) => (
              <ReferenceArea
                key={i}
                x1={span.start}
                x2={span.end}
                fill={GAIT_COLOR[span.gait]}
                strokeOpacity={0}
                ifOverflow="visible"
              />
            ))}
            <Line
              type="monotone"
              dataKey="value"
              stroke="#60a5fa"
              dot={false}
              strokeWidth={1.5}
              connectNulls={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
