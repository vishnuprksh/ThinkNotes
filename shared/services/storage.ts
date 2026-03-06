import { ref, uploadBytes, uploadString, getDownloadURL, deleteObject } from "firebase/storage";
import { getFirebaseStorage } from "./firebase";

export const storageService = {
  uploadSessionPDF: async (userId: string, sessionId: string, fileData: ArrayBuffer): Promise<string> => {
    const storage = getFirebaseStorage();
    const storageRef = ref(storage, `users/${userId}/sessions/${sessionId}/document.pdf`);
    await uploadBytes(storageRef, fileData);
    return await getDownloadURL(storageRef);
  },

  uploadSessionThumbnail: async (userId: string, sessionId: string, base64Data: string): Promise<string> => {
    const storage = getFirebaseStorage();
    const storageRef = ref(storage, `users/${userId}/sessions/${sessionId}/thumbnail.jpg`);
    const base64String = base64Data.split(',')[1] || base64Data;
    await uploadString(storageRef, base64String, 'base64', { contentType: 'image/jpeg' });
    return await getDownloadURL(storageRef);
  },

  deleteSessionFile: async (userId: string, sessionId: string): Promise<void> => {
    const storage = getFirebaseStorage();
    const fileRef = ref(storage, `users/${userId}/sessions/${sessionId}/document.pdf`);
    await deleteObject(fileRef).catch(() => {});
    const thumbRef = ref(storage, `users/${userId}/sessions/${sessionId}/thumbnail.jpg`);
    await deleteObject(thumbRef).catch(() => {});
  }
};
