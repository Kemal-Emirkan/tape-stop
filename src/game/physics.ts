import type { ObstacleType } from '../audio/level/types';
import {
  ATTACK_DURATION_SEC,
  ATTACK_RANGE_PX,
  FIXED_STEP_SEC,
  GRAVITY_PX_PER_SEC2,
  JUMP_VELOCITY_PX_PER_SEC,
  PLAYER_SIZE_PX,
  SLIDE_DURATION_SEC,
} from '../config/constants';

/**
 * Player physics that the debug view can tune at runtime. Everything else about the
 * player (sizes, colors) stays a plain constant.
 */
export interface PhysicsSettings {
  /** Downward acceleration while the player is in the air. */
  gravityPxPerSec2: number;
  /** Upward start speed of a jump. */
  jumpVelocityPxPerSec: number;
  /** How long a slide lasts after pressing the key once. */
  slideDurationSec: number;
  /** How long the attack stays active after pressing the key once. */
  attackDurationSec: number;
}

/** Physics of the game as configured; used whenever the debug view changes nothing. */
export const DEFAULT_PHYSICS: Readonly<PhysicsSettings> = {
  gravityPxPerSec2: GRAVITY_PX_PER_SEC2,
  jumpVelocityPxPerSec: JUMP_VELOCITY_PX_PER_SEC,
  slideDurationSec: SLIDE_DURATION_SEC,
  attackDurationSec: ATTACK_DURATION_SEC,
};

/**
 * Time between the key press an obstacle asks for and the moment it is centered on the
 * player. The level stores press times (the beat), so the player acts on the beat.
 * - floor: the cube is at the top of its jump (v / g).
 * - ceiling: the cube is halfway through its slide.
 * - middle: middle of the press window in which the attack destroys the target
 *   before it touches the cube, minus half a simulation step. Both edges of that window
 *   are only noticed on the next step: the last chance of the attack to reach the target
 *   (early edge) and the body contact (late edge). Unlike jump and slide, where both edges
 *   are body contacts, this moves the whole window half a step later, which the shift
 *   cancels.
 *
 * @param physics - Player physics the lead is computed for.
 * @param scrollSpeedPxPerSec - Scroll speed at the obstacle's beat; only the attack depends on it.
 * @returns Lead in seconds per obstacle type.
 */
export function getActionLeadSec(
  physics: PhysicsSettings,
  scrollSpeedPxPerSec: number,
): Record<ObstacleType, number> {
  return {
    floor: physics.jumpVelocityPxPerSec / physics.gravityPxPerSec2,
    ceiling: physics.slideDurationSec / 2,
    middle:
      (2 * PLAYER_SIZE_PX + ATTACK_RANGE_PX) / (2 * scrollSpeedPxPerSec) +
      physics.attackDurationSec / 2 -
      FIXED_STEP_SEC / 2,
  };
}

/**
 * Time an action keeps the player busy after its key press, so the next action is
 * reachable and does not spoil the current one.
 * - floor: the full jump, up and down (2 * v / g); in the air neither a jump nor a
 *   slide is possible. An attack would be, but whether it reaches its target from
 *   the air is not checked, so the attack waits for the landing too.
 * - ceiling: the whole slide, because a jump would cut the slide short.
 * - middle: the attack.
 *
 * @param physics - Player physics.
 * @returns Busy time in seconds per obstacle type.
 */
export function getActionBusySec(physics: PhysicsSettings): Record<ObstacleType, number> {
  return {
    floor: (2 * physics.jumpVelocityPxPerSec) / physics.gravityPxPerSec2,
    ceiling: physics.slideDurationSec,
    middle: physics.attackDurationSec,
  };
}
