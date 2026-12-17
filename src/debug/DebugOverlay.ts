import { timeToFrameIndex } from '../audio/analysis/frameTiming';
import type { PreparedSong } from '../audio/level/prepareSong';
import type { BeatDecision, ObstacleType } from '../audio/level/types';
import {
  CANVAS_HEIGHT_PX,
  CANVAS_WIDTH_PX,
  CEILING_HEIGHT_PX,
  FLOOR_HEIGHT_PX,
  HUD_MARGIN_PX,
  HUD_PROGRESS_HEIGHT_PX,
  PLAYER_X_PX,
  SCROLL_SPEED_PX_PER_SEC,
} from '../config/constants';
import {
  OVERLAY_ATTACK_BOX_COLOR,
  OVERLAY_BEAT_LINE_ALPHA,
  OVERLAY_DECIMALS,
  OVERLAY_DESTROYED_DASH_PX,
  OVERLAY_FONT,
  OVERLAY_FPS_SMOOTHING,
  OVERLAY_INFO_HEIGHT_PX,
  OVERLAY_LABEL_GAP_PX,
  OVERLAY_LINE_WIDTH_PX,
  OVERLAY_OBSTACLE_BOX_COLOR,
  OVERLAY_OBSTACLE_HIT_BOX_COLOR,
  OVERLAY_PLAYER_BOX_COLOR,
  OVERLAY_PRESS_LINE_COLOR,
  OVERLAY_TEXT_BACKGROUND_COLOR,
  OVERLAY_TEXT_COLOR,
  OVERLAY_TEXT_PADDING_PX,
  TIMELINE_BEAT_KEPT_COLOR,
  TIMELINE_SKIP_COLOR,
} from '../config/debug';
import { QUIET_INTENSITY_THRESHOLD } from '../config/levelGenerator';
import { STRINGS } from '../config/strings';
import type { Rect } from '../game/collision';
import type { GameDebugSnapshot } from '../game/Game';

/** Top edge of the floor strip; beat lines end here. */
const FLOOR_TOP_PX = CANVAS_HEIGHT_PX - FLOOR_HEIGHT_PX;

/** Top edge of the info row, just below the progress bar. */
const INFO_TOP_PX = HUD_PROGRESS_HEIGHT_PX + HUD_MARGIN_PX;

const LABEL_BY_TYPE: Readonly<Record<ObstacleType, string>> = {
  floor: STRINGS.debugTypeFloor,
  ceiling: STRINGS.debugTypeCeiling,
  middle: STRINGS.debugTypeMiddle,
};

/**
 * @param value - Time or value to show.
 * @returns The number with the overlay's fixed decimal places.
 */
function formatNumber(value: number): string {
  return value.toFixed(OVERLAY_DECIMALS);
}

/**
 * Debug drawing on top of the game canvas: hitboxes, the "press now" line,
 * scrolling beat lines, obstacle labels and an info row with live values.
 */
export class DebugOverlay {
  private song: PreparedSong | null = null;

  /** Song times of obstacles whose type was forced by MAX_SAME_TYPE_IN_ROW. */
  private forcedTimesSec = new Set<number>();

  /** Smoothed frames per second; 0 until two frames have been drawn. */
  private fps = 0;

  /** Timestamp of the previous render call, or null before the first one. */
  private lastFrameSec: number | null = null;

  /** @param context - 2D context of the game canvas. */
  constructor(private context: CanvasRenderingContext2D) {}

  /**
   * Switches to a new song; the overlay draws nothing song-related without one.
   *
   * @param song - Loaded song, or null.
   */
  setSong(song: PreparedSong | null): void {
    this.song = song;
    this.forcedTimesSec = new Set(
      (song?.decisions ?? [])
        .filter((decision) => decision.outcome === 'obstacle' && decision.isTypeForced)
        .map((decision) => decision.timeSec),
    );
  }

  /**
   * Draws the overlay for the current step. Call after the game has drawn.
   *
   * @param snapshot - State of the current step.
   * @param nowSec - Frame timestamp in seconds, for the FPS value.
   */
  render(snapshot: GameDebugSnapshot, nowSec: number): void {
    this.updateFps(nowSec);
    const ctx = this.context;
    ctx.save();
    ctx.lineWidth = OVERLAY_LINE_WIDTH_PX;
    ctx.font = OVERLAY_FONT;

    if (this.song !== null) this.drawBeatLines(this.song.decisions, snapshot.songTimeSec);
    this.drawVerticalLine(PLAYER_X_PX, OVERLAY_PRESS_LINE_COLOR);
    this.drawObstacles(snapshot);
    this.strokeRect(snapshot.playerHitbox, OVERLAY_PLAYER_BOX_COLOR);
    if (snapshot.attackBox !== null) this.strokeRect(snapshot.attackBox, OVERLAY_ATTACK_BOX_COLOR);
    this.drawInfoRow(snapshot.songTimeSec);

    ctx.restore();
  }

  /**
   * @param nowSec - Frame timestamp in seconds.
   */
  private updateFps(nowSec: number): void {
    if (this.lastFrameSec !== null && nowSec > this.lastFrameSec) {
      const currentFps = 1 / (nowSec - this.lastFrameSec);
      this.fps =
        this.fps === 0 ? currentFps : this.fps + (currentFps - this.fps) * OVERLAY_FPS_SMOOTHING;
    }
    this.lastFrameSec = nowSec;
  }

  /**
   * Draws one line per beat in view. A line reaches the player line exactly when
   * the key for that beat should be pressed; skipped beats keep their timeline color.
   *
   * @param decisions - Generator decisions, ascending by time.
   * @param songTimeSec - Current song time.
   */
  private drawBeatLines(decisions: readonly BeatDecision[], songTimeSec: number): void {
    const ctx = this.context;
    ctx.globalAlpha = OVERLAY_BEAT_LINE_ALPHA;
    for (const decision of decisions) {
      const xPx = PLAYER_X_PX + (decision.timeSec - songTimeSec) * SCROLL_SPEED_PX_PER_SEC;
      if (xPx < 0) continue;
      // Decisions are sorted, so every later one is off screen too.
      if (xPx > CANVAS_WIDTH_PX) break;
      const color =
        decision.outcome === 'obstacle'
          ? TIMELINE_BEAT_KEPT_COLOR
          : TIMELINE_SKIP_COLOR[decision.outcome];
      this.drawVerticalLine(xPx, color);
    }
    ctx.globalAlpha = 1;
  }

  /**
   * Draws a line through the corridor between ceiling and floor.
   *
   * @param xPx - Horizontal position.
   * @param color - Line color.
   */
  private drawVerticalLine(xPx: number, color: string): void {
    const ctx = this.context;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(xPx, CEILING_HEIGHT_PX);
    ctx.lineTo(xPx, FLOOR_TOP_PX);
    ctx.stroke();
  }

  /**
   * Outlines every obstacle and labels it with type and press time.
   *
   * @param snapshot - State of the current step.
   */
  private drawObstacles(snapshot: GameDebugSnapshot): void {
    const ctx = this.context;
    ctx.textBaseline = 'bottom';
    ctx.textAlign = 'left';
    for (const obstacle of snapshot.obstacles) {
      if (obstacle.isDestroyed) ctx.setLineDash([OVERLAY_DESTROYED_DASH_PX]);
      this.strokeRect(
        obstacle.rect,
        obstacle.hasHit ? OVERLAY_OBSTACLE_HIT_BOX_COLOR : OVERLAY_OBSTACLE_BOX_COLOR,
      );
      ctx.setLineDash([]);

      const template = this.forcedTimesSec.has(obstacle.timeSec)
        ? STRINGS.debugLabelForced
        : STRINGS.debugLabel;
      const label = template
        .replace('{type}', LABEL_BY_TYPE[obstacle.type])
        .replace('{time}', formatNumber(obstacle.timeSec));
      ctx.fillStyle = OVERLAY_TEXT_COLOR;
      ctx.fillText(label, obstacle.rect.xPx, obstacle.rect.yPx - OVERLAY_LABEL_GAP_PX);
    }
  }

  /**
   * @param rect - Rectangle in canvas pixels.
   * @param color - Outline color.
   */
  private strokeRect(rect: Rect, color: string): void {
    this.context.strokeStyle = color;
    this.context.strokeRect(rect.xPx, rect.yPx, rect.widthPx, rect.heightPx);
  }

  /**
   * Draws song time, FPS, tempo, current intensity and obstacle count in the top left.
   *
   * @param songTimeSec - Current song time.
   */
  private drawInfoRow(songTimeSec: number): void {
    const parts = [STRINGS.debugInfoFps.replace('{fps}', Math.round(this.fps).toString())];

    if (this.song !== null) {
      const { analysis, level } = this.song;
      parts.unshift(
        STRINGS.debugInfoTime
          .replace('{time}', formatNumber(songTimeSec))
          .replace('{duration}', formatNumber(analysis.durationSec)),
      );
      parts.push(
        analysis.tempoBpm === null
          ? STRINGS.debugNoTempo
          : STRINGS.debugBpm.replace('{bpm}', Math.round(analysis.tempoBpm).toString()),
      );

      const frame = timeToFrameIndex(songTimeSec, analysis.timing, analysis.intensity.length);
      const intensity = analysis.intensity[frame] ?? 0;
      const intensityText = STRINGS.debugInfoIntensity.replace('{value}', formatNumber(intensity));
      parts.push(
        intensity < QUIET_INTENSITY_THRESHOLD
          ? `${intensityText} ${STRINGS.debugInfoQuiet}`
          : intensityText,
      );

      const passedCount = level.filter((spawn) => spawn.timeSec <= songTimeSec).length;
      parts.push(
        STRINGS.debugInfoObstacle
          .replace('{index}', passedCount.toString())
          .replace('{count}', level.length.toString()),
      );
    }

    const text = parts.join(STRINGS.debugInfoSeparator);
    const ctx = this.context;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    const widthPx = ctx.measureText(text).width + 2 * OVERLAY_TEXT_PADDING_PX;
    ctx.fillStyle = OVERLAY_TEXT_BACKGROUND_COLOR;
    ctx.fillRect(HUD_MARGIN_PX, INFO_TOP_PX, widthPx, OVERLAY_INFO_HEIGHT_PX);
    ctx.fillStyle = OVERLAY_TEXT_COLOR;
    ctx.fillText(
      text,
      HUD_MARGIN_PX + OVERLAY_TEXT_PADDING_PX,
      INFO_TOP_PX + OVERLAY_INFO_HEIGHT_PX / 2,
    );
  }
}
