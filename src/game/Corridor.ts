import {
  CANVAS_HEIGHT_PX,
  CANVAS_WIDTH_PX,
  CEILING_HEIGHT_PX,
  CORRIDOR_BACKGROUND_COLOR,
  CORRIDOR_STRIPE_COLOR,
  CORRIDOR_WALL_COLOR,
  FLOOR_HEIGHT_PX,
  STRIPE_SPACING_PX,
  STRIPE_WIDTH_PX,
} from '../config/constants';
import type { ScrollProfile } from './scrollProfile';

/** Top edge of the floor strip. */
const FLOOR_TOP_PX = CANVAS_HEIGHT_PX - FLOOR_HEIGHT_PX;

/**
 * Corridor with a fixed floor and ceiling. It scrolls to the left so the
 * player appears to run while staying at a fixed position.
 */
export class Corridor {
  /** Total scrolled distance since the start. */
  private scrollOffsetPx = 0;

  /**
   * @param context - 2D context of the game
   * @param scrollProfile - Scroll profile of the song, or a constant one without a song.
   */
  constructor(
    private context: CanvasRenderingContext2D,
    private readonly scrollProfile: ScrollProfile,
  ) {}

  /**
   * Places the corridor where it is at the given song time, so it scrolls in step with the obstacles.
   *
   * @param songTimeSec - Current song time in seconds.
   */
  update(songTimeSec: number): void {
    this.scrollOffsetPx = this.scrollProfile.getDistancePx(songTimeSec);
  }

  /** Draws background, ceiling, floor and the scrolling stripes. */
  render(): void {
    const ctx = this.context;

    ctx.fillStyle = CORRIDOR_BACKGROUND_COLOR;
    ctx.fillRect(0, 0, CANVAS_WIDTH_PX, CANVAS_HEIGHT_PX);

    ctx.fillStyle = CORRIDOR_WALL_COLOR;
    ctx.fillRect(0, 0, CANVAS_WIDTH_PX, CEILING_HEIGHT_PX);
    ctx.fillRect(0, FLOOR_TOP_PX, CANVAS_WIDTH_PX, FLOOR_HEIGHT_PX);
    this.renderStripes();
  }

  /** Draws evenly spaced stripes on floor and ceiling to make movement visible. */
  private renderStripes(): void {
    const ctx = this.context;
    // Modulo keeps the pattern repeating endlessly; the first stripe starts
    // left of the canvas so new stripes enter smoothly from the right.
    const firstStripeX = -(this.scrollOffsetPx % STRIPE_SPACING_PX);

    ctx.fillStyle = CORRIDOR_STRIPE_COLOR;
    for (let x = firstStripeX; x < CANVAS_WIDTH_PX; x += STRIPE_SPACING_PX) {
      ctx.fillRect(x, 0, STRIPE_WIDTH_PX, CEILING_HEIGHT_PX);
      ctx.fillRect(x, FLOOR_TOP_PX, STRIPE_WIDTH_PX, FLOOR_HEIGHT_PX);
    }
  }
}
