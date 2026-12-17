import type { AnalysisSettings } from '../../config/analysis';

/** Mono audio handed to the analysis. */
export interface AnalysisInput {
  /** Mono samples, usually between -1 and 1. */
  samples: Float32Array;
  /** Sample rate of the samples in Hz. */
  sampleRateHz: number;
  /** Analysis values to use; the defaults unless the debug view tuned them. */
  settings: AnalysisSettings;
}

/**
 * How analysis frames map to song time: frame `i` is centered at
 * `frameOffsetSec + i * frameHopSec`. Use the helpers in `frameTiming.ts`.
 */
export interface FrameTiming {
  /** Time between two frames in seconds. */
  frameHopSec: number;
  /** Time of the center of frame 0 in seconds. */
  frameOffsetSec: number;
}

/** Energy per frequency band, one value per frame, each band normalized to 0–1 over the song. */
export interface BandEnergy {
  /** Energy up to BASS_BAND_MAX_HZ. */
  bass: Float32Array;
  /** Energy between BASS_BAND_MAX_HZ and MID_BAND_MAX_HZ. */
  mid: Float32Array;
  /** Energy above MID_BAND_MAX_HZ. */
  high: Float32Array;
}

/** Everything the level generator needs to know about a song. */
export interface AnalysisResult {
  /** Length of the analyzed audio in seconds. */
  durationSec: number;
  /** Mapping between frame indices and seconds for the per-frame arrays. */
  timing: FrameTiming;
  /** Times in seconds where a new sound starts, ascending. */
  onsetTimesSec: number[];
  /** Estimated tempo in beats per minute, or null if the audio is too short or has no pulse. */
  tempoBpm: number | null;
  /** Energy per frequency band and frame. */
  bandEnergy: BandEnergy;
  /** Smoothed loudness per frame, 0–1 over the song; drives the scroll speed later. */
  intensity: Float32Array;
}

/** Message the analysis worker sends back. */
export type AnalysisResponse =
  { isOk: true; result: AnalysisResult } | { isOk: false; message: string };

/**
 * Steps of the analysis, in order, for progress reports. "mixing" runs on the main thread
 * before the worker starts; the others run inside the worker.
 */
export type AnalysisStage = 'mixing' | 'features' | 'onsets' | 'tempo' | 'bands';

/**
 * Receives progress reports: the step that is running and how much of it is done.
 *
 * @param stage - Step that is running.
 * @param ratio - Share of that step done, 0–1; 0 for steps without finer reports.
 */
export type AnalysisProgressHandler = (stage: AnalysisStage, ratio: number) => void;

/** Any message from the analysis worker: a progress report or the final response. */
export type AnalysisWorkerMessage =
  | { kind: 'progress'; stage: AnalysisStage; ratio: number }
  | { kind: 'response'; response: AnalysisResponse };
