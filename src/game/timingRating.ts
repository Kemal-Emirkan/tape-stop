import {
  PLAYER_SIZE_PX,
  PLAYER_X_PX,
  RATING_DISPLAY_SEC,
  RATING_FONT,
  RATING_GOOD_COLOR,
  RATING_GOOD_SEC,
  RATING_PERFECT_COLOR,
  RATING_PERFECT_SEC,
  RATING_RISE_PX,
  RATING_SEARCH_RADIUS_SEC,
  RATING_TEXT_Y_PX,
} from '../config/constants';
import type { PlayerAction } from '../config/keyBindings';
import { STRINGS } from '../config/strings';
import type { ObstacleType } from '../audio/level/types';

/**
 * How well a press met its obstacle's beat. Feedback only; collisions decide hits.
 * "missed" (outside the good window or the wrong action) is never shown: the obstacle may
 * still be cleared, and a missed label there feels like a punishment for a success. It
 * only uses up the obstacle, so a second press cannot be rated against it.
 */
export type TimingRating = 'perfect' | 'good' | 'missed';

/** Ratings that are shown above the player. */
export type ShownTimingRating = Exclude<TimingRating, 'missed'>;

/** A rating and the song time of the press it belongs to, for the display. */
export interface ShownRating {
  rating: ShownTimingRating;
  pressTimeSec: number;
}

/** What the rating needs to know about an obstacle. */
export interface RatingTarget {
  readonly type: ObstacleType;
  /** Song time at which the key should be pressed, i.e. the beat. */
  readonly timeSec: number;
  /** Rating it already got; every obstacle is rated once at most. */
  rating: TimingRating | null;
}

/** Action each obstacle type asks for. */
const ACTION_BY_TYPE: Record<ObstacleType, PlayerAction> = {
  floor: 'jump',
  ceiling: 'slide',
  middle: 'attack',
};

/** Text and color per shown rating. */
const RATING_STYLES: Record<ShownTimingRating, { text: string; color: string }> = {
  perfect: { text: STRINGS.ratingPerfect, color: RATING_PERFECT_COLOR },
  good: { text: STRINGS.ratingGood, color: RATING_GOOD_COLOR },
};

/**
 * @param rating - Any rating.
 * @returns Whether the rating is shown above the player.
 */
export function isShownRating(rating: TimingRating): rating is ShownTimingRating {
  return rating !== 'missed';
}

/** Horizontal center of the player; the text is centered on it. */
const PLAYER_CENTER_X_PX = PLAYER_X_PX + PLAYER_SIZE_PX / 2;

/** Fully opaque, the start value of the fade. */
const FULL_ALPHA = 1;

/** Display progress at which the rating has faded out completely. */
const DISPLAY_END_RATIO = 1;

/**
 * Rates a press against the nearest unrated obstacle within RATING_SEARCH_RADIUS_SEC and
 * marks that obstacle as rated. A press for the wrong action counts as missed.
 *
 * @param targets - Obstacles in view.
 * @param action - Action that was pressed.
 * @param pressTimeSec - Song time of the press.
 * @returns The rating, or null if no obstacle is near enough to mean this press.
 */
export function ratePress(
  targets: readonly RatingTarget[],
  action: PlayerAction,
  pressTimeSec: number,
): TimingRating | null {
  let nearest: RatingTarget | null = null;
  let nearestDistanceSec = RATING_SEARCH_RADIUS_SEC;
  for (const target of targets) {
    if (target.rating !== null) continue;
    const distanceSec = Math.abs(pressTimeSec - target.timeSec);
    if (distanceSec <= nearestDistanceSec) {
      nearest = target;
      nearestDistanceSec = distanceSec;
    }
  }
  if (nearest === null) return null;

  nearest.rating =
    ACTION_BY_TYPE[nearest.type] !== action
      ? 'missed'
      : nearestDistanceSec <= RATING_PERFECT_SEC
        ? 'perfect'
        : nearestDistanceSec <= RATING_GOOD_SEC
          ? 'good'
          : 'missed';
  return nearest.rating;
}

/**
 * Draws the latest rating above the player; it rises and fades out over RATING_DISPLAY_SEC.
 * Timed by the song time, so it freezes with the pause.
 *
 * @param context - 2D context of the game canvas.
 * @param shown - Latest rating, or null if there is none.
 * @param songTimeSec - Current song time.
 */
export function renderRating(
  context: CanvasRenderingContext2D,
  shown: ShownRating | null,
  songTimeSec: number,
): void {
  if (shown === null) return;
  const progressRatio = (songTimeSec - shown.pressTimeSec) / RATING_DISPLAY_SEC;
  if (progressRatio < 0 || progressRatio >= DISPLAY_END_RATIO) return;

  const style = RATING_STYLES[shown.rating];
  context.save();
  context.globalAlpha = FULL_ALPHA - progressRatio;
  context.font = RATING_FONT;
  context.textAlign = 'center';
  context.fillStyle = style.color;
  context.fillText(
    style.text,
    PLAYER_CENTER_X_PX,
    RATING_TEXT_Y_PX - RATING_RISE_PX * progressRatio,
  );
  context.restore();
}
