import type { BandEnergy, FrameTiming } from '../audio/analysis/types';
import { frameToTimeSec } from '../audio/analysis/frameTiming';
import type { PreparedSong } from '../audio/level/prepareSong';
import type { ObstacleType } from '../audio/level/types';
import {
  CANVAS_HEIGHT_PX,
  CANVAS_WIDTH_PX,
  CEILING_OBSTACLE_COLOR,
  FLOOR_OBSTACLE_COLOR,
  MIDDLE_OBSTACLE_COLOR,
  MAX_SCROLL_SPEED_PX_PER_SEC,
  MIN_SCROLL_SPEED_PX_PER_SEC,
  PLAYER_X_PX,
} from '../config/constants';
import {
  DEBUG_QUERY_PARAM,
  TIMELINE_BACKGROUND_COLOR,
  TIMELINE_BEAT_KEPT_COLOR,
  TIMELINE_BEAT_LANE_TOP_PX,
  TIMELINE_CONTROLS_HEIGHT_PX,
  TIMELINE_CONTROLS_TEXT_COLOR,
  TIMELINE_CONTROLS_TOP_PX,
  TIMELINE_CURVE_HEIGHT_PX,
  TIMELINE_CURVE_LINE_WIDTH_PX,
  TIMELINE_CURVE_TOP_PX,
  TIMELINE_DEATH_COLOR,
  TIMELINE_FONT,
  TIMELINE_FORCED_TYPE_COLOR,
  TIMELINE_FORCED_TYPE_MARK_PX,
  TIMELINE_HEIGHT_PX,
  TIMELINE_HIT_LABEL_GAP_PX,
  TIMELINE_HIT_LANE_TOP_PX,
  TIMELINE_HIT_MARKER_WIDTH_PX,
  TIMELINE_INTENSITY_COLOR,
  TIMELINE_SPEED_COLOR,
  TIMELINE_LANE_HEIGHT_PX,
  TIMELINE_LEGEND_GAP_PX,
  TIMELINE_LEGEND_HEIGHT_PX,
  TIMELINE_LEGEND_SWATCH_PX,
  TIMELINE_MARKER_WIDTH_PX,
  TIMELINE_OBSTACLE_LANE_TOP_PX,
  TIMELINE_ONSET_COLOR,
  TIMELINE_ONSET_WIDTH_PX,
  TIMELINE_PLAYHEAD_COLOR,
  TIMELINE_PLAYHEAD_WIDTH_PX,
  TIMELINE_QUIET_THRESHOLD_COLOR,
  TIMELINE_SECTION_GAP_PX,
  TIMELINE_SKIP_COLOR,
  TIMELINE_TEXT_COLOR,
  TIMELINE_VIEW_WINDOW_COLOR,
} from '../config/debug';
import { OBSTACLE_TYPE_BY_BAND, QUIET_INTENSITY_THRESHOLD } from '../config/levelGenerator';
import { STRINGS } from '../config/strings';
import { buildControlsText } from './controlsText';

/** One hit of the current run, as the timeline marks it. */
export interface DebugHit {
  timeSec: number;
  type: ObstacleType;
  /** Punishment level, 0 for the first hit; null for the hit that ended the run. */
  levelIndex: number | null;
}

/** Height of playhead and view window: from the curves down to the end of the hit lane. */
const MARKER_HEIGHT_PX = TIMELINE_CONTROLS_TOP_PX - TIMELINE_SECTION_GAP_PX - TIMELINE_CURVE_TOP_PX;

const BANDS = Object.keys(OBSTACLE_TYPE_BY_BAND) as (keyof BandEnergy)[];

/** Same colors as the obstacles in the corridor, so curve, marker and obstacle match. */
const COLOR_BY_TYPE: Readonly<Record<ObstacleType, string>> = {
  floor: FLOOR_OBSTACLE_COLOR,
  ceiling: CEILING_OBSTACLE_COLOR,
  middle: MIDDLE_OBSTACLE_COLOR,
};

const LABEL_BY_BAND: Readonly<Record<keyof BandEnergy, string>> = {
  bass: STRINGS.debugBass,
  mid: STRINGS.debugMid,
  high: STRINGS.debugHigh,
};

/** Bottom edge of the curve area; a value of 0 is drawn here. */
const CURVE_BOTTOM_PX = TIMELINE_CURVE_TOP_PX + TIMELINE_CURVE_HEIGHT_PX;

/** Song time the corridor shows left of the player at most, reached at the lowest speed. */
const VIEW_BEFORE_SEC = PLAYER_X_PX / MIN_SCROLL_SPEED_PX_PER_SEC;

/** Song time the corridor shows right of the player at most, reached at the lowest speed. */
const VIEW_AFTER_SEC = (CANVAS_WIDTH_PX - PLAYER_X_PX) / MIN_SCROLL_SPEED_PX_PER_SEC;

/** Stage width that leaves room for game and timeline in the window, same 16:9 game. */
const DEBUG_STAGE_WIDTH_CSS = `min(100vw, calc(100vh * ${CANVAS_WIDTH_PX} / ${CANVAS_HEIGHT_PX + TIMELINE_HEIGHT_PX}))`;

/** @returns True if the page was opened with the debug query parameter. */
export function isDebugEnabled(): boolean {
  // The web demo never shows the debug view, even with ?debug in the URL.
  if (__DEMO__) return false;
  return new URLSearchParams(window.location.search).has(DEBUG_QUERY_PARAM);
}

/**
 * Converts a value between 0 and 1 to a y position in the curve area.
 *
 * @param value - Normalized value.
 * @returns Y position in timeline pixels.
 */
function valueToY(value: number): number {
  return CURVE_BOTTOM_PX - value * TIMELINE_CURVE_HEIGHT_PX;
}

/**
 * Debug view below the game: the whole song as a timeline with the analysis,
 * the generator decisions, and a playhead with the stretch visible in the corridor.
 * Everything static is drawn once per song into an offscreen canvas; each frame only
 * copies it and adds the playhead, so the debug view costs almost nothing per frame.
 */
export class DebugTimeline {
  private readonly context: CanvasRenderingContext2D;
  private readonly backgroundCanvas: HTMLCanvasElement;
  private readonly background: CanvasRenderingContext2D;

  /** Length of the current song; 0 while no song is loaded. */
  private durationSec = 0;

  /** Hits of the current run, in the order they happened. */
  private hits: DebugHit[] = [];

  /** @param canvas - Visible canvas the timeline is drawn on; also the target for seeking. */
  constructor(readonly canvas: HTMLCanvasElement) {
    canvas.width = CANVAS_WIDTH_PX;
    canvas.height = TIMELINE_HEIGHT_PX;
    const context = canvas.getContext('2d');
    if (context === null) throw new Error('Canvas 2D context is not available');
    this.context = context;

    this.backgroundCanvas = document.createElement('canvas');
    this.backgroundCanvas.width = CANVAS_WIDTH_PX;
    this.backgroundCanvas.height = TIMELINE_HEIGHT_PX;
    const background = this.backgroundCanvas.getContext('2d');
    if (background === null) throw new Error('Canvas 2D context is not available');
    this.background = background;
    this.setSong(null);
  }

  /**
   * Draws the static part of the timeline for a song. Hit markers stay; a new song
   * clears them with clearHits.
   *
   * @param song - Loaded song, or null to show an empty timeline.
   * @param quietThreshold - Intensity below which beats count as quiet; tunable in debug.
   */
  setSong(song: PreparedSong | null, quietThreshold = QUIET_INTENSITY_THRESHOLD): void {
    const ctx = this.background;
    ctx.fillStyle = TIMELINE_BACKGROUND_COLOR;
    ctx.fillRect(0, 0, CANVAS_WIDTH_PX, TIMELINE_HEIGHT_PX);
    this.drawControls();
    this.durationSec = song?.analysis.durationSec ?? 0;
    if (song === null || this.durationSec === 0) return;

    const { analysis, decisions, scrollProfile } = song;

    ctx.fillStyle = TIMELINE_ONSET_COLOR;
    for (const onsetSec of analysis.onsetTimesSec) {
      ctx.fillRect(
        this.timeToX(onsetSec),
        TIMELINE_CURVE_TOP_PX,
        TIMELINE_ONSET_WIDTH_PX,
        TIMELINE_CURVE_HEIGHT_PX,
      );
    }

    for (const band of BANDS) {
      this.drawCurve(
        analysis.bandEnergy[band],
        analysis.timing,
        COLOR_BY_TYPE[OBSTACLE_TYPE_BY_BAND[band]],
      );
    }
    this.drawCurve(analysis.intensity, analysis.timing, TIMELINE_INTENSITY_COLOR);
    // Same frames as the intensity, scaled to the speed range, so both curves line up.
    const speedRatios = analysis.intensity.map(
      (_, frame) =>
        (scrollProfile.getSpeedPxPerSec(frameToTimeSec(frame, analysis.timing)) -
          MIN_SCROLL_SPEED_PX_PER_SEC) /
        (MAX_SCROLL_SPEED_PX_PER_SEC - MIN_SCROLL_SPEED_PX_PER_SEC),
    );
    this.drawCurve(speedRatios, analysis.timing, TIMELINE_SPEED_COLOR);

    ctx.fillStyle = TIMELINE_QUIET_THRESHOLD_COLOR;
    ctx.fillRect(0, valueToY(quietThreshold), CANVAS_WIDTH_PX, TIMELINE_CURVE_LINE_WIDTH_PX);

    for (const decision of decisions) {
      const xPx = this.timeToX(decision.timeSec);
      ctx.fillStyle =
        decision.outcome === 'obstacle'
          ? TIMELINE_BEAT_KEPT_COLOR
          : TIMELINE_SKIP_COLOR[decision.outcome];
      ctx.fillRect(
        xPx,
        TIMELINE_BEAT_LANE_TOP_PX,
        TIMELINE_MARKER_WIDTH_PX,
        TIMELINE_LANE_HEIGHT_PX,
      );
      if (decision.outcome !== 'obstacle') continue;

      ctx.fillStyle = COLOR_BY_TYPE[decision.type];
      ctx.fillRect(
        xPx,
        TIMELINE_OBSTACLE_LANE_TOP_PX,
        TIMELINE_MARKER_WIDTH_PX,
        TIMELINE_LANE_HEIGHT_PX,
      );
      if (decision.isTypeForced) {
        ctx.fillStyle = TIMELINE_FORCED_TYPE_COLOR;
        ctx.fillRect(
          xPx,
          TIMELINE_OBSTACLE_LANE_TOP_PX,
          TIMELINE_MARKER_WIDTH_PX,
          TIMELINE_FORCED_TYPE_MARK_PX,
        );
      }
    }

    this.drawLegend(analysis.tempoBpm);
  }

  /**
   * Draws the timeline for the current song position.
   *
   * @param songTimeSec - Current song position in seconds.
   */
  render(songTimeSec: number): void {
    this.context.drawImage(this.backgroundCanvas, 0, 0);
    if (this.durationSec === 0) return;

    this.drawHits();

    const viewStartPx = this.timeToX(songTimeSec - VIEW_BEFORE_SEC);
    const viewEndPx = this.timeToX(songTimeSec + VIEW_AFTER_SEC);
    this.context.fillStyle = TIMELINE_VIEW_WINDOW_COLOR;
    this.context.fillRect(
      viewStartPx,
      TIMELINE_CURVE_TOP_PX,
      viewEndPx - viewStartPx,
      MARKER_HEIGHT_PX,
    );

    this.context.fillStyle = TIMELINE_PLAYHEAD_COLOR;
    this.context.fillRect(
      this.timeToX(songTimeSec) - TIMELINE_PLAYHEAD_WIDTH_PX / 2,
      TIMELINE_CURVE_TOP_PX,
      TIMELINE_PLAYHEAD_WIDTH_PX,
      MARKER_HEIGHT_PX,
    );
  }

  /**
   * Records a hit of the current run; it stays marked until the next run starts.
   *
   * @param hit - Song time, obstacle type and punishment level of the hit.
   */
  addHit(hit: DebugHit): void {
    this.hits.push(hit);
  }

  /** Removes all hit markers, e.g. when a new run starts. */
  clearHits(): void {
    this.hits = [];
  }

  /**
   * Draws one marker per hit in the type color with the level next to it (1 for the
   * first level); the fatal hit is white and marked with a cross. Drawn per frame,
   * because hits come in during the run; there are only a few.
   */
  private drawHits(): void {
    const ctx = this.context;
    ctx.font = TIMELINE_FONT;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    const centerYPx = TIMELINE_HIT_LANE_TOP_PX + TIMELINE_LANE_HEIGHT_PX / 2;

    for (const hit of this.hits) {
      const xPx = this.timeToX(hit.timeSec);
      const color = hit.levelIndex === null ? TIMELINE_DEATH_COLOR : COLOR_BY_TYPE[hit.type];
      ctx.fillStyle = color;
      ctx.fillRect(
        xPx,
        TIMELINE_HIT_LANE_TOP_PX,
        TIMELINE_HIT_MARKER_WIDTH_PX,
        TIMELINE_LANE_HEIGHT_PX,
      );
      const label =
        hit.levelIndex === null ? STRINGS.debugHitDeath : (hit.levelIndex + 1).toString();
      ctx.fillText(
        label,
        xPx + TIMELINE_HIT_MARKER_WIDTH_PX + TIMELINE_HIT_LABEL_GAP_PX,
        centerYPx,
      );
    }
  }

  /** Draws the list of all controls into the bottom row of the static background. */
  private drawControls(): void {
    const ctx = this.background;
    ctx.font = TIMELINE_FONT;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = TIMELINE_CONTROLS_TEXT_COLOR;
    ctx.fillText(
      buildControlsText(),
      TIMELINE_SECTION_GAP_PX,
      TIMELINE_CONTROLS_TOP_PX + TIMELINE_CONTROLS_HEIGHT_PX / 2,
    );
  }

  /**
   * @param timeSec - Song time in seconds.
   * @returns X position in timeline pixels.
   */
  private timeToX(timeSec: number): number {
    return (timeSec / this.durationSec) * CANVAS_WIDTH_PX;
  }

  /**
   * Draws a per-frame curve with one point per pixel column. Each column shows the
   * highest value of its frames, so short peaks stay visible.
   *
   * @param values - One value per frame, 0–1.
   * @param timing - Frame timing of the analysis.
   * @param color - Line color.
   */
  private drawCurve(values: Float32Array, timing: FrameTiming, color: string): void {
    const peaks = new Float32Array(CANVAS_WIDTH_PX);
    values.forEach((value, frame) => {
      const column = Math.floor(this.timeToX(frameToTimeSec(frame, timing)));
      if (column < 0 || column >= CANVAS_WIDTH_PX) return;
      peaks[column] = Math.max(peaks[column] ?? 0, value);
    });

    const ctx = this.background;
    ctx.strokeStyle = color;
    ctx.lineWidth = TIMELINE_CURVE_LINE_WIDTH_PX;
    ctx.beginPath();
    peaks.forEach((peak, column) => {
      if (column === 0) ctx.moveTo(column, valueToY(peak));
      else ctx.lineTo(column, valueToY(peak));
    });
    ctx.stroke();
  }

  /**
   * Draws the color legend on the left and the tempo on the right.
   *
   * @param tempoBpm - Estimated tempo, or null if there is none.
   */
  private drawLegend(tempoBpm: number | null): void {
    const entries: [color: string, label: string][] = [
      ...BANDS.map((band): [string, string] => [
        COLOR_BY_TYPE[OBSTACLE_TYPE_BY_BAND[band]],
        LABEL_BY_BAND[band],
      ]),
      [TIMELINE_INTENSITY_COLOR, STRINGS.debugIntensity],
      [TIMELINE_SPEED_COLOR, STRINGS.debugScrollSpeed],
      [TIMELINE_QUIET_THRESHOLD_COLOR, STRINGS.debugQuietThreshold],
      [TIMELINE_SKIP_COLOR.intro, STRINGS.debugSkipIntro],
      [TIMELINE_SKIP_COLOR.density, STRINGS.debugSkipDensity],
      [TIMELINE_SKIP_COLOR.quiet, STRINGS.debugSkipQuiet],
      [TIMELINE_SKIP_COLOR.gap, STRINGS.debugSkipGap],
      [TIMELINE_FORCED_TYPE_COLOR, STRINGS.debugForcedType],
    ];

    const ctx = this.background;
    const centerYPx = TIMELINE_LEGEND_HEIGHT_PX / 2;
    ctx.font = TIMELINE_FONT;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    let xPx = TIMELINE_SECTION_GAP_PX;
    for (const [color, label] of entries) {
      ctx.fillStyle = color;
      ctx.fillRect(
        xPx,
        centerYPx - TIMELINE_LEGEND_SWATCH_PX / 2,
        TIMELINE_LEGEND_SWATCH_PX,
        TIMELINE_LEGEND_SWATCH_PX,
      );
      xPx += TIMELINE_LEGEND_SWATCH_PX + TIMELINE_SECTION_GAP_PX;
      ctx.fillStyle = TIMELINE_TEXT_COLOR;
      ctx.fillText(label, xPx, centerYPx);
      xPx += ctx.measureText(label).width + TIMELINE_LEGEND_GAP_PX;
    }

    const tempoText =
      tempoBpm === null
        ? STRINGS.debugNoTempo
        : STRINGS.debugBpm.replace('{bpm}', Math.round(tempoBpm).toString());
    ctx.textAlign = 'right';
    ctx.fillText(tempoText, CANVAS_WIDTH_PX - TIMELINE_SECTION_GAP_PX, centerYPx);
  }
}

/**
 * Shows the timeline canvas below the game and shrinks the stage so both fit the window.
 *
 * @returns The timeline, ready for setSong and render.
 */
export function mountDebugTimeline(): DebugTimeline {
  const stage = document.getElementById('stage');
  const canvas = document.getElementById('debug-timeline');
  if (stage === null || !(canvas instanceof HTMLCanvasElement)) {
    throw new Error('Debug timeline elements not found');
  }
  stage.style.width = DEBUG_STAGE_WIDTH_CSS;
  canvas.style.width = DEBUG_STAGE_WIDTH_CSS;
  canvas.hidden = false;
  return new DebugTimeline(canvas);
}
