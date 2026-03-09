import type { RideExport, RideSnapshot, ProcessedSecond, Gait, DecisionTreeConfig } from '../types';
import { lowPassFilter, dominantFrequency } from './dsp';

const ACC_SAMPLE_RATE = 100; // Hz – as specified by user
const FFT_WINDOW_SEC = 4;    // seconds used for FFT window
const FFT_WINDOW_SAMPLES = FFT_WINDOW_SEC * ACC_SAMPLE_RATE;
const LP_CUTOFF_HZ = 15;     // low-pass cutoff

/** Convert milliG array to G */
function mgToG(v: number): number {
  return v / 1000;
}

export function processRide(data: RideExport): ProcessedSecond[] {
  const { ride } = data;
  const startMs = new Date(ride.startTime).getTime();

  const accSamples = ride.accSamples;
  if (accSamples.length === 0) return buildFromGPS(ride, startMs);

  // --- Step 1: compute magnitude in G for each sample ---
  const magRaw = accSamples.map(s =>
    Math.sqrt(mgToG(s.x) ** 2 + mgToG(s.y) ** 2 + mgToG(s.z) ** 2)
  );
  const xRaw = accSamples.map(s => mgToG(s.x));
  const yRaw = accSamples.map(s => mgToG(s.y));
  const zRaw = accSamples.map(s => mgToG(s.z));

  // --- Step 2: low-pass filter each channel ---
  const magFilt = lowPassFilter(magRaw, LP_CUTOFF_HZ, ACC_SAMPLE_RATE);
  const xFilt   = lowPassFilter(xRaw,   LP_CUTOFF_HZ, ACC_SAMPLE_RATE);
  const yFilt   = lowPassFilter(yRaw,   LP_CUTOFF_HZ, ACC_SAMPLE_RATE);
  const zFilt   = lowPassFilter(zRaw,   LP_CUTOFF_HZ, ACC_SAMPLE_RATE);

  // Timestamps in ms from ride start
  const accTsMs = accSamples.map(s => new Date(s.timestamp).getTime() - startMs);

  // --- Step 3: determine ride duration in seconds ---
  const endMs = ride.endTime
    ? new Date(ride.endTime).getTime() - startMs
    : accTsMs[accTsMs.length - 1];
  const totalSeconds = Math.ceil(endMs / 1000);

  // --- Step 4: for each second, collect samples and compute stats ---
  const seconds: ProcessedSecond[] = [];

  for (let sec = 0; sec < totalSeconds; sec++) {
    const tStart = sec * 1000;
    const tEnd = tStart + 1000;

    // Find acc samples in this second
    const indices: number[] = [];
    for (let i = 0; i < accTsMs.length; i++) {
      if (accTsMs[i] >= tStart && accTsMs[i] < tEnd) indices.push(i);
    }

    let meanAccG = 0, meanX = 0, meanY = 0, meanZ = 0;
    if (indices.length > 0) {
      meanAccG = indices.reduce((s, i) => s + magFilt[i], 0) / indices.length;
      meanX    = indices.reduce((s, i) => s + xFilt[i], 0) / indices.length;
      meanY    = indices.reduce((s, i) => s + yFilt[i], 0) / indices.length;
      meanZ    = indices.reduce((s, i) => s + zFilt[i], 0) / indices.length;
    }

    // --- FFT: use a window centered (trailing) on this second ---
    const centerIdx = indices.length > 0 ? indices[indices.length - 1] : -1;
    let stepFreq = 0;
    if (centerIdx >= 0) {
      const start = Math.max(0, centerIdx - FFT_WINDOW_SAMPLES + 1);
      const window = magFilt.slice(start, centerIdx + 1);
      stepFreq = dominantFrequency(window, ACC_SAMPLE_RATE, 0.3, 5.0);
    }

    // --- Heart rate: nearest sample within ±2s ---
    let heartRate: number | null = null;
    let minHrDt = Infinity;
    const midTsMs = tStart + 500;
    for (const hr of ride.heartRateSamples) {
      const hrMs = new Date(hr.timestamp).getTime() - startMs;
      const dt = Math.abs(hrMs - midTsMs);
      if (dt < 2000 && dt < minHrDt) {
        minHrDt = dt;
        heartRate = hr.bpm;
      }
    }

    // --- GPS: nearest sample within ±5s ---
    let lat: number | null = null;
    let lon: number | null = null;
    let speed: number | null = null;
    let minGpsDt = Infinity;
    for (const g of ride.gpsSamples) {
      const gMs = new Date(g.timestamp).getTime() - startMs;
      const dt = Math.abs(gMs - midTsMs);
      if (dt < 5000 && dt < minGpsDt) {
        minGpsDt = dt;
        lat = g.latitude;
        lon = g.longitude;
        speed = g.speed;
      }
    }

    seconds.push({
      t: sec,
      timestamp: new Date(startMs + midTsMs),
      meanAccG,
      accX: meanX,
      accY: meanY,
      accZ: meanZ,
      stepFreq,
      heartRate,
      speed,
      gait: 'stand', // will be filled by applyDecisionTree
      lat,
      lon,
    });
  }

  return seconds;
}

function buildFromGPS(ride: RideSnapshot, startMs: number): ProcessedSecond[] {
  if (ride.gpsSamples.length === 0) return [];

  const gpsTsMs = ride.gpsSamples.map(g => new Date(g.timestamp).getTime() - startMs);
  const endMs = ride.endTime
    ? new Date(ride.endTime).getTime() - startMs
    : gpsTsMs[gpsTsMs.length - 1];
  const totalSeconds = Math.ceil(endMs / 1000);

  const seconds: ProcessedSecond[] = [];

  for (let sec = 0; sec < totalSeconds; sec++) {
    const tStart = sec * 1000;
    const midTsMs = tStart + 500;

    // GPS: nearest sample within ±5s
    let lat: number | null = null;
    let lon: number | null = null;
    let speed: number | null = null;
    let minGpsDt = Infinity;
    for (const g of ride.gpsSamples) {
      const gMs = new Date(g.timestamp).getTime() - startMs;
      const dt = Math.abs(gMs - midTsMs);
      if (dt < 5000 && dt < minGpsDt) {
        minGpsDt = dt;
        lat = g.latitude;
        lon = g.longitude;
        speed = g.speed;
      }
    }

    // HR: nearest sample within ±2s
    let heartRate: number | null = null;
    let minHrDt = Infinity;
    for (const hr of ride.heartRateSamples) {
      const hrMs = new Date(hr.timestamp).getTime() - startMs;
      const dt = Math.abs(hrMs - midTsMs);
      if (dt < 2000 && dt < minHrDt) {
        minHrDt = dt;
        heartRate = hr.bpm;
      }
    }

    seconds.push({
      t: sec,
      timestamp: new Date(startMs + midTsMs),
      meanAccG: null,
      accX: null,
      accY: null,
      accZ: null,
      stepFreq: null,
      heartRate,
      speed,
      gait: 'stand',
      lat,
      lon,
    });
  }

  return seconds;
}

export function applyDecisionTree(
  seconds: ProcessedSecond[],
  config: DecisionTreeConfig,
): ProcessedSecond[] {
  return seconds.map(s => {
    const gait = detectGait(s, config);
    return { ...s, gait };
  });
}

function detectGait(s: ProcessedSecond, config: DecisionTreeConfig): Gait {
  const enabledRules = config.rules.filter(r => r.enabled);
  if (enabledRules.length === 0) return 'stand';

  // Vote-based: each rule produces a gait, we pick the highest voted.
  // Ties broken by "higher activity" gait wins.
  const votes: Record<Gait, number> = { stand: 0, walk: 0, trot: 0, gallop: 0 };

  for (const rule of enabledRules) {
    const value = getMetricValue(s, rule.metric);
    if (value === null) continue;
    const g = thresholdToGait(value, rule.thresholds);
    votes[g]++;
  }

  const order: Gait[] = ['gallop', 'trot', 'walk', 'stand'];
  let bestGait: Gait = 'stand';
  let bestVotes = -1;
  for (const g of order) {
    if (votes[g] > bestVotes) {
      bestVotes = votes[g];
      bestGait = g;
    }
  }
  return bestGait;
}

function getMetricValue(s: ProcessedSecond, metric: string): number | null {
  switch (metric) {
    case 'meanAccG': return s.meanAccG;
    case 'accX': return s.accX !== null ? Math.abs(s.accX) : null;
    case 'accY': return s.accY !== null ? Math.abs(s.accY) : null;
    case 'accZ': return s.accZ !== null ? Math.abs(s.accZ) : null;
    case 'stepFreq': return s.stepFreq;
    case 'heartRate': return s.heartRate;
    default: return null;
  }
}

function thresholdToGait(
  value: number,
  { standToWalk, walkToTrot, trotToGallop }: { standToWalk: number; walkToTrot: number; trotToGallop: number },
): Gait {
  if (value < standToWalk) return 'stand';
  if (value < walkToTrot) return 'walk';
  if (value < trotToGallop) return 'trot';
  return 'gallop';
}
