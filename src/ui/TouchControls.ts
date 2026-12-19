import type { PlayerAction } from '../config/keyBindings';
import { STRINGS } from '../config/strings';
import { PAD_FLASH_MS, SWIPE_MIN_DISTANCE_PX, TAP_MAX_DURATION_MS } from '../config/touch';

const PADS_ID = 'touch-pads';

/** Class that lights a pad up; styled in index.html. */
const HIT_CLASS = 'is-hit';

/** Pointer type of a finger; mouse and pen keep using the keyboard. */
const TOUCH_POINTER_TYPE = 'touch';

/** Pads in the order of the keys D, F, G, with pause in front; data-action is styled per action. */
const PADS: readonly { action: PlayerAction; label: string }[] = [
  { action: 'pause', label: STRINGS.controlsActionPause },
  { action: 'slide', label: STRINGS.controlsActionSlide },
  { action: 'jump', label: STRINGS.controlsActionJump },
  { action: 'attack', label: STRINGS.controlsActionAttack },
];

/** One finger on the game canvas, from touching down until it lifts. */
interface GestureStart {
  pointerId: number;
  yPx: number;
  timeMs: number;
  /** Set once the finger has swiped, so the same touch never triggers twice. */
  isHandled: boolean;
}

/**
 * Touch input for phones and tablets, in two forms that work side by side:
 * drum-machine pads below the game, and gestures on the game itself
 * (swipe up: jump, swipe down: slide, tap: attack).
 * Both act on touch-down or as soon as a swipe is clear, because timing matters.
 */
export class TouchControls {
  private gesture: GestureStart | null = null;

  /**
   * Builds the pads and wires pads and gestures.
   *
   * @param canvas - Game canvas that receives the gestures.
   * @param onAction - Called with the action of every pad hit or gesture and the
   *   Event.timeStamp of the pointer event that triggered it.
   */
  constructor(
    canvas: HTMLCanvasElement,
    private onAction: (action: PlayerAction, eventTimeStampMs: number) => void,
  ) {
    const pads = document.getElementById(PADS_ID);
    if (pads === null) throw new Error('Touch pads element not found');
    for (const pad of PADS) pads.appendChild(this.createPad(pad.action, pad.label));
    this.listenForGestures(canvas);
  }

  /**
   * @param action - Action the pad triggers.
   * @param label - Text on the pad.
   * @returns A pad that fires on touch-down and lights up briefly.
   */
  private createPad(action: PlayerAction, label: string): HTMLButtonElement {
    const pad = document.createElement('button');
    pad.type = 'button';
    pad.className = 'touch-pad';
    pad.dataset.action = action;
    pad.textContent = label;
    pad.addEventListener('pointerdown', (e) => {
      // No click delay and no focus, so a hit counts at once and Space/Enter stay free.
      e.preventDefault();
      this.onAction(action, e.timeStamp);
      pad.classList.add(HIT_CLASS);
      window.setTimeout(() => pad.classList.remove(HIT_CLASS), PAD_FLASH_MS);
    });
    return pad;
  }

  /**
   * Swipe up or down triggers as soon as the finger has travelled far enough;
   * a short touch without a swipe is a tap.
   *
   * @param canvas - Game canvas.
   */
  private listenForGestures(canvas: HTMLCanvasElement): void {
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== TOUCH_POINTER_TYPE) return;
      this.gesture = {
        pointerId: e.pointerId,
        yPx: e.clientY,
        timeMs: e.timeStamp,
        isHandled: false,
      };
    });

    canvas.addEventListener('pointermove', (e) => {
      const gesture = this.gesture;
      if (gesture === null || gesture.pointerId !== e.pointerId || gesture.isHandled) return;
      const deltaYPx = e.clientY - gesture.yPx;
      if (Math.abs(deltaYPx) < SWIPE_MIN_DISTANCE_PX) return;
      gesture.isHandled = true;
      // Screen y grows downwards: a negative delta is a swipe up.
      this.onAction(deltaYPx < 0 ? 'jump' : 'slide', e.timeStamp);
    });

    const endGesture = (e: PointerEvent): void => {
      const gesture = this.gesture;
      if (gesture === null || gesture.pointerId !== e.pointerId) return;
      this.gesture = null;
      const isTap = !gesture.isHandled && e.timeStamp - gesture.timeMs <= TAP_MAX_DURATION_MS;
      if (isTap && e.type === 'pointerup') this.onAction('attack', e.timeStamp);
    };
    canvas.addEventListener('pointerup', endGesture);
    canvas.addEventListener('pointercancel', endGesture);
  }
}
