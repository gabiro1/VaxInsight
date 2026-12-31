// Lightweight, in-process signal bus for user-visible feedback.
// Events carry no health text, narrative content or user identifiers.
const listeners = new Set();

export function emitToastEvent(event) {
  for (const listener of [...listeners]) {
    try {
      listener(event);
    } catch {
      // Feedback must never break a screen or request.
    }
  }
}

export function subscribeToastEvents(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
