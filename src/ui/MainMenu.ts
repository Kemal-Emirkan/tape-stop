import { STRINGS } from '../config/strings';

const MENU_ID = 'main-menu';
const TITLE_ID = 'main-title';
const START_BUTTON_ID = 'main-start';

/** Overlay shown on top of the canvas before a run; holds the media picker and the start button. */
export class MainMenu {
  private menu: HTMLElement;
  private startButton: HTMLButtonElement;

  /**
   * Looks up the menu elements, fills in their text and wires the start button.
   *
   * @param onStart - Called when the player clicks the start button.
   */
  constructor(onStart: () => void) {
    const menu = document.getElementById(MENU_ID);
    const title = document.getElementById(TITLE_ID);
    const startButton = document.getElementById(START_BUTTON_ID);

    if (menu === null || title === null || !(startButton instanceof HTMLButtonElement)) {
      throw new Error('Main menu elements not found');
    }

    this.menu = menu;
    this.startButton = startButton;

    title.textContent = STRINGS.mainMenuTitle;
    this.startButton.textContent = STRINGS.mainMenuStart;
    this.startButton.addEventListener('click', onStart);
  }

  /** Makes the menu visible. */
  show(): void {
    this.menu.hidden = false;
  }

  /** Hides the menu and drops focus, so Space/Enter can't trigger the hidden button. */
  hide(): void {
    this.menu.hidden = true;
    this.startButton.blur();
  }

  /**
   * Shows the start button only while a song is loaded.
   *
   * @param isAvailable - Whether a song is ready to be started.
   */
  setStartAvailable(isAvailable: boolean): void {
    this.startButton.hidden = !isAvailable;
  }
}
