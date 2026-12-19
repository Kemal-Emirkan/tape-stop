/** Logical canvas width in pixels; CSS only scales the display. */
export const CANVAS_WIDTH_PX = 960;

/** Logical canvas height in pixels (16:9 with the width). */
export const CANVAS_HEIGHT_PX = 540;

/** Height of the floor strip at the bottom of the corridor. */
export const FLOOR_HEIGHT_PX = 80;

/** Height of the ceiling strip at the top of the corridor. */
export const CEILING_HEIGHT_PX = 80;

/** Distance between the scrolling stripes on floor and ceiling. */
export const STRIPE_SPACING_PX = 60;

/** Fixed horizontal position of the player's left edge. */
export const PLAYER_X_PX = 160;

/** Edge length of the square player. */
export const PLAYER_SIZE_PX = 40;

/** Constant scroll speed without a song, e.g. behind the main menu; a song uses its scroll profile. */
export const SCROLL_SPEED_PX_PER_SEC = 300;

/**
 * Scroll speed at intensity 0. Lower bound from the geometry: player and obstacle are 40 px
 * wide each, so they overlap over 80 px. Below about 130 px/s a jump can no longer clear that
 * stretch, below about 160 px/s a slide neither. Keep it at 220 or more: there the slide, the
 * narrowest window, still accepts presses about ±76 ms around the beat; at 240 about ±91 ms
 * (measured over random phases between beat and simulation step; all windows are centered).
 */
export const MIN_SCROLL_SPEED_PX_PER_SEC = 240;

/** Scroll speed at intensity 1. */
export const MAX_SCROLL_SPEED_PX_PER_SEC = 400;

/** Radius of the moving average over the speed derived from the intensity. */
export const SCROLL_SPEED_SMOOTHING_RADIUS_SEC = 2;

/** Largest change of the scroll speed per second; a full swing min to max takes ~2.7 s. */
export const MAX_SCROLL_ACCELERATION_PX_PER_SEC2 = 60;

/** Width of a single scrolling stripe on floor and ceiling. */
export const STRIPE_WIDTH_PX = 20;

/** Corridor background between floor and ceiling. */
export const CORRIDOR_BACKGROUND_COLOR = '#1e1e2e';

/** Fill color of floor and ceiling. */
export const CORRIDOR_WALL_COLOR = '#45475a';

/** Color of the scrolling stripes that make movement visible. */
export const CORRIDOR_STRIPE_COLOR = '#585b70';

/** Duration of one fixed simulation step (60 updates per second). */
export const FIXED_STEP_SEC = 1 / 60;

/** Upper bound for elapsed time per frame, prevents a spiral of death after tab switches. */
export const MAX_FRAME_TIME_SEC = 0.25;

/**
 * Largest delay between an input event's timestamp and its handler that is taken at face
 * value. Longer or negative delays come from coarsened timers (e.g. Firefox with
 * resistFingerprinting); the press then counts at the handler.
 */
export const MAX_INPUT_LAG_SEC = 0.1;

/** Fill color of the player cube. */
export const PLAYER_COLOR = '#f38ba8';

/** Downward acceleration while the player is in the air. */
export const GRAVITY_PX_PER_SEC2 = 2400;

/** Upward start speed of a jump. Peak height is v² / (2 * g) = 133 px. */
export const JUMP_VELOCITY_PX_PER_SEC = 800;

/** How long a slide lasts after pressing the key once. */
export const SLIDE_DURATION_SEC = 0.5;

/** Height of the flattened cube while sliding. */
export const SLIDE_HEIGHT_PX = 20;

/** How long the attack stays visible after pressing the key once. */
export const ATTACK_DURATION_SEC = 0.2;

/** Reach of the attack in front of the cube. */
export const ATTACK_RANGE_PX = 40;

/** Height of the attack area, centered on the cube. */
export const ATTACK_HEIGHT_PX = 16;

/** Fill color of the attack area. */
export const ATTACK_COLOR = '#f9e2af';

/** Width of every obstacle, same as the player. */
export const OBSTACLE_WIDTH_PX = 40;

/** Height of floor obstacles; well below the jump peak of ~133 px. */
export const FLOOR_OBSTACLE_HEIGHT_PX = 40;

/** Free space between a ceiling obstacle and the floor; fits a sliding but not a standing cube. */
export const CEILING_OBSTACLE_GAP_PX = 30;

/** Height of the mid target; reaches above the jump peak so it cannot be jumped over. */
export const MIDDLE_OBSTACLE_HEIGHT_PX = 180;

/** Free space below the mid target; smaller than the slide height so sliding under it fails. */
export const MIDDLE_OBSTACLE_GAP_PX = 10;

/** Fill color of obstacles on the floor (jump). */
export const FLOOR_OBSTACLE_COLOR = '#89b4fa';

/** Fill color of obstacles hanging from the ceiling (slide). */
export const CEILING_OBSTACLE_COLOR = '#a6e3a1';

/** Fill color of destructible targets at mid height (attack). */
export const MIDDLE_OBSTACLE_COLOR = '#cba6f7';

/** Fill color of an obstacle after it hit the player. */
export const OBSTACLE_HIT_COLOR = '#d20f39';

/** Width of a beat marker on the floor; it reaches the player's center exactly on the press time. */
export const BEAT_CUE_MARKER_WIDTH_PX = 6;

/** Height of a beat marker, measured down from the top of the floor. */
export const BEAT_CUE_MARKER_HEIGHT_PX = 16;

/** Gap between the top of the floor and the beat markers. */
export const BEAT_CUE_MARKER_TOP_GAP_PX = 6;

/** Color of the fixed target notch below the player that the markers run into. */
export const BEAT_CUE_TARGET_COLOR = '#bac2de';

/** How long the floor below the player flashes after a press time; fades out linearly. */
export const BEAT_CUE_FLASH_SEC = 0.15;

/** Extra width of the flash on each side of the player. */
export const BEAT_CUE_FLASH_PADDING_PX = 8;

/** Height of the flash, measured down from the top of the floor. */
export const BEAT_CUE_FLASH_HEIGHT_PX = 28;

/** Largest distance between press and beat that is still rated perfect. */
export const RATING_PERFECT_SEC = 0.04;

/**
 * Largest distance between press and beat that is still rated good; about the narrowest press
 * window in play (slide at the lowest scroll speed). Further away is missed, which is not shown.
 */
export const RATING_GOOD_SEC = 0.09;

/** Presses further than this from every unrated obstacle get no rating at all. */
export const RATING_SEARCH_RADIUS_SEC = 0.25;

/** How long a rating stays visible; it fades out and rises meanwhile. */
export const RATING_DISPLAY_SEC = 0.5;

/** Distance the rating text rises while it fades out. */
export const RATING_RISE_PX = 20;

/** Baseline of the rating text when it appears; above the jump peak, so the cube never covers it. */
export const RATING_TEXT_Y_PX = 240;

/** Font of the rating text. */
export const RATING_FONT = 'bold 22px sans-serif';

/** Text color of a perfect rating. */
export const RATING_PERFECT_COLOR = '#f9e2af';

/** Text color of a good rating. */
export const RATING_GOOD_COLOR = '#a6e3a1';

/** Height of the tucked cube while in the air; shrinks from the bottom. */
export const JUMP_HEIGHT_PX = 20;

/** Lives a player has before they are dead. */
export const STARTING_LIVES = 5;

/** Edge length of one life icon in the HUD. */
export const HUD_LIFE_SIZE_PX = 20;

/** Space between two life icons. */
export const HUD_LIFE_GAP_PX = 8;

/** Distance of the HUD from the canvas edges. */
export const HUD_MARGIN_PX = 16;

/** Color of a life the player still has. */
export const HUD_LIFE_COLOR = PLAYER_COLOR;

/** Color of a life that is already lost. */
export const HUD_LIFE_LOST_COLOR = '#585b70';

/** Height of the song progress bar along the top edge of the canvas. */
export const HUD_PROGRESS_HEIGHT_PX = 4;

/** Color of the part of the song that has been played. */
export const HUD_PROGRESS_COLOR = PLAYER_COLOR;

/** Color of the part of the song that is still ahead. */
export const HUD_PROGRESS_TRACK_COLOR = HUD_LIFE_LOST_COLOR;

/** Time the dead cube freeezes in place before it hops, like a classic plattformer death. */
export const DEATH_PAUSE_SEC = 0.5;

/** Upward start speed of the death hop. Peak height is v² / (2 * g) = 102 px. */
export const DEATH_HOP_VELOCITY_PX_PER_SEC = 700;
