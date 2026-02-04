import { ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";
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

  deleteSessionFile: async (userId: string, sessionId: string): Promise<void> => {
      const fileRef = ref(storage, `users/${userId}/sessions/${sessionId}/document.pdf`);
      await deleteObject(fileRef).catch(() => {
           // Ignore if file not found
      });
  }
};
