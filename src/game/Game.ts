import {
  CANVAS_WIDTH_PX,
  MAX_FRAME_TIME_SEC,
  MAX_INPUT_LAG_SEC,
  MIN_SCROLL_SPEED_PX_PER_SEC,
  OBSTACLE_WIDTH_PX,
  STARTING_LIVES,
} from '../config/constants';
import { KEY_BINDINGS, type PlayerAction } from '../config/keyBindings';
import type { LevelMap, ObstacleType } from '../audio/level/types';
import { Hud } from '../ui/Hud';
import { renderBeatCue } from './beatCue';
import { rectsOverlap, type Rect } from './collision';
import { Corridor } from './Corridor';
import { Obstacle } from './Obstacle';
import { DEFAULT_PHYSICS, getActionLeadSec, type PhysicsSettings } from './physics';
import { Player } from './Player';
import { createConstantScrollProfile, type ScrollProfile } from './scrollProfile';
import { isShownRating, ratePress, renderRating, type ShownRating } from './timingRating';

/** Reverse lookup of KEY_BINDINGS: key code -> action. */
const ACTION_BY_KEY = new Map<string, PlayerAction>(
  Object.entries(KEY_BINDINGS).map(([action, code]) => [code, action as PlayerAction]),
);

/**
 * Longest time an obstacle needs to cross the canvas; obstacles are spawned this early.
 * Computed with the lowest speed, so it holds for every scroll profile.
 */
const SPAWN_LOOKAHEAD_SEC = CANVAS_WIDTH_PX / MIN_SCROLL_SPEED_PX_PER_SEC;

/** Lives an immortal player never drops below. */
const IMMORTAL_MIN_LIVES = 1;

/** Converts event timestamps (ms) to seconds. */
const MS_PER_SEC = 1000;

/** Actions whose timing against the beat matters; they wait for the next step with their press time. */
type TimedAction = Extract<PlayerAction, 'jump' | 'slide' | 'attack'>;

/** A timed action that has been pressed but not yet handed to the player. */
interface PendingPress {
  action: TimedAction;
  /** Song time of the key press. */
  pressTimeSec: number;
}

/** One obstacle as the debug overlay sees it. */
export interface ObstacleDebugInfo {
  type: ObstacleType;
  timeSec: number;
  rect: Rect;
  isDestroyed: boolean;
  hasHit: boolean;
}

/** Read-only view of the current step for the debug overlay. */
export interface GameDebugSnapshot {
  songTimeSec: number;
  lives: number;
  isImmortal: boolean;
  isMeasuring: boolean;
  playerHitbox: Rect;
  attackBox: Rect | null;
  obstacles: readonly ObstacleDebugInfo[];
}

/**
 * Central game object: owns all game objects, handles input and
 * runs their update and renderer steps once per loop iteration.
 */
export class Game {
  private corridor: Corridor;
  private player: Player;
  private hud: Hud;
  private isPaused: boolean;
  private obstacles: Obstacle[];

  /** Whether a song run is active; false while the main menu is shown. */
  private isRunning: boolean;

  /** Song time of the current step; obstacles and corridor are placed by it. Frozen on pause and death. */
  private songTimeSec = 0;

  /** Obstacles of the current song; empty while no run is active. */
  private level: LevelMap = [];

  /** Index of the first spawn in `level` that has no Obstacle yet. */
  private nextSpawnIndex = 0;

  /** Set once the dead cube has left the canvas; the run stands still from then on. */
  private isGameOver = false;

  /** Set once the song has been survived to its end; the run stands still from then on. */
  private isWon = false;

  /** Debug pause: freezes the run like the pause, but without the pause menu. */
  private isDebugHeld = false;

  /**
   * Debug immortality: the last life is never lost, so hits keep punishing at the strongest
   * level instead of ending the run. Survives restarts on purpose.
   */
  private isImmortal = false;

  /**
   * Debug measure mode: no collisions at all, so no hit slows the music down while the
   * player taps along to measure the sync. Survives restarts on purpose.
   */
  private isMeasuring = false;

  /** Player physics; the debug view can change it, otherwise it stays the configured default. */
  private physics: Readonly<PhysicsSettings> = DEFAULT_PHYSICS;

  /** Debug: told about every jump, slide and attack that reaches the player; null without it. */
  private onPlayerAction: ((action: TimedAction, pressTimeSec: number) => void) | null = null;

  /** Presses since the last step; the next step hands them to the player. */
  private pendingPresses: PendingPress[] = [];

  /** Scroll speed over the song; a constant one while no run is active. */
  private scrollProfile: ScrollProfile = createConstantScrollProfile();

  /** Latest timing rating, shown above the player until it has faded out. */
  private shownRating: ShownRating | null = null;

  /**
   * Creates all game objects and starts listening for keyboard input.
   *
   * @param context - 2D context of the game canvas.
   * @param onPauseChange - Called whenever the game is paused or resumed.
   * @param onRestart - Called when the player presses the restart key.
   * @param onHit - Called when the player loses a life but is still alive.
   * @param onDeath - Called once when the player loses their last life, with the obstacle type.
   * @param onGameOver - Called once when the death animation has finished.
   * @param getSongTimeSec - Returns the current song position; obstacles follow it.
   * @param isSongFinished - Returns true once the song has played to its end.
   * @param onWin - Called once when the song ends with the player still alive.
   * @param getProgressRatio - Returns the played share of the song, 0–1, for the HUD.
   */
  constructor(
    private context: CanvasRenderingContext2D,
    private onPauseChange: (isPaused: boolean) => void,
    private onRestart: () => void,
    private onHit: (obstacleType: ObstacleType, livesLeft: number) => void,
    private onDeath: (obstacleType: ObstacleType) => void,
    private onGameOver: () => void,
    private getSongTimeSec: () => number,
    private isSongFinished: () => boolean,
    private onWin: (livesLeft: number) => void,
    private getProgressRatio: () => number,
  ) {
    this.corridor = new Corridor(context, this.scrollProfile);
    this.player = new Player(context);
    this.hud = new Hud(context);
    this.obstacles = [];
    this.isPaused = false;
    this.isRunning = false;
    this.resetRun();
    this.listenForInput();
  }

  /**
   * Starts a fresh run from the beginning, also from a paused or dead state.
   * Does not notify onPauseChange, the caller handles menus and music itself.
   *
   * @param level - Obstacles of the song that is about to play.
   * @param scrollProfile - Scroll speed over that song.
   */
  start(level: LevelMap, scrollProfile: ScrollProfile): void {
    this.level = level;
    this.scrollProfile = scrollProfile;
    this.resetRun();
    this.isPaused = false;
    this.isDebugHeld = false;
    this.isRunning = true;
  }

  /** Ends the current run and resets it, so the menu shows a fresh scene behind it. */
  stop(): void {
    this.level = [];
    this.scrollProfile = createConstantScrollProfile();
    this.resetRun();
    this.isPaused = false;
    this.isDebugHeld = false;
    this.isRunning = false;
  }

  /** Puts every game object back to the start of a run. */
  private resetRun(): void {
    this.corridor = new Corridor(this.context, this.scrollProfile);
    this.player = new Player(this.context, STARTING_LIVES, this.physics);
    this.obstacles = [];
    this.pendingPresses = [];
    this.shownRating = null;
    this.songTimeSec = 0;
    this.nextSpawnIndex = 0;
    this.isGameOver = false;
    this.isWon = false;
    this.spawnUpcoming();
  }

  /**
   * Pauses or resumes the game and notifies the listener.
   *
   * @param isPaused - True to pause, false to resume.
   */
  setPaused(isPaused: boolean): void {
    this.isPaused = isPaused;
    this.onPauseChange(isPaused);
  }

  /** Toggles between paused and running. */
  private togglePause(): void {
    this.setPaused(!this.isPaused);
  }

  /** Whether the debug pause currently holds the run. */
  get debugHeld(): boolean {
    return this.isDebugHeld;
  }

  /**
   * Freezes or releases the run for the debug pause; does not notify onPauseChange,
   * so no menu appears. The caller pauses the music itself.
   *
   * @param isHeld - True to freeze, false to release.
   */
  setDebugHeld(isHeld: boolean): void {
    this.isDebugHeld = isHeld;
  }

  /** Whether debug immortality is on. */
  get immortal(): boolean {
    return this.isImmortal;
  }

  /**
   * Turns debug immortality on or off; does not give back lives already lost.
   *
   * @param isImmortal - True to keep the last life on every hit.
   */
  setImmortal(isImmortal: boolean): void {
    this.isImmortal = isImmortal;
  }

  /** Whether the debug measure mode is on. */
  get measuring(): boolean {
    return this.isMeasuring;
  }

  /**
   * Turns the debug measure mode on or off: obstacles pass through the player without a hit.
   *
   * @param isMeasuring - True to ignore all collisions.
   */
  setMeasuring(isMeasuring: boolean): void {
    this.isMeasuring = isMeasuring;
  }

  /**
   * Whether debug pause and seeking are allowed: only in a running run, outside the
   * pause menu, and neither after death nor after a win. A seek there would have to undo
   * the tape stop and hand out lives, which is a restart and not a jump.
   *
   * @returns True if the debug navigation may act.
   */
  canDebugNavigate(): boolean {
    return (
      this.isRunning && !this.isPaused && !this.isGameOver && !this.isWon && !this.player.isDead
    );
  }

  /**
   * Debug jump: puts the run at a song time. The player starts fresh but keeps their lives;
   * the obstacles are rebuilt for the visible stretch only, already passed ones are left out.
   *
   * @param timeSec - Song time to show; the caller seeks the music to the same time.
   */
  seekTo(timeSec: number): void {
    if (!this.canDebugNavigate()) return;

    this.songTimeSec = timeSec;
    this.player = new Player(this.context, this.player.lives, this.physics);
    this.pendingPresses = [];
    this.shownRating = null;
    this.corridor.update(this.songTimeSec);
    this.rebuildObstacles();
  }

  /**
   * Debug tuning: replaces the level of the running song, e.g. after the generator settings
   * changed. The obstacles in view are rebuilt at once; the player keeps going. In the main
   * menu or after the end of a run only the level is stored.
   *
   * @param level - New obstacles of the current song.
   * @param scrollProfile - Scroll speed over the song; changes when the song is analyzed again.
   */
  setLevel(level: LevelMap, scrollProfile: ScrollProfile): void {
    this.level = level;
    if (!this.isRunActive) return;
    this.scrollProfile = scrollProfile;
    this.corridor = new Corridor(this.context, scrollProfile);
    this.corridor.update(this.songTimeSec);
    this.rebuildObstacles();
  }

  /**
   * Debug tuning: replaces the player physics. A running jump continues with the new values;
   * the obstacles in view move to the new action lead. Kept across restarts.
   *
   * @param physics - New jump, slide and attack values.
   */
  setPhysics(physics: Readonly<PhysicsSettings>): void {
    this.physics = physics;
    this.player.setPhysics(physics);
    if (this.isRunActive) this.rebuildObstacles();
  }

  /**
   * Debug: registers a listener for every jump, slide and attack the player performs
   * during a run, e.g. to measure the tap offset against the beats.
   *
   * @param listener - Called with the action and the song time of its press, or null to remove it.
   */
  setPlayerActionListener(
    listener: ((action: TimedAction, pressTimeSec: number) => void) | null,
  ): void {
    this.onPlayerAction = listener;
  }

  /** Whether a run is going on (also paused) and has not ended by death or win. */
  private get isRunActive(): boolean {
    return this.isRunning && !this.isGameOver && !this.isWon && !this.player.isDead;
  }

  /**
   * Recreates the obstacles around the current song time from the level, so a changed
   * level or action lead shows at once. Rebuilt obstacles start untouched.
   */
  private rebuildObstacles(): void {
    this.obstacles = [];
    // One canvas width back at the lowest speed covers every obstacle that can still be on
    // the canvas; dropPassedObstacles removes the rest.
    this.nextSpawnIndex = this.findFirstSpawnIndex(this.songTimeSec - SPAWN_LOOKAHEAD_SEC);
    this.spawnUpcoming();
    this.dropPassedObstacles();
  }

  /**
   * Binary search over the level, which is sorted by time.
   *
   * @param fromSec - Earliest spawn time of interest.
   * @returns Index of the first spawn at or after fromSec, or the level length if there is none.
   */
  private findFirstSpawnIndex(fromSec: number): number {
    let low = 0;
    let high = this.level.length;
    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      const spawn = this.level[mid];
      if (spawn !== undefined && spawn.timeSec < fromSec) low = mid + 1;
      else high = mid;
    }
    return low;
  }

  /** Drops obstacles that have left the canvas on the left. */
  private dropPassedObstacles(): void {
    this.obstacles = this.obstacles.filter(
      (obstacle) => obstacle.getRect(this.songTimeSec).xPx + OBSTACLE_WIDTH_PX >= 0,
    );
  }

  /** Creates an Obstacle for every spawn of the level that reaches the canvas within the lookahead. */
  private spawnUpcoming(): void {
    let spawn = this.level[this.nextSpawnIndex];
    while (spawn !== undefined && spawn.timeSec <= this.songTimeSec + SPAWN_LOOKAHEAD_SEC) {
      // The attack lead depends on the speed, so it is computed for each obstacle's beat.
      const leadSec = getActionLeadSec(
        this.physics,
        this.scrollProfile.getSpeedPxPerSec(spawn.timeSec),
      )[spawn.type];
      this.obstacles.push(
        new Obstacle(spawn.type, spawn.timeSec, this.context, leadSec, this.scrollProfile),
      );
      this.nextSpawnIndex++;
      spawn = this.level[this.nextSpawnIndex];
    }
  }

  /**
   * Advances the game state by one fixed simulation step.
   * Does nothing before the start, while paused (also by the debug pause), or after game over.
   * After death the world keeps following the song time, which runs down with the tape stop.
   *
   * @param deltaSec - Duration of the step in seconds.
   */
  update(deltaSec: number): void {
    if (!this.isRunning || this.isPaused || this.isDebugHeld || this.isGameOver || this.isWon) {
      return;
    }
    this.songTimeSec = this.getSongTimeSec();

    // A dead player never wins; the game over follows once the cube has fallen out.
    if (!this.player.isDead && this.isSongFinished()) {
      this.isWon = true;
      this.onWin(this.player.lives);
      return;
    }

    this.spawnUpcoming();
    this.dropPassedObstacles();

    this.corridor.update(this.songTimeSec);
    // TODO(#13): decide in playtests whether player physics should follow the song time too.
    this.player.update(deltaSec);
    this.applyPendingPresses();

    if (!this.player.isDead) {
      if (!this.isMeasuring) this.checkCollisions();
    } else if (this.player.hasFallenOut) {
      this.isGameOver = true;
      this.onGameOver();
    }
  }

  /**
   * Hands the presses since the last step to the player, each advanced by its age, so the
   * action stands where it would be had it started on the press and not on this step.
   * Without this, a press would act up to one step early or late depending on when it fell
   * between two steps, which moves the press window off the beat.
   * The age is song time; while a hit slows the music it differs slightly from the real
   * time the player physics run on (see #13), well below a step.
   */
  private applyPendingPresses(): void {
    const presses = this.pendingPresses;
    this.pendingPresses = [];
    if (this.player.isDead) return;

    for (const press of presses) {
      const ageSec = Math.min(
        Math.max(this.songTimeSec - press.pressTimeSec, 0),
        MAX_FRAME_TIME_SEC,
      );
      switch (press.action) {
        case 'jump':
          this.player.jump(ageSec);
          break;
        case 'slide':
          this.player.slide(ageSec);
          break;
        case 'attack':
          this.player.attack(ageSec);
          break;
      }
    }
  }

  /**
   * Song time of a key press. With the event's timestamp the time between the event and
   * its handler is taken off, unless that delay is implausible.
   *
   * @param eventTimeStampMs - Event.timeStamp of the input, if known.
   * @returns Song time of the press in seconds.
   */
  private getPressTimeSec(eventTimeStampMs: number | undefined): number {
    const nowSongTimeSec = this.getSongTimeSec();
    if (eventTimeStampMs === undefined) return nowSongTimeSec;
    const lagSec = (performance.now() - eventTimeStampMs) / MS_PER_SEC;
    if (lagSec < 0 || lagSec > MAX_INPUT_LAG_SEC) return nowSongTimeSec;
    return nowSongTimeSec - lagSec;
  }

  /**
   * Destroys mid targets hit by the attack, then marks obstacles that touch the player.
   * The attack is checked first so that a hit in the same step goes in the player's favor.
   */
  private checkCollisions(): void {
    const body = this.player.getHitbox();
    const attack = this.player.getAttackBox();

    for (const obstacle of this.obstacles) {
      if (obstacle.isDestroyed || obstacle.hasHit) continue;
      const rect = obstacle.getRect(this.songTimeSec);

      if (attack && obstacle.type === 'middle' && rectsOverlap(attack, rect)) {
        obstacle.isDestroyed = true;
        continue;
      }

      if (rectsOverlap(body, rect)) {
        obstacle.hasHit = true;
        // Immortal: the hit still punishes, at the level of the last life.
        if (!this.isImmortal || this.player.lives > IMMORTAL_MIN_LIVES) this.player.loseLife();
        if (this.player.isDead) {
          this.onDeath(obstacle.type);
          return;
        }
        this.onHit(obstacle.type, this.player.lives);
      }
    }
  }

  /**
   * Rates a press against the beat of the obstacle it was meant for and shows the result.
   * Feedback only: hits are still decided by the collisions alone.
   *
   * @param action - Jump, slide or attack that was pressed.
   * @param pressTimeSec - Song time of the press, as the physics times it.
   */
  private rateTiming(action: TimedAction, pressTimeSec: number): void {
    const rating = ratePress(this.obstacles, action, pressTimeSec);
    if (rating !== null && isShownRating(rating)) this.shownRating = { rating, pressTimeSec };
  }

  /** Draws the current game state; later objects are drawn on top. */
  render(): void {
    const { width, height } = this.context.canvas;
    this.context.clearRect(0, 0, width, height);
    this.corridor.render();
    renderBeatCue(this.context, this.obstacles, this.songTimeSec, this.scrollProfile);
    for (const obstacle of this.obstacles) {
      if (!obstacle.isDestroyed) obstacle.render(this.songTimeSec);
    }
    this.player.render();
    renderRating(this.context, this.shownRating, this.songTimeSec);
    this.hud.render(this.player.lives, this.getProgressRatio());
  }

  /**
   * Copies what the debug overlay draws; the game itself never reads it.
   *
   * @returns Song time, player boxes and active obstacles of the current step.
   */
  getDebugSnapshot(): GameDebugSnapshot {
    return {
      songTimeSec: this.songTimeSec,
      lives: this.player.lives,
      isImmortal: this.isImmortal,
      isMeasuring: this.isMeasuring,
      playerHitbox: this.player.getHitbox(),
      attackBox: this.player.getAttackBox(),
      obstacles: this.obstacles.map((obstacle) => ({
        type: obstacle.type,
        timeSec: obstacle.timeSec,
        rect: obstacle.getRect(this.songTimeSec),
        isDestroyed: obstacle.isDestroyed,
        hasHit: obstacle.hasHit,
      })),
    };
  }

  /** Maps key presses to game actions; held keys only trigger once. */
  private listenForInput(): void {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const action = ACTION_BY_KEY.get(e.code);
      if (action) this.performAction(action, e.timeStamp);
    });
  }

  /**
   * Carries out a player action from any input: keyboard, touch pads or gestures.
   * Jump, slide and attack take effect on the next step, timed from the press.
   * Does nothing outside a run; after death or win only restart works.
   *
   * @param action - Action to carry out.
   * @param eventTimeStampMs - Event.timeStamp of the input, to time the press more exactly.
   */
  performAction(action: PlayerAction, eventTimeStampMs?: number): void {
    if (!this.isRunning) return;

    // After death or win only restart works; the end screen offers the rest.
    if ((this.player.isDead || this.isWon) && action !== 'restart') return;
    const isFrozen = this.isPaused || this.isDebugHeld;
    if (isFrozen && action !== 'pause' && action !== 'restart') return;

    switch (action) {
      case 'jump':
      case 'slide':
      case 'attack': {
        const pressTimeSec = this.getPressTimeSec(eventTimeStampMs);
        this.pendingPresses.push({ action, pressTimeSec });
        this.onPlayerAction?.(action, pressTimeSec);
        this.rateTiming(action, pressTimeSec);
        break;
      }
      case 'pause':
        this.togglePause();
        break;
      case 'restart':
        this.onRestart();
        break;
      default: {
        // Fails to compile if a new PlayerAction has no case above.
        const unhandled: never = action;
        throw new Error(`Unhandled player action: ${unhandled}`);
      }
    }
  }
}
