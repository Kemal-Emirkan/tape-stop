import { STRINGS } from '../config/strings';

const MENU_ID = 'pause-menu';
const TITLE_ID = 'pause-title';
const RESUME_BUTTON_ID = 'pause-resume';
const RESTART_BUTTON_ID = 'pause-restart';
const MAIN_MENU_BUTTON_ID = 'pause-main-menu';

/**
 * Overlay shown on top of the canvas while the game is paused or the player is dead.
 * After death it doubles as an interim game-over screen without the resume button.
 */
export class PauseMenu {
  private menu: HTMLElement;
  private title: HTMLElement;
  private resumeButton: HTMLButtonElement;

  /**
   * Looks up the menu elements, fills in their texts and wires the buttons.
   *
   * @param onResume - Called when player clicks the resume button.
   * @param onRestart - Called when the player clicks the restart button.
   * @param onMainMenu - Called when the player clicks the main menu button.
   */
  constructor(onResume: () => void, onRestart: () => void, onMainMenu: () => void) {
    const menu = document.getElementById(MENU_ID);
    const title = document.getElementById(TITLE_ID);
    const resumeButton = document.getElementById(RESUME_BUTTON_ID);
    const restartButton = document.getElementById(RESTART_BUTTON_ID);
    const mainMenuButton = document.getElementById(MAIN_MENU_BUTTON_ID);

    if (
      menu === null ||
      title === null ||
      !(resumeButton instanceof HTMLButtonElement) ||
      !(restartButton instanceof HTMLButtonElement) ||
      !(mainMenuButton instanceof HTMLButtonElement)
    ) {
      throw new Error('Pause menu elements not found');
    }

    this.menu = menu;
    this.title = title;
    this.resumeButton = resumeButton;

    this.resumeButton.textContent = STRINGS.pauseResume;
    restartButton.textContent = STRINGS.pauseRestart;
    mainMenuButton.textContent = STRINGS.pauseMainMenu;

    this.resumeButton.addEventListener('click', onResume);
    restartButton.addEventListener('click', onRestart);
    mainMenuButton.addEventListener('click', onMainMenu);
  }

  /** Shows the menu as pause screen with all three buttons. */
  show(): void {
    this.title.textContent = STRINGS.pauseTitle;
    this.resumeButton.hidden = false;
    this.menu.hidden = false;
  }

  /** Shows the menu as game-over screen; there is nothing to resume after death. */
  //  TODO(#14): replace with real game-over screen.
  showGameOver(): void {
    this.title.textContent = STRINGS.gameOverTitle;
    this.resumeButton.hidden = true;
    this.menu.hidden = false;
  }

  /** Hides the menu and drops focus, so Space/Enter can't trigger the hidden button. */
  hide(): void {
    this.menu.hidden = true;
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && this.menu.contains(focused)) focused.blur();
  }
}
