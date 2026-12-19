import { getAudioContext, resumeAudio, suspendAudio } from './audioContext';
import { getAudioGraph } from './audioGraph';
import { AUDIO_SYNC_OFFSET_SEC, MAX_OUTPUT_LATENCY_SEC } from '../config/audio';

/** Converts performance.now() milliseconds to seconds. */
const MS_PER_SEC = 1000;

/** Upper bound for extrapolating the audio clock past its last update; guards against audio stalls. */
const MAX_CLOCK_EXTRAPOLATION_SEC = 0.05;

/** Keeps a seek just before the end, so it never counts as the song having played to its end. */
const SEEK_END_MARGIN_SEC = 0.01;

/**
 * Output latency of the audio device and how much the song time is shifted for it,
 * for the debug view. All values in seconds.
 */
export interface OutputLatencyInfo {
  /** AudioContext.baseLatency: delay inside the audio engine. */
  baseSec: number;
  /** AudioContext.outputLatency: delay from the engine to the speaker, as reported. */
  outputSec: number;
  /** Lag of the heard sample behind currentTime from getOutputTimestamp, or null without it. */
  timestampSec: number | null;
  /** Calibration shift on top of the latency, see AUDIO_SYNC_OFFSET_SEC. */
  syncOffsetSec: number;
  /** Total shift of the song time: base + output latency (capped) + sync offset. */
  appliedSec: number;
}

/**
 * Returns a latency value the browser reports, or 0 if it reports none.
 * Not every browser has outputLatency, even though the DOM types promise it.
 *
 * @param value - Reported value.
 * @returns The value, or 0 if it is not a finite number.
 */
function finiteOrZero(value: number | undefined): number {
  return value !== undefined && Number.isFinite(value) ? value : 0;
}

/**
 * Playback state of the music player. "tapeStopping" while the tape stop runs down,
 * "tapeStopped" once the music stands still after it.
 */
export type PlaybackState =
  'stopped' | 'playing' | 'paused' | 'ended' | 'tapeStopping' | 'tapeStopped';

/**
 * Plays a decoded song through the degradation chain and the music
 * gain of the audio graph. The song position is derived from
 * AudioContext.currentTime, the master clock of the game, via the media
 * clock of the degradation chain, which accounts for the playback rate.
 * currentTime is the time of the next block the engine renders, which reaches
 * the speaker only after the output latency; the song time is moved back by that
 * latency (plus a calibration offset), so the game follows what is heard.
 *
 * Pausing suspends the audio context instead of stopping the source node,
 * so sound, effect courses and song time freeze together.
 */
export class MusicPlayer {
  private context: AudioContext | null = null;
  private audioBuffer: AudioBuffer | null = null;
  private source: AudioBufferSourceNode | null = null;
  private currentState: PlaybackState = 'stopped';

  /**
   * Song position while no source plays: 0 when stopped, the duration when ended,
   * the standstill position after a tape stop.
   */
  private positionSec = 0;

  /** Media clock of the degradation chain when the current source started. */
  private mediaClockAtStartSec = 0;

  /** Last observed change of AudioContext.currentTime and when it was seen, on the performance clock. */
  private clockSample = { contextTimeSec: 0, perfTimeSec: 0 };

  /** Last value of the smoothed audio clock; keeps it from running backwards. */
  private lastSmoothedTimeSec = 0;

  /** Calibration shift on top of the output latency; see AUDIO_SYNC_OFFSET_SEC. */
  private syncOffsetSec = AUDIO_SYNC_OFFSET_SEC;

  /** Current playback state. */
  get state(): PlaybackState {
    return this.currentState;
  }

  /**
   * Starts a song from the beginning and replaces the one that is playing, if any.
   *
   * @param audioBuffer - Decoded audio of the song.
   */
  play(audioBuffer: AudioBuffer): void {
    this.detachSource();
    resumeAudio();
    this.context = getAudioContext();
    this.audioBuffer = audioBuffer;
    this.startSource();
  }

  /** Pauses the song and keeps its position. Does nothing unless the song is playing. */
  pause(): void {
    if (this.currentState !== 'playing') return;
    this.currentState = 'paused';
    suspendAudio();
  }

  /**
   * Continues a paused song from where it stopped, also after a seek during the pause.
   * Does nothing unless the song is paused.
   */
  resume(): void {
    if (this.currentState !== 'paused') return;
    this.currentState = 'playing';
    resumeAudio();
    // A seek during the pause dropped the source; continue from the stored position.
    if (this.source === null) this.startSource(this.positionSec);
  }

  /**
   * Moves the song position. While playing, a new source starts there right away; while
   * paused, only the position is stored and the source is created on resume, so seeking
   * every frame during a pause stays cheap. Does nothing in any other state.
   *
   * @param timeSec - Target position in seconds; clamped into the song.
   */
  seek(timeSec: number): void {
    if (this.currentState !== 'playing' && this.currentState !== 'paused') return;

    const maxTimeSec = Math.max(0, this.getDurationSec() - SEEK_END_MARGIN_SEC);
    const targetSec = Math.min(Math.max(timeSec, 0), maxTimeSec);
    this.detachSource();

    if (this.currentState === 'playing') {
      this.startSource(targetSec);
    } else {
      this.positionSec = targetSec;
    }
  }

  /**
   * Slows the song down to a standstill (tape stop) and ends the source node once it
   * stands still. The song time freezes where the music stopped. Does nothing unless
   * the song is playing.
   */
  tapeStop(): void {
    if (this.currentState !== 'playing' || this.source === null) return;

    this.currentState = 'tapeStopping';
    const standstillTimeSec = getAudioGraph().degradation.tapeStop();
    // Scheduled on the audio clock, so no JS timer has to be cancelled on restart.
    this.source.stop(standstillTimeSec);
  }

  /** Stops the song and resets the position to the start. */
  stop(): void {
    this.detachSource();
    resumeAudio();
    this.audioBuffer = null;
    this.positionSec = 0;
    this.currentState = 'stopped';
  }

  /**
   * Returns the current position in the song, derived from the audio clock and the
   * playback rate. It stands still while paused and never exceeds the duration.
   *
   * @returns Song position in seconds.
   */
  getSongTimeSec(): number {
    if (this.source === null || this.context === null) return this.positionSec;

    // The engine time of the sample that is being heard right now.
    const heardTimeSec =
      this.getSmoothedContextTimeSec(this.context) -
      this.getOutputLagSec(this.context) -
      this.syncOffsetSec;
    const mediaClockSec = getAudioGraph().degradation.getMediaClockSec(heardTimeSec);
    // Right after a start the first samples are still on their way to the speaker.
    return Math.min(Math.max(mediaClockSec - this.mediaClockAtStartSec, 0), this.getDurationSec());
  }

  /**
   * Sets the calibration shift on top of the output latency; takes effect at once.
   *
   * @param offsetSec - Shift in seconds; positive values move the game later.
   */
  setSyncOffsetSec(offsetSec: number): void {
    this.syncOffsetSec = offsetSec;
  }

  /**
   * Reads the latency values of the audio output, for the debug view.
   *
   * @returns Latencies and the applied shift, or null before the first song played.
   */
  getOutputLatencyInfo(): OutputLatencyInfo | null {
    const context = this.context;
    if (context === null) return null;
    return {
      baseSec: finiteOrZero(context.baseLatency),
      outputSec: finiteOrZero(context.outputLatency),
      timestampSec: this.getTimestampLagSec(context),
      syncOffsetSec: this.syncOffsetSec,
      appliedSec: this.getOutputLagSec(context) + this.syncOffsetSec,
    };
  }

  /**
   * Delay between currentTime and the speaker, as base plus output latency. These values
   * are stable, unlike getOutputTimestamp, which jumps in some browsers; it is only shown
   * for comparison in the debug view.
   *
   * @param context - The audio context.
   * @returns Lag in seconds, between 0 and MAX_OUTPUT_LATENCY_SEC.
   */
  private getOutputLagSec(context: AudioContext): number {
    const lagSec = finiteOrZero(context.baseLatency) + finiteOrZero(context.outputLatency);
    return Math.min(Math.max(lagSec, 0), MAX_OUTPUT_LATENCY_SEC);
  }

  /**
   * Delay between currentTime and the sample at the speaker according to getOutputTimestamp.
   *
   * @param context - The audio context.
   * @returns Lag in seconds, or null if the browser gives no usable timestamp.
   */
  private getTimestampLagSec(context: AudioContext): number | null {
    if (typeof context.getOutputTimestamp !== 'function') return null;
    const { contextTime, performanceTime } = context.getOutputTimestamp();
    if (contextTime === undefined || performanceTime === undefined || performanceTime === 0) {
      return null;
    }
    const heardTimeSec = contextTime + (performance.now() - performanceTime) / MS_PER_SEC;
    return context.currentTime - heardTimeSec;
  }

  /**
   * Returns AudioContext.currentTime, extrapolated with the performance clock between its
   * updates. currentTime advances in audio blocks, which makes positions derived from it
   * stutter. Never earlier than currentTime and never backwards.
   *
   * @param context - The running audio context.
   * @returns Smoothed audio context time in seconds.
   */
  private getSmoothedContextTimeSec(context: AudioContext): number {
    const nowPerfSec = performance.now() / MS_PER_SEC;
    const contextTimeSec = context.currentTime;

    // While suspended the sample follows the performance clock, so resuming does not jump ahead.
    if (contextTimeSec !== this.clockSample.contextTimeSec || context.state !== 'running') {
      this.clockSample = { contextTimeSec, perfTimeSec: nowPerfSec };
    }

    const extrapolationSec = Math.min(
      nowPerfSec - this.clockSample.perfTimeSec,
      MAX_CLOCK_EXTRAPOLATION_SEC,
    );
    this.lastSmoothedTimeSec = Math.max(
      this.clockSample.contextTimeSec + extrapolationSec,
      this.lastSmoothedTimeSec,
    );
    return this.lastSmoothedTimeSec;
  }

  /**
   * Returns the length of the loaded song.
   *
   * @returns Duration in seconds, or 0 if no song is loaded.
   */
  getDurationSec(): number {
    return this.audioBuffer?.duration ?? 0;
  }

  /**
   * Returns how far the song has progressed.
   *
   * @returns Progress from 0 (start) to 1 (end), or 0 if no song is loaded.
   */
  getProgressRatio(): number {
    const durationSec = this.getDurationSec();
    return durationSec === 0 ? 0 : this.getSongTimeSec() / durationSec;
  }

  /**
   * Creates a new source node, connects it to the degradation chain and starts it.
   *
   * @param offsetSec - Song position to start from.
   */
  private startSource(offsetSec = 0): void {
    if (this.context === null || this.audioBuffer === null) return;

    const degradation = getAudioGraph().degradation;
    const source = this.context.createBufferSource();
    source.buffer = this.audioBuffer;
    source.connect(degradation.input);
    degradation.setPlaybackRateParam(source.playbackRate);
    source.onended = () => this.handleEnded(source);

    const startTimeSec = this.context.currentTime;
    // Shifted by the offset, so getSongTimeSec continues at offsetSec.
    this.mediaClockAtStartSec = degradation.getMediaClockSec(startTimeSec) - offsetSec;
    this.source = source;
    this.currentState = 'playing';
    source.start(startTimeSec, offsetSec);
  }

  /**
   * Stops and disconnects the current source node. Its ended event is ignored afterwards,
   * so only a song that runs to its end changes the state to "ended".
   */
  private detachSource(): void {
    if (this.source === null) return;

    const source = this.source;
    this.source = null;
    source.onended = null;
    source.stop();
    this.releaseSource(source);
  }

  /**
   * Handles the end of a source node. After a tape stop the position stays where the
   * music stood still; otherwise the song ran to its end.
   *
   * @param source - The source node that has finished.
   */
  private handleEnded(source: AudioBufferSourceNode): void {
    if (this.source !== source) return;

    if (this.currentState === 'tapeStopping') {
      // Read before the source is released; getSongTimeSec needs it.
      this.positionSec = this.getSongTimeSec();
      this.currentState = 'tapeStopped';
    } else {
      this.positionSec = this.getDurationSec();
      this.currentState = 'ended';
    }
    this.source = null;
    this.releaseSource(source);
  }

  /**
   * Disconnects a finished source node from the audio graph and the rate effect.
   *
   * @param source - Source node that no longer plays.
   */
  private releaseSource(source: AudioBufferSourceNode): void {
    source.disconnect();
    getAudioGraph().degradation.setPlaybackRateParam(null);
  }
}
