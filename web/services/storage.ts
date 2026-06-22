import { PDFPageData, MindMapNode } from "../types";
import { localDb } from "./localDb";

export const storageService = {
  uploadExtractedPages: async (userId: string, sessionId: string, pages: PDFPageData[]): Promise<string> => {
    try {
      const key = `users/${userId}/sessions/${sessionId}/extracted_text.json`;
      await localDb.setItem(key, pages);
      return key;
    } catch (error) {
      console.error("Error saving extracted text:", error);
      throw error;
    }
  },

  getExtractedPages: async (_userId: string, _sessionId: string, extractedTextUrl: string): Promise<PDFPageData[]> => {
    try {
      const data = await localDb.getItem<PDFPageData[]>(extractedTextUrl);
      if (!data) throw new Error(`Failed to fetch extracted text from local database at ${extractedTextUrl}`);
      return data;
    } catch (error) {
      console.error("Error fetching extracted pages locally:", error);
      throw error;
    }
  },

  uploadMindMap: async (userId: string, sessionId: string, mindMap: MindMapNode[]): Promise<string> => {
    try {
      const key = `users/${userId}/sessions/${sessionId}/mind_map.json`;
      await localDb.setItem(key, mindMap);
      return key;
    } catch (error) {
      console.error("Error saving mind map locally:", error);
      throw error;
    }
  },

  getMindMap: async (mindMapUrl: string): Promise<MindMapNode[]> => {
    try {
      const data = await localDb.getItem<MindMapNode[]>(mindMapUrl);
      if (!data) throw new Error(`Failed to fetch mind map from local database at ${mindMapUrl}`);
      return data;
    } catch (error) {
      console.error("Error fetching mind map locally:", error);
      throw error;
    }
  },

  uploadSessionPDF: async (userId: string, sessionId: string, fileData: ArrayBuffer): Promise<string> => {
    try {
      const key = `users/${userId}/sessions/${sessionId}/document.pdf`;
      await localDb.setItem(key, fileData);
      return key;
    } catch (error) {
      console.error("Error saving PDF locally:", error);
      throw error;
    }
  },

  uploadSessionThumbnail: async (userId: string, sessionId: string, base64Data: string): Promise<string> => {
    try {
      const key = `users/${userId}/sessions/${sessionId}/thumbnail.jpg`;
      await localDb.setItem(key, base64Data);
      return base64Data; // Return base64 directly so <img> src renders it instantly
    } catch (error) {
      console.error("Error saving thumbnail locally:", error);
      throw error;
    }
  },

  uploadSessionImage: async (userId: string, sessionId: string, base64Data: string, imageId: string): Promise<string> => {
    try {
      const key = `users/${userId}/sessions/${sessionId}/images/${imageId}.png`;
      await localDb.setItem(key, base64Data);
      return base64Data; // Return base64 directly so <img> src renders it instantly
    } catch (error) {
      console.error("Error saving session image locally:", error);
      throw error;
    }
  },

  deleteSessionFile: async (userId: string, sessionId: string): Promise<void> => {
    try {
      await localDb.removeItem(`users/${userId}/sessions/${sessionId}/document.pdf`);
      await localDb.removeItem(`users/${userId}/sessions/${sessionId}/thumbnail.jpg`);
      await localDb.removeItem(`users/${userId}/sessions/${sessionId}/extracted_text.json`);
      await localDb.removeItem(`users/${userId}/sessions/${sessionId}/mind_map.json`);
    } catch (error) {
      console.error("Error deleting session files locally:", error);
    }
  }
};
