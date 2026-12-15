/** Shared context, created on first use because browsers only allow audio after a user action. */
let sharedContext: AudioContext | null = null;

/**
 * Returns the shared AudioContext and creates it on the first call.
 * A suspended context (autoplay policy) is asked to resume; this only
 * succeeds when the call happens during or after a user interaction.
 *
 * @returns The one AudioContext of the game.
 */
export function getAudioContext(): AudioContext {
  sharedContext ??= new AudioContext();

  if (sharedContext.state === 'suspended') {
    // Not awaited: the promise stays pending until the browser allows audio,
    // and decoding works on a suspended context anyway.
    sharedContext.resume().catch((error: unknown) => {
      console.warn('AudioContext could not be resumed', error);
    });
  }

  return sharedContext;
}
