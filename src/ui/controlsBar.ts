import { buildPlayerControlsText } from './controlsText';

const BAR_ID = 'controls-bar';

/**
 * Fills the controls line below the game. With the debug view it stays hidden, because
 * the debug timeline lists every control itself, debug keys included.
 *
 * @param isDebug - Whether the debug view is shown.
 */
export function mountControlsBar(isDebug: boolean): void {
  const bar = document.getElementById(BAR_ID);
  if (bar === null) throw new Error('Controls bar element not found');
  bar.textContent = buildPlayerControlsText();
  bar.hidden = isDebug;
}
