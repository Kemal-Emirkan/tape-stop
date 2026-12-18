import { movingAverage } from '../audio/analysis/smoothing';
import type { FrameTiming } from '../audio/analysis/types';
import {
  MAX_SCROLL_ACCELERATION_PX_PER_SEC2,
  MAX_SCROLL_SPEED_PX_PER_SEC,
  MIN_SCROLL_SPEED_PX_PER_SEC,
  SCROLL_SPEED_PX_PER_SEC,
  SCROLL_SPEED_SMOOTHING_RADIUS_SEC,
} from '../config/constants';

/**
 * Scroll speed v(t) of a song and the distance D(t) scrolled up to a song time.
 * Everything that moves with the corridor is placed by differences of D, so it stays
 * in step with the song at any speed.
 */
export interface ScrollProfile {
  /**
   * Distance scrolled from song time 0 up to a song time; only differences matter.
   *
   * @param timeSec - Song time in seconds, also before 0 or after the end.
   * @returns Distance in pixels.
   */
  getDistancePx(timeSec: number): number;
  /**
   * Scroll speed at a song time.
   *
   * @param timeSec - Song time in seconds, also before 0 or after the end.
   * @returns Speed in pixels per second.
   */
  getSpeedPxPerSec(timeSec: number): number;
}

/** Tuning of a song's scroll profile. */
export interface ScrollProfileSettings {
  /** Speed at intensity 0. */
  minSpeedPxPerSec: number;
  /** Speed at intensity 1. */
  maxSpeedPxPerSec: number;
  /** Radius of the moving average over the raw speed. */
  smoothingRadiusSec: number;
  /** Largest change of the speed per second. */
  maxAccelerationPxPerSec2: number;
}

/** Scroll profile settings as configured. */
export const DEFAULT_SCROLL_PROFILE_SETTINGS: Readonly<ScrollProfileSettings> = {
  minSpeedPxPerSec: MIN_SCROLL_SPEED_PX_PER_SEC,
  maxSpeedPxPerSec: MAX_SCROLL_SPEED_PX_PER_SEC,
  smoothingRadiusSec: SCROLL_SPEED_SMOOTHING_RADIUS_SEC,
  maxAccelerationPxPerSec2: MAX_SCROLL_ACCELERATION_PX_PER_SEC2,
};

/**
 * Profile with one speed for all times; used without a song, e.g. behind the main menu.
 *
 * @param speedPxPerSec - Constant speed.
 * @returns The profile.
 */
export function createConstantScrollProfile(
  speedPxPerSec = SCROLL_SPEED_PX_PER_SEC,
): ScrollProfile {
  return {
    getDistancePx: (timeSec) => timeSec * speedPxPerSec,
    getSpeedPxPerSec: () => speedPxPerSec,
  };
}

/**
 * Builds the scroll profile of a song from its intensity curve: louder parts scroll faster.
 * The raw speed is smoothed and its rate of change limited, so the corridor never jerks.
 *
 * @param intensity - Intensity per analysis frame, 0–1.
 * @param timing - Frame timing of the analysis.
 * @param settings - Speed range, smoothing and acceleration limit.
 * @returns The profile; a constant one if the song has no frames.
 */
export function createScrollProfile(
  intensity: Float32Array,
  timing: FrameTiming,
  settings: Readonly<ScrollProfileSettings> = DEFAULT_SCROLL_PROFILE_SETTINGS,
): ScrollProfile {
  const frameCount = intensity.length;
  if (frameCount === 0) return createConstantScrollProfile();

  const { minSpeedPxPerSec, maxSpeedPxPerSec } = settings;
  const rawSpeeds = intensity.map(
    (value) => minSpeedPxPerSec + value * (maxSpeedPxPerSec - minSpeedPxPerSec),
  );
  const radiusFrames = Math.round(settings.smoothingRadiusSec / timing.frameHopSec);
  const speeds = limitRateOfChange(
    movingAverage(rawSpeeds, radiusFrames),
    settings.maxAccelerationPxPerSec2 * timing.frameHopSec,
  );

  // Trapezoid integral at the frame centers; before frame 0 the speed counts as constant,
  // so the distance is 0 at song time 0.
  const firstSpeed = speeds[0] ?? minSpeedPxPerSec;
  const distances = new Float64Array(frameCount);
  distances[0] = firstSpeed * timing.frameOffsetSec;
  for (let i = 1; i < frameCount; i++) {
    const meanSpeed = ((speeds[i - 1] ?? 0) + (speeds[i] ?? 0)) / 2;
    distances[i] = (distances[i - 1] ?? 0) + meanSpeed * timing.frameHopSec;
  }

  const lastIndex = frameCount - 1;
  const lastSpeed = speeds[lastIndex] ?? minSpeedPxPerSec;
  const toFramePosition = (timeSec: number): number =>
    (timeSec - timing.frameOffsetSec) / timing.frameHopSec;

  return {
    getSpeedPxPerSec(timeSec) {
      const position = toFramePosition(timeSec);
      if (position <= 0) return firstSpeed;
      if (position >= lastIndex) return lastSpeed;
      const index = Math.floor(position);
      return lerp(speeds[index] ?? 0, speeds[index + 1] ?? 0, position - index);
    },
    getDistancePx(timeSec) {
      const position = toFramePosition(timeSec);
      if (position <= 0) return (distances[0] ?? 0) + position * timing.frameHopSec * firstSpeed;
      if (position >= lastIndex) {
        return (
          (distances[lastIndex] ?? 0) + (position - lastIndex) * timing.frameHopSec * lastSpeed
        );
      }
      // Linear between the frame distances; the error against the exact integral of the
      // interpolated speed is far below a pixel, because the speed changes slowly.
      const index = Math.floor(position);
      return lerp(distances[index] ?? 0, distances[index + 1] ?? 0, position - index);
    },
  };
}

/**
 * Limits how much consecutive values may differ, without shifting the curve in time:
 * a forward pass caps every rise, a backward pass caps every fall. Values only ever go
 * down, so the result stays within the range of the input. Works in place.
 *
 * @param values - Values per frame; overwritten.
 * @param maxStep - Largest allowed difference between neighbors.
 * @returns The same array, for chaining.
 */
function limitRateOfChange(values: Float32Array, maxStep: number): Float32Array {
  for (let i = 1; i < values.length; i++) {
    values[i] = Math.min(values[i] ?? 0, (values[i - 1] ?? 0) + maxStep);
  }
  for (let i = values.length - 2; i >= 0; i--) {
    values[i] = Math.min(values[i] ?? 0, (values[i + 1] ?? 0) + maxStep);
  }
  return values;
}

/**
 * Linear interpolation.
 *
 * @param from - Value at ratio 0.
 * @param to - Value at ratio 1.
 * @param ratio - Position between both, 0–1.
 * @returns The interpolated value.
 */
function lerp(from: number, to: number, ratio: number): number {
  return from + (to - from) * ratio;
}
