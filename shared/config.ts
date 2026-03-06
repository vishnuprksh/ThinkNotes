
/**
 * Shared app configuration.
 * The Gemini API key is injected per-platform at runtime.
 */
export interface AppConfig {
  SCRAPER_SERVICE_URL: string;
  AI_SERVICE_URL: string;
  AI_STREAM_SERVICE_URL: string;
  FIREBASE: {
    apiKey: string;
    authDomain: string;
    projectId: string;
    storageBucket: string;
    messagingSenderId: string;
    appId: string;
    measurementId: string;
  };
  GEMINI_API_KEY: string;
}

const BASE_CONFIG: Omit<AppConfig, 'GEMINI_API_KEY'> = {
  SCRAPER_SERVICE_URL: "https://us-central1-gen-lang-client-0163057543.cloudfunctions.net/scrapeUrl",
  AI_SERVICE_URL: "https://us-central1-gen-lang-client-0163057543.cloudfunctions.net/aiCall",
  AI_STREAM_SERVICE_URL: "https://us-central1-gen-lang-client-0163057543.cloudfunctions.net/aiCallStream",
  FIREBASE: {
    apiKey: "AIzaSyAzV0lNoBPNunslJurTFq58rAwtF3zr6ss",
    authDomain: "gen-lang-client-0163057543.firebaseapp.com",
    projectId: "gen-lang-client-0163057543",
    storageBucket: "gen-lang-client-0163057543.firebasestorage.app",
    messagingSenderId: "696124371972",
    appId: "1:696124371972:web:12663ad488461061e5b151",
    measurementId: "G-PLD0DEH5HJ"
  },
};

let _geminiApiKey = "";

export function setGeminiApiKey(key: string) {
  _geminiApiKey = key;
}

export function getAppConfig(): AppConfig {
  return {
    ...BASE_CONFIG,
    GEMINI_API_KEY: _geminiApiKey,
  };
}

export { BASE_CONFIG };