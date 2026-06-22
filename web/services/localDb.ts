const DB_NAME = 'ThinkNotesLocalDB';
const STORE_NAME = 'files';

export const localDb = {
  init: (): Promise<IDBDatabase> => {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  },

  getItem: async <T>(key: string): Promise<T | null> => {
    try {
      const db = await localDb.init();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(key);
        req.onsuccess = () => resolve(req.result !== undefined ? req.result : null);
        req.onerror = () => reject(req.error);
      });
    } catch (e) {
      console.error(`localDb.getItem failed for key: ${key}`, e);
      return null;
    }
  },

  setItem: async <T>(key: string, value: T): Promise<void> => {
    try {
      const db = await localDb.init();
      return new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.put(value, key);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch (e) {
      console.error(`localDb.setItem failed for key: ${key}`, e);
      throw e;
    }
  },

  removeItem: async (key: string): Promise<void> => {
    try {
      const db = await localDb.init();
      return new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.delete(key);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch (e) {
      console.error(`localDb.removeItem failed for key: ${key}`, e);
      throw e;
    }
  },

  clear: async (): Promise<void> => {
    try {
      const db = await localDb.init();
      return new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.clear();
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch (e) {
      console.error("localDb.clear failed", e);
      throw e;
    }
  }
};
