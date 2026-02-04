

import React, { createContext, useContext, ReactNode } from 'react';
import { useSession } from '../hooks/useSession';
import { User } from '../types';

// Infer the return type of the hook
type UseSessionReturn = ReturnType<typeof useSession>;

interface SessionContextType extends UseSessionReturn {}

const SessionContext = createContext<SessionContextType | undefined>(undefined);

export const SessionProvider: React.FC<{ user: User | null; children: ReactNode }> = ({ user, children }) => {
  const sessionData = useSession(user);

  return (
    <SessionContext.Provider value={sessionData}>
      {children}
    </SessionContext.Provider>
  );
};

export const useSessionContext = () => {
  const context = useContext(SessionContext);
  if (context === undefined) {
    throw new Error('useSessionContext must be used within a SessionProvider');
  }
  return context;
};