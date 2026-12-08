/** The three independent volume groups of the audio graph. */
export type VolumeGroup = 'master' | 'music' | 'sfx';

/** Lowest allowed volume; 0 is silence. */
export const MIN_VOLUME_RATIO = 0;

/** Highest allowed volume; 1 leaves the signal unchanged. */
export const MAX_VOLUME_RATIO = 1;

/** Volume of each group until the player changes it, as a ratio from 0 to 1. */
export const DEFAULT_VOLUME_RATIO: Readonly<Record<VolumeGroup, number>> = {
  master: 1,
  music: 1,
  sfx: 1,
};

/**
 * Time constant of the volume smoothing. The gain reaches about 95 % of a new
 * value after three time constants, which is fast enough to feel direct and
 * slow enough to avoid clicks.
 */
export const VOLUME_SMOOTHING_TIME_CONSTANT_SEC = 0.02;
