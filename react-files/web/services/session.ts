import { collection, doc, setDoc, getDoc, getDocs, query, orderBy, deleteDoc, deleteField, limit, startAfter } from "firebase/firestore";
import { ref, getBytes } from "firebase/storage";
import { db, auth, storage } from "./firebase";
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
        const sessionRef = doc(db, 'users', session.userId, 'sessions', session.id);
        
        // Sanitize data
        const sessionToStore: any = {
            id: session.id,
            userId: session.userId,
            groupId: session.groupId || 'general',
            title: session.title,
            updatedAt: Date.now(),
            thumbnailUrl: session.thumbnailUrl || null,
            pdfData: {
                ...session.pdfData,
                // pages and chunks are extracted and stored elsewhere or regenerated, not in Firestore
                pages: [],
                chunks: [],
                extractedTextStoragePath: session.pdfData.extractedTextStoragePath || null,
                thumbnailData: null, // Never store base64 in Firestore
                fileData: null, // Never store binary in Firestore
                documents: session.pdfData.documents.map(d => ({
                    ...d,
                    chunks: [],
                    thumbnailData: null,
                    fileData: null // Never store binary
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
            images: (session.images || []).map(img => ({
                id: img.id,
                imageUrl: img.imageUrl,
                description: img.description || "",
                pageNumber: img.pageNumber || null,
                timestamp: img.timestamp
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
                // If it hasn't changed, we don't need to specify it at all.
                // Using { merge: true } will preserve the existing mindMapUrl in Firestore.
                // explicitly deleting mindMap if it was previously there but now in cache.
                sessionToStore.mindMap = deleteField();
            }
        } else if (session.mindMapUrl) {
           // Ensure we don't accidentally overwrite mindMap if it's already in Storage
           sessionToStore.mindMap = deleteField();
        }

        if (session.sessionGoal !== undefined) {
            sessionToStore.sessionGoal = session.sessionGoal;
        }

        // Strip any remaining undefined values – Firestore rejects them
        const cleanedData = stripUndefined(sessionToStore);
        console.log(`[sessionService] Saving session ${session.id} to Firestore...`, { 
            summaryLength: cleanedData.summary?.length || 0,
            noteCount: cleanedData.notes?.length || 0 
        });
        await setDoc(sessionRef, cleanedData, { merge: true });
        console.log(`[sessionService] Session ${session.id} saved successfully.`);
    } catch (e: any) {
        if (e.code !== 'permission-denied') {
            console.error("Firestore save failed:", e);
        }
    }
  },

  getSessions: async (userId: string, limitCount?: number, startAfterDoc?: any): Promise<{ sessions: Session[], lastVisible: any }> => {
     if (auth.currentUser && auth.currentUser.uid !== userId) return { sessions: [], lastVisible: null };

     try {
        const sessionsRef = collection(db, 'users', userId, 'sessions');
        let q = query(sessionsRef, orderBy('updatedAt', 'desc'));
        
        if (startAfterDoc) {
            q = query(q, startAfter(startAfterDoc));
        }
        
        if (limitCount) {
            q = query(q, limit(limitCount));
        }

        const snapshot = await getDocs(q);
        const lastVisible = snapshot.docs[snapshot.docs.length - 1];
        
        const sessions = snapshot.docs.map(doc => {
            const data = doc.data();
            return {
                ...data,
                id: doc.id,
                groupId: data.groupId || 'general',
                notes: data.notes || [],
                highlights: data.highlights || [],
                messages: data.messages || []
            } as Session;
        });

        return { sessions, lastVisible };
     } catch (e: any) {
        console.error("Error fetching sessions:", e);
        return { sessions: [], lastVisible: null };
     }
  },

  getSessionById: async (sessionId: string): Promise<Session | null> => {
    const currentUser = auth.currentUser;
    if (!currentUser) return null;

    try {
        const sessionRef = doc(db, 'users', currentUser.uid, 'sessions', sessionId);
        const docSnap = await getDoc(sessionRef);
        
        if (!docSnap.exists()) return null;
        
        const session = docSnap.data() as Session;
        session.id = docSnap.id;
        session.groupId = session.groupId || 'general';
        session.notes = session.notes || [];
        session.highlights = session.highlights || [];
        session.messages = session.messages || [];
        
        if (!session.pdfData.sourceType) session.pdfData.sourceType = 'pdf';

        // Retrieve binary data if PDF
        if (session.pdfData.sourceType === 'pdf') {
            const fileRef = ref(storage, `users/${currentUser.uid}/sessions/${sessionId}/document.pdf`);
            const pdfBytes = await getBytes(fileRef).catch(() => null);

            if (pdfBytes) {
                session.pdfData.fileData = pdfBytes;
            }
        } else {
            session.pdfData.fileData = null;
        }

        if (session.mindMapUrl) {
            try {
                session.mindMap = await storageService.getMindMap(session.mindMapUrl);
            } catch (err) {
                console.error("Failed to load mind map from storage:", err);
            }
        }

        return session;
    } catch (e) {
        console.error("Error loading session:", e);
        return null;
    }
  },

  deleteSession: async (userId: string, sessionId: string): Promise<void> => {
    const sessionRef = doc(db, 'users', userId, 'sessions', sessionId);
    await deleteDoc(sessionRef);
  }
};
