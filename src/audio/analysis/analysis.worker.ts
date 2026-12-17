import { analyzeAudio } from './analyzeAudio';
import type { AnalysisInput, AnalysisResponse, AnalysisWorkerMessage } from './types';

/**
 * Sends one message to the main thread.
 *
 * @param message - Progress report or final response.
 */
function send(message: AnalysisWorkerMessage): void {
  self.postMessage(message);
}

// Runs the analysis off the main thread; a full song takes long enough to freeze the UI.
self.addEventListener('message', (event: MessageEvent<AnalysisInput>) => {
  let response: AnalysisResponse;
  try {
    const result = analyzeAudio(event.data, (stage, ratio) =>
      send({ kind: 'progress', stage, ratio }),
    );
    response = { isOk: true, result };
  } catch (error) {
    response = { isOk: false, message: error instanceof Error ? error.message : String(error) };
  }
  send({ kind: 'response', response });
});
