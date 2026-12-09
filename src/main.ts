import {
  CANVAS_HEIGHT_PX,
  CANVAS_WIDTH_PX,
  FIXED_STEP_SEC,
  MAX_FRAME_TIME_SEC,
} from './config/constants';
import type { LoadedMedia } from './audio/loadMediaFile';
import { MusicPlayer } from './audio/MusicPlayer';
import { Game } from './game/Game';
import { MediaPicker } from './ui/MediaPicker';
import { PauseMenu } from './ui/PauseMenu';

/** Converts requestAnimationFrame timestamps (ms) to seconds. */
const MS_PER_SEC = 1000;

const canvas = document.getElementById('game');

if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error('Canvas element #game not found');
}
canvas.height = CANVAS_HEIGHT_PX;
canvas.width = CANVAS_WIDTH_PX;

const context = canvas.getContext('2d');

if (context === null) {
  throw new Error('Canvas 2D context is not available');
}

const musicPlayer = new MusicPlayer();
let isGamePaused = false;

const pauseMenu = new PauseMenu(() => game.setPaused(false));
const game = new Game(
  context,
  (isPaused) => {
    isGamePaused = isPaused;
    if (isPaused) {
      pauseMenu.show();
      musicPlayer.pause();
    } else {
      pauseMenu.hide();
      musicPlayer.resume();
    }
  },
  // TODO(#16): replaced by restart() in package 2.
  () => {},
);

// Holder object so the loaded media can be read by later code without an unused-variable error.
const mediaState: { current: LoadedMedia | null } = { current: null };
// The picker passes null after a failed load, so the state never shows stale media.
new MediaPicker((media) => {
  mediaState.current = media;
  if (media === null) {
    musicPlayer.stop();
    return;
  }
  musicPlayer.play(media.audioBuffer);
  // A song loaded while the game is paused must wait for the resume.
  if (isGamePaused) musicPlayer.pause();
});

let lastTimeSec = performance.now() / MS_PER_SEC;
let accumulatorSec = 0;

function frame(nowMs: number): void {
  const nowSec = nowMs / MS_PER_SEC;
  accumulatorSec += Math.min(nowSec - lastTimeSec, MAX_FRAME_TIME_SEC);
  lastTimeSec = nowSec;

  // Run as many fixed steps as real time has passed, so the simulation
  // behaves the same on 60 Hz and 144 Hz displays.
  while (accumulatorSec >= FIXED_STEP_SEC) {
    game.update(FIXED_STEP_SEC);
    accumulatorSec -= FIXED_STEP_SEC;
  }
  game.render();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
