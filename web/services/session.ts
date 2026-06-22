import { Session } from "../types";
import { storageService } from "./storage";
import { localDb } from "./localDb";

// Cache to prevent redundant mindmap uploads
const mindMapCache: Record<string, string> = {};

const getStoredSessions = (): Session[] => {
  try {
    const val = localStorage.getItem('thinknotes_sessions');
    return val ? JSON.parse(val) : [];
  } catch (e) {
    console.error("Failed to load sessions from localStorage", e);
    return [];
  }
};

const setStoredSessions = (sessions: Session[]): void => {
  try {
    localStorage.setItem('thinknotes_sessions', JSON.stringify(sessions));
  } catch (e) {
    console.error("Failed to save sessions to localStorage", e);
  }
};

export const sessionService = {
  saveSession: async (session: Session): Promise<void> => {
    try {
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
          pages: [],
          chunks: [],
          extractedTextStoragePath: session.pdfData.extractedTextStoragePath || null,
          thumbnailData: null, // Never store base64 in session list
          fileData: null, // Never store binary in session list
          documents: (session.pdfData.documents || []).map(d => ({
            ...d,
            chunks: [],
            thumbnailData: null,
            fileData: null
          }))
        },
        messages: (session.messages || []).map(m => ({
          id: m.id,
          role: m.role,
          text: m.text,
          isThinking: !!m.isThinking
        })),
        highlights: (session.highlights || []).map(h => ({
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
          } catch (err) {
            console.error("Failed to upload mind map locally, saving inline:", err);
            sessionToStore.mindMap = session.mindMap;
          }
        } else {
          sessionToStore.mindMapUrl = session.mindMapUrl;
        }
      } else if (session.mindMapUrl) {
        sessionToStore.mindMapUrl = session.mindMapUrl;
      }

      if (session.sessionGoal !== undefined) {
        sessionToStore.sessionGoal = session.sessionGoal;
      }

      // Save to localStorage
      const sessions = getStoredSessions();
      const idx = sessions.findIndex(s => s.id === session.id);
      if (idx !== -1) {
        sessions[idx] = sessionToStore;
      } else {
        sessions.push(sessionToStore);
      }
      setStoredSessions(sessions);
      
      console.log(`[sessionService] Session ${session.id} saved locally.`);
    } catch (e) {
      console.error("Local save failed:", e);
    }
  },

  getSessions: async (userId: string): Promise<Session[]> => {
    try {
      const sessions = getStoredSessions();
      const userSessions = sessions.filter(s => s.userId === userId);
      return userSessions.sort((a, b) => b.updatedAt - a.updatedAt);
    } catch (e) {
      console.error("Error fetching sessions locally:", e);
      return [];
    }
  },

  getSessionById: async (sessionId: string): Promise<Session | null> => {
    try {
      const sessions = getStoredSessions();
      const session = sessions.find(s => s.id === sessionId);
      if (!session) return null;

      if (!session.pdfData.sourceType) session.pdfData.sourceType = 'pdf';

      // Retrieve binary data if PDF
      if (session.pdfData.sourceType === 'pdf') {
        const fileKey = `users/${session.userId}/sessions/${sessionId}/document.pdf`;
        const pdfBytes = await localDb.getItem<ArrayBuffer>(fileKey);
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
          console.error("Failed to load mind map from localDb:", err);
        }
      }

      return session;
    } catch (e) {
      console.error("Error loading session locally:", e);
      return null;
    }
  },

  deleteSession: async (userId: string, sessionId: string): Promise<void> => {
    try {
      // 1. Remove files from localDb
      await storageService.deleteSessionFile(userId, sessionId);

      // 2. Remove session from localStorage list
      const sessions = getStoredSessions();
      const updated = sessions.filter(s => s.id !== sessionId);
      setStoredSessions(updated);
      
      console.log(`[sessionService] Session ${sessionId} deleted locally.`);
    } catch (e) {
      console.error("Error deleting session locally:", e);
    }
  }
};
