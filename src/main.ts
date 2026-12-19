import {
  CANVAS_HEIGHT_PX,
  CANVAS_WIDTH_PX,
  FIXED_STEP_SEC,
  MAX_FRAME_TIME_SEC,
  STARTING_LIVES,
} from './config/constants';
import type { PreparedSong } from './audio/level/prepareSong';
import { MusicPlayer } from './audio/MusicPlayer';
import { Game } from './game/Game';
import { MediaPicker } from './ui/MediaPicker';
import { PauseMenu } from './ui/PauseMenu';
import { MainMenu } from './ui/MainMenu';
import { mountControlsBar } from './ui/controlsBar';
import { TouchControls } from './ui/TouchControls';
import { getAudioGraph } from './audio/audioGraph';
import { isDebugEnabled, mountDebugTimeline } from './debug/DebugTimeline';
import { DebugOverlay } from './debug/DebugOverlay';
import { DebugNavigation } from './debug/DebugNavigation';
import { DebugTuning } from './debug/DebugTuning';
import { DebugLoadProgress } from './debug/DebugLoadProgress';
import { DebugTapMeter } from './debug/DebugTapMeter';
import { DebugSessionLog } from './debug/DebugSessionLog';
import { LANGUAGE } from './config/strings';

/** Converts requestAnimationFrame timestamps (ms) to seconds. */
const MS_PER_SEC = 1000;

// index.html is written in German; the page language follows the detected one.
document.documentElement.lang = LANGUAGE;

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

// Only with ?debug in the URL; otherwise the page looks as before.
const debugTimeline = isDebugEnabled() ? mountDebugTimeline() : null;
mountControlsBar(isDebugEnabled());
const debugOverlay = isDebugEnabled() ? new DebugOverlay(context) : null;
const debugTapMeter = isDebugEnabled() ? new DebugTapMeter() : null;
const debugSessionLog = isDebugEnabled() ? new DebugSessionLog() : null;

// Song progress at the fatal hit; shown once the death animation is over.
let progressAtDeathRatio = 0;

const pauseMenu = new PauseMenu(() => game.setPaused(false), restart, backToMainMenu);
const game = new Game(
  context,
  (isPaused) => {
    if (isPaused) {
      pauseMenu.show();
      musicPlayer.pause();
    } else {
      pauseMenu.hide();
      // Leaving the menu must not start the music while the debug pause still holds the run.
      if (!game.debugHeld) musicPlayer.resume();
    }
  },
  restart,
  (obstacleType, livesLeft) => {
    // First hit is level 0; the hit that ends the run is handled by onDeath.
    const levelIndex = STARTING_LIVES - livesLeft - 1;
    getAudioGraph().degradation.trigger(obstacleType, levelIndex);
    debugSessionLog?.recordHit(musicPlayer.getSongTimeSec(), obstacleType, levelIndex);
    debugTimeline?.addHit({
      timeSec: musicPlayer.getSongTimeSec(),
      type: obstacleType,
      levelIndex,
    });
  },
  (obstacleType) => {
    debugSessionLog?.recordHit(musicPlayer.getSongTimeSec(), obstacleType, null);
    debugTimeline?.addHit({
      timeSec: musicPlayer.getSongTimeSec(),
      type: obstacleType,
      levelIndex: null,
    });
    // Read before the tape stop, which still moves the song time on while it runs down.
    progressAtDeathRatio = musicPlayer.getProgressRatio();
    musicPlayer.tapeStop();
  },
  () => pauseMenu.showGameOver(progressAtDeathRatio),
  () => musicPlayer.getSongTimeSec(),
  () => musicPlayer.state === 'ended',
  (livesLeft) => pauseMenu.showWin(livesLeft),
  () => musicPlayer.getProgressRatio(),
);

// Every press is compared with the beats at the song time it was pressed, as the game times it.
if (isDebugEnabled()) {
  game.setPlayerActionListener((action, pressTimeSec) => {
    debugTapMeter?.record(pressTimeSec);
    debugSessionLog?.recordPress(action, {
      songTimeSec: pressTimeSec,
      isMeasuring: game.measuring,
      isImmortal: game.immortal,
      playbackRate: getAudioGraph().degradation.getCurrentValues().playbackRate,
    });
  });
}

// Pads and gestures for phones; they trigger the same actions as the keys.
new TouchControls(canvas, (action, eventTimeStampMs) =>
  game.performAction(action, eventTimeStampMs),
);

const debugNavigation =
  debugTimeline === null ? null : new DebugNavigation(debugTimeline.canvas, game, musicPlayer);

// Song chosen and analyzed in the main menu; read on every start and restart.
const mediaState: { current: PreparedSong | null } = { current: null };

// Tuned settings produce a new level; it replaces the stored song, so a restart keeps it.
const debugTuning = isDebugEnabled()
  ? new DebugTuning(
      game,
      (song, quietThreshold) => {
        mediaState.current = song;
        debugTimeline?.setSong(song, quietThreshold);
        debugOverlay?.setSong(song, quietThreshold);
        debugSessionLog?.setSong(song);
        game.setLevel(song.level, song.scrollProfile);
      },
      (sync) => {
        musicPlayer.setSyncOffsetSec(sync.syncOffsetSec);
        debugSessionLog?.recordSyncChange(musicPlayer.getSongTimeSec(), sync.syncOffsetSec);
        // Taps measured with the old offset would spoil the median.
        debugTapMeter?.clear();
      },
    )
  : null;

/**
 * Single entry point for every run: first start, restart and later presets.
 *
 * @param song - Loaded song with its generated level.
 */
function startSong(song: PreparedSong): void {
  // TODO(#17): apply the selected preset.
  mainMenu.hide();
  pauseMenu.hide();
  game.start(song.level, song.scrollProfile);
  getAudioGraph().degradation.reset();
  musicPlayer.play(song.media.audioBuffer);
  debugTimeline?.clearHits();
  debugTapMeter?.clear();
  debugSessionLog?.startRun(song, musicPlayer.getOutputLatencyInfo());
}

/** Starts the loaded song again from the beginning; does nothing without a song. */
function restart(): void {
  if (mediaState.current === null) return;
  startSong(mediaState.current);
}

/** Ends the run and returns to the main menu; the loaded song stays selected. */
function backToMainMenu(): void {
  game.stop();
  getAudioGraph().degradation.reset();
  musicPlayer.stop();
  pauseMenu.hide();
  mainMenu.show();
  debugTimeline?.clearHits();
}

const mainMenu = new MainMenu(restart);

const debugLoadProgress = isDebugEnabled() ? new DebugLoadProgress() : null;

// The picker passes null after a failed load, so the state never shows a stale song.
const mediaPicker = new MediaPicker(
  (song) => {
    debugLoadProgress?.finish(song !== null);
    mediaState.current = song;
    debugTimeline?.clearHits();
    debugTimeline?.setSong(song);
    debugOverlay?.setSong(song);
    debugTapMeter?.setSong(song);
    // Rebuilds the level with tuned settings, if any, and publishes it again.
    debugTuning?.setSong(song);
    mainMenu.setStartAvailable(song !== null);
  },
  debugLoadProgress === null ? undefined : (stage, ratio) => debugLoadProgress.report(stage, ratio),
);

// Starts with the demo song loaded, so there is always a song; choosing another file still works.
void mediaPicker.loadDemoSong();

let lastTimeSec = performance.now() / MS_PER_SEC;
let accumulatorSec = 0;

function frame(nowMs: number): void {
  const nowSec = nowMs / MS_PER_SEC;
  accumulatorSec += Math.min(nowSec - lastTimeSec, MAX_FRAME_TIME_SEC);
  lastTimeSec = nowSec;
  debugNavigation?.update();
  debugTuning?.update();

  // Run as many fixed steps as real time has passed, so the simulation
  // behaves the same on 60 Hz and 144 Hz displays.
  while (accumulatorSec >= FIXED_STEP_SEC) {
    game.update(FIXED_STEP_SEC);
    accumulatorSec -= FIXED_STEP_SEC;
  }
  game.render();
  if (debugOverlay !== null) {
    // Only during a run: in the main menu the audio graph may not exist yet.
    const effectValues =
      musicPlayer.state === 'stopped' ? null : getAudioGraph().degradation.getCurrentValues();
    debugOverlay.render(game.getDebugSnapshot(), nowSec, effectValues, {
      latency: musicPlayer.getOutputLatencyInfo(),
      tap: debugTapMeter?.getOffset() ?? null,
    });
  }
  debugTimeline?.render(musicPlayer.getSongTimeSec());
  if (musicPlayer.state === 'playing') {
    debugSessionLog?.sampleLatency(
      nowSec,
      musicPlayer.getSongTimeSec(),
      musicPlayer.getOutputLatencyInfo(),
    );
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
