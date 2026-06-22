export const APP_CONFIG = {
  SCRAPER_SERVICE_URL: `/scrapeUrl`,
  AI_SERVICE_URL: `/aiCall`,
  AI_STREAM_SERVICE_URL: `/aiCallStream`,
  FIREBASE: {
    apiKey: "AIzaSyAzV0lNoBPNunslJurTFq58rAwtF3zr6ss",
    authDomain: "gen-lang-client-0163057543.firebaseapp.com",
    projectId: "gen-lang-client-0163057543",
    storageBucket: "gen-lang-client-0163057543.firebasestorage.app",
    messagingSenderId: "696124371972",
    appId: "1:696124371972:web:12663ad488461061e5b151",
    measurementId: "G-PLD0DEH5HJ"
  },
  GEMINI_API_KEY: import.meta.env.VITE_GEMINI_API_KEY || ""
};