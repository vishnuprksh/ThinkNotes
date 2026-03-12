import { collection, doc, setDoc, getDoc, getDocs, query, orderBy, deleteDoc, deleteField } from "firebase/firestore";
import { ref, getBytes } from "firebase/storage";
import { getFirebaseDb, getFirebaseAuth, getFirebaseStorage } from "./firebase";
import { Session } from "../types";
import { storageService } from "./storage";

// Cache to prevent redundant mindmap uploads
const mindMapCache: Record<string, string> = {};

/** Recursively remove keys whose value is `undefined` (Firestore rejects them). */
const stripUndefined = (obj: any): any => {
  if (obj === null || obj === undefined) return null;
  if (Array.isArray(obj)) return obj.map(stripUndefined);
  if (typeof obj === 'object' && !(obj instanceof ArrayBuffer)) {
    const clean: any = {};
    for (const [k, v] of Object.entries(obj)) {
      if (v !== undefined) clean[k] = stripUndefined(v);
    }
    return clean;
  }
  return obj;
};

export const sessionService = {
  saveSession: async (session: Session): Promise<void> => {
    try {
      const db = getFirebaseDb();
      const sessionRef = doc(db, 'users', session.userId, 'sessions', session.id);

      const sessionToStore: any = {
        id: session.id,
        userId: session.userId,
        groupId: session.groupId || 'general',
        title: session.title,
        updatedAt: Date.now(),
        thumbnailUrl: session.thumbnailUrl || null,
        pdfData: {
          ...session.pdfData,
          pages: session.pdfData.pages.map(p => ({
            pageNumber: p.pageNumber,
            text: p.text
          })),
          chunks: [],
          thumbnailData: null,
          fileData: null,
          documents: session.pdfData.documents.map(d => ({
            ...d,
            chunks: [],
            thumbnailData: null,
            fileData: null
          }))
        },
        messages: session.messages.map(m => ({
          id: m.id,
          role: m.role,
          text: m.text,
          isThinking: !!m.isThinking
        })),
        highlights: session.highlights.map(h => ({
          page: h.page,
          text: h.text
        })),
        notes: (session.notes || []).map(n => ({
          id: n.id,
          text: n.text,
          createdAt: n.createdAt
        })),
        summary: session.summary || "",
        editorContent: session.editorContent || ""
      };

      if (session.mindMap) {
        const mindMapString = JSON.stringify(session.mindMap);
        if (mindMapCache[session.id] !== mindMapString) {
          try {
            const mindMapUrl = await storageService.uploadMindMap(session.userId, session.id, session.mindMap);
            mindMapCache[session.id] = mindMapString;
            sessionToStore.mindMapUrl = mindMapUrl;
            sessionToStore.mindMap = deleteField(); // Remove from Firestore to save space
          } catch (err) {
            console.error("Failed to upload mind map, saving to Firestore instead:", err);
            sessionToStore.mindMap = session.mindMap;
          }
        } else {
          sessionToStore.mindMap = deleteField();
        }
      }

      if (session.sessionGoal !== undefined) {
        sessionToStore.sessionGoal = session.sessionGoal;
      }

      await setDoc(sessionRef, stripUndefined(sessionToStore), { merge: true });
    } catch (e: any) {
      if (e.code !== 'permission-denied') {
        console.error("Firestore save failed:", e);
      }
    }
  },

  getSessions: async (userId: string): Promise<Session[]> => {
    const db = getFirebaseDb();
    const auth = getFirebaseAuth();
    if (auth.currentUser && auth.currentUser.uid !== userId) return [];

    try {
      const sessionsRef = collection(db, 'users', userId, 'sessions');
      let snapshot;

      try {
        const q = query(sessionsRef, orderBy('updatedAt', 'desc'));
        snapshot = await getDocs(q);
      } catch {
        snapshot = await getDocs(sessionsRef);
      }

      const sessions = snapshot.docs.map(d => {
        const data = d.data();
        return {
          ...data,
          id: d.id,
          pdfData: {
            ...(data.pdfData || {}),
            fileData: null,
            pages: data.pdfData?.pages || [],
            chunks: data.pdfData?.chunks || [],
            documents: data.pdfData?.documents || [],
          },
          messages: data.messages || [],
          highlights: data.highlights || [],
          notes: data.notes || [],
          summary: data.summary || "",
        } as Session;
      });

      // We do not await getting the mind maps for every session here for performance reasons.
      // If mindMap is needed, it should be fetched specifically or on-demand.
      
      return sessions;
    } catch (e) {
      console.error("Error fetching sessions:", e);
      return [];
    }
  },

  deleteSession: async (userId: string, sessionId: string): Promise<void> => {
    const db = getFirebaseDb();
    const sessionRef = doc(db, 'users', userId, 'sessions', sessionId);
    await deleteDoc(sessionRef);
  },

  getSessionFileData: async (userId: string, sessionId: string): Promise<ArrayBuffer | null> => {
    try {
      const storage = getFirebaseStorage();
      const fileRef = ref(storage, `users/${userId}/sessions/${sessionId}/document.pdf`);
      return await getBytes(fileRef);
    } catch {
      return null;
    }
  }
};
