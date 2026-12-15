import {
  CANVAS_WIDTH_PX,
  HUD_LIFE_COLOR,
  HUD_LIFE_GAP_PX,
  HUD_LIFE_LOST_COLOR,
  HUD_LIFE_SIZE_PX,
  HUD_MARGIN_PX,
  STARTING_LIVES,
} from '../config/constants';

/** Width of the whole row of life icons. */
const LIVES_ROW_WIDTH_PX =
  STARTING_LIVES * HUD_LIFE_SIZE_PX + (STARTING_LIVES - 1) * HUD_LIFE_GAP_PX;

/** Left edge of the first life icon, so the row ends at the right margin. */
const LIVES_ROW_X_PX = CANVAS_WIDTH_PX - HUD_MARGIN_PX - LIVES_ROW_WIDTH_PX;

/** Heads-up display drawn on top of the game. */
export class Hud {
  /** @param context - 2D context of the game canvas. */
  constructor(private context: CanvasRenderingContext2D) {}

  /**
   * Draws one icon per starting life; lost lives stay visible in a muted color.
   *
   * @param livesLeft - Lives the player still has.
   */
  render(livesLeft: number): void {
    for (let i = 0; i < STARTING_LIVES; i++) {
      this.context.fillStyle = i < livesLeft ? HUD_LIFE_COLOR : HUD_LIFE_LOST_COLOR;
      const xPx = LIVES_ROW_X_PX + i * (HUD_LIFE_SIZE_PX + HUD_LIFE_GAP_PX);
      this.context.fillRect(xPx, HUD_MARGIN_PX, HUD_LIFE_SIZE_PX, HUD_LIFE_SIZE_PX);
    }
  }
}
