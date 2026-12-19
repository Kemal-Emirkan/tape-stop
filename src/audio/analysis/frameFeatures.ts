import {
  ANALYSIS_FRAME_SIZE_SAMPLES,
  ANALYSIS_HOP_SIZE_SAMPLES,
  ANALYSIS_PROGRESS_STEP_RATIO,
  BASS_BAND_MAX_HZ,
  MID_BAND_MAX_HZ,
  SPECTRUM_LOG_COMPRESSION,
} from '../../config/analysis';
import { Fft } from './Fft';

/** Raw (not yet normalized) values per analysis frame. */
export interface FrameFeatures {
  /** Sum of rising log magnitudes compared to the previous frame; peaks mark onsets. */
  spectralFlux: Float32Array;
  /** Spectral power up to BASS_BAND_MAX_HZ. */
  bassEnergy: Float32Array;
  /** Spectral power between BASS_BAND_MAX_HZ and MID_BAND_MAX_HZ. */
  midEnergy: Float32Array;
  /** Spectral power above MID_BAND_MAX_HZ. */
  highEnergy: Float32Array;
  /** Root mean square of the samples, a simple loudness measure. */
  rms: Float32Array;
}

/**
 * Number of frames for a song: one per hop, so the whole song is covered.
 * Samples past the end are treated as silence.
 *
 * @param sampleCount - Number of mono samples.
 * @returns Number of analysis frames.
 */
export function getFrameCount(sampleCount: number): number {
  return Math.ceil(sampleCount / ANALYSIS_HOP_SIZE_SAMPLES);
}

/**
 * Hann window; tapers each frame to zero at its edges so cutting the signal into frames
 * does not smear energy into other frequencies (spectral leakage).
 *
 * @param size - Window length in samples.
 * @returns The window values.
 */
function createHannWindow(size: number): Float32Array {
  const window = new Float32Array(size);
  for (let i = 0; i < size; i++) window[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size);
  return window;
}

/**
 * Runs a short-time FFT over the song and keeps only the per-frame features.
 * Whole spectra are not stored: for a 3-minute song at 44.1 kHz they would take about 60 MB.
 *
 * @param samples - Mono samples.
 * @param sampleRateHz - Sample rate in Hz.
 * @param onProgress - Optional; receives the share of frames done, about every
 *   ANALYSIS_PROGRESS_STEP_RATIO of the song.
 * @returns Feature arrays with one value per frame.
 */
export function extractFrameFeatures(
  samples: Float32Array,
  sampleRateHz: number,
  onProgress?: (ratio: number) => void,
): FrameFeatures {
  const frameCount = getFrameCount(samples.length);
  const framesPerReport = Math.max(1, Math.ceil(frameCount * ANALYSIS_PROGRESS_STEP_RATIO));
  const binCount = ANALYSIS_FRAME_SIZE_SAMPLES / 2;
  const binWidthHz = sampleRateHz / ANALYSIS_FRAME_SIZE_SAMPLES;
  const bassMaxBin = Math.min(binCount, Math.round(BASS_BAND_MAX_HZ / binWidthHz));
  const midMaxBin = Math.min(binCount, Math.round(MID_BAND_MAX_HZ / binWidthHz));
  // Makes magnitudes independent of the frame size, so the log compression keeps its meaning.
  const magnitudeScale = 2 / ANALYSIS_FRAME_SIZE_SAMPLES;

  const fft = new Fft(ANALYSIS_FRAME_SIZE_SAMPLES);
  const window = createHannWindow(ANALYSIS_FRAME_SIZE_SAMPLES);
  const real = new Float32Array(ANALYSIS_FRAME_SIZE_SAMPLES);
  const imag = new Float32Array(ANALYSIS_FRAME_SIZE_SAMPLES);
  const previousLogMagnitudes = new Float32Array(binCount + 1);

  const features: FrameFeatures = {
    spectralFlux: new Float32Array(frameCount),
    bassEnergy: new Float32Array(frameCount),
    midEnergy: new Float32Array(frameCount),
    highEnergy: new Float32Array(frameCount),
    rms: new Float32Array(frameCount),
  };

  for (let frame = 0; frame < frameCount; frame++) {
    // Hot loop: one modulo per frame, a report only every framesPerReport frames.
    if (onProgress !== undefined && frame % framesPerReport === 0) onProgress(frame / frameCount);
    const start = frame * ANALYSIS_HOP_SIZE_SAMPLES;
    let sumOfSquares = 0;
    for (let i = 0; i < ANALYSIS_FRAME_SIZE_SAMPLES; i++) {
      const sample = samples[start + i] ?? 0;
      sumOfSquares += sample * sample;
      real[i] = sample * (window[i] ?? 0);
      imag[i] = 0;
    }
    features.rms[frame] = Math.sqrt(sumOfSquares / ANALYSIS_FRAME_SIZE_SAMPLES);

    fft.transform(real, imag);

    let flux = 0;
    let bass = 0;
    let mid = 0;
    let high = 0;
    // Bin 0 is skipped: it only holds the DC offset, nothing audible.
    for (let bin = 1; bin <= binCount; bin++) {
      const magnitude = Math.hypot(real[bin] ?? 0, imag[bin] ?? 0) * magnitudeScale;
      const logMagnitude = Math.log1p(SPECTRUM_LOG_COMPRESSION * magnitude);
      // Only rising energy counts: an onset is where a sound starts, not where it fades.
      flux += Math.max(0, logMagnitude - (previousLogMagnitudes[bin] ?? 0));
      previousLogMagnitudes[bin] = logMagnitude;

      const power = magnitude * magnitude;
      if (bin <= bassMaxBin) bass += power;
      else if (bin <= midMaxBin) mid += power;
      else high += power;
    }

    features.spectralFlux[frame] = flux;
    features.bassEnergy[frame] = bass;
    features.midEnergy[frame] = mid;
    features.highEnergy[frame] = high;
  }

  return features;
}
