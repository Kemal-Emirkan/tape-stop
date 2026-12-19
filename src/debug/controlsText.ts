import { DEBUG_KEY_BINDINGS, type DebugAction } from '../config/debug';
import { STRINGS } from '../config/strings';
import { buildPlayerControlsText, controlEntriesFor } from '../ui/controlsText';

/** Label per debug action; a new DebugAction fails to compile until it has one. */
const DEBUG_ACTION_LABEL: Readonly<Record<DebugAction, string>> = {
  pause: STRINGS.debugActionDebugPause,
  immortal: STRINGS.debugActionImmortal,
  measure: STRINGS.debugActionMeasure,
  tuning: STRINGS.debugActionTuning,
  log: STRINGS.debugActionLog,
};

/**
 * Lists every control in one line: game keys first, then debug keys and the timeline.
 * Built from KEY_BINDINGS and DEBUG_KEY_BINDINGS, so a rebinding shows up without changes here.
 *
 * @returns Text for the controls row of the debug timeline.
 */
export function buildControlsText(): string {
  const debugEntries = [
    ...controlEntriesFor(DEBUG_KEY_BINDINGS, DEBUG_ACTION_LABEL),
    STRINGS.debugActionSeek,
  ];
  return [buildPlayerControlsText(), debugEntries.join(STRINGS.debugInfoSeparator)].join(
    STRINGS.debugControlsSeparator,
  );
}
