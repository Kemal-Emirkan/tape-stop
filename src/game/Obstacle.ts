import {
  CANVAS_HEIGHT_PX,
  CEILING_HEIGHT_PX,
  CEILING_OBSTACLE_COLOR,
  CEILING_OBSTACLE_GAP_PX,
  FLOOR_HEIGHT_PX,
  FLOOR_OBSTACLE_COLOR,
  FLOOR_OBSTACLE_HEIGHT_PX,
  MIDDLE_OBSTACLE_COLOR,
  MIDDLE_OBSTACLE_GAP_PX,
  MIDDLE_OBSTACLE_HEIGHT_PX,
  OBSTACLE_HIT_COLOR,
  OBSTACLE_WIDTH_PX,
  PLAYER_X_PX,
} from '../config/constants';
import type { ObstacleType } from '../audio/level/types';
import type { Rect } from './collision';
import type { ScrollProfile } from './scrollProfile';
import type { TimingRating } from './timingRating';

/** Top edge of the floor strip. */
const FLOOR_TOP_PX = CANVAS_HEIGHT_PX - FLOOR_HEIGHT_PX;

/** Vertical placement and color per obstacle type. */
const SHAPES: Record<ObstacleType, { yPx: number; heightPx: number; color: string }> = {
  floor: {
    yPx: FLOOR_TOP_PX - FLOOR_OBSTACLE_HEIGHT_PX,
    heightPx: FLOOR_OBSTACLE_HEIGHT_PX,
    color: FLOOR_OBSTACLE_COLOR,
  },
  ceiling: {
    yPx: CEILING_HEIGHT_PX,
    heightPx: FLOOR_TOP_PX - CEILING_OBSTACLE_GAP_PX - CEILING_HEIGHT_PX,
    color: CEILING_OBSTACLE_COLOR,
  },
  middle: {
    yPx: FLOOR_TOP_PX - MIDDLE_OBSTACLE_GAP_PX - MIDDLE_OBSTACLE_HEIGHT_PX,
    heightPx: MIDDLE_OBSTACLE_HEIGHT_PX,
    color: MIDDLE_OBSTACLE_COLOR,
  },
};

/** A single obstacle whose position is derived from the game time. */
export class Obstacle {
  /** Destroyed by an attack; only possible for mid targets. */
  isDestroyed = false;

  /** Already hit the player once, so it never counts twice. */
  hasHit = false;

  /** Timing rating of the press meant for it; null until a press is rated against it. */
  rating: TimingRating | null = null;

  /**
   * @param type - Which action the player needs.
   * @param timeSec - Song time at which the player should press the key for this obstacle.
   * @param context - 2D context of game canvas.
   * @param leadSec - Action lead of this type for the current physics, see getActionLeadSec.
   * @param scrollProfile - Scroll profile of the song; places the obstacle at any speed.
   */
  constructor(
    readonly type: ObstacleType,
    readonly timeSec: number,
    private context: CanvasRenderingContext2D,
    private readonly leadSec: number,
    private readonly scrollProfile: ScrollProfile,
  ) {}

  /**
   * Computes the obstacle's rectangle at a given game time.
   *
   * @param nowSec - Current game time in seconds.
   * @returns Rectangle in canvas pixels.
   */
  getRect(nowSec: number): Rect {
    const shape = SHAPES[this.type];
    return {
      // Position depends on time, not on accumulated scrolling. It is centered on the player
      // one action lead after timeSec, so a press exactly at timeSec clears it. The distance
      // still to scroll comes from the profile, so this holds while the speed changes.
      xPx:
        PLAYER_X_PX +
        this.scrollProfile.getDistancePx(this.timeSec + this.leadSec) -
        this.scrollProfile.getDistancePx(nowSec),
      yPx: shape.yPx,
      widthPx: OBSTACLE_WIDTH_PX,
      heightPx: shape.heightPx,
    };
  }
  /**
   * Draws the obstacle; red once it has hit the player.
   *
   * @param nowSec - Current game time in seconds.
   */
  render(nowSec: number): void {
    const rect = this.getRect(nowSec);
    this.context.fillStyle = this.hasHit ? OBSTACLE_HIT_COLOR : SHAPES[this.type].color;
    this.context.fillRect(rect.xPx, rect.yPx, rect.widthPx, rect.heightPx);
  }
}
