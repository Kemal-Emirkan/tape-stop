import type { PreparedSong } from '../audio/level/prepareSong';
import type { BeatDecision, ObstacleType } from '../audio/level/types';
import type { OutputLatencyInfo } from '../audio/MusicPlayer';
import type { PlayerAction } from '../config/keyBindings';
import {
  DEBUG_KEY_BINDINGS,
  LOG_FILE_EXTENSION,
  LOG_FILE_PREFIX,
  LOG_FILE_TIME_REPLACEMENT,
  LOG_FILE_TIME_UNSAFE_CHARS,
  LOG_JSON_INDENT,
  LOG_LATENCY_INTERVAL_SEC,
  LOG_MIME_TYPE,
} from '../config/debug';
import { findClosestIndex } from './closestTime';

/** State of the run at the moment of a key press. */
export interface PressContext {
  /** Song time the player hears at the press. */
  songTimeSec: number;
  isMeasuring: boolean;
  isImmortal: boolean;
  /** Current playback rate of the punishment effect; 1 means normal speed. */
  playbackRate: number;
}

/** One key press with the beat and the obstacle closest to it. */
interface PressEntry extends PressContext {
  action: PlayerAction;
  /** Closest beat, or null without beats. */
  closestBeatSec: number | null;
  /** Press time minus closest beat; positive means after the beat. */
  beatOffsetSec: number | null;
  /** Closest obstacle, or null without obstacles. */
  closestObstacle: { type: ObstacleType; timeSec: number; offsetSec: number } | null;
}

/** Everything recorded during one run, from start or restart to the next one. */
interface RunLog {
  startedAt: string;
  song: {
    fileName: string;
    durationSec: number;
    sampleRateHz: number;
    tempoBpm: number | null;
  };
  latencyAtStart: OutputLatencyInfo | null;
  presses: PressEntry[];
  latencySamples: (OutputLatencyInfo & { songTimeSec: number })[];
  syncChanges: { songTimeSec: number; syncOffsetSec: number }[];
  hits: { songTimeSec: number; type: ObstacleType; levelIndex: number | null }[];
  /** Every beat with the generator's decision; updated when debug tuning changes the level. */
  beats: readonly BeatDecision[];
}

/**
 * Records the runs of the debug view for a later offline analysis: every key press with
 * its distance to the closest beat and obstacle, the audio latency once per second,
 * sync changes and hits. The log key downloads all runs since the last download as JSON.
 */
export class DebugSessionLog {
  private runs: RunLog[] = [];

  /** Song of the current run; its beats and obstacles are searched for every press. */
  private song: PreparedSong | null = null;

  /** Beat and obstacle times of the current song, ascending, for the closest search. */
  private beatTimesSec: number[] = [];
  private obstacleTimesSec: number[] = [];

  /** Performance time of the last latency sample, in seconds. */
  private lastLatencySampleSec = -Infinity;

  constructor() {
    window.addEventListener('keydown', (e) => {
      if (!e.repeat && e.code === DEBUG_KEY_BINDINGS.log) this.download();
    });
  }

  /**
   * Starts the log of a new run.
   *
   * @param song - Song that starts playing.
   * @param latency - Output latency right after the start.
   */
  startRun(song: PreparedSong, latency: OutputLatencyInfo | null): void {
    this.setSong(song);
    this.lastLatencySampleSec = -Infinity;
    this.runs.push({
      startedAt: new Date().toISOString(),
      song: {
        fileName: song.media.fileName,
        durationSec: song.analysis.durationSec,
        sampleRateHz: song.media.audioBuffer.sampleRate,
        tempoBpm: song.analysis.tempoBpm,
      },
      latencyAtStart: latency,
      presses: [],
      latencySamples: [],
      syncChanges: [],
      hits: [],
      beats: song.decisions,
    });
  }

  /**
   * Takes over a new level of the running song, e.g. after debug tuning.
   *
   * @param song - Song with its new level.
   */
  setSong(song: PreparedSong): void {
    this.song = song;
    this.beatTimesSec = song.decisions.map((decision) => decision.timeSec);
    this.obstacleTimesSec = song.level.map((spawn) => spawn.timeSec);
    const run = this.runs.at(-1);
    if (run !== undefined) run.beats = song.decisions;
  }

  /**
   * Records a key press of the player.
   *
   * @param action - Action of the key.
   * @param context - State of the run at the press.
   */
  recordPress(action: PlayerAction, context: PressContext): void {
    const run = this.runs.at(-1);
    if (run === undefined || this.song === null) return;
    const timeSec = context.songTimeSec;

    const beatIndex = findClosestIndex(this.beatTimesSec, timeSec);
    const beatSec = beatIndex === null ? undefined : this.beatTimesSec[beatIndex];
    const obstacleIndex = findClosestIndex(this.obstacleTimesSec, timeSec);
    const obstacle = obstacleIndex === null ? undefined : this.song.level[obstacleIndex];

    run.presses.push({
      ...context,
      action,
      closestBeatSec: beatSec ?? null,
      beatOffsetSec: beatSec === undefined ? null : timeSec - beatSec,
      closestObstacle:
        obstacle === undefined
          ? null
          : {
              type: obstacle.type,
              timeSec: obstacle.timeSec,
              offsetSec: timeSec - obstacle.timeSec,
            },
    });
  }

  /**
   * Records the latency at most once per LOG_LATENCY_INTERVAL_SEC; call every frame.
   *
   * @param nowSec - Performance time in seconds.
   * @param songTimeSec - Current song time.
   * @param latency - Current latency values, or null.
   */
  sampleLatency(nowSec: number, songTimeSec: number, latency: OutputLatencyInfo | null): void {
    const run = this.runs.at(-1);
    if (run === undefined || latency === null) return;
    if (nowSec - this.lastLatencySampleSec < LOG_LATENCY_INTERVAL_SEC) return;
    this.lastLatencySampleSec = nowSec;
    run.latencySamples.push({ ...latency, songTimeSec });
  }

  /**
   * Records a change of the sync offset.
   *
   * @param songTimeSec - Song time of the change.
   * @param syncOffsetSec - New offset.
   */
  recordSyncChange(songTimeSec: number, syncOffsetSec: number): void {
    this.runs.at(-1)?.syncChanges.push({ songTimeSec, syncOffsetSec });
  }

  /**
   * Records a hit.
   *
   * @param songTimeSec - Song time of the hit.
   * @param type - Type of the obstacle.
   * @param levelIndex - Punishment level, or null for the hit that ended the run.
   */
  recordHit(songTimeSec: number, type: ObstacleType, levelIndex: number | null): void {
    this.runs.at(-1)?.hits.push({ songTimeSec, type, levelIndex });
  }

  /**
   * Downloads all runs since the last download as a JSON file and starts a fresh log.
   * The current run goes on being recorded into a new entry.
   */
  private download(): void {
    if (this.runs.length === 0) return;
    const json = JSON.stringify(
      { userAgent: navigator.userAgent, runs: this.runs },
      null,
      LOG_JSON_INDENT,
    );
    const url = URL.createObjectURL(new Blob([json], { type: LOG_MIME_TYPE }));
    const link = document.createElement('a');
    link.href = url;
    link.download =
      LOG_FILE_PREFIX +
      new Date().toISOString().replace(LOG_FILE_TIME_UNSAFE_CHARS, LOG_FILE_TIME_REPLACEMENT) +
      LOG_FILE_EXTENSION;
    link.click();
    // Released after the click has handed the file to the browser.
    setTimeout(() => URL.revokeObjectURL(url));

    // Keeps recording the running song in a new entry, without the presses already saved.
    const current = this.runs.at(-1);
    this.runs =
      current === undefined
        ? []
        : [{ ...current, presses: [], latencySamples: [], syncChanges: [], hits: [] }];
  }
}
