import { SessionGroup } from "../types";

const getStoredGroups = (): SessionGroup[] => {
  try {
    const val = localStorage.getItem('thinknotes_groups');
    return val ? JSON.parse(val) : [];
  } catch (e) {
    console.error("Failed to load groups from localStorage", e);
    return [];
  }
};

const setStoredGroups = (groups: SessionGroup[]): void => {
  try {
    localStorage.setItem('thinknotes_groups', JSON.stringify(groups));
  } catch (e) {
    console.error("Failed to save groups to localStorage", e);
  }
};

export const groupService = {
    createGroup: async (userId: string, name: string, isPrivate: boolean, emoji?: string, description?: string, backgroundImage?: string): Promise<SessionGroup> => {
        const groups = getStoredGroups();
        const group: SessionGroup = {
            id: Math.floor(10000000 + Math.random() * 90000000).toString(),
            userId,
            name,
            isPrivate,
            createdAt: Date.now(),
            ...(emoji && { emoji }),
            ...(description && { description }),
            ...(backgroundImage && { backgroundImage })
        };
        groups.push(group);
        setStoredGroups(groups);
        return group;
    },

    getGroups: async (userId: string): Promise<SessionGroup[]> => {
        try {
            const groups = getStoredGroups();
            const userGroups = groups.filter(g => g.userId === userId);
            return userGroups.sort((a, b) => a.createdAt - b.createdAt);
        } catch (e) {
            console.error("Error fetching groups:", e);
            return [];
        }
    },

    deleteGroup: async (_userId: string, groupId: string): Promise<void> => {
        try {
            const groups = getStoredGroups();
            const updated = groups.filter(g => g.id !== groupId);
            setStoredGroups(updated);
        } catch (e) {
            console.error("Error deleting group:", e);
        }
    },

    updateGroup: async (_userId: string, groupId: string, data: Partial<SessionGroup>): Promise<void> => {
        try {
            const groups = getStoredGroups();
            const idx = groups.findIndex(g => g.id === groupId);
            if (idx !== -1) {
                groups[idx] = { ...groups[idx], ...data };
                setStoredGroups(groups);
            }
        } catch (e) {
            console.error("Error updating group:", e);
        }
    }
};
