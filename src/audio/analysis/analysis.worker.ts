import { analyzeAudio } from './analyzeAudio';
import type { AnalysisInput, AnalysisResponse } from './types';

// Runs the analysis off the main thread; a full song takes long enough to freeze the UI.
self.addEventListener('message', (event: MessageEvent<AnalysisInput>) => {
  let response: AnalysisResponse;
  try {
    response = { isOk: true, result: analyzeAudio(event.data) };
  } catch (error) {
    response = { isOk: false, message: error instanceof Error ? error.message : String(error) };
  }
  self.postMessage(response);
});
