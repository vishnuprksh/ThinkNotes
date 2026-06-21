import { User } from "../types";

const defaultUser: User = {
  id: 'local-user',
  email: 'local@thinknotes.app',
  name: 'Local Workspace'
};

export const authService = {
  signup: async (name: string, email: string, _password: string): Promise<User> => {
    return {
      id: 'local-user',
      email: email || defaultUser.email,
      name: name || defaultUser.name
    };
  },

  login: async (email: string, _password: string): Promise<User> => {
    return {
      id: 'local-user',
      email: email || defaultUser.email,
      name: defaultUser.name
    };
  },

  logout: async () => {
    // Local no-op
  },

  getCurrentUser: (): User | null => {
    return defaultUser;
  },

  onAuthStateChange: (callback: (user: User | null) => void) => {
    // Instantly notify about the default local user
    callback(defaultUser);
    return () => {}; // return a no-op unsubscribe function
  }
};
