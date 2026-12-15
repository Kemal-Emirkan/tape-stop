import { getAudioContext } from './audioContext';
import { getAudioGraph } from './audioGraph';

/** Playback state of the music player. */
export type PlaybackState = 'stopped' | 'playing' | 'paused' | 'ended';

/**
 * Plays a decoded song through the degradation chain and the music
 * gain of the audio graph. The song position is derived from
 * AudioContext.currentTime, the master clock of the game.
 *
 * A source node can only be started once, so pausing stops the
 * node and remembers the position, and resuming starts
 * a new node from that position.
 */
export class MusicPlayer {
  private context: AudioContext | null = null;
  private audioBuffer: AudioBuffer | null = null;
  private source: AudioBufferSourceNode | null = null;
  private currentState: PlaybackState = 'stopped';

  /** Song position at the last start or resume, and while paused or ended. */
  private positionSec = 0;

  /** Value of AudioContext.currentTime at the last start or resume. */
  private contextStartTimeSec = 0;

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
    this.context = getAudioContext();
    this.audioBuffer = audioBuffer;
    this.startSourceAt(0);
  }

  /** Pauses the song and keeps its position. Does nothing unless the song is playing. */
  pause(): void {
    if (this.currentState !== 'playing') return;
    this.positionSec = this.getSongTimeSec();
    this.detachSource();
    this.currentState = 'paused';
  }

  /** Continues a paused song from where it stopped. Does nothing unless the song is paused. */
  resume(): void {
    if (this.currentState !== 'paused') return;
    this.startSourceAt(this.positionSec);
  }

  /** Stops the song and resets the position to the start. */
  stop(): void {
    this.detachSource();
    this.audioBuffer = null;
    this.positionSec = 0;
    this.currentState = 'stopped';
  }

  /**
   * Returns the current position in the song, derived from the audio clock.
   * It stands still while paused and never exceeds the duration.
   *
   * @returns Song position in seconds.
   */
  getSongTimeSec(): number {
    if (this.currentState !== 'playing' || this.context === null) return this.positionSec;

    const elapsedSec = this.context.currentTime - this.contextStartTimeSec;
    return Math.min(this.positionSec + elapsedSec, this.getDurationSec());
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
   * Creates a new source node, connects it to the music gain and starts it.
   *
   * @param startPositionSec - Song position to start from, in seconds.
   */
  private startSourceAt(startPositionSec: number): void {
    if (this.context === null || this.audioBuffer === null) return;

    const source = this.context.createBufferSource();
    source.buffer = this.audioBuffer;
    source.connect(getAudioGraph().degradation.input);
    source.onended = () => this.handleEnded(source);

    this.positionSec = startPositionSec;
    this.contextStartTimeSec = this.context.currentTime;
    this.source = source;
    this.currentState = 'playing';
    source.start(this.contextStartTimeSec, startPositionSec);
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
    source.disconnect();
  }

  /**
   * Handles the end of a source node: the state becomes "ended" and nothing else happens.
   *
   * @param source - The source node that has finished.
   */
  private handleEnded(source: AudioBufferSourceNode): void {
    if (this.source !== source) return;

    this.source = null;
    source.disconnect();
    this.positionSec = this.getDurationSec();
    this.currentState = 'ended';
  }
}
