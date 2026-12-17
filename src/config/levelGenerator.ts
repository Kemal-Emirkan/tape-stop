import type { ObstacleType } from '../audio/level/types';
import type { BandEnergy } from '../audio/analysis/types';

/** Empty stretch at the start of every song, so the player can settle in. */
export const LEVEL_INTRO_SEC = 3;

/**
 * Extra time before the next obstacle may arrive. The shortest gap after an obstacle is
 * the time its action keeps the player busy (full jump, whole slide or attack, see
 * getActionBusySec) plus this margin, so the next action is always reachable.
 */
export const OBSTACLE_REACTION_MARGIN_SEC = 0.1;

/**
 * Only every n-th beat after the intro can become an obstacle (1 = every beat,
 * 2 = every second beat). Counted on the beats themselves, so the grid stays even
 * when other rules drop single beats. Sets the base difficulty.
 */
export const BEAT_STRIDE = 1;

/** The same obstacle type may follow itself at most this often; then the next band is used. */
export const MAX_SAME_TYPE_IN_ROW = 3;

/** Beats with an intensity (0–1) below this count as quiet. */
export const QUIET_INTENSITY_THRESHOLD = 0.3;

/** In quiet passages only every n-th beat becomes an obstacle. */
export const QUIET_BEAT_STRIDE = 2;

/**
 * Half-width of the window, as a share of the beat period, in which the beat tracker
 * looks for an onset around the expected beat. Must stay below 0.5 so one onset
 * can never match two beats.
 */
export const BEAT_SEARCH_RADIUS_RATIO = 0.2;

/** Rules of the level generator that the debug view can tune; see the constants above. */
export interface LevelGeneratorSettings {
  introSec: number;
  beatStride: number;
  reactionMarginSec: number;
  maxSameTypeInRow: number;
  quietIntensityThreshold: number;
  quietBeatStride: number;
  beatSearchRadiusRatio: number;
}

/** Generator rules as configured; used whenever the debug view changes nothing. */
export const DEFAULT_LEVEL_GENERATOR_SETTINGS: Readonly<LevelGeneratorSettings> = {
  introSec: LEVEL_INTRO_SEC,
  beatStride: BEAT_STRIDE,
  reactionMarginSec: OBSTACLE_REACTION_MARGIN_SEC,
  maxSameTypeInRow: MAX_SAME_TYPE_IN_ROW,
  quietIntensityThreshold: QUIET_INTENSITY_THRESHOLD,
  quietBeatStride: QUIET_BEAT_STRIDE,
  beatSearchRadiusRatio: BEAT_SEARCH_RADIUS_RATIO,
};

/** Obstacle per dominant band: bass -> jump, mids -> attack, highs -> slide. */
export const OBSTACLE_TYPE_BY_BAND: Readonly<Record<keyof BandEnergy, ObstacleType>> = {
  bass: 'floor',
  mid: 'middle',
  high: 'ceiling',
};
