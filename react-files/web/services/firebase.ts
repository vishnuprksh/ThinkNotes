import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore, persistentLocalCache, initializeFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { APP_CONFIG } from '../config';

const app = initializeApp(APP_CONFIG.FIREBASE);

export const auth = getAuth(app);

// Initialize Cloud Firestore with offline persistence enabled
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache(),
  experimentalForceLongPolling: true,
});

export const storage = getStorage(app);
