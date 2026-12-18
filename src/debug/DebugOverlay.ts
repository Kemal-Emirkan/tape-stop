import { timeToFrameIndex } from '../audio/analysis/frameTiming';
import type { PreparedSong } from '../audio/level/prepareSong';
import type { BeatDecision, ObstacleType } from '../audio/level/types';
import type { ScrollProfile } from '../game/scrollProfile';
import {
  CANVAS_HEIGHT_PX,
  CANVAS_WIDTH_PX,
  CEILING_HEIGHT_PX,
  FLOOR_HEIGHT_PX,
  HUD_LIFE_SIZE_PX,
  HUD_MARGIN_PX,
  HUD_PROGRESS_HEIGHT_PX,
  PLAYER_X_PX,
  STARTING_LIVES,
} from '../config/constants';
import {
  OVERLAY_ATTACK_BOX_COLOR,
  OVERLAY_BEAT_LINE_ALPHA,
  OVERLAY_DECIMALS,
  OVERLAY_DESTROYED_DASH_PX,
  OVERLAY_EFFECT_ACTIVE_RATIO,
  OVERLAY_EFFECT_BAR_COLOR,
  OVERLAY_EFFECT_BAR_TRACK_COLOR,
  OVERLAY_FONT,
  OVERLAY_FPS_SMOOTHING,
  OVERLAY_INACTIVE_TEXT_COLOR,
  OVERLAY_INFO_HEIGHT_PX,
  OVERLAY_LABEL_GAP_PX,
  OVERLAY_LINE_WIDTH_PX,
  OVERLAY_OBSTACLE_BOX_COLOR,
  OVERLAY_OBSTACLE_HIT_BOX_COLOR,
  OVERLAY_PANEL_BAR_HEIGHT_PX,
  OVERLAY_PANEL_BAR_WIDTH_PX,
  OVERLAY_PANEL_BAR_X_PX,
  OVERLAY_PANEL_ROW_HEIGHT_PX,
  OVERLAY_PANEL_WIDTH_PX,
  OVERLAY_PLAYER_BOX_COLOR,
  OVERLAY_PRESS_LINE_COLOR,
  OVERLAY_ROW_GAP_PX,
  OVERLAY_TEXT_BACKGROUND_COLOR,
  OVERLAY_TEXT_COLOR,
  OVERLAY_TEXT_PADDING_PX,
  TIMELINE_BEAT_KEPT_COLOR,
  TIMELINE_SKIP_COLOR,
} from '../config/debug';
import {
  DEGRADATION_NEUTRAL_VALUE,
  DEGRADATION_PEAK_VALUE,
  DEGRADATION_RECOVERY_SEC,
  type DegradationKind,
} from '../config/degradation';
import { QUIET_INTENSITY_THRESHOLD } from '../config/levelGenerator';
import { STRINGS } from '../config/strings';
import type { Rect } from '../game/collision';
import type { GameDebugSnapshot } from '../game/Game';
import type { OutputLatencyInfo } from '../audio/MusicPlayer';
import type { TapOffset } from './DebugTapMeter';

/** What the sync row shows: audio latencies and the measured tap offset. */
export interface SyncDebugInfo {
  /** Latencies of the audio output, or null before the first song played. */
  latency: OutputLatencyInfo | null;
  /** Median offset of the recent taps, or null before the first tap. */
  tap: TapOffset | null;
}

/** Converts seconds to milliseconds for the sync row. */
const MS_PER_SEC = 1000;

/** Top edge of the first sync row, right below the info row. */
const SYNC_ROW_TOP_PX =
  HUD_PROGRESS_HEIGHT_PX + HUD_MARGIN_PX + OVERLAY_INFO_HEIGHT_PX + OVERLAY_ROW_GAP_PX;

/**
 * @param valueSec - Time in seconds.
 * @returns Whole milliseconds as text.
 */
function formatMs(valueSec: number): string {
  return Math.round(valueSec * MS_PER_SEC).toString();
}

/**
 * @param valueSec - Time in seconds.
 * @returns Whole milliseconds as text, with a plus sign for positive values.
 */
function formatSignedMs(valueSec: number): string {
  const text = formatMs(valueSec);
  return valueSec > 0 && text !== '0' ? `+${text}` : text;
}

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

/** Converts the distortion wet ratio (0–1) to percent. */
const PERCENT_PER_RATIO = 100;

/** Every effect, in the order of the neutral-value table. */
const EFFECT_KINDS = Object.keys(DEGRADATION_NEUTRAL_VALUE) as DegradationKind[];

/** Highest hit level the config defines; a hit beyond it repeats this one. */
const MAX_HIT_LEVEL = DEGRADATION_RECOVERY_SEC.length;

/** Top edge of the punishment panel, below the row of life icons. */
const PANEL_TOP_PX = 2 * HUD_MARGIN_PX + HUD_LIFE_SIZE_PX;

/** Left edge of the punishment panel, flush with the right margin. */
const PANEL_LEFT_PX = CANVAS_WIDTH_PX - HUD_MARGIN_PX - OVERLAY_PANEL_WIDTH_PX;

/** Name and value format of each effect in the punishment panel. */
const EFFECT_DISPLAY: Readonly<
  Record<DegradationKind, { label: string; format: (value: number) => string }>
> = {
  lowCut: { label: STRINGS.debugEffectLowCut, format: formatDb },
  midCut: { label: STRINGS.debugEffectMidCut, format: formatDb },
  highCut: { label: STRINGS.debugEffectHighCut, format: formatDb },
  lowpass: {
    label: STRINGS.debugEffectLowpass,
    format: (hz) => STRINGS.debugUnitHz.replace('{value}', Math.round(hz).toString()),
  },
  distortion: {
    label: STRINGS.debugEffectDistortion,
    format: (wet) =>
      STRINGS.debugUnitPercent.replace('{value}', Math.round(wet * PERCENT_PER_RATIO).toString()),
  },
  playbackRate: {
    label: STRINGS.debugEffectPlaybackRate,
    format: (rate) => STRINGS.debugUnitFactor.replace('{value}', formatNumber(rate)),
  },
};

/**
 * @param db - Gain in decibels.
 * @returns The gain with unit.
 */
function formatDb(db: number): string {
  return STRINGS.debugUnitDb.replace('{value}', formatNumber(db));
}

/**
 * How strong an effect currently is, measured against its strongest configured peak.
 *
 * @param kind - Effect to measure.
 * @param value - Current value in config units.
 * @returns 0 for neutral, 1 for the strongest peak or beyond (the tape stop goes further).
 */
function effectStrength(kind: DegradationKind, value: number): number {
  const neutral = DEGRADATION_NEUTRAL_VALUE[kind];
  const strongestPeak = DEGRADATION_PEAK_VALUE[kind].at(-1) ?? neutral;
  const range = Math.abs(strongestPeak - neutral);
  if (range === 0) return 0;
  return Math.min(Math.abs(value - neutral) / range, 1);
}

/**
 * Debug drawing on top of the game canvas: hitboxes, the "press now" line,
 * scrolling beat lines, obstacle labels and an info row with live values.
 */
export class DebugOverlay {
  private song: PreparedSong | null = null;

  /** Song times of obstacles whose type was forced by MAX_SAME_TYPE_IN_ROW. */
  private forcedTimesSec = new Set<number>();

  /** Intensity below which the info row marks the current spot as quiet. */
  private quietThreshold = QUIET_INTENSITY_THRESHOLD;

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
   * @param quietThreshold - Intensity below which beats count as quiet; tunable in debug.
   */
  setSong(song: PreparedSong | null, quietThreshold = QUIET_INTENSITY_THRESHOLD): void {
    this.song = song;
    this.quietThreshold = quietThreshold;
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
   * @param effectValues - Current value per punishment effect, or null while no run is active.
   * @param sync - Latencies and tap offset for the sync row.
   */
  render(
    snapshot: GameDebugSnapshot,
    nowSec: number,
    effectValues: Readonly<Record<DegradationKind, number>> | null,
    sync: SyncDebugInfo,
  ): void {
    this.updateFps(nowSec);
    const ctx = this.context;
    ctx.save();
    ctx.lineWidth = OVERLAY_LINE_WIDTH_PX;
    ctx.font = OVERLAY_FONT;

    if (this.song !== null) {
      this.drawBeatLines(this.song.decisions, this.song.scrollProfile, snapshot.songTimeSec);
    }
    this.drawVerticalLine(PLAYER_X_PX, OVERLAY_PRESS_LINE_COLOR);
    this.drawObstacles(snapshot);
    this.strokeRect(snapshot.playerHitbox, OVERLAY_PLAYER_BOX_COLOR);
    if (snapshot.attackBox !== null) this.strokeRect(snapshot.attackBox, OVERLAY_ATTACK_BOX_COLOR);
    this.drawInfoRow(snapshot.songTimeSec);
    this.drawSyncRow(sync);
    if (effectValues !== null) this.drawPunishmentPanel(snapshot, effectValues);

    ctx.restore();
  }

  /**
   * Draws the hit level and every punishment effect with its current value and a
   * strength bar in the top right, below the lives. Neutral effects are dimmed.
   *
   * @param snapshot - State of the current step, for lives, immortality and measure mode.
   * @param effectValues - Current value per effect.
   */
  private drawPunishmentPanel(
    snapshot: GameDebugSnapshot,
    effectValues: Readonly<Record<DegradationKind, number>>,
  ): void {
    const ctx = this.context;
    const rowCount = EFFECT_KINDS.length + 1;
    ctx.fillStyle = OVERLAY_TEXT_BACKGROUND_COLOR;
    ctx.fillRect(
      PANEL_LEFT_PX,
      PANEL_TOP_PX,
      OVERLAY_PANEL_WIDTH_PX,
      rowCount * OVERLAY_PANEL_ROW_HEIGHT_PX + 2 * OVERLAY_TEXT_PADDING_PX,
    );

    const textLeftPx = PANEL_LEFT_PX + OVERLAY_TEXT_PADDING_PX;
    const textRightPx = PANEL_LEFT_PX + OVERLAY_PANEL_WIDTH_PX - OVERLAY_TEXT_PADDING_PX;
    const rowCenterPx = (row: number): number =>
      PANEL_TOP_PX +
      OVERLAY_TEXT_PADDING_PX +
      row * OVERLAY_PANEL_ROW_HEIGHT_PX +
      OVERLAY_PANEL_ROW_HEIGHT_PX / 2;
    ctx.textBaseline = 'middle';

    const hitLevel = Math.min(STARTING_LIVES - snapshot.lives, MAX_HIT_LEVEL);
    const title = STRINGS.debugPanelTitle
      .replace('{level}', hitLevel.toString())
      .replace('{maxLevel}', MAX_HIT_LEVEL.toString());
    ctx.fillStyle = OVERLAY_TEXT_COLOR;
    ctx.textAlign = 'left';
    const modes = [
      ...(snapshot.isImmortal ? [STRINGS.debugImmortal] : []),
      ...(snapshot.isMeasuring ? [STRINGS.debugMeasuring] : []),
    ];
    ctx.fillText([title, ...modes].join(STRINGS.debugInfoSeparator), textLeftPx, rowCenterPx(0));

    EFFECT_KINDS.forEach((kind, index) => {
      const yPx = rowCenterPx(index + 1);
      const value = effectValues[kind];
      const strength = effectStrength(kind, value);
      const { label, format } = EFFECT_DISPLAY[kind];

      ctx.fillStyle =
        strength > OVERLAY_EFFECT_ACTIVE_RATIO ? OVERLAY_TEXT_COLOR : OVERLAY_INACTIVE_TEXT_COLOR;
      ctx.textAlign = 'left';
      ctx.fillText(label, textLeftPx, yPx);
      ctx.textAlign = 'right';
      ctx.fillText(format(value), textRightPx, yPx);

      const barLeftPx = PANEL_LEFT_PX + OVERLAY_PANEL_BAR_X_PX;
      const barTopPx = yPx - OVERLAY_PANEL_BAR_HEIGHT_PX / 2;
      ctx.fillStyle = OVERLAY_EFFECT_BAR_TRACK_COLOR;
      ctx.fillRect(barLeftPx, barTopPx, OVERLAY_PANEL_BAR_WIDTH_PX, OVERLAY_PANEL_BAR_HEIGHT_PX);
      ctx.fillStyle = OVERLAY_EFFECT_BAR_COLOR;
      ctx.fillRect(
        barLeftPx,
        barTopPx,
        OVERLAY_PANEL_BAR_WIDTH_PX * strength,
        OVERLAY_PANEL_BAR_HEIGHT_PX,
      );
    });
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
   * @param scrollProfile - Scroll profile of the song; lines move like the obstacles.
   * @param songTimeSec - Current song time.
   */
  private drawBeatLines(
    decisions: readonly BeatDecision[],
    scrollProfile: ScrollProfile,
    songTimeSec: number,
  ): void {
    const ctx = this.context;
    ctx.globalAlpha = OVERLAY_BEAT_LINE_ALPHA;
    const nowDistancePx = scrollProfile.getDistancePx(songTimeSec);
    for (const decision of decisions) {
      const xPx = PLAYER_X_PX + scrollProfile.getDistancePx(decision.timeSec) - nowDistancePx;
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
   * Draws song time, FPS, tempo, current intensity, scroll speed and obstacle count in the
   * top left.
   *
   * @param songTimeSec - Current song time.
   */
  private drawInfoRow(songTimeSec: number): void {
    const parts = [STRINGS.debugInfoFps.replace('{fps}', Math.round(this.fps).toString())];

    if (this.song !== null) {
      const { analysis, level, scrollProfile } = this.song;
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
        intensity < this.quietThreshold
          ? `${intensityText} ${STRINGS.debugInfoQuiet}`
          : intensityText,
      );
      parts.push(
        STRINGS.debugInfoSpeed.replace(
          '{value}',
          Math.round(scrollProfile.getSpeedPxPerSec(songTimeSec)).toString(),
        ),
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

  /**
   * Draws the audio latencies and the tap offset in rows below the info row.
   *
   * @param sync - Latencies and tap offset.
   */
  private drawSyncRow(sync: SyncDebugInfo): void {
    const parts: string[] = [];
    const { latency, tap } = sync;
    if (latency !== null) {
      parts.push(
        STRINGS.debugSyncLatency
          .replace('{base}', formatMs(latency.baseSec))
          .replace('{output}', formatMs(latency.outputSec))
          .replace(
            '{timestamp}',
            latency.timestampSec === null
              ? STRINGS.debugSyncNoValue
              : formatMs(latency.timestampSec),
          )
          .replace('{applied}', formatMs(latency.appliedSec)),
      );
    }
    parts.push(
      tap === null
        ? STRINGS.debugSyncNoTaps
        : STRINGS.debugSyncTap
            .replace('{median}', formatSignedMs(tap.medianSec))
            .replace('{count}', tap.count.toString()),
    );

    // One row each; side by side they would run into the punishment panel.
    parts.forEach((text, index) => {
      this.drawTextRow(
        text,
        SYNC_ROW_TOP_PX + index * (OVERLAY_INFO_HEIGHT_PX + OVERLAY_ROW_GAP_PX),
      );
    });
  }

  /**
   * Draws one line of text on a dark background at the left edge.
   *
   * @param text - Text to draw.
   * @param topPx - Top edge of the row.
   */
  private drawTextRow(text: string, topPx: number): void {
    const ctx = this.context;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    const widthPx = ctx.measureText(text).width + 2 * OVERLAY_TEXT_PADDING_PX;
    ctx.fillStyle = OVERLAY_TEXT_BACKGROUND_COLOR;
    ctx.fillRect(HUD_MARGIN_PX, topPx, widthPx, OVERLAY_INFO_HEIGHT_PX);
    ctx.fillStyle = OVERLAY_TEXT_COLOR;
    ctx.fillText(text, HUD_MARGIN_PX + OVERLAY_TEXT_PADDING_PX, topPx + OVERLAY_INFO_HEIGHT_PX / 2);
  }
}
