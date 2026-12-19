import {
  DEFAULT_VOLUME_RATIO,
  MAX_VOLUME_RATIO,
  MIN_VOLUME_RATIO,
  VOLUME_SMOOTHING_TIME_CONSTANT_SEC,
  type VolumeGroup,
} from '../config/audio';
import { getAudioContext } from './audioContext';
import { DegradationChain } from './degradation';

/**
 * Gain nodes of the audio graph, as in the briefing:
 * music gain -> master gain -> output and sfx gain -> master gain -> output.
 * The music gain and the sfx gain are the inputs for music and sound effects.
 * The degradation chain sits in front of the music gain; the music source connects to its input.
 */
export interface AudioGraph {
  /** Gain node of the Music group; the music source connects to it. */
  musicGain: GainNode;
  /** Gain node of the SFX group; sound effects connect to it. */
  sfxGain: GainNode;
  /** Gain node all groups run through before the output. */
  masterGain: GainNode;
  /** Effect chain that degrades the music after a hit; flows into the music gain. */
  degradation: DegradationChain;
}

/** Latest requested volume per group; also used to set up the graph when it is created. */
const targetVolumeRatios: Record<VolumeGroup, number> = { ...DEFAULT_VOLUME_RATIO };

/** The graph, created on first access because the AudioContext may only start after a user action. */
let sharedGraph: AudioGraph | null = null;

/**
 * Limits a volume to the allowed range.
 *
 * @param volumeRatio - Requested volume.
 * @returns The volume, limited to the range from the config.
 * @throws {RangeError} If the volume is not a number.
 */
function clampVolume(volumeRatio: number): number {
  if (Number.isNaN(volumeRatio)) throw new RangeError('Volume must be a number');
  return Math.min(MAX_VOLUME_RATIO, Math.max(MIN_VOLUME_RATIO, volumeRatio));
}

/**
 * Returns the gain node that belongs to a volume group.
 *
 * @param graph - The audio graph.
 * @param group - Volume group.
 * @returns The gain node of the group.
 */
function getGainNode(graph: AudioGraph, group: VolumeGroup): GainNode {
  switch (group) {
    case 'master':
      return graph.masterGain;
    case 'music':
      return graph.musicGain;
    case 'sfx':
      return graph.sfxGain;
    default: {
      // Fails to compile if a new volume group has no case above.
      const unhandled: never = group;
      throw new Error(`Unhandled volume group: ${unhandled}`);
    }
  }
}

/**
 * Returns the shared audio graph and creates it on the first call. Uses the
 * shared AudioContext and starts with the volumes set so far.
 *
 * @returns The audio graph with its gain nodes for music, sound effects and master.
 */
export function getAudioGraph(): AudioGraph {
  if (sharedGraph !== null) return sharedGraph;

  const context = getAudioContext();
  const masterGain = context.createGain();
  const musicGain = context.createGain();
  const sfxGain = context.createGain();
  const degradation = new DegradationChain(context, musicGain);

  masterGain.gain.value = targetVolumeRatios.master;
  musicGain.gain.value = targetVolumeRatios.music;
  sfxGain.gain.value = targetVolumeRatios.sfx;

  musicGain.connect(masterGain);
  sfxGain.connect(masterGain);
  masterGain.connect(context.destination);

  sharedGraph = { musicGain, sfxGain, masterGain, degradation };
  return sharedGraph;
}

/**
 * Sets the volume of a group. Values outside the allowed range are limited. If
 * the graph already exists the gain glides to the new value to avoid clicks;
 * otherwise the value is applied when the graph is created.
 *
 * @param group - Volume group to change.
 * @param volumeRatio - New volume from 0 (silence) to 1 (full).
 * @throws {RangeError} If the volume is not a number.
 */
export function setVolume(group: VolumeGroup, volumeRatio: number): void {
  const clampedRatio = clampVolume(volumeRatio);
  targetVolumeRatios[group] = clampedRatio;

  if (sharedGraph === null) return;

  const gain = getGainNode(sharedGraph, group).gain;
  const nowSec = getAudioContext().currentTime;
  gain.cancelScheduledValues(nowSec);
  gain.setTargetAtTime(clampedRatio, nowSec, VOLUME_SMOOTHING_TIME_CONSTANT_SEC);
}

/**
 * Returns the volume most recently set for a group. While a change is still
 * gliding this is the new value, not the current gain.
 *
 * @param group - Volume group to read.
 * @returns Volume from 0 (silence) to 1 (full).
 */
export function getVolume(group: VolumeGroup): number {
  return targetVolumeRatios[group];
}
