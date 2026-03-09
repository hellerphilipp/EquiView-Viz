import { useState, useEffect, useMemo } from 'react';
import { FolderOpen } from 'lucide-react';
import FileImport from './components/FileImport';
import MapView from './components/MapView';
import MetricChart from './components/MetricChart';
import HorseInfo from './components/HorseInfo';
import DecisionTreeBuilder, { defaultDecisionTreeConfig } from './components/DecisionTreeBuilder';
import type { RideExport, MetricKey, DecisionTreeConfig, ProcessedSecond } from './types';
import { processRide, applyDecisionTree } from './utils/processRide';

function formatRideTitle(data: RideExport): string {
  const date = new Date(data.ride.startTime);
  const dateStr = date.toLocaleDateString('en-US', {
    year: 'numeric', month: '2-digit', day: '2-digit',
  });
  const timeStr = date.toLocaleTimeString('en-US', {
    hour: '2-digit', minute: '2-digit', hour12: true,
  });
  return `Ride on ${dateStr} at ${timeStr} with ${data.horse.name}`;
}

function GaitSummary({ seconds }: { seconds: ProcessedSecond[] }) {
  const total = seconds.length || 1;
  const counts = { stand: 0, walk: 0, trot: 0, gallop: 0 } as Record<string, number>;
  for (const s of seconds) counts[s.gait]++;

  return (
    <div className="flex gap-4 text-xs">
      {Object.entries(counts).map(([gait, count]) => (
        <div key={gait} className="flex flex-col items-center gap-1">
          <div className={`w-2 h-2 rounded-full ${
            gait === 'stand' ? 'bg-slate-500' :
            gait === 'walk' ? 'bg-green-500' :
            gait === 'trot' ? 'bg-yellow-500' : 'bg-red-500'
          }`} />
          <span className="text-slate-400 capitalize">{gait}</span>
          <span className="text-white font-medium">{Math.round((count / total) * 100)}%</span>
        </div>
      ))}
    </div>
  );
}

export default function App() {
  const [rideData, setRideData] = useState<RideExport | null>(null);
  const [dtConfig, setDtConfig] = useState<DecisionTreeConfig>(defaultDecisionTreeConfig());
  const [selectedMetric, setSelectedMetric] = useState<MetricKey>('meanAccG');
  const [processing, setProcessing] = useState(false);
  const [rawSeconds, setRawSeconds] = useState<ProcessedSecond[]>([]);
  const [hoveredTime, setHoveredTime] = useState<number | null>(null);

  const hasAccData = rideData ? rideData.ride.accSamples.length > 0 : false;
  const hasHRData = rideData ? rideData.ride.heartRateSamples.length > 0 : false;
  const hasGPS = rideData ? rideData.ride.gpsSamples.length > 0 : false;

  // When a new ride is loaded without acc data, switch away from acc metrics
  useEffect(() => {
    if (!rideData) return;
    if (!hasAccData) {
      const accMetrics: MetricKey[] = ['meanAccG', 'accX', 'accY', 'accZ', 'stepFreq'];
      if (accMetrics.includes(selectedMetric)) {
        setSelectedMetric(hasHRData ? 'heartRate' : 'meanAccG');
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rideData]);

  useEffect(() => {
    if (!rideData) return;
    setProcessing(true);
    // Run in a setTimeout to allow UI to update before heavy computation
    const id = setTimeout(() => {
      const raw = processRide(rideData);
      setRawSeconds(raw);
      setProcessing(false);
    }, 50);
    return () => clearTimeout(id);
  }, [rideData]);

  const seconds = useMemo(() => {
    if (rawSeconds.length === 0) return [];
    return applyDecisionTree(rawSeconds, dtConfig);
  }, [rawSeconds, dtConfig]);

  if (!rideData) {
    return <FileImport onLoad={setRideData} />;
  }

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-slate-900">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-3 bg-slate-800 border-b border-slate-700 shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-xl">🐴</span>
          <h1 className="text-white font-semibold text-lg tracking-tight">
            {formatRideTitle(rideData)}
          </h1>
        </div>
        <div className="flex items-center gap-4">
          {seconds.length > 0 && <GaitSummary seconds={seconds} />}
          <button
            onClick={() => { setRideData(null); setRawSeconds([]); }}
            className="flex items-center gap-2 text-sm text-slate-400 hover:text-white bg-slate-700 hover:bg-slate-600 px-3 py-1.5 rounded-lg transition-colors"
          >
            <FolderOpen className="w-4 h-4" />
            Open
          </button>
        </div>
      </header>

      {processing && (
        <div className="flex items-center justify-center flex-1">
          <div className="text-slate-400 flex items-center gap-3">
            <svg className="animate-spin w-5 h-5" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
            </svg>
            Processing sensor data…
          </div>
        </div>
      )}

      {!processing && (seconds.length > 0 || hasGPS) && (
        <div className="flex flex-1 overflow-hidden gap-0">
          {/* Left column: map + chart */}
          <div className="flex flex-col flex-1 overflow-hidden gap-0 min-w-0">
            {/* Map */}
            <div className="flex-1 min-h-0 p-3 pb-1.5">
              <div className="h-full rounded-xl overflow-hidden border border-slate-700">
                <MapView seconds={seconds} hoveredTime={hoveredTime} />
              </div>
            </div>
            {/* Chart */}
            <div className="h-56 px-3 pt-1.5 pb-3">
              <div className="h-full rounded-xl bg-slate-800 border border-slate-700 p-3">
                <MetricChart
                  seconds={seconds}
                  selectedMetric={selectedMetric}
                  onMetricChange={setSelectedMetric}
                  hasAccData={hasAccData}
                  hasHRData={hasHRData}
                  onHoverTime={setHoveredTime}
                />
              </div>
            </div>
          </div>

          {/* Right column: horse info + decision tree */}
          <div className="w-80 shrink-0 flex flex-col gap-0 overflow-y-auto p-3 border-l border-slate-700">
            {/* Horse info */}
            <div className="bg-slate-800 rounded-xl border border-slate-700 p-4 mb-3">
              <HorseInfo horse={rideData.horse} />
            </div>
            {/* Decision tree */}
            <div className="bg-slate-800 rounded-xl border border-slate-700 p-4">
              <DecisionTreeBuilder
                config={dtConfig}
                onChange={setDtConfig}
                hasAccData={hasAccData}
                hasHRData={hasHRData}
              />
            </div>
          </div>
        </div>
      )}

      {!processing && seconds.length === 0 && !hasGPS && rideData && (
        <div className="flex items-center justify-center flex-1 text-slate-400">
          No GPS or accelerometer data found in this ride export.
        </div>
      )}
    </div>
  );
}
