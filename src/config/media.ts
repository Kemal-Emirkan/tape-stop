/** File extensions of supported audio files, lower case with leading dot. */
export const AUDIO_EXTENSIONS = ['.mp3', '.wav', '.ogg'] as const;

/** File extensions of supported video files, lower case with leading dot. */
export const VIDEO_EXTENSIONS = ['.mp4', '.webm'] as const;

/** MIME types browsers report for supported audio files. */
export const AUDIO_MIME_TYPES = [
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/ogg',
  'application/ogg',
] as const;

/** MIME types browsers report for supported video files, including audio-only MP4 and WebM. */
export const VIDEO_MIME_TYPES = ['video/mp4', 'audio/mp4', 'video/webm', 'audio/webm'] as const;

/** Largest accepted file size; decoded audio takes far more memory than the file itself. */
export const MAX_FILE_SIZE_MB = 100;

/** Number of bytes in one megabyte (MiB), used to convert file sizes. */
export const BYTES_PER_MB = 1024 * 1024;

/** Value for the accept attribute of the file input: all supported extensions. */
export const MEDIA_ACCEPT = [...AUDIO_EXTENSIONS, ...VIDEO_EXTENSIONS].join(',');

/** Supported formats for display, for example "MP3, WAV, OGG, MP4, WEBM". */
export const MEDIA_FORMATS_TEXT = [...AUDIO_EXTENSIONS, ...VIDEO_EXTENSIONS]
  .map((extension) => extension.slice(1).toUpperCase())
  .join(', ');

/** Path of the demo song loaded at start; relative to the page, from public/. */
export const DEMO_SONG_PATH = 'songs/tape-stop-demo.ogg';

/** File name the demo song is loaded and shown under. */
export const DEMO_SONG_FILE_NAME = 'tape-stop-demo.ogg';

/** Seconds per minute, used to show durations as minutes and seconds. */
export const SECONDS_PER_MINUTE = 60;

/** Number of digits the seconds part of a displayed duration is padded to. */
export const DURATION_SECONDS_DIGITS = 2;
