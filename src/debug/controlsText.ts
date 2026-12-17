import { DEBUG_KEY_BINDINGS, type DebugAction } from '../config/debug';
import { KEY_BINDINGS, type PlayerAction } from '../config/keyBindings';
import { STRINGS } from '../config/strings';

/** Prefix of letter keys in KeyboardEvent.code ('KeyF'); dropped for display. */
const LETTER_KEY_CODE_PREFIX = 'Key';

/** Display names of keys whose code is not a plain letter. */
const KEY_LABEL_BY_CODE: Readonly<Record<string, string>> = {
  Escape: STRINGS.debugKeyEscape,
};

/** Label per player action; a new PlayerAction fails to compile until it has one. */
const PLAYER_ACTION_LABEL: Readonly<Record<PlayerAction, string>> = {
  jump: STRINGS.debugActionJump,
  slide: STRINGS.debugActionSlide,
  attack: STRINGS.debugActionAttack,
  pause: STRINGS.debugActionPause,
  restart: STRINGS.debugActionRestart,
};

/** Label per debug action; a new DebugAction fails to compile until it has one. */
const DEBUG_ACTION_LABEL: Readonly<Record<DebugAction, string>> = {
  pause: STRINGS.debugActionDebugPause,
  immortal: STRINGS.debugActionImmortal,
  tuning: STRINGS.debugActionTuning,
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
function entriesFor<Action extends string>(
  bindings: Readonly<Record<Action, string>>,
  labels: Readonly<Record<Action, string>>,
): string[] {
  return (Object.keys(bindings) as Action[]).map((action) =>
    STRINGS.debugControlEntry
      .replace('{key}', keyLabel(bindings[action]))
      .replace('{action}', labels[action]),
  );
}

/**
 * Lists every control in one line: game keys first, then debug keys and the timeline.
 * Built from KEY_BINDINGS and DEBUG_KEY_BINDINGS, so a rebinding shows up without changes here.
 *
 * @returns Text for the controls row of the debug timeline.
 */
export function buildControlsText(): string {
  const gameEntries = entriesFor(KEY_BINDINGS, PLAYER_ACTION_LABEL);
  const debugEntries = [
    ...entriesFor(DEBUG_KEY_BINDINGS, DEBUG_ACTION_LABEL),
    STRINGS.debugActionSeek,
  ];
  return [
    gameEntries.join(STRINGS.debugInfoSeparator),
    debugEntries.join(STRINGS.debugInfoSeparator),
  ].join(STRINGS.debugControlsSeparator);
}
