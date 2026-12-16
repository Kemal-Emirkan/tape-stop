import { analyzeAudioBuffer } from '../analysis/analyzeAudioBuffer';
import type { LoadedMedia } from '../loadMediaFile';
import { generateLevel } from './generateLevel';
import type { LevelMap } from './types';

/** A loaded song together with the level generated from it; ready to start. */
export interface PreparedSong {
  media: LoadedMedia;
  level: LevelMap;
}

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
 * @returns The media together with its level.
 * @throws {LevelPrepareError} If the audio analysis fails.
 */
export async function prepareSong(media: LoadedMedia): Promise<PreparedSong> {
  let analysis;
  try {
    analysis = await analyzeAudioBuffer(media.audioBuffer);
  } catch (error) {
    throw new LevelPrepareError(error);
  }
  // Outside the try: a bug in the generator must stay visible, not look like a bad song.
  return { media, level: generateLevel(analysis) };
}
