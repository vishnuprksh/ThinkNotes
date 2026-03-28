import { initializeApp, getApps, FirebaseApp } from "firebase/app";
import { getAuth, Auth } from "firebase/auth";
import { getFirestore, Firestore, initializeFirestore, persistentLocalCache } from "firebase/firestore";
import { getStorage, FirebaseStorage } from "firebase/storage";
import { BASE_CONFIG } from "../config";

let app: FirebaseApp;
let _auth: Auth;
let _db: Firestore;
let _storage: FirebaseStorage;

export function initFirebase(options?: { useLongPolling?: boolean }) {
  if (getApps().length === 0) {
    app = initializeApp(BASE_CONFIG.FIREBASE);
  } else {
    app = getApps()[0];
  }

  _auth = getAuth(app);

  if (!_db) {
    try {
      _db = initializeFirestore(app, {
        localCache: persistentLocalCache(),
        ...(options?.useLongPolling ? { experimentalForceLongPolling: true } : {}),
      });
    } catch {
      _db = getFirestore(app);
    }
  }

  _storage = getStorage(app);

  return { auth: _auth, db: _db, storage: _storage };
}

export function getFirebaseAuth(): Auth {
  if (!_auth) throw new Error("Firebase not initialized. Call initFirebase() first.");
  return _auth;
}

export function getFirebaseDb(): Firestore {
  if (!_db) throw new Error("Firebase not initialized. Call initFirebase() first.");
  return _db;
}

export function getFirebaseStorage(): FirebaseStorage {
  if (!_storage) throw new Error("Firebase not initialized. Call initFirebase() first.");
  return _storage;
}
