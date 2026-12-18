import {
  CANVAS_HEIGHT_PX,
  CANVAS_WIDTH_PX,
  HUD_CONTROLS_COLOR,
  HUD_CONTROLS_FONT,
  HUD_LIFE_COLOR,
  HUD_LIFE_GAP_PX,
  HUD_LIFE_LOST_COLOR,
  HUD_LIFE_SIZE_PX,
  HUD_MARGIN_PX,
  HUD_PROGRESS_COLOR,
  HUD_PROGRESS_HEIGHT_PX,
  HUD_PROGRESS_TRACK_COLOR,
  STARTING_LIVES,
} from '../config/constants';
import { buildPlayerControlsText } from './controlsText';

/** Controls line; built once, the bindings don't change during a run. */
const CONTROLS_TEXT = buildPlayerControlsText();

/** Baseline of the controls line, inside the floor strip. */
const CONTROLS_Y_PX = CANVAS_HEIGHT_PX - HUD_MARGIN_PX;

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
   * Draws the song progress bar, one icon per starting life and the controls line at
   * the bottom; lost lives stay visible in a muted color.
   *
   * @param livesLeft - Lives the player still has.
   * @param progressRatio - Played share of the song, 0–1.
   */
  render(livesLeft: number, progressRatio: number): void {
    this.context.fillStyle = HUD_PROGRESS_TRACK_COLOR;
    this.context.fillRect(0, 0, CANVAS_WIDTH_PX, HUD_PROGRESS_HEIGHT_PX);
    this.context.fillStyle = HUD_PROGRESS_COLOR;
    this.context.fillRect(0, 0, CANVAS_WIDTH_PX * progressRatio, HUD_PROGRESS_HEIGHT_PX);

    for (let i = 0; i < STARTING_LIVES; i++) {
      this.context.fillStyle = i < livesLeft ? HUD_LIFE_COLOR : HUD_LIFE_LOST_COLOR;
      const xPx = LIVES_ROW_X_PX + i * (HUD_LIFE_SIZE_PX + HUD_LIFE_GAP_PX);
      this.context.fillRect(xPx, HUD_MARGIN_PX, HUD_LIFE_SIZE_PX, HUD_LIFE_SIZE_PX);
    }

    // save/restore keeps font and alignment from leaking into other drawing code.
    this.context.save();
    this.context.font = HUD_CONTROLS_FONT;
    this.context.fillStyle = HUD_CONTROLS_COLOR;
    this.context.textAlign = 'center';
    this.context.textBaseline = 'bottom';
    this.context.fillText(CONTROLS_TEXT, CANVAS_WIDTH_PX / 2, CONTROLS_Y_PX);
    this.context.restore();
  }
}
