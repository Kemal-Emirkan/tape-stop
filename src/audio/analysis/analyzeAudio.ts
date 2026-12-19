import { extractFrameFeatures } from './frameFeatures';
import { getFrameTiming } from './frameTiming';
import { detectOnsets } from './onsetDetection';
import { movingAverage, normalizeToMax } from './smoothing';
import { estimateTempoBpm } from './tempoEstimation';
import type { AnalysisInput, AnalysisProgressHandler, AnalysisResult } from './types';

/**
 * Analyzes a whole song: onsets, tempo, band energies and intensity curve.
 * Pure logic without DOM access, so it runs in the worker and in tests alike.
 *
 * @param input - Mono samples, their sample rate and the analysis values to use.
 * @param onProgress - Optional; told which step starts and how far the FFT step is.
 * @returns The analysis result.
 * @throws {Error} If the sample rate is not a positive number.
 */
export function analyzeAudio(
  input: AnalysisInput,
  onProgress?: AnalysisProgressHandler,
): AnalysisResult {
  const { samples, sampleRateHz, settings } = input;
  if (!(sampleRateHz > 0)) throw new Error(`Invalid sample rate: ${sampleRateHz}`);

  const timing = getFrameTiming(sampleRateHz);
  const features = extractFrameFeatures(samples, sampleRateHz, (ratio) =>
    onProgress?.('features', ratio),
  );
  const spectralFlux = normalizeToMax(features.spectralFlux);

  onProgress?.('onsets', 0);
  const onsetTimesSec = detectOnsets(spectralFlux, timing, settings);

  onProgress?.('tempo', 0);
  const tempoBpm = estimateTempoBpm(spectralFlux, timing.frameHopSec, settings);

  onProgress?.('bands', 0);
  const intensityRadiusFrames = Math.round(
    settings.intensitySmoothingRadiusSec / timing.frameHopSec,
  );
  return {
    durationSec: samples.length / sampleRateHz,
    timing,
    onsetTimesSec,
    tempoBpm,
    // Each band is normalized on its own, so "dominant band" means "loud for this band".
    bandEnergy: {
      bass: normalizeToMax(features.bassEnergy),
      mid: normalizeToMax(features.midEnergy),
      high: normalizeToMax(features.highEnergy),
    },
    intensity: normalizeToMax(movingAverage(features.rms, intensityRadiusFrames)),
  };
}
