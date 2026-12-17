import { STRINGS } from '../config/strings';
import type { LoadStage } from '../ui/MediaPicker';

/** Element the step list is appended to; the media picker in the main menu. */
const PARENT_ID = 'media-picker';

/** Id of the step list; styled in index.html. */
const LIST_ID = 'debug-load';

/** Converts a ratio (0–1) to percent. */
const PERCENT_PER_RATIO = 100;

/** Every loading step in the order it runs; the list shows them all from the start. */
const STAGE_ORDER: readonly LoadStage[] = [
  'reading',
  'mixing',
  'features',
  'onsets',
  'tempo',
  'bands',
  'level',
];

const STAGE_LABEL: Readonly<Record<LoadStage, string>> = {
  reading: STRINGS.debugLoadReading,
  mixing: STRINGS.debugLoadMixing,
  features: STRINGS.debugLoadFeatures,
  onsets: STRINGS.debugLoadOnsets,
  tempo: STRINGS.debugLoadTempo,
  bands: STRINGS.debugLoadBands,
  level: STRINGS.debugLoadLevel,
};

/** Marker, name and value cell of one step row. */
interface StageRow {
  marker: HTMLElement;
  value: HTMLElement;
}

/**
 * @param durationMs - Duration in milliseconds.
 * @returns The rounded duration with unit.
 */
function formatMs(durationMs: number): string {
  return STRINGS.debugLoadMs.replace('{ms}', Math.round(durationMs).toString());
}

/**
 * Debug list below the file input: every step of loading a song with a marker
 * (pending, running, done, failed), the progress of the FFT step and the time each
 * step took, plus the total. Replaces the plain spinner with something to read.
 */
export class DebugLoadProgress {
  private readonly list: HTMLElement;
  private readonly rows = new Map<LoadStage, StageRow>();
  private readonly total: HTMLElement;

  /** Step that is running, or null while no load is in progress. */
  private currentStage: LoadStage | null = null;

  /** performance.now() when the current step and the whole load started. */
  private stageStartMs = 0;
  private loadStartMs = 0;

  /** Builds the list (hidden until the first load) below the media picker. */
  constructor() {
    const parent = document.getElementById(PARENT_ID);
    if (parent === null) throw new Error('Media picker not found');

    this.list = document.createElement('div');
    this.list.id = LIST_ID;
    this.list.hidden = true;
    const title = document.createElement('h3');
    title.textContent = STRINGS.debugLoadTitle;
    this.list.append(title);

    for (const stage of STAGE_ORDER) {
      const marker = document.createElement('span');
      const name = document.createElement('span');
      name.textContent = STAGE_LABEL[stage];
      const value = document.createElement('span');
      this.list.append(marker, name, value);
      this.rows.set(stage, { marker, value });
    }

    const totalMarker = document.createElement('span');
    const totalName = document.createElement('span');
    totalName.textContent = STRINGS.debugLoadTotal;
    this.total = document.createElement('span');
    this.list.append(totalMarker, totalName, this.total);
    parent.append(this.list);
  }

  /**
   * Takes a progress report. The first report of a load resets the list; a new step
   * closes the previous one with its duration.
   *
   * @param stage - Step that is running.
   * @param ratio - Share of that step done, 0–1.
   */
  report(stage: LoadStage, ratio: number): void {
    const nowMs = performance.now();
    if (this.currentStage === null) this.startLoad(nowMs);

    if (stage !== this.currentStage) {
      this.closeCurrentStage(nowMs, STRINGS.debugLoadDone);
      this.currentStage = stage;
      this.stageStartMs = nowMs;
      const row = this.rows.get(stage);
      if (row !== undefined) row.marker.textContent = STRINGS.debugLoadActive;
    }

    const row = this.rows.get(stage);
    if (row !== undefined && ratio > 0) {
      row.value.textContent = STRINGS.debugLoadPercent.replace(
        '{percent}',
        Math.round(ratio * PERCENT_PER_RATIO).toString(),
      );
    }
  }

  /**
   * Ends the load: closes the running step as done or failed and shows the total.
   *
   * @param isOk - False if the load failed.
   */
  finish(isOk: boolean): void {
    if (this.currentStage === null) return;
    const nowMs = performance.now();
    this.closeCurrentStage(nowMs, isOk ? STRINGS.debugLoadDone : STRINGS.debugLoadFailed);
    this.total.textContent = formatMs(nowMs - this.loadStartMs);
    this.currentStage = null;
  }

  /**
   * Shows the list with every step pending.
   *
   * @param nowMs - Start of the load.
   */
  private startLoad(nowMs: number): void {
    this.list.hidden = false;
    this.loadStartMs = nowMs;
    for (const row of this.rows.values()) {
      row.marker.textContent = STRINGS.debugLoadPending;
      row.value.textContent = '';
    }
    this.total.textContent = '';
  }

  /**
   * Marks the running step with its final marker and duration.
   *
   * @param nowMs - End of the step.
   * @param marker - Done or failed marker.
   */
  private closeCurrentStage(nowMs: number, marker: string): void {
    if (this.currentStage === null) return;
    const row = this.rows.get(this.currentStage);
    if (row === undefined) return;
    row.marker.textContent = marker;
    row.value.textContent = formatMs(nowMs - this.stageStartMs);
  }
}
