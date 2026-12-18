import { STARTING_LIVES } from '../config/constants';
import { STRINGS } from '../config/strings';
import { buildPlayerControlsText } from './controlsText';

const MENU_ID = 'pause-menu';
const TITLE_ID = 'pause-title';
const PROGRESS_ID = 'pause-progress';
const RESUME_BUTTON_ID = 'pause-resume';
const RESTART_BUTTON_ID = 'pause-restart';
const MAIN_MENU_BUTTON_ID = 'pause-main-menu';
const CONTROLS_ID = 'pause-controls';

/** Converts a progress ratio (0-1) to percent. */
const PERCENT_PER_RATIO = 100;

/**
 * Overlay shown on top of the canvas while the game is paused or the player is dead.
 * After death it doubles as game-over screen with the song progress and without the resume button.
 */
export class PauseMenu {
  private menu: HTMLElement;
  private title: HTMLElement;
  private progress: HTMLElement;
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
    const progress = document.getElementById(PROGRESS_ID);
    const resumeButton = document.getElementById(RESUME_BUTTON_ID);
    const restartButton = document.getElementById(RESTART_BUTTON_ID);
    const mainMenuButton = document.getElementById(MAIN_MENU_BUTTON_ID);
    const controls = document.getElementById(CONTROLS_ID);

    if (
      menu === null ||
      title === null ||
      progress === null ||
      controls === null ||
      !(resumeButton instanceof HTMLButtonElement) ||
      !(restartButton instanceof HTMLButtonElement) ||
      !(mainMenuButton instanceof HTMLButtonElement)
    ) {
      throw new Error('Pause menu elements not found');
    }

    this.menu = menu;
    this.title = title;
    this.progress = progress;
    this.resumeButton = resumeButton;

    this.resumeButton.textContent = STRINGS.pauseResume;
    restartButton.textContent = STRINGS.pauseRestart;
    mainMenuButton.textContent = STRINGS.pauseMainMenu;
    controls.textContent = buildPlayerControlsText();

    this.resumeButton.addEventListener('click', onResume);
    restartButton.addEventListener('click', onRestart);
    mainMenuButton.addEventListener('click', onMainMenu);
  }

  /** Shows the menu as pause screen with all three buttons. */
  show(): void {
    this.title.textContent = STRINGS.pauseTitle;
    this.progress.hidden = true;
    this.resumeButton.hidden = false;
    this.menu.hidden = false;
  }

  /**
   * Shows the menu as game-over screen; there is nothing to resume after death.
   *
   * @param progressRatio - How far the player got in the song, from 0 to 1.
   */
  showGameOver(progressRatio: number): void {
    this.title.textContent = STRINGS.gameOverTitle;
    // Rounded down, so 100% only shows when the song was really finished.
    const percent = Math.floor(progressRatio * PERCENT_PER_RATIO);
    this.progress.textContent = STRINGS.gameOverProgress.replace('{percent}', String(percent));
    this.progress.hidden = false;
    this.resumeButton.hidden = true;
    this.menu.hidden = false;
  }

  /**
   * Shows the menu as win screen after the song was survived; there is nothing to resume.
   *
   * @param livesLeft - Lives the player still had at the end of the song.
   */
  showWin(livesLeft: number): void {
    this.title.textContent = STRINGS.winTitle;
    // A won run always covers the whole song.
    this.progress.textContent = STRINGS.winResult
      .replace('{percent}', String(PERCENT_PER_RATIO))
      .replace('{lives}', String(livesLeft))
      .replace('{maxLives}', String(STARTING_LIVES));
    this.progress.hidden = false;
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
