import type { PreparedSong } from '../audio/level/prepareSong';
import { TAP_HISTORY_COUNT, TAP_MAX_OFFSET_SEC } from '../config/debug';
import { findClosestIndex } from './closestTime';

/** Median of a tap history, with the number of taps it is based on. */
export interface TapOffset {
  /** Median of press time minus beat time in seconds; positive means pressed after the beat. */
  medianSec: number;
  /** Number of taps in the history. */
  count: number;
}

/**
 * Measures how far key presses lie from the beats. Pressing along to the music shows the
 * gap between what is heard and the song time of the game: a positive median means the
 * player presses after the beat in game time, so the game runs ahead of the ear.
 * People tend to tap slightly early on their own, so a median of a few ms below 0 is normal.
 */
export class DebugTapMeter {
  /** Song times of every beat, ascending; skipped beats count, the player hears them too. */
  private beatTimesSec: readonly number[] = [];

  /** Offsets of the most recent taps, oldest first. */
  private offsetsSec: number[] = [];

  /**
   * Switches to a new song and forgets the taps of the old one.
   *
   * @param song - Loaded song, or null.
   */
  setSong(song: PreparedSong | null): void {
    this.beatTimesSec = (song?.decisions ?? []).map((decision) => decision.timeSec);
    this.clear();
  }

  /** Forgets all taps, e.g. after a restart or a changed sync offset. */
  clear(): void {
    this.offsetsSec = [];
  }

  /**
   * Records a key press if it lies close enough to a beat.
   *
   * @param timeSec - Song time of the press.
   */
  record(timeSec: number): void {
    const index = findClosestIndex(this.beatTimesSec, timeSec);
    const beatSec = index === null ? undefined : this.beatTimesSec[index];
    if (beatSec === undefined) return;
    const offsetSec = timeSec - beatSec;
    if (Math.abs(offsetSec) > TAP_MAX_OFFSET_SEC) return;

    this.offsetsSec.push(offsetSec);
    if (this.offsetsSec.length > TAP_HISTORY_COUNT) this.offsetsSec.shift();
  }

  /**
   * @returns Median and count of the recent taps, or null before the first tap.
   */
  getOffset(): TapOffset | null {
    const sorted = [...this.offsetsSec].sort((a, b) => a - b);
    const count = sorted.length;
    if (count === 0) return null;
    const middle = Math.floor(count / 2);
    const medianSec =
      count % 2 === 1
        ? (sorted[middle] ?? 0)
        : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
    return { medianSec, count };
  }
}
