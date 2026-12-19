import {
  DEFAULT_LEVEL_GENERATOR_SETTINGS,
  OBSTACLE_TYPE_BY_BAND,
  type LevelGeneratorSettings,
} from '../../config/levelGenerator';
import { DEFAULT_PHYSICS, getActionBusySec, type PhysicsSettings } from '../../game/physics';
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
 * Turns a song analysis into a level. Rules, in this order: empty intro, beat density,
 * fewer obstacles in quiet passages, minimum gap, type from the dominant band with a
 * limit on repeats of the same type.
 *
 * Every beat is recorded with the rule that decided it, for the debug view.
 *
 * @param analysis - Result of the song analysis.
 * @param settings - Generator rules; the debug view passes tuned ones.
 * @param physics - Player physics; the duration of each action sets the gap after it.
 * @returns Obstacles ascending by time, plus one decision per beat.
 */
export function generateLevel(
  analysis: AnalysisResult,
  settings: Readonly<LevelGeneratorSettings> = DEFAULT_LEVEL_GENERATOR_SETTINGS,
  physics: Readonly<PhysicsSettings> = DEFAULT_PHYSICS,
): GeneratedLevel {
  const { timing, intensity, bandEnergy } = analysis;
  // The gap after an obstacle depends on how long its action keeps the player busy.
  const actionBusySec = getActionBusySec(physics);
  const level: ObstacleSpawn[] = [];
  const decisions: BeatDecision[] = [];
  let lastTimeSec = -Infinity;
  let beatCount = 0;
  let quietBeatCount = 0;
  let sameTypeCount = 0;

  for (const timeSec of selectBeatTimes(analysis, settings.beatSearchRadiusRatio)) {
    if (timeSec < settings.introSec) {
      decisions.push({ timeSec, outcome: 'intro' });
      continue;
    }

    beatCount++;
    // Keeps the first of every beatStride beats after the intro.
    if ((beatCount - 1) % settings.beatStride !== 0) {
      decisions.push({ timeSec, outcome: 'density' });
      continue;
    }

    const frame = timeToFrameIndex(timeSec, timing, intensity.length);
    if ((intensity[frame] ?? 0) < settings.quietIntensityThreshold) {
      quietBeatCount++;
      // Keeps the first of every quietBeatStride quiet beats, so quiet passages thin out evenly.
      if ((quietBeatCount - 1) % settings.quietBeatStride !== 0) {
        decisions.push({ timeSec, outcome: 'quiet' });
        continue;
      }
    } else {
      quietBeatCount = 0;
    }

    const previousType = level.at(-1)?.type ?? null;
    const minGapSec =
      previousType === null ? 0 : actionBusySec[previousType] + settings.reactionMarginSec;
    if (timeSec - lastTimeSec < minGapSec) {
      decisions.push({ timeSec, outcome: 'gap' });
      continue;
    }

    const excludedType = sameTypeCount >= settings.maxSameTypeInRow ? previousType : null;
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
