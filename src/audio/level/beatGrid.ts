import { SECONDS_PER_MINUTE } from '../../config/analysis';
import { BEAT_SEARCH_RADIUS_RATIO } from '../../config/levelGenerator';

/** Upper limit of the search radius ratio: from 0.5 on, one onset could match two beats. */
const MAX_SEARCH_RADIUS_RATIO = 0.49;
import type { AnalysisResult } from '../analysis/types';

/**
 * Finds the onset closest to a time within a search radius.
 *
 * @param onsetTimesSec - Onset times, ascending.
 * @param fromIndex - First onset that can lie inside the window.
 * @param targetSec - Expected beat time.
 * @param radiusSec - Half-width of the search window.
 * @returns The closest onset time, or null if no onset lies inside the window.
 */
function findClosestOnsetSec(
  onsetTimesSec: readonly number[],
  fromIndex: number,
  targetSec: number,
  radiusSec: number,
): number | null {
  let closestSec: number | null = null;
  for (let i = fromIndex; i < onsetTimesSec.length; i++) {
    const onsetSec = onsetTimesSec[i] ?? Infinity;
    if (onsetSec > targetSec + radiusSec) break;
    if (closestSec === null || Math.abs(onsetSec - targetSec) < Math.abs(closestSec - targetSec)) {
      closestSec = onsetSec;
    }
  }
  return closestSec;
}

/**
 * Picks the times that may become obstacles. With a tempo, a simple beat tracker walks
 * through the song one beat period at a time and snaps each expected beat to the closest
 * onset nearby; the next beat is expected one period after that onset, so the grid
 * follows small tempo drifts. Expected beats without an onset stay empty, so breaks
 * stay empty too. Without a tempo, the onsets are used directly.
 *
 * @param analysis - Result of the song analysis.
 * @param searchRadiusRatio - Half-width of the search window as a share of the beat period;
 *   capped below 0.5.
 * @returns Candidate times in seconds, ascending.
 */
export function selectBeatTimes(
  analysis: AnalysisResult,
  searchRadiusRatio: number = BEAT_SEARCH_RADIUS_RATIO,
): number[] {
  const { tempoBpm, onsetTimesSec, durationSec } = analysis;
  const firstOnsetSec = onsetTimesSec[0];
  if (tempoBpm === null || firstOnsetSec === undefined) return [...onsetTimesSec];

  const beatPeriodSec = SECONDS_PER_MINUTE / tempoBpm;
  const searchRadiusSec = beatPeriodSec * Math.min(searchRadiusRatio, MAX_SEARCH_RADIUS_RATIO);
  const beatTimesSec: number[] = [];
  let onsetIndex = 0;
  let expectedSec = firstOnsetSec;

  while (expectedSec < durationSec) {
    // Onsets before the window can never match this or any later beat.
    while ((onsetTimesSec[onsetIndex] ?? Infinity) < expectedSec - searchRadiusSec) onsetIndex++;

    const matchSec = findClosestOnsetSec(onsetTimesSec, onsetIndex, expectedSec, searchRadiusSec);
    if (matchSec === null) {
      expectedSec += beatPeriodSec;
      continue;
    }
    // The heard onset becomes the beat, so obstacles sit on what the player hears.
    beatTimesSec.push(matchSec);
    expectedSec = matchSec + beatPeriodSec;
  }
  return beatTimesSec;
}
