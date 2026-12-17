import {
  LEVEL_INTRO_SEC,
  MAX_SAME_TYPE_IN_ROW,
  MIN_OBSTACLE_GAP_SEC,
  OBSTACLE_TYPE_BY_BAND,
  QUIET_BEAT_STRIDE,
  QUIET_INTENSITY_THRESHOLD,
} from '../../config/levelGenerator';
import { timeToFrameIndex } from '../analysis/frameTiming';
import type { AnalysisResult, BandEnergy } from '../analysis/types';
import { selectBeatTimes } from './beatGrid';
import type { BeatDecision, GeneratedLevel, ObstacleSpawn, ObstacleType } from './types';

const BANDS = Object.keys(OBSTACLE_TYPE_BY_BAND) as (keyof BandEnergy)[];

/**
 * Picks the obstacle type of the loudest band in a frame.
 *
 * @param bandEnergy - Energy per band and frame.
 * @param frame - Frame of the beat.
 * @param excludedType - Type that must not be picked, or null.
 * @returns Type of the loudest band that is not excluded.
 */
function pickType(
  bandEnergy: BandEnergy,
  frame: number,
  excludedType: ObstacleType | null,
): ObstacleType {
  let bestType: ObstacleType | null = null;
  let bestEnergy = -Infinity;
  for (const band of BANDS) {
    const type = OBSTACLE_TYPE_BY_BAND[band];
    if (type === excludedType) continue;
    const energy = bandEnergy[band][frame] ?? 0;
    if (energy > bestEnergy) {
      bestEnergy = energy;
      bestType = type;
    }
  }
  if (bestType === null) throw new Error('No obstacle type left to pick');
  return bestType;
}

/**
 * Turns a song analysis into a level. Rules, in this order: empty intro, fewer
 * obstacles in quiet passages, minimum gap, type from the dominant band with a
 * limit on repeats of the same type.
 *
 * Every beat is recorded with the rule that decided it, for the debug view.
 *
 * @param analysis - Result of the song analysis.
 * @returns Obstacles ascending by time, plus one decision per beat.
 */
export function generateLevel(analysis: AnalysisResult): GeneratedLevel {
  const { timing, intensity, bandEnergy } = analysis;
  const level: ObstacleSpawn[] = [];
  const decisions: BeatDecision[] = [];
  let lastTimeSec = -Infinity;
  let quietBeatCount = 0;
  let sameTypeCount = 0;

  for (const timeSec of selectBeatTimes(analysis)) {
    if (timeSec < LEVEL_INTRO_SEC) {
      decisions.push({ timeSec, outcome: 'intro' });
      continue;
    }

    const frame = timeToFrameIndex(timeSec, timing, intensity.length);
    if ((intensity[frame] ?? 0) < QUIET_INTENSITY_THRESHOLD) {
      quietBeatCount++;
      // Keeps the first of every QUIET_BEAT_STRIDE quiet beats, so quiet passages thin out evenly.
      if ((quietBeatCount - 1) % QUIET_BEAT_STRIDE !== 0) {
        decisions.push({ timeSec, outcome: 'quiet' });
        continue;
      }
    } else {
      quietBeatCount = 0;
    }

    if (timeSec - lastTimeSec < MIN_OBSTACLE_GAP_SEC) {
      decisions.push({ timeSec, outcome: 'gap' });
      continue;
    }

    const previousType = level.at(-1)?.type ?? null;
    const excludedType = sameTypeCount >= MAX_SAME_TYPE_IN_ROW ? previousType : null;
    const preferredType = pickType(bandEnergy, frame, null);
    const type =
      preferredType === excludedType ? pickType(bandEnergy, frame, excludedType) : preferredType;
    sameTypeCount = type === previousType ? sameTypeCount + 1 : 1;

    level.push({ type, timeSec });
    decisions.push({ timeSec, outcome: 'obstacle', type, isTypeForced: type !== preferredType });
    lastTimeSec = timeSec;
  }
  return { level, decisions };
}
