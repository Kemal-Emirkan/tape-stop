import type { MusicPlayer } from '../audio/MusicPlayer';
import {
  DEBUG_KEY_BINDINGS,
  TIMELINE_LOCKED_CURSOR,
  TIMELINE_SEEK_CURSOR,
  TIMELINE_TOUCH_ACTION,
} from '../config/debug';
import type { Game } from '../game/Game';

/**
 * Debug navigation and debug keys: P freezes game and music without the pause menu;
 * I toggles immortality; M toggles the measure mode without collisions; clicking or dragging in the timeline jumps to that song position.
 * While dragging, the corridor follows live without sound; on release the run continues
 * there, or stays frozen if P was active.
 * Pointer events only store the target; the work happens once per frame in update().
 */
export class DebugNavigation {
  /** Whether a drag on the timeline is in progress. */
  private isScrubbing = false;

  /** Whether the debug pause was active before the drag; then the run stays frozen after it. */
  private wasHeldBeforeScrub = false;

  /** Song time the pointer points at and that has not been applied yet. */
  private pendingSeekSec: number | null = null;

  /**
   * @param canvas - Timeline canvas that receives the pointer events.
   * @param game - Game to freeze and to move.
   * @param musicPlayer - Player whose song position moves with the game.
   */
  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly game: Game,
    private readonly musicPlayer: MusicPlayer,
  ) {
    this.canvas.style.touchAction = TIMELINE_TOUCH_ACTION;
    this.listenForKey();
    this.listenForPointer();
  }

  /** Applies the latest pointer position and updates the cursor; call once per frame. */
  update(): void {
    this.canvas.style.cursor = this.game.canDebugNavigate()
      ? TIMELINE_SEEK_CURSOR
      : TIMELINE_LOCKED_CURSOR;
    this.applyPendingSeek();
  }

  /** Toggles debug pause, immortality and measure mode; ignored during a drag and where navigation is locked. */
  private listenForKey(): void {
    window.addEventListener('keydown', (e) => {
      if (e.repeat || this.isScrubbing || !this.game.canDebugNavigate()) return;
      if (e.code === DEBUG_KEY_BINDINGS.pause) this.setHeld(!this.game.debugHeld);
      else if (e.code === DEBUG_KEY_BINDINGS.immortal) this.game.setImmortal(!this.game.immortal);
      else if (e.code === DEBUG_KEY_BINDINGS.measure) this.game.setMeasuring(!this.game.measuring);
    });
  }

  /** Click or drag on the timeline: freeze on press, follow while dragging, continue on release. */
  private listenForPointer(): void {
    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.isScrubbing || !this.game.canDebugNavigate()) return;
      this.canvas.setPointerCapture(e.pointerId);
      this.isScrubbing = true;
      this.wasHeldBeforeScrub = this.game.debugHeld;
      // Paused before seeking, so the seeks during the drag stay silent and cheap.
      this.setHeld(true);
      this.pendingSeekSec = this.pointerToTimeSec(e);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.isScrubbing) return;
      this.pendingSeekSec = this.pointerToTimeSec(e);
    });

    const endScrub = (e: PointerEvent): void => {
      if (!this.isScrubbing) return;
      this.pendingSeekSec = this.pointerToTimeSec(e);
      this.applyPendingSeek();
      this.isScrubbing = false;
      if (!this.wasHeldBeforeScrub) this.setHeld(false);
    };
    this.canvas.addEventListener('pointerup', endScrub);
    this.canvas.addEventListener('pointercancel', endScrub);
  }

  /**
   * Freezes or releases game and music together.
   *
   * @param isHeld - True to freeze, false to continue.
   */
  private setHeld(isHeld: boolean): void {
    this.game.setDebugHeld(isHeld);
    if (isHeld) this.musicPlayer.pause();
    else this.musicPlayer.resume();
  }

  /** Moves music and game to the stored target, if there is one. */
  private applyPendingSeek(): void {
    if (this.pendingSeekSec === null) return;
    const timeSec = this.pendingSeekSec;
    this.pendingSeekSec = null;
    if (!this.game.canDebugNavigate()) return;

    this.musicPlayer.seek(timeSec);
    // Read back, so the game uses exactly the clamped position of the music.
    this.game.seekTo(this.musicPlayer.getSongTimeSec());
  }

  /**
   * Converts the pointer x position, measured on the CSS size of the canvas, to song time.
   *
   * @param e - Pointer event on the timeline.
   * @returns Song time in seconds, clamped into the song.
   */
  private pointerToTimeSec(e: PointerEvent): number {
    const rect = this.canvas.getBoundingClientRect();
    const ratio = rect.width === 0 ? 0 : (e.clientX - rect.left) / rect.width;
    return Math.min(Math.max(ratio, 0), 1) * this.musicPlayer.getDurationSec();
  }
}
