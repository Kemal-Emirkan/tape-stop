import { analyzeAudioBuffer } from '../analysis/analyzeAudioBuffer';
import type { AnalysisResult, AnalysisStage } from '../analysis/types';
import type { LoadedMedia } from '../loadMediaFile';
import { createScrollProfile, type ScrollProfile } from '../../game/scrollProfile';
import { generateLevel } from './generateLevel';
import type { BeatDecision, LevelMap } from './types';

/** A loaded song together with the level generated from it; ready to start. */
export interface PreparedSong {
  media: LoadedMedia;
  level: LevelMap;
  /** Analysis the level was built from; only the debug view reads it. */
  analysis: AnalysisResult;
  /** Generator decision per beat; only the debug view reads it. */
  decisions: readonly BeatDecision[];
  /** Scroll speed over the song, derived from the intensity of the analysis. */
  scrollProfile: ScrollProfile;
}

/** Steps of preparing a song, in order: the analysis steps, then level generation. */
export type PrepareStage = AnalysisStage | 'level';

/**
 * Receives progress reports while a song is prepared.
 *
 * @param stage - Step that is running.
 * @param ratio - Share of that step done, 0–1; 0 for steps without finer reports.
 */
export type PrepareProgressHandler = (stage: PrepareStage, ratio: number) => void;

/** Error thrown when the audio analysis fails; selects its own user message. */
export class LevelPrepareError extends Error {
  /**
   * @param cause - Underlying error from the analysis.
   */
  constructor(cause: unknown) {
    super('Level could not be prepared from the song', { cause });
  }
}

/**
 * Analyzes a loaded song and generates its level.
 *
 * @param media - Decoded media file.
 * @param onProgress - Optional; told which step runs, for the debug view.
 * @returns The media together with its level and the data behind it.
 * @throws {LevelPrepareError} If the audio analysis fails.
 */
export async function prepareSong(
  media: LoadedMedia,
  onProgress?: PrepareProgressHandler,
): Promise<PreparedSong> {
  let analysis;
  try {
    analysis = await analyzeAudioBuffer(media.audioBuffer, undefined, onProgress);
  } catch (error) {
    throw new LevelPrepareError(error);
  }
  onProgress?.('level', 0);
  // Outside the try: a bug in the generator must stay visible, not look like a bad song.
  return {
    media,
    analysis,
    scrollProfile: createScrollProfile(analysis.intensity, analysis.timing),
    ...generateLevel(analysis),
  };
}
