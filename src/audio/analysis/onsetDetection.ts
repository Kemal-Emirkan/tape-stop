import {
  ONSET_MIN_GAP_SEC,
  ONSET_PEAK_RADIUS_SEC,
  ONSET_THRESHOLD_FACTOR,
  ONSET_THRESHOLD_OFFSET,
  ONSET_THRESHOLD_RADIUS_SEC,
} from '../../config/analysis';
import { frameToTimeSec } from './frameTiming';
import { movingAverage } from './smoothing';
import type { FrameTiming } from './types';

/**
 * Checks whether no value within `radiusFrames` of `index` is higher than the value at `index`.
 *
 * @param values - Per-frame values.
 * @param index - Frame to check.
 * @param radiusFrames - Neighbours on each side to compare with.
 * @returns Whether the frame is a local maximum.
 */
function isLocalMaximum(values: Float32Array, index: number, radiusFrames: number): boolean {
  const value = values[index] ?? 0;
  const low = Math.max(0, index - radiusFrames);
  const high = Math.min(values.length - 1, index + radiusFrames);
  for (let i = low; i <= high; i++) {
    if ((values[i] ?? 0) > value) return false;
  }
  return true;
}

/**
 * Picks onsets from the spectral flux: frames that are a local peak and clearly above
 * the flux around them. The threshold adapts to the local level, so loud and quiet
 * passages both produce onsets.
 *
 * @param spectralFlux - Flux per frame, normalized to 0–1.
 * @param timing - Frame timing of the analysis.
 * @returns Onset times in seconds, ascending, at least ONSET_MIN_GAP_SEC apart.
 */
export function detectOnsets(spectralFlux: Float32Array, timing: FrameTiming): number[] {
  const thresholdRadiusFrames = Math.round(ONSET_THRESHOLD_RADIUS_SEC / timing.frameHopSec);
  const peakRadiusFrames = Math.max(1, Math.round(ONSET_PEAK_RADIUS_SEC / timing.frameHopSec));
  const localMean = movingAverage(spectralFlux, thresholdRadiusFrames);

  const onsetTimesSec: number[] = [];
  let lastOnsetSec = -Infinity;

  for (let frame = 0; frame < spectralFlux.length; frame++) {
    const threshold = (localMean[frame] ?? 0) * ONSET_THRESHOLD_FACTOR + ONSET_THRESHOLD_OFFSET;
    if ((spectralFlux[frame] ?? 0) <= threshold) continue;
    if (!isLocalMaximum(spectralFlux, frame, peakRadiusFrames)) continue;

    const timeSec = frameToTimeSec(frame, timing);
    if (timeSec - lastOnsetSec < ONSET_MIN_GAP_SEC) continue;

    onsetTimesSec.push(timeSec);
    lastOnsetSec = timeSec;
  }

  return onsetTimesSec;
}
