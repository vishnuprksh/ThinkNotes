import { collection, doc, setDoc, getDocs, query, orderBy, deleteDoc, updateDoc } from "firebase/firestore";
import { getFirebaseDb, getFirebaseAuth } from "./firebase";
import { SessionGroup } from "../types";

export const groupService = {
  createGroup: async (userId: string, name: string, isPrivate: boolean, emoji?: string, description?: string, backgroundImage?: string): Promise<SessionGroup> => {
    const db = getFirebaseDb();
    const newGroupRef = doc(collection(db, 'users', userId, 'groups'));
    const group: SessionGroup = {
      id: newGroupRef.id,
      userId,
      name,
      isPrivate,
      createdAt: Date.now(),
      ...(emoji && { emoji }),
      ...(description && { description }),
      ...(backgroundImage && { backgroundImage })
    };
    await setDoc(newGroupRef, group);
    return group;
  },

  getGroups: async (userId: string): Promise<SessionGroup[]> => {
    const db = getFirebaseDb();
    const auth = getFirebaseAuth();
    if (auth.currentUser && auth.currentUser.uid !== userId) return [];
    try {
      const groupsRef = collection(db, 'users', userId, 'groups');
      const snapshot = await getDocs(query(groupsRef, orderBy('createdAt', 'asc')));
      return snapshot.docs.map(d => d.data() as SessionGroup);
    } catch (e) {
      console.error("Error fetching groups:", e);
      return [];
    }
  },

  deleteGroup: async (userId: string, groupId: string): Promise<void> => {
    const db = getFirebaseDb();
    const groupRef = doc(db, 'users', userId, 'groups', groupId);
    await deleteDoc(groupRef);
  },

  updateGroup: async (userId: string, groupId: string, data: Partial<SessionGroup>): Promise<void> => {
    const db = getFirebaseDb();
    const groupRef = doc(db, 'users', userId, 'groups', groupId);
    await updateDoc(groupRef, data);
  }
};
