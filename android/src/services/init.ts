import { initFirebase, setGeminiApiKey } from '../../../shared';

let initialized = false;

export function initApp() {
  if (initialized) return;
  initialized = true;

  // Initialize Firebase (no long polling needed on mobile)
  initFirebase({ useLongPolling: false });

  // Set Gemini API key from env or hardcoded for now
  // In production, use EAS secrets / expo-constants
  setGeminiApiKey('');
}
