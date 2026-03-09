import type { DecisionTreeConfig, DecisionRule, MetricKey } from '../types';

const METRIC_LABELS: Record<MetricKey, string> = {
  meanAccG: 'Mean Acc (G)',
  accX: 'Accel X (G)',
  accY: 'Accel Y (G)',
  accZ: 'Accel Z (G)',
  stepFreq: 'Step Freq (Hz)',
  heartRate: 'Heart Rate (bpm)',
};

const DEFAULT_THRESHOLDS: Record<MetricKey, [number, number, number]> = {
  meanAccG:  [1.02, 1.08, 1.20],
  accX:      [0.05, 0.15, 0.35],
  accY:      [0.05, 0.15, 0.35],
  accZ:      [0.05, 0.15, 0.35],
  stepFreq:  [0.3,  1.0,  1.8],
  heartRate: [40,   60,   90],
};

const ACC_METRICS = new Set<MetricKey>(['meanAccG', 'accX', 'accY', 'accZ', 'stepFreq']);

interface Props {
  config: DecisionTreeConfig;
  onChange: (config: DecisionTreeConfig) => void;
  hasAccData: boolean;
  hasHRData: boolean;
}

function ThresholdInput({
  value,
  onChange,
  step,
}: {
  value: number;
  onChange: (v: number) => void;
  step: number;
}) {
  return (
    <input
      type="number"
      value={value}
      step={step}
      onChange={e => onChange(parseFloat(e.target.value) || 0)}
      className="w-20 bg-slate-700 border border-slate-600 text-white text-xs rounded px-2 py-1 text-right focus:outline-none focus:ring-1 focus:ring-blue-500"
    />
  );
}

function RuleRow({ rule, onChange, dataAvailable }: { rule: DecisionRule; onChange: (r: DecisionRule) => void; dataAvailable: boolean }) {
  const step = rule.metric === 'heartRate' ? 1 : 0.01;
  const disabled = !dataAvailable;
  const effectiveEnabled = disabled ? false : rule.enabled;
  return (
    <tr className={`border-b border-slate-700/50 ${disabled ? 'opacity-40' : 'hover:bg-slate-700/20'}`}>
      <td className="py-2 px-2">
        <input
          type="checkbox"
          checked={effectiveEnabled}
          disabled={disabled}
          onChange={e => onChange({ ...rule, enabled: e.target.checked })}
          className="accent-blue-500 w-4 h-4 disabled:cursor-not-allowed"
        />
      </td>
      <td className={`py-2 px-2 text-sm font-medium ${effectiveEnabled ? 'text-white' : 'text-slate-500'}`}>
        {METRIC_LABELS[rule.metric]}
        {disabled && <span className="ml-1 text-xs text-slate-600">(no data)</span>}
      </td>
      <td className="py-2 px-2">
        <ThresholdInput
          value={rule.thresholds.standToWalk}
          step={step}
          onChange={v => onChange({ ...rule, thresholds: { ...rule.thresholds, standToWalk: v } })}
        />
      </td>
      <td className="py-2 px-2">
        <ThresholdInput
          value={rule.thresholds.walkToTrot}
          step={step}
          onChange={v => onChange({ ...rule, thresholds: { ...rule.thresholds, walkToTrot: v } })}
        />
      </td>
      <td className="py-2 px-2">
        <ThresholdInput
          value={rule.thresholds.trotToGallop}
          step={step}
          onChange={v => onChange({ ...rule, thresholds: { ...rule.thresholds, trotToGallop: v } })}
        />
      </td>
    </tr>
  );
}

export function defaultDecisionTreeConfig(): DecisionTreeConfig {
  const metrics: MetricKey[] = ['meanAccG', 'accX', 'accY', 'accZ', 'stepFreq', 'heartRate'];
  return {
    rules: metrics.map(metric => ({
      enabled: metric === 'meanAccG' || metric === 'stepFreq',
      metric,
      thresholds: {
        standToWalk: DEFAULT_THRESHOLDS[metric][0],
        walkToTrot: DEFAULT_THRESHOLDS[metric][1],
        trotToGallop: DEFAULT_THRESHOLDS[metric][2],
      },
    })),
  };
}

export default function DecisionTreeBuilder({ config, onChange, hasAccData, hasHRData }: Props) {
  function updateRule(index: number, rule: DecisionRule) {
    const rules = [...config.rules];
    rules[index] = rule;
    onChange({ ...config, rules });
  }

  function isDataAvailable(metric: MetricKey): boolean {
    return ACC_METRICS.has(metric) ? hasAccData : hasHRData;
  }

  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-white font-semibold text-base">Decision Tree Builder</h3>
      <p className="text-slate-400 text-xs leading-relaxed">
        Enable metrics and set thresholds for gait transitions. Multiple enabled metrics vote; majority wins.
      </p>

      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-slate-600">
              <th className="text-left py-2 px-2 text-slate-400 font-medium w-8">On</th>
              <th className="text-left py-2 px-2 text-slate-400 font-medium">Metric</th>
              <th className="text-center py-2 px-2 text-slate-400 font-medium">
                <span className="text-slate-500">Stand→</span>
                <span className="text-green-400">Walk</span>
              </th>
              <th className="text-center py-2 px-2 text-slate-400 font-medium">
                <span className="text-green-400">Walk→</span>
                <span className="text-yellow-400">Trot</span>
              </th>
              <th className="text-center py-2 px-2 text-slate-400 font-medium">
                <span className="text-yellow-400">Trot→</span>
                <span className="text-red-400">Gallop</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {config.rules.map((rule, i) => (
              <RuleRow key={rule.metric} rule={rule} onChange={r => updateRule(i, r)} dataAvailable={isDataAvailable(rule.metric)} />
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap gap-3 pt-1">
        {(['stand', 'walk', 'trot', 'gallop'] as const).map(g => (
          <div key={g} className="flex items-center gap-1.5 text-xs">
            <div className={`w-3 h-3 rounded-full ${
              g === 'stand' ? 'bg-slate-500' :
              g === 'walk' ? 'bg-green-500' :
              g === 'trot' ? 'bg-yellow-500' : 'bg-red-500'
            }`} />
            <span className="text-slate-400 capitalize">{g}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
