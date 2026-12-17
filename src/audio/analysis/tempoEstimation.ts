import {
  DEFAULT_ANALYSIS_SETTINGS,
  SECONDS_PER_MINUTE,
  TEMPO_MAX_REFINEMENT_SHIFT_FRAMES,
  type AnalysisSettings,
} from '../../config/analysis';
import { movingAverage } from './smoothing';

/**
 * Autocorrelation of a mean-free signal at one lag, divided by the number of summed
 * products so long lags are not penalized for having fewer of them.
 *
 * @param values - Mean-free values.
 * @param lagFrames - Shift in frames.
 * @returns How similar the signal is to itself shifted by `lagFrames`.
 */
function autocorrelationAt(values: Float32Array, lagFrames: number): number {
  let sum = 0;
  const count = values.length - lagFrames;
  for (let i = 0; i < count; i++) sum += (values[i] ?? 0) * (values[i + lagFrames] ?? 0);
  return count > 0 ? sum / count : 0;
}

/**
 * Weight for a candidate tempo: 1 at the preferred tempo, falling off on a log scale,
 * so half and double tempo are treated alike.
 *
 * @param bpm - Candidate tempo in BPM.
 * @param settings - Preferred tempo and width of the preference.
 * @returns Weight between 0 and 1.
 */
function tempoPrior(bpm: number, settings: Readonly<AnalysisSettings>): number {
  const octaves = Math.log2(bpm / settings.tempoPriorCenterBpm) / settings.tempoPriorWidthOctaves;
  return Math.exp(-0.5 * octaves * octaves);
}

/**
 * Estimates the tempo from the periodicity of the spectral flux: the beat period is the
 * shift at which the flux best matches itself. The peak is refined between frames with
 * a parabola, because one frame (~12 ms) is about 3 BPM at 120 BPM.
 *
 * Double the beat period often matches about as well as the period itself. A mild
 * preference for tempos near TEMPO_PRIOR_CENTER_BPM (as in Ellis 2007) settles most of
 * these cases, but half or double the felt tempo can still come out for some songs.
 *
 * @param spectralFlux - Flux per frame.
 * @param frameHopSec - Time between two frames in seconds.
 * @param settings - Tempo range, preference and smoothing; the debug view passes tuned ones.
 * @returns Tempo in BPM, or null if the audio is too short or shows no periodicity.
 */
export function estimateTempoBpm(
  spectralFlux: Float32Array,
  frameHopSec: number,
  settings: Readonly<AnalysisSettings> = DEFAULT_ANALYSIS_SETTINGS,
): number | null {
  const minLagFrames = Math.max(
    1,
    Math.floor(SECONDS_PER_MINUTE / (settings.maxTempoBpm * frameHopSec)),
  );
  const maxLagFrames = Math.ceil(SECONDS_PER_MINUTE / (settings.minTempoBpm * frameHopSec));
  // The parabola needs the neighbor after maxLagFrames, and the sum needs some overlap.
  if (spectralFlux.length <= 2 * (maxLagFrames + 1)) return null;

  // Widening the peaks a little lets beats still overlap when the beat period falls
  // between two whole frames.
  const smoothingRadiusFrames = Math.max(
    1,
    Math.round(settings.tempoSmoothingRadiusSec / frameHopSec),
  );
  const smoothed = movingAverage(spectralFlux, smoothingRadiusFrames);
  let mean = 0;
  for (const value of smoothed) mean += value;
  mean /= smoothed.length;
  const centered = smoothed.map((value) => value - mean);

  let bestLagFrames = minLagFrames;
  let bestValue = 0;
  let bestScore = -Infinity;
  for (let lagFrames = minLagFrames; lagFrames <= maxLagFrames; lagFrames++) {
    const value = autocorrelationAt(centered, lagFrames);
    const score = value * tempoPrior(SECONDS_PER_MINUTE / (lagFrames * frameHopSec), settings);
    if (score > bestScore) {
      bestScore = score;
      bestValue = value;
      bestLagFrames = lagFrames;
    }
  }
  if (bestValue <= 0) return null;

  const before = autocorrelationAt(centered, bestLagFrames - 1);
  const after = autocorrelationAt(centered, bestLagFrames + 1);
  const curvature = before - 2 * bestValue + after;
  // The best score need not be a local maximum of the autocorrelation itself (the tempo
  // preference or the edge of the search range can pick it), and then the parabola
  // extrapolates far away, even to negative lags. Limiting the shift prevents that.
  const rawShift = curvature === 0 ? 0 : (before - after) / (2 * curvature);
  const shift = Math.min(
    TEMPO_MAX_REFINEMENT_SHIFT_FRAMES,
    Math.max(-TEMPO_MAX_REFINEMENT_SHIFT_FRAMES, rawShift),
  );
  const refinedBpm = SECONDS_PER_MINUTE / ((bestLagFrames + shift) * frameHopSec);

  // Rounding the lag range to whole frames and the refinement can each step a little
  // past the configured range; the result stays inside it.
  return Math.min(settings.maxTempoBpm, Math.max(settings.minTempoBpm, refinedBpm));
}
