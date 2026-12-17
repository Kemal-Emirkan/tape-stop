import {
  LevelPrepareError,
  prepareSong,
  type PreparedSong,
  type PrepareStage,
} from '../audio/level/prepareSong';
import { loadMediaFile, MediaLoadError, releaseCurrentMedia } from '../audio/loadMediaFile';
import {
  DEMO_SONG_FILE_NAME,
  DEMO_SONG_PATH,
  DURATION_SECONDS_DIGITS,
  MAX_FILE_SIZE_MB,
  MEDIA_ACCEPT,
  MEDIA_FORMATS_TEXT,
  SECONDS_PER_MINUTE,
} from '../config/media';
import { STRINGS } from '../config/strings';

const LABEL_ID = 'media-label';
const INPUT_ID = 'media-input';
const HINT_ID = 'media-hint';
const STATUS_ID = 'media-status';
const SPINNER_ID = 'media-spinner';
const ERROR_ID = 'media-error';

/** Steps of loading a song, in order: reading and decoding the file, then preparing it. */
export type LoadStage = 'reading' | PrepareStage;

/**
 * Receives progress reports while a file is loaded.
 *
 * @param stage - Step that is running.
 * @param ratio - Share of that step done, 0–1; 0 for steps without finer reports.
 */
export type LoadProgressHandler = (stage: LoadStage, ratio: number) => void;

/**
 * Formats a duration as minutes and seconds.
 *
 * @param durationSec - Duration in seconds.
 * @returns Text such as "3:07".
 */
function formatDuration(durationSec: number): string {
  const totalSec = Math.round(durationSec);
  const minutes = Math.floor(totalSec / SECONDS_PER_MINUTE);
  const seconds = String(totalSec % SECONDS_PER_MINUTE).padStart(DURATION_SECONDS_DIGITS, '0');
  return `${minutes}:${seconds}`;
}

/**
 * Picks the user-facing message for a failed load.
 *
 * @param error - Error describing why loading failed.
 * @returns German message from the string table.
 */
function getErrorMessage(error: MediaLoadError): string {
  switch (error.reason) {
    case 'unsupported-type':
      return STRINGS.mediaErrorUnsupportedType.replace('{formats}', MEDIA_FORMATS_TEXT);
    case 'empty':
      return STRINGS.mediaErrorEmpty;
    case 'too-large':
      return STRINGS.mediaErrorTooLarge.replace('{maxSizeMb}', String(MAX_FILE_SIZE_MB));
    case 'decode-failed':
      return error.isVideo ? STRINGS.mediaErrorDecodeVideo : STRINGS.mediaErrorDecodeAudio;
    default: {
      // Fails to compile if a new reason has no case above.
      const unhandled: never = error.reason;
      throw new Error(`Unhandled media load error reason: ${unhandled}`);
    }
  }
}

/** Simple file input with status and error line; the real menu comes in a later milestone. */
export class MediaPicker {
  private input: HTMLInputElement;
  private status: HTMLElement;
  private spinner: HTMLElement;
  private error: HTMLElement;

  /**
   * Looks up the picker elements, fills in their texts and starts listening for a file choice.
   *
   * @param onChange - Called with the analyzed song after a successful load, or with null
   *   after a failed one, so the caller never keeps a song that is no longer shown.
   * @param onProgress - Optional; told which loading step runs, for the debug view.
   */
  constructor(
    private onChange: (song: PreparedSong | null) => void,
    private onProgress?: LoadProgressHandler,
  ) {
    const label = document.getElementById(LABEL_ID);
    const input = document.getElementById(INPUT_ID);
    const hint = document.getElementById(HINT_ID);
    const status = document.getElementById(STATUS_ID);
    const spinner = document.getElementById(SPINNER_ID);
    const error = document.getElementById(ERROR_ID);

    if (
      label === null ||
      !(input instanceof HTMLInputElement) ||
      hint === null ||
      status === null ||
      spinner === null ||
      error === null
    ) {
      throw new Error('Media picker elements not found');
    }

    this.input = input;
    this.status = status;
    this.spinner = spinner;
    this.error = error;

    label.textContent = STRINGS.mediaPickerLabel;
    hint.textContent = STRINGS.mediaPickerHint.replace('{formats}', MEDIA_FORMATS_TEXT);
    this.input.accept = MEDIA_ACCEPT;
    this.input.addEventListener('change', () => void this.handleChange());
  }

  /**
   * Loads and analyzes the chosen file and shows either its name and duration or the
   * reason it failed, never both. The old status and error are cleared as soon as a new
   * choice starts; the input stays disabled until the level is ready.
   */
  private async handleChange(): Promise<void> {
    const file = this.input.files?.[0];
    if (file === undefined) return;
    await this.loadFile(file, STRINGS.mediaLoading, true);
  }

  /**
   * Loads the demo song from the site through the same path as a chosen file, so the game
   * can start right away. Any failure is silent: the picker simply stays empty.
   */
  async loadDemoSong(): Promise<void> {
    this.status.textContent = STRINGS.mediaLoadingDemo;
    this.spinner.hidden = false;
    this.input.disabled = true;

    let file: File;
    try {
      const response = await fetch(DEMO_SONG_PATH);
      if (!response.ok) throw new Error(`Demo song request failed: ${response.status}`);
      const blob = await response.blob();
      // No type: web servers label .ogg differently, so the extension decides as for local files.
      file = new File([blob], DEMO_SONG_FILE_NAME);
    } catch {
      this.status.textContent = '';
      this.spinner.hidden = true;
      this.input.disabled = false;
      return;
    }
    await this.loadFile(file, STRINGS.mediaLoadingDemo, false);
  }

  /**
   * Loads and analyzes a file and reports the result to onChange.
   *
   * @param file - Audio or video file to load.
   * @param loadingText - Status shown while the file is read.
   * @param showErrors - Whether a failed load shows its reason; false keeps it silent.
   */
  private async loadFile(file: File, loadingText: string, showErrors: boolean): Promise<void> {
    this.error.textContent = '';
    this.status.textContent = loadingText;
    this.spinner.hidden = false;
    this.input.disabled = true;

    try {
      this.onProgress?.('reading', 0);
      const media = await loadMediaFile(file);
      this.status.textContent = STRINGS.mediaAnalyzing;
      const song = await prepareSong(media, this.onProgress);
      this.status.textContent = STRINGS.mediaLoaded
        .replace('{fileName}', media.fileName)
        .replace('{duration}', formatDuration(media.durationSec));
      this.onChange(song);
    } catch (error) {
      // A failed load leaves no media behind, so state and display stay in line.
      this.status.textContent = '';
      releaseCurrentMedia();
      this.onChange(null);
      if (!showErrors) return;
      if (error instanceof LevelPrepareError) {
        this.error.textContent = STRINGS.mediaErrorAnalysis;
        return;
      }
      // Anything else that is not a MediaLoadError is a bug and must stay visible.
      if (!(error instanceof MediaLoadError)) throw error;
      this.error.textContent = getErrorMessage(error);
    } finally {
      this.spinner.hidden = true;
      this.input.disabled = false;
      // Allows choosing the same file again and returns focus to the game keys.
      this.input.value = '';
      this.input.blur();
    }
  }
}
