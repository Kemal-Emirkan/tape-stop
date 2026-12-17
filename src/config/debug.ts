import type { SkipReason } from '../audio/level/types';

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

/** Logical height of the timeline canvas; its width matches the game canvas. */
export const TIMELINE_HEIGHT_PX =
  TIMELINE_OBSTACLE_LANE_TOP_PX + TIMELINE_LANE_HEIGHT_PX + TIMELINE_SECTION_GAP_PX;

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

/** Color of the line at QUIET_INTENSITY_THRESHOLD. */
export const TIMELINE_QUIET_THRESHOLD_COLOR = '#fab387';

/** Color of the onset lines behind the curves; faint, because there are many. */
export const TIMELINE_ONSET_COLOR = 'rgba(205, 214, 244, 0.15)';

/** Color of a beat that is skipped, per reason. */
export const TIMELINE_SKIP_COLOR: Readonly<Record<SkipReason, string>> = {
  intro: '#6c7086',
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
