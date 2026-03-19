import { ref, uploadBytes, uploadString, getDownloadURL, deleteObject } from "firebase/storage";
import { storage } from "./firebase";
import { PDFPageData, MindMapNode } from "../types";

export const storageService = {
  uploadExtractedPages: async (userId: string, sessionId: string, pages: PDFPageData[]): Promise<string> => {
    try {
      const storageRef = ref(storage, `users/${userId}/sessions/${sessionId}/extracted_text.json`);
      const json = JSON.stringify(pages);
      await uploadString(storageRef, json, 'raw', { contentType: 'application/json' });
      return await getDownloadURL(storageRef);
    } catch (error) {
      console.error("Error uploading extracted text:", error);
      throw error;
    }
  },

  getExtractedPages: async (_userId: string, _sessionId: string, extractedTextUrl: string): Promise<PDFPageData[]> => {
    try {
      const response = await fetch(extractedTextUrl);
      if (!response.ok) throw new Error(`Failed to fetch extracted text: ${response.status}`);
      return await response.json() as PDFPageData[];
    } catch (error) {
      console.error("Error fetching extracted pages:", error);
      throw error;
    }
  },

  uploadMindMap: async (userId: string, sessionId: string, mindMap: MindMapNode[]): Promise<string> => {
    try {
      const storageRef = ref(storage, `users/${userId}/sessions/${sessionId}/mind_map.json`);
      const json = JSON.stringify(mindMap);
      await uploadString(storageRef, json, 'raw', { contentType: 'application/json' });
      return await getDownloadURL(storageRef);
    } catch (error) {
      console.error("Error uploading mind map:", error);
      throw error;
    }
  },

  getMindMap: async (mindMapUrl: string): Promise<MindMapNode[]> => {
    try {
      const response = await fetch(mindMapUrl);
      if (!response.ok) throw new Error(`Failed to fetch mind map: ${response.status}`);
      return await response.json() as MindMapNode[];
    } catch (error) {
      console.error("Error fetching mind map:", error);
      throw error;
    }
  },

  uploadSessionPDF: async (userId: string, sessionId: string, fileData: ArrayBuffer): Promise<string> => {
      try {
        const storageRef = ref(storage, `users/${userId}/sessions/${sessionId}/document.pdf`);
        await uploadBytes(storageRef, fileData);
        return await getDownloadURL(storageRef);
      } catch (error) {
        console.error("Error uploading PDF:", error);
        throw error;
      }
  },

  uploadSessionThumbnail: async (userId: string, sessionId: string, base64Data: string): Promise<string> => {
      try {
        const storageRef = ref(storage, `users/${userId}/sessions/${sessionId}/thumbnail.jpg`);
        // Remove the data:image/jpeg;base64, prefix if it exists
        const base64String = base64Data.split(',')[1] || base64Data;
        await uploadString(storageRef, base64String, 'base64', { contentType: 'image/jpeg' });
        return await getDownloadURL(storageRef);
      } catch (error) {
        console.error("Error uploading thumbnail:", error);
        throw error;
      }
  },

  uploadSessionImage: async (userId: string, sessionId: string, base64Data: string, imageId: string): Promise<string> => {
      try {
        const storageRef = ref(storage, `users/${userId}/sessions/${sessionId}/images/${imageId}.png`);
        const base64String = base64Data.split(',')[1] || base64Data;
        await uploadString(storageRef, base64String, 'base64', { contentType: 'image/png' });
        return await getDownloadURL(storageRef);
      } catch (error) {
        console.error("Error uploading session image:", error);
        throw error;
      }
  },

  deleteSessionFile: async (userId: string, sessionId: string): Promise<void> => {
      const fileRef = ref(storage, `users/${userId}/sessions/${sessionId}/document.pdf`);
      await deleteObject(fileRef).catch(() => {
           // Ignore if file not found
      });
      const thumbRef = ref(storage, `users/${userId}/sessions/${sessionId}/thumbnail.jpg`);
      await deleteObject(thumbRef).catch(() => {
           // Ignore if file not found
      });
  }
};
