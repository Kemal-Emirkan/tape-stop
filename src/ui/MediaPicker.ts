import {
  loadMediaFile,
  MediaLoadError,
  releaseCurrentMedia,
  type LoadedMedia,
} from '../audio/loadMediaFile';
import {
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
const ERROR_ID = 'media-error';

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
  private error: HTMLElement;

  /**
   * Looks up the picker elements, fills in their texts and starts listening for a file choice.
   *
   * @param onChange - Called with the decoded media after a successful load, or with null
   *   after a failed one, so the caller never keeps media that is no longer shown.
   */
  constructor(private onChange: (media: LoadedMedia | null) => void) {
    const label = document.getElementById(LABEL_ID);
    const input = document.getElementById(INPUT_ID);
    const hint = document.getElementById(HINT_ID);
    const status = document.getElementById(STATUS_ID);
    const error = document.getElementById(ERROR_ID);

    if (
      label === null ||
      !(input instanceof HTMLInputElement) ||
      hint === null ||
      status === null ||
      error === null
    ) {
      throw new Error('Media picker elements not found');
    }

    this.input = input;
    this.status = status;
    this.error = error;

    label.textContent = STRINGS.mediaPickerLabel;
    hint.textContent = STRINGS.mediaPickerHint.replace('{formats}', MEDIA_FORMATS_TEXT);
    this.input.accept = MEDIA_ACCEPT;
    this.input.addEventListener('change', () => void this.handleChange());
  }

  /**
   * Loads the chosen file and shows either its name and duration or the reason it failed,
   * never both. The old status and error are cleared as soon as a new choice starts.
   */
  private async handleChange(): Promise<void> {
    const file = this.input.files?.[0];
    if (file === undefined) return;

    this.error.textContent = '';
    this.status.textContent = STRINGS.mediaLoading;
    this.input.disabled = true;

    try {
      const media = await loadMediaFile(file);
      this.status.textContent = STRINGS.mediaLoaded
        .replace('{fileName}', media.fileName)
        .replace('{duration}', formatDuration(media.durationSec));
      this.onChange(media);
    } catch (error) {
      // A failed load leaves no media behind, so state and display stay in line.
      this.status.textContent = '';
      releaseCurrentMedia();
      this.onChange(null);
      // Anything but a MediaLoadError is a bug and must stay visible.
      if (!(error instanceof MediaLoadError)) throw error;
      this.error.textContent = getErrorMessage(error);
    } finally {
      this.input.disabled = false;
      // Allows choosing the same file again and returns focus to the game keys.
      this.input.value = '';
      this.input.blur();
    }
  }
}
