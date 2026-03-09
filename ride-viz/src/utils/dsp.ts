/**
 * Digital signal processing utilities.
 */

/** Low-pass Butterworth IIR filter (2nd order, bilinear transform) */
export function lowPassFilter(data: number[], cutoffHz: number, sampleRateHz: number): number[] {
  const wc = (2 * Math.PI * cutoffHz) / sampleRateHz;
  const k = Math.tan(wc / 2);
  const k2 = k * k;
  const sqrt2 = Math.SQRT2;
  const norm = 1 / (1 + sqrt2 * k + k2);
  const b0 = k2 * norm;
  const b1 = 2 * b0;
  const b2 = b0;
  const a1 = 2 * (k2 - 1) * norm;
  const a2 = (1 - sqrt2 * k + k2) * norm;

  const out = new Array<number>(data.length).fill(0);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < data.length; i++) {
    const x0 = data[i];
    const y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    out[i] = y0;
    x2 = x1; x1 = x0;
    y2 = y1; y1 = y0;
  }
  return out;
}

/** Cooley-Tukey FFT (in-place, power-of-2 length). Returns [re, im] arrays. */
function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  // Bit-reversal permutation
  let j = 0;
  for (let i = 1; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wRe = Math.cos(ang);
    const wIm = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let curRe = 1, curIm = 0;
      for (let k = 0; k < len / 2; k++) {
        const uRe = re[i + k];
        const uIm = im[i + k];
        const vRe = re[i + k + len / 2] * curRe - im[i + k + len / 2] * curIm;
        const vIm = re[i + k + len / 2] * curIm + im[i + k + len / 2] * curRe;
        re[i + k] = uRe + vRe;
        im[i + k] = uIm + vIm;
        re[i + k + len / 2] = uRe - vRe;
        im[i + k + len / 2] = uIm - vIm;
        const newCurRe = curRe * wRe - curIm * wIm;
        curIm = curRe * wIm + curIm * wRe;
        curRe = newCurRe;
      }
    }
  }
}

/** Next power of 2 >= n */
function nextPow2(n: number): number {
  let p = 1;
  while (p < n) p <<= 1;
  return p;
}

/**
 * Compute dominant frequency (Hz) in a signal window.
 * Searches within [minHz, maxHz] to avoid DC / very high freq artefacts.
 */
export function dominantFrequency(
  samples: number[],
  sampleRateHz: number,
  minHz = 0.3,
  maxHz = 5.0,
): number {
  if (samples.length < 4) return 0;
  const n = nextPow2(samples.length);
  const re = new Float64Array(n);
  const im = new Float64Array(n);

  // Hann window + copy
  for (let i = 0; i < samples.length; i++) {
    const w = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (samples.length - 1)));
    re[i] = samples[i] * w;
  }

  fft(re, im);

  const freqResolution = sampleRateHz / n;
  const minBin = Math.ceil(minHz / freqResolution);
  const maxBin = Math.floor(maxHz / freqResolution);

  let bestBin = minBin;
  let bestMag = -Infinity;
  for (let k = minBin; k <= Math.min(maxBin, n / 2); k++) {
    const mag = re[k] * re[k] + im[k] * im[k];
    if (mag > bestMag) {
      bestMag = mag;
      bestBin = k;
    }
  }

  return bestBin * freqResolution;
}

/** Simple rolling mean over an array */
export function rollingMean(data: number[], windowSize: number): number[] {
  const result: number[] = [];
  let sum = 0;
  for (let i = 0; i < data.length; i++) {
    sum += data[i];
    if (i >= windowSize) sum -= data[i - windowSize];
    const count = Math.min(i + 1, windowSize);
    result.push(sum / count);
  }
  return result;
}
