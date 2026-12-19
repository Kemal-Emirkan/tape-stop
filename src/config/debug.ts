import type { SkipReason } from '../audio/level/types';
import type { PhysicsSettings } from '../game/physics';
import type { AnalysisSettings } from './analysis';
import type { SyncSettings } from './audio';
import {
  BEAT_STRIDE,
  OBSTACLE_REACTION_MARGIN_SEC,
  QUIET_BEAT_STRIDE,
  QUIET_INTENSITY_THRESHOLD,
  type LevelGeneratorSettings,
} from './levelGenerator';

/** URL query parameter that turns on the debug view, e.g. `index.html?debug`. */
export const DEBUG_QUERY_PARAM = 'debug';

/** Height of the legend row at the top of the timeline. */
export const TIMELINE_LEGEND_HEIGHT_PX = 18;

/** Height of the area with the band and intensity curves. */
export const TIMELINE_CURVE_HEIGHT_PX = 90;

/** Height of one marker lane (beats, obstacles). */
export const TIMELINE_LANE_HEIGHT_PX = 16;

/** Vertical space between the sections of the timeline. */
export const TIMELINE_SECTION_GAP_PX = 4;

/** Top edge of the curve area. */
export const TIMELINE_CURVE_TOP_PX = TIMELINE_LEGEND_HEIGHT_PX;

/** Top edge of the lane with every beat, colored by what the generator did with it. */
export const TIMELINE_BEAT_LANE_TOP_PX =
  TIMELINE_CURVE_TOP_PX + TIMELINE_CURVE_HEIGHT_PX + TIMELINE_SECTION_GAP_PX;

/** Top edge of the lane with the obstacles, colored by type. */
export const TIMELINE_OBSTACLE_LANE_TOP_PX =
  TIMELINE_BEAT_LANE_TOP_PX + TIMELINE_LANE_HEIGHT_PX + TIMELINE_SECTION_GAP_PX;

/** Top edge of the lane with the hits of the current run, colored by type and labeled by level. */
export const TIMELINE_HIT_LANE_TOP_PX =
  TIMELINE_OBSTACLE_LANE_TOP_PX + TIMELINE_LANE_HEIGHT_PX + TIMELINE_SECTION_GAP_PX;

/** Top edge of the row that lists the controls. */
export const TIMELINE_CONTROLS_TOP_PX =
  TIMELINE_HIT_LANE_TOP_PX + TIMELINE_LANE_HEIGHT_PX + TIMELINE_SECTION_GAP_PX;

/** Height of the controls row; same as the legend row. */
export const TIMELINE_CONTROLS_HEIGHT_PX = TIMELINE_LEGEND_HEIGHT_PX;

/** Logical height of the timeline canvas; its width matches the game canvas. */
export const TIMELINE_HEIGHT_PX = TIMELINE_CONTROLS_TOP_PX + TIMELINE_CONTROLS_HEIGHT_PX;

/** Width of a hit marker; wider than the beat markers, there are only a few. */
export const TIMELINE_HIT_MARKER_WIDTH_PX = 3;

/** Space between a hit marker and its level text. */
export const TIMELINE_HIT_LABEL_GAP_PX = 2;

/** Color of the hit that ended the run. */
export const TIMELINE_DEATH_COLOR = '#ffffff';

/** Color of the controls text; dimmer than the legend, it is reference only. */
export const TIMELINE_CONTROLS_TEXT_COLOR = '#a6adc8';

/** Width of a beat or obstacle marker. */
export const TIMELINE_MARKER_WIDTH_PX = 2;

/** Width of an onset line. */
export const TIMELINE_ONSET_WIDTH_PX = 1;

/** Width of the playhead line. */
export const TIMELINE_PLAYHEAD_WIDTH_PX = 2;

/** Line width of the band and intensity curves. */
export const TIMELINE_CURVE_LINE_WIDTH_PX = 1;

/** Horizontal space between two legend entries. */
export const TIMELINE_LEGEND_GAP_PX = 12;

/** Size of the color swatch in front of a legend entry. */
export const TIMELINE_LEGEND_SWATCH_PX = 8;

/** Font of the legend and the BPM text. */
export const TIMELINE_FONT = '11px monospace';

/** Background of the whole timeline. */
export const TIMELINE_BACKGROUND_COLOR = '#11111b';

/** Color of the legend text. */
export const TIMELINE_TEXT_COLOR = '#cdd6f4';

/** Color of the intensity curve. */
export const TIMELINE_INTENSITY_COLOR = '#f9e2af';

/** Color of the scroll speed curve, drawn from min (bottom) to max speed (top). */
export const TIMELINE_SPEED_COLOR = '#89dceb';

/** Color of the line at QUIET_INTENSITY_THRESHOLD. */
export const TIMELINE_QUIET_THRESHOLD_COLOR = '#fab387';

/** Color of the onset lines behind the curves; faint, because there are many. */
export const TIMELINE_ONSET_COLOR = 'rgba(205, 214, 244, 0.15)';

/** Color of a beat that is skipped, per reason. */
export const TIMELINE_SKIP_COLOR: Readonly<Record<SkipReason, string>> = {
  intro: '#6c7086',
  density: '#94e2d5',
  quiet: '#fab387',
  gap: '#f38ba8',
};

/** Color of a beat that became an obstacle. */
export const TIMELINE_BEAT_KEPT_COLOR = '#cdd6f4';

/** Marks an obstacle whose type was swapped because of MAX_SAME_TYPE_IN_ROW. */
export const TIMELINE_FORCED_TYPE_COLOR = '#ffffff';

/** Height of the forced-type mark above the obstacle lane. */
export const TIMELINE_FORCED_TYPE_MARK_PX = 4;

/** Color of the playhead. */
export const TIMELINE_PLAYHEAD_COLOR = '#f38ba8';

/** Fill of the song stretch that is currently visible in the corridor. */
export const TIMELINE_VIEW_WINDOW_COLOR = 'rgba(255, 255, 255, 0.12)';

/** Line width of the hitbox outlines and the beat lines in the corridor overlay. */
export const OVERLAY_LINE_WIDTH_PX = 1;

/** Outline of the player hitbox. */
export const OVERLAY_PLAYER_BOX_COLOR = '#ffffff';

/** Outline of the attack area. */
export const OVERLAY_ATTACK_BOX_COLOR = '#f9e2af';

/** Outline of an obstacle that has not been touched. */
export const OVERLAY_OBSTACLE_BOX_COLOR = '#ffffff';

/** Outline of an obstacle that hit the player. */
export const OVERLAY_OBSTACLE_HIT_BOX_COLOR = '#d20f39';

/** Dash and gap length of the outline of a destroyed obstacle. */
export const OVERLAY_DESTROYED_DASH_PX = 4;

/** Vertical line at the player: a beat line touching it means "press now". */
export const OVERLAY_PRESS_LINE_COLOR = '#f38ba8';

/** Opacity of the scrolling beat lines, so they stay behind the obstacles visually. */
export const OVERLAY_BEAT_LINE_ALPHA = 0.5;

/** Font of the info row and the obstacle labels. */
export const OVERLAY_FONT = '12px monospace';

/** Color of the info row and the obstacle labels. */
export const OVERLAY_TEXT_COLOR = '#ffffff';

/** Background behind the info row, so it stays readable over the corridor. */
export const OVERLAY_TEXT_BACKGROUND_COLOR = 'rgba(0, 0, 0, 0.6)';

/** Padding around the info row text. */
export const OVERLAY_TEXT_PADDING_PX = 4;

/** Height of the info row background. */
export const OVERLAY_INFO_HEIGHT_PX = 20;

/** Space between an obstacle and its label. */
export const OVERLAY_LABEL_GAP_PX = 2;

/** Decimal places of times and intensity in the overlay. */
export const OVERLAY_DECIMALS = 2;

/** Weight of the newest frame in the smoothed FPS value (0–1). */
export const OVERLAY_FPS_SMOOTHING = 0.1;

/** Width of the punishment panel in the top right corner. */
export const OVERLAY_PANEL_WIDTH_PX = 270;

/** Height of one row in the punishment panel. */
export const OVERLAY_PANEL_ROW_HEIGHT_PX = 16;

/** Width of the strength bar of an effect. */
export const OVERLAY_PANEL_BAR_WIDTH_PX = 60;

/** Height of the strength bar of an effect. */
export const OVERLAY_PANEL_BAR_HEIGHT_PX = 6;

/** Left edge of the strength bars inside the panel, after the effect names. */
export const OVERLAY_PANEL_BAR_X_PX = 90;

/**
 * Share of the strongest configured peak an effect must deviate from neutral to count as
 * active; below it the glide back is inaudible.
 */
export const OVERLAY_EFFECT_ACTIVE_RATIO = 0.01;

/** Fill of the strength bar. */
export const OVERLAY_EFFECT_BAR_COLOR = '#f38ba8';

/** Track behind the strength bar. */
export const OVERLAY_EFFECT_BAR_TRACK_COLOR = '#45475a';

/** Text color of an effect that is currently neutral. */
export const OVERLAY_INACTIVE_TEXT_COLOR = '#7f849c';

/** Actions that only exist in the debug view; kept apart from PlayerAction on purpose. */
export type DebugAction = 'pause' | 'immortal' | 'measure' | 'tuning' | 'log';

/**
 * Keyboard bindings of the debug actions, as KeyboardEvent.code values.
 * pause freezes game and music without the pause menu; immortal keeps the last life;
 * measure turns collisions off for the tap measurement; tuning shows or hides the panel
 * with the sliders; log downloads the session log of the debug view.
 */
export const DEBUG_KEY_BINDINGS: Readonly<Record<DebugAction, string>> = {
  pause: 'KeyP',
  immortal: 'KeyI',
  measure: 'KeyM',
  tuning: 'KeyO',
  log: 'KeyL',
};

/** Range and step of one slider in the tuning panel. */
export interface TuningSliderSpec {
  min: number;
  max: number;
  step: number;
}

/** Sliders of the level generator; applied live. */
export const GENERATOR_SLIDERS: Readonly<Record<keyof LevelGeneratorSettings, TuningSliderSpec>> = {
  introSec: { min: 0, max: 10, step: 0.5 },
  beatStride: { min: 1, max: 4, step: 1 },
  reactionMarginSec: { min: 0, max: 0.5, step: 0.01 },
  maxSameTypeInRow: { min: 1, max: 8, step: 1 },
  quietIntensityThreshold: { min: 0, max: 1, step: 0.01 },
  quietBeatStride: { min: 1, max: 6, step: 1 },
  // Stays below 0.5, so one onset can never match two beats.
  beatSearchRadiusRatio: { min: 0.05, max: 0.45, step: 0.01 },
};

/** Generator values that a difficulty preset sets; all other values go back to default. */
export type GeneratorPresetValues = Pick<
  LevelGeneratorSettings,
  'beatStride' | 'reactionMarginSec' | 'quietIntensityThreshold' | 'quietBeatStride'
>;

/** Difficulty presets of the tuning panel, for playtesting only; medium is the default. */
export const GENERATOR_PRESETS: Readonly<
  Record<'easy' | 'medium' | 'hard', Readonly<GeneratorPresetValues>>
> = {
  easy: {
    beatStride: 2,
    reactionMarginSec: 0.2,
    quietIntensityThreshold: 0.4,
    quietBeatStride: 3,
  },
  medium: {
    beatStride: BEAT_STRIDE,
    reactionMarginSec: OBSTACLE_REACTION_MARGIN_SEC,
    quietIntensityThreshold: QUIET_INTENSITY_THRESHOLD,
    quietBeatStride: QUIET_BEAT_STRIDE,
  },
  hard: {
    beatStride: 1,
    reactionMarginSec: 0.05,
    quietIntensityThreshold: 0.2,
    quietBeatStride: 1,
  },
};

/** Sliders of the analysis; applied with the "analyze again" button. */
export const ANALYSIS_SLIDERS: Readonly<Record<keyof AnalysisSettings, TuningSliderSpec>> = {
  onsetThresholdRadiusSec: { min: 0.05, max: 0.5, step: 0.01 },
  onsetThresholdFactor: { min: 1, max: 3, step: 0.05 },
  onsetThresholdOffset: { min: 0, max: 0.3, step: 0.01 },
  onsetPeakRadiusSec: { min: 0.01, max: 0.1, step: 0.005 },
  onsetMinGapSec: { min: 0.03, max: 0.3, step: 0.01 },
  minTempoBpm: { min: 40, max: 120, step: 1 },
  maxTempoBpm: { min: 120, max: 240, step: 1 },
  tempoPriorCenterBpm: { min: 60, max: 200, step: 1 },
  tempoPriorWidthOctaves: { min: 0.5, max: 4, step: 0.1 },
  tempoSmoothingRadiusSec: { min: 0.01, max: 0.1, step: 0.005 },
  intensitySmoothingRadiusSec: { min: 0.1, max: 3, step: 0.1 },
};

/** Sliders of the player physics; applied live, the level follows the new action durations. */
export const PHYSICS_SLIDERS: Readonly<Record<keyof PhysicsSettings, TuningSliderSpec>> = {
  gravityPxPerSec2: { min: 800, max: 5000, step: 50 },
  jumpVelocityPxPerSec: { min: 400, max: 1400, step: 10 },
  slideDurationSec: { min: 0.1, max: 1.5, step: 0.05 },
  attackDurationSec: { min: 0.05, max: 0.6, step: 0.01 },
};

/** Cursor over the timeline while seeking is possible. */
export const TIMELINE_SEEK_CURSOR = 'pointer';

/** Cursor over the timeline while seeking is locked (menu, death, win, no run). */
export const TIMELINE_LOCKED_CURSOR = 'not-allowed';

/** Keeps touch drags on the timeline from scrolling the page. */
export const TIMELINE_TOUCH_ACTION = 'none';

/**
 * Largest distance between a key press and the closest beat that still counts for the tap
 * offset; presses further away were not meant for a beat.
 */
export const TAP_MAX_OFFSET_SEC = 0.2;

/** Number of recent taps the tap offset is the median of. */
export const TAP_HISTORY_COUNT = 20;

/** Sliders of the audio sync; applied live. */
export const SYNC_SLIDERS: Readonly<Record<keyof SyncSettings, TuningSliderSpec>> = {
  syncOffsetSec: { min: -0.2, max: 0.4, step: 0.005 },
};

/** Gap between the info row and the sync row below it. */
export const OVERLAY_ROW_GAP_PX = 4;

/** Time between two latency samples in the session log. */
export const LOG_LATENCY_INTERVAL_SEC = 1;

/** Start of the file name of a downloaded session log; the time of the download follows. */
export const LOG_FILE_PREFIX = 'tape-stop-log-';

/** File extension of a downloaded session log. */
export const LOG_FILE_EXTENSION = '.json';

/** Media type of a downloaded session log. */
export const LOG_MIME_TYPE = 'application/json';

/** Indentation of the session log JSON, so it stays readable. */
export const LOG_JSON_INDENT = 2;

/** Characters of an ISO time that are not allowed in file names on every system. */
export const LOG_FILE_TIME_UNSAFE_CHARS = /[:.]/g;

/** Replacement for those characters in the file name. */
export const LOG_FILE_TIME_REPLACEMENT = '-';
