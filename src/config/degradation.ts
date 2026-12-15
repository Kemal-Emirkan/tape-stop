import { BASS_BAND_MAX_HZ, MID_BAND_MAX_HZ } from './analysis';
import type { ObstacleType } from './testLevel';

/** Audio effects that can punish a hit; each one owns its own node in the music chain. */
export type DegradationKind = 'lowCut' | 'midCut' | 'highCut' | 'lowpass' | 'distortion';

/**
 * Effects triggered per obstacle type. The band of the missed obstacle drops out
 * (bass -> floor, mid -> middle, highs -> ceiling), distortion grows with every hit.
 */
export const DEGRADATIONS_BY_OBSTACLE: Readonly<Record<ObstacleType, readonly DegradationKind[]>> =
  {
    floor: ['lowCut', 'distortion'],
    middle: ['midCut', 'distortion'],
    ceiling: ['highCut', 'lowpass', 'distortion'],
  };

/**
 * Value of each effect while inactive, so the music passes unchanged.
 * Units: cuts in dB, lowpass in Hz, distortion as wet ratio from 0 to 1.
 */
export const DEGRADATION_NEUTRAL_VALUE: Readonly<Record<DegradationKind, number>> = {
  lowCut: 0,
  midCut: 0,
  highCut: 0,
  lowpass: 20000,
  distortion: 0,
};

/**
 * Peak value of each effect per hit level; one entry per hit the player survives (STARTING_LIVES - 1).
 * Same units as DEGRADATION_NEUTRAL_VALUE. Starting values from the briefing, tune in playtests.
 */
export const DEGRADATION_PEAK_VALUE: Readonly<Record<DegradationKind, readonly number[]>> = {
  lowCut: [-12, -18, -24, -30],
  midCut: [-12, -18, -24, -30],
  highCut: [-12, -18, -24, -30],
  lowpass: [8000, 5000, 3000, 2000],
  distortion: [0.2, 0.35, 0.5, 0.7],
};

/** Time until the effects are back to normal, per hit level (same index as the peaks). */
export const DEGRADATION_RECOVERY_SEC: readonly number[] = [3, 4, 4.5, 5];

/** Short ramp from the current value to the peak; avoids clicks from a sudden jump. */
export const DEGRADATION_ATTACK_SEC = 0.05;

/** setTargetAtTime reaches about 95% of the target after three time constants. */
export const RECOVERY_TIME_CONSTANTS = 3;

/** Corner frequency of the low shelf; same edge as the bass band of the analysis. */
export const LOW_SHELF_HZ = BASS_BAND_MAX_HZ;

/** Corner frequency of the high shelf; same edge as the mid band of the analysis. */
export const HIGH_SHELF_HZ = MID_BAND_MAX_HZ;

/** Strength of the tanh distortion curve; higher values clip harder. */
export const DISTORTION_DRIVE = 8;

/** Number of points of the wave shaper curve. */
export const DISTORTION_CURVE_SAMPLES = 1024;
