import type { ObstacleType } from '../audio/level/types';
import type { BandEnergy } from '../audio/analysis/types';
import { GRAVITY_PX_PER_SEC2, JUMP_VELOCITY_PX_PER_SEC } from './constants';

/** Empty stretch at the start of every song, so the player can settle in. */
export const LEVEL_INTRO_SEC = 3;

/** Extra time on top of a full jump before the next obstacle may arrive. */
export const OBSTACLE_REACTION_MARGIN_SEC = 0.1;

/**
 * Shortest time between two obstacles: one full jump (up and down, 2 * v / g)
 * plus a reaction margin, so every obstacle can be cleared after landing.
 */
export const MIN_OBSTACLE_GAP_SEC =
  (2 * JUMP_VELOCITY_PX_PER_SEC) / GRAVITY_PX_PER_SEC2 + OBSTACLE_REACTION_MARGIN_SEC;

/** The same obstacle type may follow itself at most this often; then the next band is used. */
export const MAX_SAME_TYPE_IN_ROW = 3;

/** Beats with an intensity (0–1) below this count as quiet. */
export const QUIET_INTENSITY_THRESHOLD = 0.3;

/** In quiet passages only every n-th beat becomes an obstacle. */
export const QUIET_BEAT_STRIDE = 2;

/** An onset this close to a grid beat confirms the beat. */
export const BEAT_ONSET_TOLERANCE_SEC = 0.05;

/** Number of offsets tried when aligning the beat grid to the onsets. */
export const BEAT_PHASE_CANDIDATES = 32;

/** Obstacle per dominant band: bass -> jump, mids -> attack, highs -> slide. */
export const OBSTACLE_TYPE_BY_BAND: Readonly<Record<keyof BandEnergy, ObstacleType>> = {
  bass: 'floor',
  mid: 'middle',
  high: 'ceiling',
};
