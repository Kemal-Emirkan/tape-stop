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
  TAPE_STOP_RATE,
  TAPE_STOP_SEC,
  type DegradationKind,
} from '../config/degradation';
import type { ObstacleType } from './level/types';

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

/**
 * Scheduled course of one effect: a linear ramp from start to peak, then an
 * exponential glide from the peak towards the end value. After a hit the end
 * value is neutral; after the tape stop it equals the peak, so the value holds.
 */
interface EffectCurve {
  startValue: number;
  startTimeSec: number;
  peakValue: number;
  peakTimeSec: number;
  endValue: number;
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
 * Computes the value of a course at a time with the same formulas the Web Audio API uses.
 *
 * @param curve - Course to read.
 * @param timeSec - Audio context time, not before the start of the course.
 * @returns Effect value in config units.
 */
function curveValueAt(curve: EffectCurve, timeSec: number): number {
  if (timeSec < curve.peakTimeSec) {
    const rampProgress = (timeSec - curve.startTimeSec) / (curve.peakTimeSec - curve.startTimeSec);
    return curve.startValue + (curve.peakValue - curve.startValue) * rampProgress;
  }

  const remainingRatio = Math.exp(-(timeSec - curve.peakTimeSec) / curve.timeConstantSec);
  return curve.endValue + (curve.peakValue - curve.endValue) * remainingRatio;
}

/**
 * Integrates a course from its start up to a time, in closed form: the ramp is a
 * trapezoid, the glide v(t) = e + (p - e) * e^(-t / tau) integrates to
 * e * t + (p - e) * tau * (1 - e^(-t / tau)).
 *
 * @param curve - Course to integrate.
 * @param timeSec - Audio context time, not before the start of the course.
 * @returns Integral in config units times seconds.
 */
function integrateCurve(curve: EffectCurve, timeSec: number): number {
  const rampEndSec = Math.min(timeSec, curve.peakTimeSec);
  const rampEndValue = curveValueAt(curve, rampEndSec);
  const rampArea = ((rampEndSec - curve.startTimeSec) * (curve.startValue + rampEndValue)) / 2;
  if (timeSec <= curve.peakTimeSec) return rampArea;

  const glideSec = timeSec - curve.peakTimeSec;
  const tau = curve.timeConstantSec;
  const decayedRatio = 1 - Math.exp(-glideSec / tau);
  return (
    rampArea + curve.endValue * glideSec + (curve.peakValue - curve.endValue) * tau * decayedRatio
  );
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
 * distortion (crossfade as in UE03), plus a slowdown on the playback rate of the
 * music source. Every effect jumps to its peak on a hit and then glides back to neutral.
 * On death the playback rate runs down to a standstill (tape stop).
 *
 * input -> low shelf -> peaking -> high shelf -> lowpass -+-> dry gain -------------+-> output
 *                                                         +-> shaper -> wet gain ---+
 */
export class DegradationChain {
  /** Node the music source connects to. */
  readonly input: AudioNode;

  /** Parameters per effect; playbackRate changes with every new source node. */
  private readonly targets: Record<DegradationKind, readonly ParamTarget[]>;

  /** Last scheduled course per effect; effects never triggered are neutral. */
  private readonly curves = new Map<DegradationKind, EffectCurve>();

  /**
   * Media clock at the start of the current playback-rate course (or at the last reset):
   * every course of playbackRate starts at timeSec, so the clock only has to integrate
   * the current course from there.
   */
  private mediaClockAnchor = { timeSec: 0, clockSec: 0 };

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
      // Connected per source node, see setPlaybackRateParam.
      playbackRate: [],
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
    const recoverySec = valueAtLevel(DEGRADATION_RECOVERY_SEC, levelIndex);

    for (const kind of DEGRADATIONS_BY_OBSTACLE[obstacleType]) {
      this.startCourse(kind, {
        peakValue: valueAtLevel(DEGRADATION_PEAK_VALUE[kind], levelIndex),
        rampSec: DEGRADATION_ATTACK_SEC,
        endValue: DEGRADATION_NEUTRAL_VALUE[kind],
        timeConstantSec: recoverySec / RECOVERY_TIME_CONSTANTS,
      });
    }
  }

  /**
   * Runs the playback rate down to a standstill over TAPE_STOP_SEC, like a tape
   * machine that loses power. The rate stays there until the next reset.
   *
   * @returns Audio context time at which the music stands still.
   */
  tapeStop(): number {
    const course = this.startCourse('playbackRate', {
      peakValue: TAPE_STOP_RATE,
      rampSec: TAPE_STOP_SEC,
      endValue: TAPE_STOP_RATE,
      // Irrelevant: peak and end are equal, so the glide is flat.
      timeConstantSec: TAPE_STOP_SEC,
    });
    return course.peakTimeSec;
  }

  /** Puts every effect back to neutral at once, e.g. for a restart. */
  reset(): void {
    const nowSec = this.context.currentTime;
    this.anchorMediaClock(nowSec);
    this.curves.clear();
    for (const kind of ALL_KINDS) {
      for (const { param, toParamValue } of this.targets[kind]) {
        param.cancelScheduledValues(nowSec);
        param.setValueAtTime(toParamValue(DEGRADATION_NEUTRAL_VALUE[kind]), nowSec);
      }
    }
  }

  /**
   * Lets the playback-rate effect drive the rate of a source node. A source node plays
   * only once, so every new one has to be connected; a course still running carries over.
   *
   * @param param - playbackRate of the new source node, or null when no source plays.
   */
  setPlaybackRateParam(param: AudioParam | null): void {
    if (param === null) {
      this.targets.playbackRate = [];
      return;
    }
    this.targets.playbackRate = [{ param, toParamValue: (rate) => rate }];

    // Continue the running course from now; the glide from here on is the
    // same exponential, so the media clock stays valid.
    const nowSec = this.context.currentTime;
    const curve = this.curves.get('playbackRate');
    param.cancelScheduledValues(nowSec);
    param.setValueAtTime(this.getValue('playbackRate', nowSec), nowSec);
    if (curve === undefined) return;

    if (nowSec < curve.peakTimeSec) {
      param.linearRampToValueAtTime(curve.peakValue, curve.peakTimeSec);
    }
    param.setTargetAtTime(
      curve.endValue,
      Math.max(nowSec, curve.peakTimeSec),
      curve.timeConstantSec,
    );
  }

  /**
   * Returns the media clock: it advances by the playback rate per second of context
   * time, so it counts how many seconds of audio a source has played. Only differences
   * are meaningful; the origin is arbitrary.
   *
   * @param timeSec - Audio context time, not before the last hit or reset.
   * @returns Media clock in seconds.
   */
  getMediaClockSec(timeSec: number): number {
    const { timeSec: anchorTimeSec, clockSec } = this.mediaClockAnchor;
    const curve = this.curves.get('playbackRate');
    if (curve === undefined) {
      return clockSec + DEGRADATION_NEUTRAL_VALUE.playbackRate * (timeSec - anchorTimeSec);
    }
    return clockSec + integrateCurve(curve, timeSec);
  }

  /**
   * Reads the current value of every effect, for the debug view; changes nothing.
   *
   * @returns Value per effect in config units, at the current audio context time.
   */
  getCurrentValues(): Record<DegradationKind, number> {
    const nowSec = this.context.currentTime;
    const values = { ...DEGRADATION_NEUTRAL_VALUE };
    for (const kind of ALL_KINDS) values[kind] = this.getValue(kind, nowSec);
    return values;
  }

  /**
   * Starts a new course of one effect from its current value and schedules it.
   *
   * @param kind - Effect to change.
   * @param shape - Peak, ramp length, end value and time constant of the glide.
   * @returns The scheduled course.
   */
  private startCourse(
    kind: DegradationKind,
    shape: { peakValue: number; rampSec: number; endValue: number; timeConstantSec: number },
  ): EffectCurve {
    const nowSec = this.context.currentTime;
    // The media clock must be anchored with the old rate course, before it is replaced.
    if (kind === 'playbackRate') this.anchorMediaClock(nowSec);

    const curve: EffectCurve = {
      startValue: this.getValue(kind, nowSec),
      startTimeSec: nowSec,
      peakValue: shape.peakValue,
      peakTimeSec: nowSec + shape.rampSec,
      endValue: shape.endValue,
      timeConstantSec: shape.timeConstantSec,
    };
    this.curves.set(kind, curve);
    this.schedule(kind, curve);
    return curve;
  }

  /**
   * Moves the anchor of the media clock to a time; call before the rate course changes.
   *
   * @param timeSec - Audio context time where the next course starts.
   */
  private anchorMediaClock(timeSec: number): void {
    this.mediaClockAnchor = { timeSec, clockSec: this.getMediaClockSec(timeSec) };
  }

  /**
   * Schedules ramp and glide of one effect on all of its parameters.
   *
   * @param kind - Effect to schedule.
   * @param curve - Course to follow.
   */
  private schedule(kind: DegradationKind, curve: EffectCurve): void {
    for (const { param, toParamValue } of this.targets[kind]) {
      param.cancelScheduledValues(curve.startTimeSec);
      param.setValueAtTime(toParamValue(curve.startValue), curve.startTimeSec);
      param.linearRampToValueAtTime(toParamValue(curve.peakValue), curve.peakTimeSec);
      param.setTargetAtTime(toParamValue(curve.endValue), curve.peakTimeSec, curve.timeConstantSec);
    }
  }

  /**
   * Returns the value of an effect at a time, so a new course can start exactly
   * where the old one currently is.
   *
   * @param kind - Effect to read.
   * @param timeSec - Audio context time.
   * @returns Effect value in config units.
   */
  private getValue(kind: DegradationKind, timeSec: number): number {
    const curve = this.curves.get(kind);
    return curve === undefined ? DEGRADATION_NEUTRAL_VALUE[kind] : curveValueAt(curve, timeSec);
  }
}
