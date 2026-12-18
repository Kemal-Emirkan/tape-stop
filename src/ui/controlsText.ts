import { KEY_BINDINGS, type PlayerAction } from '../config/keyBindings';
import { STRINGS } from '../config/strings';

/** Prefix of letter keys in KeyboardEvent.code ('KeyF'); dropped for display. */
const LETTER_KEY_CODE_PREFIX = 'Key';

/** Display names of keys whose code is not a plain letter. */
const KEY_LABEL_BY_CODE: Readonly<Record<string, string>> = {
  Escape: STRINGS.controlsKeyEscape,
};

/** Label per player action; a new PlayerAction fails to compile until it has one. */
const PLAYER_ACTION_LABEL: Readonly<Record<PlayerAction, string>> = {
  jump: STRINGS.controlsActionJump,
  slide: STRINGS.controlsActionSlide,
  attack: STRINGS.controlsActionAttack,
  pause: STRINGS.controlsActionPause,
  restart: STRINGS.controlsActionRestart,
};

/**
 * @param code - KeyboardEvent.code value.
 * @returns Short name of the key for display, e.g. 'F' or 'Esc'.
 */
function keyLabel(code: string): string {
  if (code.startsWith(LETTER_KEY_CODE_PREFIX)) return code.slice(LETTER_KEY_CODE_PREFIX.length);
  return KEY_LABEL_BY_CODE[code] ?? code;
}

/**
 * Builds "key action" entries for a binding table.
 *
 * @param bindings - Key code per action.
 * @param labels - Label per action.
 * @returns One entry per action, in the order of the binding table.
 */
export function controlEntriesFor<Action extends string>(
  bindings: Readonly<Record<Action, string>>,
  labels: Readonly<Record<Action, string>>,
): string[] {
  return (Object.keys(bindings) as Action[]).map((action) =>
    STRINGS.controlsEntry
      .replace('{key}', keyLabel(bindings[action]))
      .replace('{action}', labels[action]),
  );
}

/**
 * Lists the player controls in one line. Built from KEY_BINDINGS, so a rebinding
 * shows up without changes here.
 *
 * @returns Text such as "F springen · D rutschen · …".
 */
export function buildPlayerControlsText(): string {
  return controlEntriesFor(KEY_BINDINGS, PLAYER_ACTION_LABEL).join(STRINGS.controlsSeparator);
}
