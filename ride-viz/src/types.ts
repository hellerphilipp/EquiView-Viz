export type Gait = 'stand' | 'walk' | 'trot' | 'gallop';

export interface HeartRateSample {
  timestamp: string;
  bpm: number;
  contactStatus: boolean;
}

export interface GPSSample {
  timestamp: string;
  latitude: number;
  longitude: number;
  altitude: number;
  horizontalAccuracy: number;
  speed: number;
}

export interface RRSample {
  timestamp: string;
  rrsMs: number[];
}

export interface AccSample {
  timestamp: string;
  polarTimestamp: number;
  x: number;
  y: number;
  z: number;
}

export interface HorseSnapshot {
  id: string;
  name: string;
  createdAt: string;
  heightAtWithers: number | null;
  gender: 'mare' | 'gelding' | null;
  birthYear: number | null;
  isIcelandic: boolean;
}

export interface RideSnapshot {
  id: string;
  startTime: string;
  endTime: string | null;
  heartRateSamples: HeartRateSample[];
  gpsSamples: GPSSample[];
  rrSamples: RRSample[];
  accSamples: AccSample[];
}

export interface RideExport {
  horse: HorseSnapshot;
  ride: RideSnapshot;
  exportedAt: string;
  appVersion: string;
}

/** One second of processed data */
export interface ProcessedSecond {
  t: number;                // seconds from ride start
  timestamp: Date;
  meanAccG: number | null;  // mean magnitude in G (null if no acc data)
  accX: number | null;      // mean X in G (null if no acc data)
  accY: number | null;      // mean Y in G (null if no acc data)
  accZ: number | null;      // mean Z in G (null if no acc data)
  stepFreq: number | null;  // dominant frequency in Hz (null if no acc data)
  heartRate: number | null;
  speed: number | null;     // m/s from GPS
  gait: Gait;
  lat: number | null;
  lon: number | null;
}

export type MetricKey = 'meanAccG' | 'accX' | 'accY' | 'accZ' | 'stepFreq' | 'heartRate';

export interface ThresholdSet {
  standToWalk: number;
  walkToTrot: number;
  trotToGallop: number;
}

export interface DecisionRule {
  enabled: boolean;
  metric: MetricKey;
  thresholds: ThresholdSet;
}

export interface DecisionTreeConfig {
  rules: DecisionRule[];
}
