/** Shared context, created on first use because browsers only allow audio after a user action. */
let sharedContext: AudioContext | null = null;

/** True while the game pause holds the context suspended; blocks the automatic resume. */
let isSuspendedByPause = false;

/**
 * Returns the shared AudioContext and creates it on the first call.
 * A suspended context (autoplay policy) is asked to resume; this only
 * succeeds when the call happens during or after a user interaction.
 * A context suspended by suspendAudio stays suspended until resumeAudio.
 *
 * @returns The one AudioContext of the game.
 */
export function getAudioContext(): AudioContext {
  sharedContext ??= new AudioContext();

  if (sharedContext.state === 'suspended' && !isSuspendedByPause) {
    // Not awaited: the promise stays pending until the browser allows audio,
    // and decoding works on a suspended context anyway.
    sharedContext.resume().catch((error: unknown) => {
      console.warn('AudioContext could not be resumed', error);
    });
  }

  return sharedContext;
}

/**
 * Freezes all audio for the game pause: sound, scheduled automations and
 * AudioContext.currentTime stop together and continue together on resumeAudio.
 */
export function suspendAudio(): void {
  isSuspendedByPause = true;
  getAudioContext()
    .suspend()
    .catch((error: unknown) => {
      console.warn('AudioContext could not be suspended', error);
    });
}

/** Ends the freeze of suspendAudio; does nothing if the context is running. */
export function resumeAudio(): void {
  isSuspendedByPause = false;
  // getAudioContext resumes a suspended context.
  getAudioContext();
}
