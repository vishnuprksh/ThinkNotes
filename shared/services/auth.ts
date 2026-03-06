import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  User as FirebaseUser
} from "firebase/auth";
import { getFirebaseAuth } from "./firebase";
import { User } from "../types";

const mapUser = (fbUser: FirebaseUser): User => ({
  id: fbUser.uid,
  email: fbUser.email || '',
  name: fbUser.displayName || fbUser.email?.split('@')[0] || 'User'
});

export const authService = {
  signup: async (name: string, email: string, password: string): Promise<User> => {
    const auth = getFirebaseAuth();
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(userCredential.user, { displayName: name });
    return mapUser(userCredential.user);
  },

  login: async (email: string, password: string): Promise<User> => {
    const auth = getFirebaseAuth();
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    return mapUser(userCredential.user);
  },

  logout: async () => {
    const auth = getFirebaseAuth();
    await signOut(auth);
  },

  getCurrentUser: (): User | null => {
    const auth = getFirebaseAuth();
    const fbUser = auth.currentUser;
    return fbUser ? mapUser(fbUser) : null;
  },

  onAuthStateChange: (callback: (user: User | null) => void) => {
    const auth = getFirebaseAuth();
    return onAuthStateChanged(auth, (fbUser) => {
      callback(fbUser ? mapUser(fbUser) : null);
    });
  }
};
