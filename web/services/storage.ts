import { ref, uploadBytes, uploadString, getDownloadURL, deleteObject } from "firebase/storage";
import { storage } from "./firebase";

export const storageService = {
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
