import {
  DEGRADATION_ATTACK_SEC,
  DEGRADATION_NEUTRAL_VALUE,
  DEGRADATION_PEAK_VALUE,
  DEGRADATION_RECOVERY_SEC,
  DEGRADATIONS_BY_OBSTACLE,
  DISTORTION_CURVE_SAMPLES,
  DISTORTION_DRIVE,
  HIGH_SHELF_HZ,
  LOW_SHELF_HZ,
  RECOVERY_TIME_CONSTANTS,
  type DegradationKind,
} from '../config/degradation';
import type { ObstacleType } from '../config/testLevel';

/** Gain that neither amplifies nor attenuates. */
const UNITY_GAIN = 1;

/** Center of the mid band: geometric mean of the two shelf frequencies. */
const MID_CENTER_HZ = Math.sqrt(LOW_SHELF_HZ * HIGH_SHELF_HZ);

/** Q of the mid filter, so its bandwidth spans the gap between the shelves. */
const MID_Q = MID_CENTER_HZ / (HIGH_SHELF_HZ - LOW_SHELF_HZ);

/** Every effect kind, in the order of the neutral-value table. */
const ALL_KINDS = Object.keys(DEGRADATION_NEUTRAL_VALUE) as DegradationKind[];

/** An audio parameter driven by an effect, and how the effect value maps onto it. */
interface ParamTarget {
  param: AudioParam;
  /** Converts an effect value (config units) into a value of this parameter. Must be linear. */
  toParamValue: (value: number) => number;
}

/** Scheduled course of one effect: a ramp from start to peak, then exponential recovery. */
interface EffectCurve {
  startValue: number;
  startTimeSec: number;
  peakValue: number;
  peakTimeSec: number;
  timeConstantSec: number;
}

/**
 * Builds the wave shaper curve: tanh bends loud samples towards ±1,
 * which adds overtones and sounds like an overdriven tape.
 *
 * @returns Curve with DISTORTION_CURVE_SAMPLES points for inputs from -1 to 1.
 */
function createDistortionCurve(): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(DISTORTION_CURVE_SAMPLES);
  const lastIndex = DISTORTION_CURVE_SAMPLES - 1;
  for (let i = 0; i < DISTORTION_CURVE_SAMPLES; i++) {
    // Map the index linearly to an input sample from -1 to 1.
    const inputSample = (2 * i) / lastIndex - 1;
    curve[i] = Math.tanh(DISTORTION_DRIVE * inputSample);
  }
  return curve;
}

/**
 * Returns the config value for a hit level.
 *
 * @param values - One value per hit level.
 * @param levelIndex - 0 for the first hit, 1 for the second.
 * @returns The value of that level.
 * @throws {RangeError} If the config has no value for the level.
 */
function valueAtLevel(values: readonly number[], levelIndex: number): number {
  const value = values[levelIndex];
  if (value === undefined) throw new RangeError(`No degradation value for level ${levelIndex}`);
  return value;
}

/**
 * Effect chain in front of the music gain that degrades the song after a hit:
 * three-band equalizer cut (as in UE07), lowpass (as in UE05) and a dry/wet
 * distortion (crossfade as in UE03). Every effect jumps to its peak on a hit
 * and then glides back to neutral.
 *
 * input -> low shelf -> peaking -> high shelf -> lowpass -+-> dry gain -------------+-> output
 *                                                         +-> shaper -> wet gain ---+
 */
export class DegradationChain {
  /** Node the music source connects to. */
  readonly input: AudioNode;

  private readonly targets: Readonly<Record<DegradationKind, readonly ParamTarget[]>>;

  /** Last scheduled course per effect; effects never triggered are neutral. */
  private readonly curves = new Map<DegradationKind, EffectCurve>();

  /**
   * Creates all nodes, sets them to neutral and connects them to the output.
   *
   * @param context - Audio context the nodes belong to.
   * @param output - Node the degraded music flows into, usually the music gain.
   */
  constructor(
    private readonly context: BaseAudioContext,
    output: AudioNode,
  ) {
    const lowShelf = new BiquadFilterNode(context, { type: 'lowshelf', frequency: LOW_SHELF_HZ });
    const peaking = new BiquadFilterNode(context, {
      type: 'peaking',
      frequency: MID_CENTER_HZ,
      Q: MID_Q,
    });
    const highShelf = new BiquadFilterNode(context, {
      type: 'highshelf',
      frequency: HIGH_SHELF_HZ,
    });
    const lowpass = new BiquadFilterNode(context, {
      type: 'lowpass',
      frequency: DEGRADATION_NEUTRAL_VALUE.lowpass,
    });
    const shaper = new WaveShaperNode(context, {
      curve: createDistortionCurve(),
      oversample: '4x',
    });
    const dryGain = new GainNode(context, {
      gain: UNITY_GAIN - DEGRADATION_NEUTRAL_VALUE.distortion,
    });
    const wetGain = new GainNode(context, { gain: DEGRADATION_NEUTRAL_VALUE.distortion });

    lowShelf.connect(peaking).connect(highShelf).connect(lowpass);
    lowpass.connect(dryGain).connect(output);
    lowpass.connect(shaper).connect(wetGain).connect(output);

    this.input = lowShelf;
    this.targets = {
      lowCut: [{ param: lowShelf.gain, toParamValue: (db) => db }],
      midCut: [{ param: peaking.gain, toParamValue: (db) => db }],
      highCut: [{ param: highShelf.gain, toParamValue: (db) => db }],
      lowpass: [{ param: lowpass.frequency, toParamValue: (hz) => hz }],
      // Crossfade like mix(t) in UE03: dry = 1 - t, wet = t.
      distortion: [
        { param: wetGain.gain, toParamValue: (wet) => wet },
        { param: dryGain.gain, toParamValue: (wet) => UNITY_GAIN - wet },
      ],
    };
  }

  /**
   * Starts the effects of an obstacle type at the strength of the given hit level.
   * An effect that is still recovering starts from its current value.
   *
   * @param obstacleType - Type of the obstacle that hit the player.
   * @param levelIndex - 0 for the first hit, 1 for the second.
   * @throws {RangeError} If the config has no values for the level.
   */
  trigger(obstacleType: ObstacleType, levelIndex: number): void {
    const nowSec = this.context.currentTime;
    const recoverySec = valueAtLevel(DEGRADATION_RECOVERY_SEC, levelIndex);

    for (const kind of DEGRADATIONS_BY_OBSTACLE[obstacleType]) {
      const curve: EffectCurve = {
        startValue: this.getValue(kind, nowSec),
        startTimeSec: nowSec,
        peakValue: valueAtLevel(DEGRADATION_PEAK_VALUE[kind], levelIndex),
        peakTimeSec: nowSec + DEGRADATION_ATTACK_SEC,
        timeConstantSec: recoverySec / RECOVERY_TIME_CONSTANTS,
      };
      this.curves.set(kind, curve);
      this.schedule(kind, curve);
    }
  }

  /** Puts every effect back to neutral at once, e.g. for a restart. */
  reset(): void {
    const nowSec = this.context.currentTime;
    this.curves.clear();
    for (const kind of ALL_KINDS) {
      for (const { param, toParamValue } of this.targets[kind]) {
        param.cancelScheduledValues(nowSec);
        param.setValueAtTime(toParamValue(DEGRADATION_NEUTRAL_VALUE[kind]), nowSec);
      }
    }
  }

  /**
   * Schedules ramp and recovery of one effect on all of its parameters.
   *
   * @param kind - Effect to schedule.
   * @param curve - Course to follow.
   */
  private schedule(kind: DegradationKind, curve: EffectCurve): void {
    const neutralValue = DEGRADATION_NEUTRAL_VALUE[kind];
    for (const { param, toParamValue } of this.targets[kind]) {
      param.cancelScheduledValues(curve.startTimeSec);
      param.setValueAtTime(toParamValue(curve.startValue), curve.startTimeSec);
      param.linearRampToValueAtTime(toParamValue(curve.peakValue), curve.peakTimeSec);
      param.setTargetAtTime(toParamValue(neutralValue), curve.peakTimeSec, curve.timeConstantSec);
    }
  }

  /**
   * Computes the value of an effect at a time with the same formulas the Web Audio
   * API uses, so a new hit can start exactly where the old course currently is.
   *
   * @param kind - Effect to read.
   * @param timeSec - Audio context time.
   * @returns Effect value in config units.
   */
  private getValue(kind: DegradationKind, timeSec: number): number {
    const neutralValue = DEGRADATION_NEUTRAL_VALUE[kind];
    const curve = this.curves.get(kind);
    if (curve === undefined) return neutralValue;

    if (timeSec < curve.peakTimeSec) {
      const rampProgress =
        (timeSec - curve.startTimeSec) / (curve.peakTimeSec - curve.startTimeSec);
      return curve.startValue + (curve.peakValue - curve.startValue) * rampProgress;
    }

    const remainingRatio = Math.exp(-(timeSec - curve.peakTimeSec) / curve.timeConstantSec);
    return neutralValue + (curve.peakValue - neutralValue) * remainingRatio;
  }
}
