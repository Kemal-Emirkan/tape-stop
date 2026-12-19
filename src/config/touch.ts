/** Distance a finger must travel up or down on the game before it counts as a swipe. */
export const SWIPE_MIN_DISTANCE_PX = 30;

/**
 * Longest touch that still counts as a tap (attack). Longer touches without a swipe do
 * nothing, so resting a finger on the screen does not attack.
 */
export const TAP_MAX_DURATION_MS = 250;

/** How long a pad stays lit after it was hit, so short taps are visible too. */
export const PAD_FLASH_MS = 120;
