import {
  AUDIO_EXTENSIONS,
  AUDIO_MIME_TYPES,
  BYTES_PER_MB,
  MAX_FILE_SIZE_MB,
  VIDEO_EXTENSIONS,
  VIDEO_MIME_TYPES,
} from '../config/media';
import { getAudioContext } from './audioContext';

/** Why a media file could not be loaded. */
export type MediaLoadErrorReason = 'unsupported-type' | 'empty' | 'too-large' | 'decode-failed';

/** Decoded media file, ready for later playback and analysis. */
export interface LoadedMedia {
  /** Name of the selected file, including its extension. */
  fileName: string;
  /** Decoded audio of the file (for videos: of its audio track). */
  audioBuffer: AudioBuffer;
  /** Length of the audio in seconds. */
  durationSec: number;
  /** Whether the file is a video file. */
  isVideo: boolean;
  /** Object URL of the video for later display, or null for audio files. */
  videoUrl: string | null;
}

/** Error thrown when a media file cannot be loaded; the reason selects the user message. */
export class MediaLoadError extends Error {
  /**
   * @param reason - Why loading failed.
   * @param isVideo - Whether the rejected file is a video file.
   * @param cause - Underlying error, if there is one.
   */
  constructor(
    readonly reason: MediaLoadErrorReason,
    readonly isVideo: boolean,
    cause?: unknown,
  ) {
    super(`Media file could not be loaded: ${reason}`, { cause });
    this.name = 'MediaLoadError';
  }
}

/** Object URL of the most recently loaded video; revoked when the next file loads. */
let currentVideoUrl: string | null = null;

/**
 * Returns the lower case extension of a file name, including the dot.
 *
 * @param fileName - Name of the file.
 * @returns The extension, or an empty string if the name has none.
 */
function getExtension(fileName: string): string {
  const dotIndex = fileName.lastIndexOf('.');
  return dotIndex === -1 ? '' : fileName.slice(dotIndex).toLowerCase();
}

/**
 * Checks whether the file's extension is in the list and its MIME type does not contradict it.
 * Browsers often report an empty MIME type, which is accepted.
 *
 * @param file - File to check.
 * @param extensions - Allowed extensions.
 * @param mimeTypes - Allowed MIME types.
 * @returns Whether the file is of one of the given kinds.
 */
function matchesKind(
  file: File,
  extensions: readonly string[],
  mimeTypes: readonly string[],
): boolean {
  const hasKnownExtension = extensions.includes(getExtension(file.name));
  const hasKnownMimeType = file.type === '' || mimeTypes.includes(file.type);
  return hasKnownExtension && hasKnownMimeType;
}

/**
 * Loads a media file and decodes its audio. Video files are decoded the
 * same way, only their audio track is used. A previously created video
 * object URL is released once the new file is loaded successfully; if
 * loading fails, the previous media stays untouched.
 *
 * @param file - Audio or video file chosen by the user.
 * @returns The decoded media.
 * @throws {MediaLoadError} If the type is unsupported, the file is empty or too large,
 *   or its audio cannot be decoded.
 */
export async function loadMediaFile(file: File): Promise<LoadedMedia> {
  const isVideo = matchesKind(file, VIDEO_EXTENSIONS, VIDEO_MIME_TYPES);
  const isAudio = matchesKind(file, AUDIO_EXTENSIONS, AUDIO_MIME_TYPES);

  if (!isVideo && !isAudio) throw new MediaLoadError('unsupported-type', false);
  if (file.size === 0) throw new MediaLoadError('empty', isVideo);
  if (file.size > MAX_FILE_SIZE_MB * BYTES_PER_MB) throw new MediaLoadError('too-large', isVideo);

  let audioBuffer: AudioBuffer;
  try {
    const data = await file.arrayBuffer();
    audioBuffer = await getAudioContext().decodeAudioData(data);
  } catch (error) {
    throw new MediaLoadError('decode-failed', isVideo, error);
  }

  // Create the new URL first and release the old one afterwards, so the
  // stored URL is never one that has already been revoked.
  const previousVideoUrl = currentVideoUrl;
  currentVideoUrl = isVideo ? URL.createObjectURL(file) : null;
  if (previousVideoUrl !== null) URL.revokeObjectURL(previousVideoUrl);

  return {
    fileName: file.name,
    audioBuffer,
    durationSec: audioBuffer.duration,
    isVideo,
    videoUrl: currentVideoUrl,
  };
}

/** Releases the video object URL of the currently loaded media, if there is one. */
export function releaseCurrentMedia(): void {
  if (currentVideoUrl !== null) URL.revokeObjectURL(currentVideoUrl);
  currentVideoUrl = null;
}
