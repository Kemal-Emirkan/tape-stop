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

/**
 * Extra shift of the song time on top of the reported output latency, in seconds. Covers
 * what the browser cannot know: display and input delay, or headphones that report a wrong
 * latency. Positive values move the game later, towards what is heard. Becomes a setting
 * in #18; until then it is tuned in the debug view against the tap offset.
 * Measured on Linux with Firefox: taps by ear landed about 55 ms after the beats even with
 * the reported output latency of 31 ms compensated.
 */
export const AUDIO_SYNC_OFFSET_SEC = 0.05;

/**
 * Largest output latency that is taken at face value. Bluetooth reaches about 0.3 s;
 * anything above is treated as a bogus report and capped.
 */
export const MAX_OUTPUT_LATENCY_SEC = 0.5;

/** Sync values the debug view can tune; see the constants above. */
export interface SyncSettings {
  syncOffsetSec: number;
}

/** Sync values as configured; used whenever the debug view changes nothing. */
export const DEFAULT_SYNC_SETTINGS: Readonly<SyncSettings> = {
  syncOffsetSec: AUDIO_SYNC_OFFSET_SEC,
};
