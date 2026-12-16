import { SECONDS_PER_MINUTE } from '../../config/analysis';
import {
  BEAT_ONSET_TOLERANCE_SEC,
  BEAT_PHASE_CANDIDATES,
  MIN_OBSTACLE_GAP_SEC,
} from '../../config/levelGenerator';
import type { AnalysisResult } from '../analysis/types';

/**
 * Distance from a time to the nearest point of a regular grid.
 *
 * @param timeSec - Time to check.
 * @param phaseSec - Time of one grid point.
 * @param spacingSec - Distance between two grid points.
 * @returns Distance in seconds, at most half the spacing.
 */
function distanceToGridSec(timeSec: number, phaseSec: number, spacingSec: number): number {
  const offsetSec = (((timeSec - phaseSec) % spacingSec) + spacingSec) % spacingSec;
  return Math.min(offsetSec, spacingSec - offsetSec);
}

/**
 * Finds the grid offset that puts the most onsets on a grid point.
 *
 * @param onsetTimesSec - Onset times, ascending.
 * @param spacingSec - Distance between two grid points.
 * @returns Offset of the grid in seconds, between 0 and spacingSec.
 */
function findBestPhaseSec(onsetTimesSec: readonly number[], spacingSec: number): number {
  let bestPhaseSec = 0;
  let bestScore = -1;
  for (let candidate = 0; candidate < BEAT_PHASE_CANDIDATES; candidate++) {
    const phaseSec = (candidate / BEAT_PHASE_CANDIDATES) * spacingSec;
    let score = 0;
    for (const onsetSec of onsetTimesSec) {
      if (distanceToGridSec(onsetSec, phaseSec, spacingSec) <= BEAT_ONSET_TOLERANCE_SEC) score++;
    }
    if (score > bestScore) {
      bestScore = score;
      bestPhaseSec = phaseSec;
    }
  }
  return bestPhaseSec;
}

/**
 * Picks the times that may become obstacles. With a tempo, a beat grid is laid over
 * the song and aligned to the onsets; a grid beat only counts if an onset confirms it,
 * so breaks stay empty. Fast tempos use every n-th beat, so the grid never undercuts
 * MIN_OBSTACLE_GAP_SEC. Without a tempo, the onsets are used directly.
 *
 * @param analysis - Result of the song analysis.
 * @returns Candidate times in seconds, ascending.
 */
export function selectBeatTimes(analysis: AnalysisResult): number[] {
  const { tempoBpm, onsetTimesSec, durationSec } = analysis;
  if (tempoBpm === null || onsetTimesSec.length === 0) return [...onsetTimesSec];

  const beatPeriodSec = SECONDS_PER_MINUTE / tempoBpm;
  const beatsPerStep = Math.ceil(MIN_OBSTACLE_GAP_SEC / beatPeriodSec);
  const spacingSec = beatPeriodSec * beatsPerStep;
  const phaseSec = findBestPhaseSec(onsetTimesSec, spacingSec);

  const beatTimesSec: number[] = [];
  let onsetIndex = 0;
  // Index-based, so the grid does not drift from summed floating point errors.
  for (let step = 0; phaseSec + step * spacingSec < durationSec; step++) {
    const gridSec = phaseSec + step * spacingSec;
    while ((onsetTimesSec[onsetIndex] ?? Infinity) < gridSec - BEAT_ONSET_TOLERANCE_SEC) {
      onsetIndex++;
    }
    const onsetSec = onsetTimesSec[onsetIndex];
    // The grid time is kept, not the onset time, so obstacles sit exactly on the beat.
    if (onsetSec !== undefined && onsetSec <= gridSec + BEAT_ONSET_TOLERANCE_SEC) {
      beatTimesSec.push(gridSec);
    }
  }
  return beatTimesSec;
}
