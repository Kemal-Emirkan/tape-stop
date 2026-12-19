/** Samples per analysis frame; must be a power of two for the FFT. About 46 ms at 44.1 kHz. */
export const ANALYSIS_FRAME_SIZE_SAMPLES = 2048;

/** Samples between the starts of two frames. About 12 ms time resolution at 44.1 kHz. */
export const ANALYSIS_HOP_SIZE_SAMPLES = 512;

/** Upper edge of the bass band; the level generator will turn bass-heavy beats into jumps. */
export const BASS_BAND_MAX_HZ = 250;

/** Upper edge of the mid band; everything above counts as highs. */
export const MID_BAND_MAX_HZ = 4000;

/**
 * Scales spectrum magnitudes before log compression. Higher values make quiet
 * changes count more in the spectral flux, so soft onsets are not drowned out by loud ones.
 */
export const SPECTRUM_LOG_COMPRESSION = 100;

/** Half-width of the window the adaptive onset threshold averages over. */
export const ONSET_THRESHOLD_RADIUS_SEC = 0.15;

/**
 * The flux must exceed the local average times this factor (plus
 * ONSET_THRESHOLD_OFFSET) to count as an onset.
 */
export const ONSET_THRESHOLD_FACTOR = 1.5;

/** Added to the threshold (flux is normalized to 0–1), so near-silence produces no onsets. */
export const ONSET_THRESHOLD_OFFSET = 0.05;

/** Half-width of the neighborhood an onset must be the highest flux value in. */
export const ONSET_PEAK_RADIUS_SEC = 0.03;

/** Shortest time between two onsets; stops one hit from being detected twice. */
export const ONSET_MIN_GAP_SEC = 0.1;

/** Slowest tempo the search considers; the result never lies below. */
export const MIN_TEMPO_BPM = 70;

/** Fastest tempo the search considers; the result never lies above. */
export const MAX_TEMPO_BPM = 180;

/**
 * Largest shift of the parabola refinement in frames. A true peak lies within half a
 * frame of the best whole frame; a larger shift means the parabola extrapolates.
 */
export const TEMPO_MAX_REFINEMENT_SHIFT_FRAMES = 0.5;

/** Tempo the estimate leans towards when half or double tempo fit about as well. */
export const TEMPO_PRIOR_CENTER_BPM = 120;

/**
 * Width of that preference in octaves (one octave = half or double tempo).
 * Larger values make the preference weaker.
 */
export const TEMPO_PRIOR_WIDTH_OCTAVES = 2;

/** Half-width of the smoothing applied to the flux before the tempo is estimated. */
export const TEMPO_SMOOTHING_RADIUS_SEC = 0.025;

/**
 * Half-width of the moving average over loudness; keeps the intensity curve
 * (and later the speed) calm.
 */
export const INTENSITY_SMOOTHING_RADIUS_SEC = 1;

/**
 * Share of the frames between two progress reports of the FFT step; 0.02 means about
 * 50 reports per song, few enough to cost nothing next to the FFT.
 */
export const ANALYSIS_PROGRESS_STEP_RATIO = 0.02;

/** Seconds per minute, used to convert between beat periods and BPM. */
export const SECONDS_PER_MINUTE = 60;

/**
 * Analysis values the debug view can tune; see the constants above. Frame size, hop size
 * and band edges stay fixed: the FFT needs a power of two, and the punishment filters
 * use the same band edges.
 */
export interface AnalysisSettings {
  onsetThresholdRadiusSec: number;
  onsetThresholdFactor: number;
  onsetThresholdOffset: number;
  onsetPeakRadiusSec: number;
  onsetMinGapSec: number;
  minTempoBpm: number;
  maxTempoBpm: number;
  tempoPriorCenterBpm: number;
  tempoPriorWidthOctaves: number;
  tempoSmoothingRadiusSec: number;
  intensitySmoothingRadiusSec: number;
}

/** Analysis values as configured; used whenever the debug view changes nothing. */
export const DEFAULT_ANALYSIS_SETTINGS: Readonly<AnalysisSettings> = {
  onsetThresholdRadiusSec: ONSET_THRESHOLD_RADIUS_SEC,
  onsetThresholdFactor: ONSET_THRESHOLD_FACTOR,
  onsetThresholdOffset: ONSET_THRESHOLD_OFFSET,
  onsetPeakRadiusSec: ONSET_PEAK_RADIUS_SEC,
  onsetMinGapSec: ONSET_MIN_GAP_SEC,
  minTempoBpm: MIN_TEMPO_BPM,
  maxTempoBpm: MAX_TEMPO_BPM,
  tempoPriorCenterBpm: TEMPO_PRIOR_CENTER_BPM,
  tempoPriorWidthOctaves: TEMPO_PRIOR_WIDTH_OCTAVES,
  tempoSmoothingRadiusSec: TEMPO_SMOOTHING_RADIUS_SEC,
  intensitySmoothingRadiusSec: INTENSITY_SMOOTHING_RADIUS_SEC,
};
