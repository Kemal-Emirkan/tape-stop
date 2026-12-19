import { DEFAULT_ANALYSIS_SETTINGS, type AnalysisSettings } from '../../config/analysis';
import type {
  AnalysisInput,
  AnalysisProgressHandler,
  AnalysisResult,
  AnalysisWorkerMessage,
} from './types';

/**
 * Averages all channels of a buffer into one new mono array.
 *
 * @param buffer - Decoded audio.
 * @returns Mono samples; a copy, so it can be transferred to a worker.
 */
export function mixToMono(buffer: AudioBuffer): Float32Array {
  const mono = new Float32Array(buffer.length);
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < mono.length; i++) mono[i] = (mono[i] ?? 0) + (data[i] ?? 0);
  }
  if (buffer.numberOfChannels > 1) {
    for (let i = 0; i < mono.length; i++) mono[i] = (mono[i] ?? 0) / buffer.numberOfChannels;
  }
  return mono;
}

/**
 * Runs the analysis in a Web Worker. The samples are transferred, not copied,
 * so `input.samples` is unusable for the caller afterwards.
 *
 * @param input - Mono samples, their sample rate and the analysis values.
 * @param onProgress - Optional; receives the progress reports of the worker.
 * @returns The analysis result.
 * @throws {Error} If the worker fails or reports an error.
 */
export function analyzeInWorker(
  input: AnalysisInput,
  onProgress?: AnalysisProgressHandler,
): Promise<AnalysisResult> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./analysis.worker.ts', import.meta.url), { type: 'module' });

    worker.addEventListener('message', (event: MessageEvent<AnalysisWorkerMessage>) => {
      const message = event.data;
      if (message.kind === 'progress') {
        onProgress?.(message.stage, message.ratio);
        return;
      }
      worker.terminate();
      if (message.response.isOk) resolve(message.response.result);
      else reject(new Error(`Audio analysis failed: ${message.response.message}`));
    });
    worker.addEventListener('error', (event) => {
      worker.terminate();
      reject(new Error(`Audio analysis worker crashed: ${event.message}`));
    });

    worker.postMessage(input, [input.samples.buffer]);
  });
}

/**
 * Analyzes a decoded song in a worker. This is the entry point for the rest of the game.
 *
 * @param buffer - Decoded audio, for example from loadMediaFile.
 * @param settings - Analysis values; the debug view passes tuned ones.
 * @param onProgress - Optional; told about mixing on the main thread and every worker step.
 * @returns The analysis result.
 * @throws {Error} If the analysis fails.
 */
export function analyzeAudioBuffer(
  buffer: AudioBuffer,
  settings: Readonly<AnalysisSettings> = DEFAULT_ANALYSIS_SETTINGS,
  onProgress?: AnalysisProgressHandler,
): Promise<AnalysisResult> {
  onProgress?.('mixing', 0);
  return analyzeInWorker(
    {
      samples: mixToMono(buffer),
      sampleRateHz: buffer.sampleRate,
      // A plain copy, so the message never carries a frozen or shared object.
      settings: { ...settings },
    },
    onProgress,
  );
}
