/**
 * Generates a realistic sample ride JSON for testing.
 * Ride: ~4 minutes, mixed gaits, near Zurich Botanical Garden area.
 */

const START = new Date('2026-03-08T13:32:00Z');
const HORSE = {
  id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  name: 'Boby',
  createdAt: '2024-06-15T10:00:00Z',
  heightAtWithers: 152,
  gender: 'gelding',
  birthYear: 2015,
  isIcelandic: false,
};

function ts(offsetMs) {
  return new Date(START.getTime() + offsetMs).toISOString();
}

// Gait phases: [startSec, endSec, gaitType]
const PHASES = [
  [0,   20,  'stand'],
  [20,  50,  'walk'],
  [50,  110, 'trot'],
  [110, 150, 'gallop'],
  [150, 190, 'trot'],
  [190, 220, 'walk'],
  [220, 240, 'stand'],
];

function getPhase(sec) {
  for (const [s, e, g] of PHASES) if (sec >= s && sec < e) return g;
  return 'stand';
}

// Noise helper
function rand(amplitude) {
  return (Math.random() - 0.5) * 2 * amplitude;
}

// ── Accelerometer samples (100 Hz) ──────────────────────────────────────────
// Gait characteristics (milliG amplitude, step freq Hz)
const GAIT_ACC = {
  stand:  { mag: 30,   freq: 0,    baseG: 1000 },
  walk:   { mag: 120,  freq: 0.75, baseG: 1000 },
  trot:   { mag: 300,  freq: 1.5,  baseG: 1000 },
  gallop: { mag: 600,  freq: 2.5,  baseG: 1000 },
};

const TOTAL_SEC = 240;
const SAMPLE_RATE = 100;
const accSamples = [];

for (let i = 0; i < TOTAL_SEC * SAMPLE_RATE; i++) {
  const tSec = i / SAMPLE_RATE;
  const phase = getPhase(tSec);
  const cfg = GAIT_ACC[phase];
  const tMs = Math.round(tSec * 1000);

  // Simulate rhythmic gait on vertical (Z) axis + noise on X/Y
  const phase2 = cfg.freq > 0 ? Math.sin(2 * Math.PI * cfg.freq * tSec) : 0;
  // Also add 2nd harmonic for realism
  const harm2  = cfg.freq > 0 ? Math.sin(4 * Math.PI * cfg.freq * tSec) * 0.3 : 0;

  const z = Math.round(cfg.baseG + cfg.mag * (phase2 + harm2) + rand(40));
  const x = Math.round(cfg.mag * 0.4 * Math.sin(2 * Math.PI * cfg.freq * tSec + 0.8) + rand(30));
  const y = Math.round(cfg.mag * 0.3 * Math.sin(2 * Math.PI * cfg.freq * tSec + 1.6) + rand(25));

  accSamples.push({
    timestamp: ts(tMs),
    polarTimestamp: BigInt(1000000 + i * 10000000).toString(),
    x,
    y,
    z,
  });
}

// ── GPS samples (~1 Hz) ─────────────────────────────────────────────────────
// Simple path: start at Botanical Garden Zürich, wander around
const GPS_START = { lat: 47.3590, lon: 8.5490 };
const gpsSamples = [];
let lat = GPS_START.lat;
let lon = GPS_START.lon;
let heading = 0; // degrees

for (let sec = 0; sec <= TOTAL_SEC; sec += 1) {
  const phase = getPhase(sec);
  const speedMs = { stand: 0, walk: 1.4, trot: 3.5, gallop: 7.0 }[phase];

  // Gently curve the path
  if (sec < 50) heading = 270;
  else if (sec < 110) heading = 200;
  else if (sec < 160) heading = 110;
  else if (sec < 210) heading = 40;
  else heading = 310;

  const headingRad = (heading * Math.PI) / 180;
  const actualSpeed = speedMs + rand(0.3);
  const dx = actualSpeed * Math.sin(headingRad) / 111320; // lon deg per m
  const dy = actualSpeed * Math.cos(headingRad) / 110540; // lat deg per m
  lon += dx;
  lat += dy;

  gpsSamples.push({
    timestamp: ts(sec * 1000),
    latitude: parseFloat(lat.toFixed(7)),
    longitude: parseFloat(lon.toFixed(7)),
    altitude: 410 + rand(3),
    horizontalAccuracy: 3 + Math.random() * 2,
    speed: Math.max(0, actualSpeed),
  });
}

// ── Heart rate samples (~1/s) ────────────────────────────────────────────────
const GAIT_HR = { stand: 36, walk: 48, trot: 72, gallop: 110 };
const heartRateSamples = [];
let currentHR = 36;

for (let sec = 0; sec <= TOTAL_SEC; sec += 1) {
  const phase = getPhase(sec);
  const target = GAIT_HR[phase];
  currentHR += (target - currentHR) * 0.08 + rand(2);
  currentHR = Math.max(28, Math.min(140, Math.round(currentHR)));
  heartRateSamples.push({
    timestamp: ts(sec * 1000),
    bpm: currentHR,
    contactStatus: true,
  });
}

// ── RR samples (one per heartbeat, event-driven) ─────────────────────────────
const rrSamples = [];
let rrTimeMs = 0;
while (rrTimeMs < TOTAL_SEC * 1000) {
  const phase = getPhase(rrTimeMs / 1000);
  const bpm = GAIT_HR[phase] + rand(5);
  const intervalMs = Math.round(60000 / bpm + rand(20));
  rrTimeMs += intervalMs;
  if (rrTimeMs >= TOTAL_SEC * 1000) break;
  rrSamples.push({
    timestamp: ts(rrTimeMs),
    rrsMs: [intervalMs],
  });
}

// ── Assemble ─────────────────────────────────────────────────────────────────
const rideExport = {
  horse: HORSE,
  ride: {
    id: 'f9e8d7c6-b5a4-3210-fedc-ba9876543210',
    startTime: START.toISOString(),
    endTime: ts(TOTAL_SEC * 1000),
    heartRateSamples,
    gpsSamples,
    rrSamples,
    accSamples,
  },
  exportedAt: ts(TOTAL_SEC * 1000 + 5000),
  appVersion: '1.0',
};

import { writeFileSync } from 'fs';
writeFileSync('sample-ride.json', JSON.stringify(rideExport, null, 2));
console.log(`✓ Generated sample-ride.json`);
console.log(`  Acc samples:  ${accSamples.length}`);
console.log(`  GPS samples:  ${gpsSamples.length}`);
console.log(`  HR samples:   ${heartRateSamples.length}`);
console.log(`  RR samples:   ${rrSamples.length}`);
console.log(`  Duration:     ${TOTAL_SEC}s`);
