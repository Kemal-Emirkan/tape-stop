import { ANALYSIS_FRAME_SIZE_SAMPLES, ANALYSIS_HOP_SIZE_SAMPLES } from '../../config/analysis';
import type { FrameTiming } from './types';

/**
 * Computes how analysis frames map to song time for a sample rate.
 *
 * @param sampleRateHz - Sample rate of the analyzed audio in Hz.
 * @returns Hop and offset of the frames in seconds.
 */
export function getFrameTiming(sampleRateHz: number): FrameTiming {
  return {
    frameHopSec: ANALYSIS_HOP_SIZE_SAMPLES / sampleRateHz,
    // A frame describes the sound around its center, not its start.
    frameOffsetSec: ANALYSIS_FRAME_SIZE_SAMPLES / 2 / sampleRateHz,
  };
}

/**
 * Converts a frame index to the song time of the frame's center.
 *
 * @param frameIndex - Index into a per-frame array.
 * @param timing - Frame timing of the analysis.
 * @returns Time in seconds.
 */
export function frameToTimeSec(frameIndex: number, timing: FrameTiming): number {
  return timing.frameOffsetSec + frameIndex * timing.frameHopSec;
}

/**
 * Finds the frame whose center is closest to a song time, for example to read the
 * band energy at a beat.
 *
 * @param timeSec - Song time in seconds.
 * @param timing - Frame timing of the analysis.
 * @param frameCount - Length of the per-frame arrays.
 * @returns A valid frame index, clamped to the array bounds.
 */
export function timeToFrameIndex(timeSec: number, timing: FrameTiming, frameCount: number): number {
  const index = Math.round((timeSec - timing.frameOffsetSec) / timing.frameHopSec);
  return Math.min(Math.max(index, 0), Math.max(frameCount - 1, 0));
}
