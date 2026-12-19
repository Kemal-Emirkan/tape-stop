import {
  BEAT_CUE_FLASH_HEIGHT_PX,
  BEAT_CUE_FLASH_PADDING_PX,
  BEAT_CUE_FLASH_SEC,
  BEAT_CUE_MARKER_HEIGHT_PX,
  BEAT_CUE_MARKER_TOP_GAP_PX,
  BEAT_CUE_MARKER_WIDTH_PX,
  BEAT_CUE_TARGET_COLOR,
  CANVAS_HEIGHT_PX,
  CANVAS_WIDTH_PX,
  CEILING_OBSTACLE_COLOR,
  FLOOR_HEIGHT_PX,
  FLOOR_OBSTACLE_COLOR,
  MIDDLE_OBSTACLE_COLOR,
  PLAYER_SIZE_PX,
  PLAYER_X_PX,
} from '../config/constants';
import type { ObstacleType } from '../audio/level/types';
import type { ScrollProfile } from './scrollProfile';

/** Top edge of the floor strip. */
const FLOOR_TOP_PX = CANVAS_HEIGHT_PX - FLOOR_HEIGHT_PX;

/** Horizontal center of the player; markers reach it exactly on the press time. */
const TARGET_X_PX = PLAYER_X_PX + PLAYER_SIZE_PX / 2;

/** Top edge of markers and target notch. */
const MARKER_TOP_PX = FLOOR_TOP_PX + BEAT_CUE_MARKER_TOP_GAP_PX;

/** Fully opaque, the start value of the flash. */
const FULL_ALPHA = 1;

/** Marker and flash color per obstacle type, so the cue also tells which action is due. */
const CUE_COLORS: Record<ObstacleType, string> = {
  floor: FLOOR_OBSTACLE_COLOR,
  ceiling: CEILING_OBSTACLE_COLOR,
  middle: MIDDLE_OBSTACLE_COLOR,
};

/** What the beat cue needs to know about one obstacle. */
export interface BeatCueTarget {
  readonly type: ObstacleType;
  /** Song time at which the key should be pressed, i.e. the beat. */
  readonly timeSec: number;
}

/**
 * Draws the visual beat cue: a fixed notch below the player, one marker per upcoming press
 * time that scrolls with the corridor and reaches the notch exactly on that time, and a short
 * flash of the floor below the player from that moment on. Everything is derived from the
 * song time, so the cue freezes with pause and tape stop and needs no state of its own.
 *
 * @param context - 2D context of the game canvas.
 * @param targets - Obstacles in view, with their press times.
 * @param songTimeSec - Current song time.
 * @param scrollProfile - Scroll profile of the song; places the markers like the obstacles.
 */
export function renderBeatCue(
  context: CanvasRenderingContext2D,
  targets: readonly BeatCueTarget[],
  songTimeSec: number,
  scrollProfile: ScrollProfile,
): void {
  renderFlash(context, targets, songTimeSec);

  context.fillStyle = BEAT_CUE_TARGET_COLOR;
  context.fillRect(
    TARGET_X_PX - BEAT_CUE_MARKER_WIDTH_PX / 2,
    MARKER_TOP_PX,
    BEAT_CUE_MARKER_WIDTH_PX,
    BEAT_CUE_MARKER_HEIGHT_PX,
  );

  const nowDistancePx = scrollProfile.getDistancePx(songTimeSec);
  for (const target of targets) {
    // Once the press time has passed, the flash takes over.
    if (target.timeSec <= songTimeSec) continue;
    const xPx = TARGET_X_PX + scrollProfile.getDistancePx(target.timeSec) - nowDistancePx;
    if (xPx > CANVAS_WIDTH_PX) continue;
    context.fillStyle = CUE_COLORS[target.type];
    context.fillRect(
      xPx - BEAT_CUE_MARKER_WIDTH_PX / 2,
      MARKER_TOP_PX,
      BEAT_CUE_MARKER_WIDTH_PX,
      BEAT_CUE_MARKER_HEIGHT_PX,
    );
  }
}

/**
 * Flashes the floor below the player for BEAT_CUE_FLASH_SEC after the latest press time,
 * fading out linearly.
 *
 * @param context - 2D context of the game canvas.
 * @param targets - Obstacles in view, with their press times.
 * @param songTimeSec - Current song time.
 */
function renderFlash(
  context: CanvasRenderingContext2D,
  targets: readonly BeatCueTarget[],
  songTimeSec: number,
): void {
  let latest: BeatCueTarget | null = null;
  for (const target of targets) {
    if (target.timeSec > songTimeSec) continue;
    if (latest === null || target.timeSec > latest.timeSec) latest = target;
  }
  if (latest === null) return;

  const elapsedSec = songTimeSec - latest.timeSec;
  if (elapsedSec >= BEAT_CUE_FLASH_SEC) return;

  context.save();
  context.globalAlpha = FULL_ALPHA - elapsedSec / BEAT_CUE_FLASH_SEC;
  context.fillStyle = CUE_COLORS[latest.type];
  context.fillRect(
    PLAYER_X_PX - BEAT_CUE_FLASH_PADDING_PX,
    FLOOR_TOP_PX,
    PLAYER_SIZE_PX + 2 * BEAT_CUE_FLASH_PADDING_PX,
    BEAT_CUE_FLASH_HEIGHT_PX,
  );
  context.restore();
}
