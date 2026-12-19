import {
  ATTACK_COLOR,
  ATTACK_HEIGHT_PX,
  ATTACK_RANGE_PX,
  CANVAS_HEIGHT_PX,
  DEATH_HOP_VELOCITY_PX_PER_SEC,
  DEATH_PAUSE_SEC,
  FLOOR_HEIGHT_PX,
  JUMP_HEIGHT_PX,
  PLAYER_COLOR,
  PLAYER_SIZE_PX,
  PLAYER_X_PX,
  SLIDE_HEIGHT_PX,
  STARTING_LIVES,
} from '../config/constants';
import type { Rect } from './collision';
import { DEFAULT_PHYSICS, type PhysicsSettings } from './physics';

/** Top edge of the player while standing on the floor. */
const PLAYER_GROUND_Y_PX = CANVAS_HEIGHT_PX - FLOOR_HEIGHT_PX - PLAYER_SIZE_PX;

/** Factor of the gravity term in s = v * t + ½ * g * t². */
const HALF = 0.5;

/**
 * Player cube. It always stays at the same x position; the world
 * moves towards it instead.
 */
export class Player {
  /** Top edge of the cube; canvas y grows downwards. */
  private yPx = PLAYER_GROUND_Y_PX;

  /** Vertical speed; negative means moving up. */
  private velocityYPxPerSec = 0;

  /** Remaining slide time; 0 means not sliding. */
  private slideTimeLeftSec = 0;

  /** Remaining attack time; 0 means not attacking. */
  private attackTimeLeftSec = 0;

  /** Remaining lives, 0 means game over. */
  private livesLeft: number;

  /** Remaining freeze time of the death animation before the hop. */
  private deathPauseLeftSec = 0;

  /**
   * @param context - 2D context of the game.
   * @param lives - Lives to start with; a debug seek carries them over.
   * @param physics - Jump, slide and attack values; the debug view can change them later.
   */
  constructor(
    private context: CanvasRenderingContext2D,
    lives: number = STARTING_LIVES,
    private physics: Readonly<PhysicsSettings> = DEFAULT_PHYSICS,
  ) {
    this.livesLeft = lives;
  }

  /**
   * Replaces the physics; takes effect from the next step, a running jump continues with it.
   *
   * @param physics - New jump, slide and attack values.
   */
  setPhysics(physics: Readonly<PhysicsSettings>): void {
    this.physics = physics;
  }

  /** Remaining lives of the current run. */
  get lives(): number {
    return this.livesLeft;
  }

  /** Whether the player has no lives left. */
  get isDead(): boolean {
    return this.livesLeft === 0;
  }

  /** Removes one life; never drops below 0. The last life starts the death animation. */
  loseLife(): void {
    this.livesLeft = Math.max(0, this.livesLeft - 1);
    if (!this.isDead) return;

    this.slideTimeLeftSec = 0;
    this.attackTimeLeftSec = 0;
    this.deathPauseLeftSec = DEATH_PAUSE_SEC;
    // Applied once the pause is over; the cube hops up and then falls through the floor.
    this.velocityYPxPerSec = -DEATH_HOP_VELOCITY_PX_PER_SEC;
  }

  /** Whether the dead cube has fallen out of the bottom of the canvas. */
  get hasFallenOut(): boolean {
    return this.isDead && this.yPx >= CANVAS_HEIGHT_PX;
  }

  /** Whether the cube currently stands on the floor. */
  private get isOnGround(): boolean {
    return this.yPx >= PLAYER_GROUND_Y_PX;
  }

  /**
   * Starts a jump; ignored while already in the air (no double jump).
   *
   * @param ageSec - How long ago the key was pressed; the jump is advanced by that much, so
   *   it moves as if it had started on the press and not on the step that handles it.
   */
  jump(ageSec = 0): void {
    if (!this.isOnGround) return;
    this.slideTimeLeftSec = 0;
    this.velocityYPxPerSec = -this.physics.jumpVelocityPxPerSec;
    // Without an age the cube still stands on the floor, where the landing snap would undo the jump.
    if (ageSec > 0) this.moveAirborne(ageSec);
  }

  /** Whether the cube is currently flattened. */
  private get isSliding(): boolean {
    return this.slideTimeLeftSec > 0;
  }

  /**
   * Starts a slide; only possible on the floor.
   *
   * @param ageSec - How long ago the key was pressed; that much of the slide is already used up.
   */
  slide(ageSec = 0): void {
    if (!this.isOnGround) return;
    this.slideTimeLeftSec = Math.max(0, this.physics.slideDurationSec - ageSec);
  }

  /** Whether the attack is currently active. */
  private get isAttacking(): boolean {
    return this.attackTimeLeftSec > 0;
  }

  /**
   * Starts an attack; works on the floor and in the air.
   *
   * @param ageSec - How long ago the key was pressed; that much of the attack is already used up.
   */
  attack(ageSec = 0): void {
    this.attackTimeLeftSec = Math.max(0, this.physics.attackDurationSec - ageSec);
  }

  /**
   * Applies gravity and moves the cube vertically.
   *
   * @param deltaSec - Duration of the step in seconds.
   */
  update(deltaSec: number): void {
    if (this.isDead) {
      this.updateDeath(deltaSec);
      return;
    }
    this.slideTimeLeftSec = Math.max(0, this.slideTimeLeftSec - deltaSec);
    this.attackTimeLeftSec = Math.max(0, this.attackTimeLeftSec - deltaSec);

    if (this.isOnGround && this.velocityYPxPerSec >= 0) return;
    this.moveAirborne(deltaSec);
  }

  /**
   * Moves the cube under gravity and lands it on the floor.
   *
   * @param deltaSec - Time to move by.
   */
  private moveAirborne(deltaSec: number): void {
    this.integrateGravity(deltaSec);
    // Snap to the floor so the cube never sinks into it after landing.
    if (this.yPx >= PLAYER_GROUND_Y_PX) {
      this.yPx = PLAYER_GROUND_Y_PX;
      this.velocityYPxPerSec = 0;
    }
  }

  /**
   * Exact motion under constant gravity: position first with the old speed plus the
   * gravity term, then the speed. Unlike an Euler step this puts the jump peak exactly at
   * v / g and at v² / (2 * g), which the obstacle lead relies on.
   *
   * @param deltaSec - Time to move by.
   */
  private integrateGravity(deltaSec: number): void {
    const gravityPxPerSec2 = this.physics.gravityPxPerSec2;
    this.yPx += this.velocityYPxPerSec * deltaSec + HALF * gravityPxPerSec2 * deltaSec * deltaSec;
    this.velocityYPxPerSec += gravityPxPerSec2 * deltaSec;
  }

  /**
   * Death animation: freezes in place, then falls with gravity and ignores the floor.
   *
   * @param deltaSec - Duration of the step in seconds.
   */
  private updateDeath(deltaSec: number): void {
    if (this.deathPauseLeftSec > 0) {
      this.deathPauseLeftSec = Math.max(0, this.deathPauseLeftSec - deltaSec);
      return;
    }
    this.integrateGravity(deltaSec);
  }

  /**
   * Body of the cube; flattened while sliding, tucked while in the air.
   *
   * @returns Rectangle in canvas pixels.
   */
  getHitbox(): Rect {
    // The dead cube keeps its full shape, also below the floor line.
    if (this.isDead) {
      return { xPx: PLAYER_X_PX, yPx: this.yPx, widthPx: PLAYER_SIZE_PX, heightPx: PLAYER_SIZE_PX };
    }
    if (!this.isOnGround) {
      // Tucked: the top edge stays, the bottom pulls up towards the middle.
      return { xPx: PLAYER_X_PX, yPx: this.yPx, widthPx: PLAYER_SIZE_PX, heightPx: JUMP_HEIGHT_PX };
    }
    const heightPx = this.isSliding ? SLIDE_HEIGHT_PX : PLAYER_SIZE_PX;
    return {
      xPx: PLAYER_X_PX,
      // Sliding shrinks the cube from the top, so it stays on the floor.
      yPx: this.yPx + PLAYER_SIZE_PX - heightPx,
      widthPx: PLAYER_SIZE_PX,
      heightPx,
    };
  }

  /**
   * Area in front of the cube that destroys mid targets.
   *
   * @returns Rectangle in canvas pixels, or null while not attacking.
   */
  getAttackBox(): Rect | null {
    if (!this.isAttacking) return null;
    const body = this.getHitbox();
    const centerYPx = body.yPx + body.heightPx / 2;
    return {
      xPx: body.xPx + body.widthPx,
      yPx: centerYPx - ATTACK_HEIGHT_PX / 2,
      widthPx: ATTACK_RANGE_PX,
      heightPx: ATTACK_HEIGHT_PX,
    };
  }

  /** Draws the player at its current height, plus the attack if active. */
  render(): void {
    const body = this.getHitbox();
    this.context.fillStyle = PLAYER_COLOR;
    this.context.fillRect(body.xPx, body.yPx, body.widthPx, body.heightPx);

    const attack = this.getAttackBox();
    if (attack) {
      this.context.fillStyle = ATTACK_COLOR;
      this.context.fillRect(attack.xPx, attack.yPx, attack.widthPx, attack.heightPx);
    }
  }
}
