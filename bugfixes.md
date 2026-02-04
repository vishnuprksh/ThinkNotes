
# Bug Fixes

## 1. Session Hook Refactor
**Date:** 2024-05-25
**Description:** `useSession.ts` exceeded 500 lines and had mixed responsibilities.
**Fix:** Split into `useSessionCore`, `useImportLogic`, and `useChatLogic` to separate concerns and improve maintainability.
**Risk:** Medium (Requires regression testing of all import types and chat flows).

## 2. Goal-First UI Alignment
**Date:** 2024-05-25
**Description:** The app allowed starting without a clear goal, violating the "Goal-First" philosophy.
**Fix:** Updated `ChatInterface` to prioritize Goal input in the empty state and trigger Plan generation immediately.
**Risk:** Low (UI change only).

## 3. Service Worker Proxy Error
**Date:** 2026-02-05
**Description:** API calls were being intercepted by a legacy service worker and proxied to `thinknotes.in`, failing with HTML errors.
**Fix:** Added forced `navigator.serviceWorker.unregister()` in `index.tsx` and removed `sw.js` from root.
**Risk:** Low (Restores correct API access).

## 4. Plan-Chat Sync Mismatch
**Date:** 2024-05-25
**Description:** The "Proceed" button logic was out of sync with the Teacher's response. The Teacher would hallucinate plan nodes while the UI Mind Map had different ones (e.g., generic Introduction vs specific Project Ideas).
**Fix:** 
1. Explicitly injected the generated Mind Map node titles into the Teacher's `startText` prompt in `useChatLogic.ts`.
2. Strengthened `MIND_MAP_GENERATION` prompt in `constants.ts` to forbid generic titles like "Introduction" when a goal is present.
**Risk:** Low (Prompt engineering fix).

## 4. Production API Key Failure
**Date:** 2026-02-05
**Description:** Gemini API calls failed in production because `process.env` is not available in Vite's production bundles.
**Fix:** Refactored `geminiService.ts` to use `import.meta.env.VITE_GEMINI_API_KEY` and updated `.env.local`.
**Risk:** Low (Standard Vite procedure).

## 5. Tailwind CDN Warning & Meta Tags
**Date:** 2026-02-05
**Description:** Browser console warned against using Tailwind CDN in production; deprecated apple-mobile meta tags were also flagged.
**Fix:** Installed Tailwind CSS v4 locally, configured PostCSS, and updated `index.html` to remove CDN and fix meta tags.
**Risk:** Low (Improves performance and compliance).
