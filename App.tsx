

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ChatInterface } from './components/ChatInterface';
import { AuthModal } from './components/AuthModal';
import { SessionList } from './components/SessionList';
import { WorkspaceRenderer } from './components/WorkspaceRenderer';
import { GroupSelectionModal } from './components/GroupSelectionModal';
import { Sidebar } from './components/Sidebar';
import { authService } from './services/auth';
import { User } from './types';
import { SessionProvider, useSessionContext } from './contexts/SessionContext';

const AppContent: React.FC<{ user: User | null }> = ({ user }) => {
  const { state: session, actions } = useSessionContext();

  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authMessage, setAuthMessage] = useState<string>("");
  const [isSessionListOpen, setIsSessionListOpen] = useState(false);
  const [isBrainstormModalOpen, setIsBrainstormModalOpen] = useState(false);

  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isChatOnRight, setIsChatOnRight] = useState(() => {
    if (typeof window !== 'undefined') {
        const saved = localStorage.getItem('layout_chat_right');
        return saved !== null ? saved === 'true' : true;
    }
    return true;
  });
  const [isDarkMode, setIsDarkMode] = useState(() => {
    const saved = localStorage.getItem('theme');
    return saved === 'dark';
  });
  const [sidebarWidth, setSidebarWidth] = useState(() => typeof window !== 'undefined' ? Math.max(320, window.innerWidth * 0.3) : 400);
  const [isResizing, setIsResizing] = useState(false);
  const [isMobile, setIsMobile] = useState(typeof window !== 'undefined' ? window.innerWidth < 768 : false);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [importModal, setImportModal] = useState<{ isOpen: boolean, type: 'url' | 'youtube' | 'repo' | 'code' | null }>({ isOpen: false, type: null });
  const [urlInput, setUrlInput] = useState('');
  
  const [highlightText, setHighlightText] = useState<string | undefined>(undefined);
  const [highlightPage, setHighlightPage] = useState<number | undefined>(undefined);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    localStorage.setItem('layout_chat_right', String(isChatOnRight));
  }, [isChatOnRight]);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [isDarkMode]);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (settingsRef.current && !settingsRef.current.contains(target)) setIsSettingsOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const processUrlImport = async (input: string, type: 'url' | 'youtube' | 'repo' | 'code') => {
      setImportModal({ isOpen: false, type: null });
      // Map modal type to service mode
      const serviceMode = type === 'url' ? 'web' : type; 
      await actions.importUrl(input, serviceMode as any);
      setUrlInput('');
      
      setTimeout(() => {
         if (!authService.getCurrentUser()) {
             setAuthMessage("Log in to save this imported content.");
             setIsAuthModalOpen(true);
         }
      }, 800);
  };

  const handleFolderUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
      setImportModal({ isOpen: false, type: null });
      if (e.target.files && e.target.files.length > 0) {
          actions.importRepo(e.target.files);
          setTimeout(() => {
             if (!authService.getCurrentUser()) {
                 setAuthMessage("Log in to save this repository.");
                 setIsAuthModalOpen(true);
             }
          }, 800);
      }
  };

  useEffect(() => {
      const params = new URLSearchParams(window.location.search);
      const importUrl = params.get('import');
      if (importUrl) {
          window.history.replaceState({}, '', window.location.pathname);
          setTimeout(() => {
             const type = importUrl.includes('youtube.com') || importUrl.includes('youtu.be') ? 'youtube' : 'url';
             // @ts-ignore
             processUrlImport(importUrl, type);
          }, 500);
      }
  }, []);

  const startResizing = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  }, []);

  const stopResizing = useCallback(() => setIsResizing(false), []);

  const resize = useCallback((e: MouseEvent) => {
    if (isResizing) {
      let newWidth = isChatOnRight ? window.innerWidth - e.clientX : e.clientX;
      if (newWidth > 280 && newWidth < window.innerWidth - 100) {
        setSidebarWidth(newWidth);
      }
    }
  }, [isResizing, isChatOnRight]);

  useEffect(() => {
    if (isResizing) {
      window.addEventListener('mousemove', resize);
      window.addEventListener('mouseup', stopResizing);
    }
    return () => {
      window.removeEventListener('mousemove', resize);
      window.removeEventListener('mouseup', stopResizing);
    };
  }, [isResizing, resize, stopResizing]);

  const handleAuthSuccess = (loggedInUser: User) => {
    setIsAuthModalOpen(false);
    setAuthMessage(""); 
  };

  const handleLogout = () => {
    authService.logout();
    actions.clearSession();
    setIsSettingsOpen(false);
  };

  const handleSelectSession = async (sessionData: any) => {
     setIsSessionListOpen(false); 
     await actions.restoreSession(sessionData);
     if (window.innerWidth < 768) setIsSidebarOpen(false);
  };

  const handleReferenceClick = (page: number, snippet?: string) => {
    actions.setCurrentPage(page);
    setHighlightText(snippet);
    setHighlightPage(page);
    if (session.viewMode === 'brainstorm' && session.allSessions[page - 1]) {
        actions.setBrainstormFocusedId(session.allSessions[page - 1].id);
    }
    if (window.innerWidth < 768) setIsSidebarOpen(false);
  };

  const handleToggleHighlight = (text: string, pageNum?: number) => {
     const targetPage = pageNum || session.currentPage;
     actions.setSavedHighlights(prev => {
        const exists = prev.some(h => h.page === targetPage && h.text === text);
        if (exists) return prev.filter(h => !(h.page === targetPage && h.text === text));
        return [...prev, { page: targetPage, text }];
     });
  };

  const Workspace = (
    <div className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ${isSidebarOpen ? 'hidden md:flex' : 'flex'}`}>
        <WorkspaceRenderer 
           activeHighlight={highlightPage && highlightText ? { page: highlightPage, text: highlightText } : undefined}
           onToggleHighlight={handleToggleHighlight}
           onUploadPDF={() => fileInputRef.current?.click()}
           onImportURL={() => { setImportModal({ isOpen: true, type: 'url' }); }}
           onImportYoutube={() => { setImportModal({ isOpen: true, type: 'youtube' }); }}
           onImportCode={() => { setImportModal({ isOpen: true, type: 'code' }); }}
           onImportRepo={() => { setImportModal({ isOpen: true, type: 'repo' }); }}
           onCreateNote={actions.createNote}
        />
    </div>
  );

  return (
    <div className="flex flex-col h-[100dvh] overflow-hidden bg-brand-bg dark:bg-zinc-950 text-brand-teal dark:text-zinc-200 transition-colors duration-300">
      
      {importModal.isOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm px-4">
              <div className="bg-brand-surface dark:bg-zinc-900 w-full max-w-xl p-6 rounded-lg shadow-xl border border-brand-lightGrey dark:border-zinc-800">
                  <h3 className="text-lg font-semibold mb-4 text-brand-teal dark:text-white">
                      {importModal.type === 'repo' ? 'Import Repository' : (importModal.type === 'youtube' ? 'Import YouTube Videos' : 'Import Content')}
                  </h3>
                  
                  {importModal.type === 'repo' ? (
                      <div className="space-y-4">
                          <button 
                            onClick={() => { folderInputRef.current?.click(); }}
                            className="w-full flex items-center justify-center gap-3 p-4 border-2 border-dashed border-brand-lightGrey dark:border-zinc-700 rounded-lg hover:border-brand-teal dark:hover:border-indigo-500 transition-colors text-brand-grey dark:text-zinc-400 hover:text-brand-teal dark:hover:text-indigo-400"
                          >
                              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" /></svg>
                              <span>Upload Local Folder</span>
                          </button>
                          
                          <div className="relative flex items-center py-2">
                              <div className="flex-grow border-t border-brand-lightGrey dark:border-zinc-800"></div>
                              <span className="flex-shrink-0 mx-4 text-xs text-brand-grey uppercase">Or via GitHub URL</span>
                              <div className="flex-grow border-t border-brand-lightGrey dark:border-zinc-800"></div>
                          </div>

                          <form onSubmit={(e) => { e.preventDefault(); if(urlInput.trim()) processUrlImport(urlInput, 'repo'); }}>
                              <input 
                                type="url" 
                                placeholder="https://github.com/username/repo" 
                                className="w-full mb-4 px-3 py-2 rounded-md border bg-brand-bg dark:bg-zinc-950 text-sm" 
                                value={urlInput} 
                                onChange={(e) => setUrlInput(e.target.value)} 
                              />
                              <div className="flex justify-end gap-3">
                                  <button type="button" onClick={() => setImportModal({isOpen:false, type:null})} className="px-3 py-2 text-sm text-brand-grey hover:bg-brand-lightGrey rounded-md">Cancel</button>
                                  <button type="submit" className="px-3 py-2 text-sm bg-brand-teal text-white rounded-md shadow-sm">Import</button>
                              </div>
                          </form>
                      </div>
                  ) : (
                      <form onSubmit={(e) => { e.preventDefault(); if(urlInput.trim()) processUrlImport(urlInput, importModal.type!); }}>
                          {importModal.type === 'code' ? (
                              <textarea 
                                required 
                                placeholder="Paste your code snippet here..." 
                                className="w-full h-32 mb-4 px-3 py-2 rounded-md border bg-brand-bg dark:bg-zinc-950 text-sm font-mono resize-none" 
                                value={urlInput} 
                                onChange={(e) => setUrlInput(e.target.value)} 
                              />
                          ) : (
                              <textarea 
                                required 
                                placeholder={importModal.type === 'youtube' ? "https://youtube.com/watch?v=...\nhttps://youtu.be/..." : "https://example.com/article1\nhttps://example.com/article2"} 
                                className="w-full h-32 mb-4 px-3 py-2 rounded-md border bg-brand-bg dark:bg-zinc-950 text-sm font-mono resize-none" 
                                value={urlInput} 
                                onChange={(e) => setUrlInput(e.target.value)} 
                              />
                          )}
                          {importModal.type !== 'code' && <p className="text-xs text-brand-grey mb-4">Enter one URL per line.</p>}
                          <div className="flex justify-end gap-3">
                              <button type="button" onClick={() => setImportModal({isOpen:false, type:null})} className="px-3 py-2 text-sm text-brand-grey hover:bg-brand-lightGrey rounded-md">Cancel</button>
                              <button type="submit" className="px-3 py-2 text-sm bg-brand-teal text-white rounded-md shadow-sm">Import</button>
                          </div>
                      </form>
                  )}
              </div>
          </div>
      )}

      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} onLoginSuccess={handleAuthSuccess} message={authMessage} />
      <SessionList userId={user?.id || ''} isOpen={isSessionListOpen} onClose={() => setIsSessionListOpen(false)} onSelectSession={handleSelectSession} />
      
      <GroupSelectionModal 
          isOpen={isBrainstormModalOpen}
          onClose={() => setIsBrainstormModalOpen(false)}
          groups={session.sessionGroups}
          onConfirm={(groupId) => {
              setIsBrainstormModalOpen(false);
              actions.enterBrainstormMode(groupId);
          }}
      />

      <header className="h-12 bg-brand-surface dark:bg-zinc-900 border-b border-brand-lightGrey dark:border-zinc-800 flex items-center justify-between px-4 shrink-0 z-30">
        <div className="flex items-center gap-3">
           <div className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity" onClick={actions.clearSession} title="Home / Clear Session">
             <h1 className="font-semibold text-sm tracking-tight text-brand-teal dark:text-zinc-200">ThinkNotes</h1>
             {(session.sessionTitle || session.viewMode === 'brainstorm') && (
               <>
                 <span className="text-brand-lightGrey dark:text-zinc-700">/</span>
                 <h2 className="text-sm text-brand-grey dark:text-zinc-400 truncate max-w-[150px] sm:max-w-xs">{session.viewMode === 'brainstorm' ? 'Brainstorming' : session.sessionTitle}</h2>
               </>
             )}
           </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Hidden Inputs for File/Folder Upload logic triggered by Landing Page */}
          <input 
            type="file" 
            accept="application/pdf" 
            ref={fileInputRef} 
            onChange={(e) => { if(e.target.files) actions.importFile(e.target.files); }} 
            className="hidden" 
            multiple
          />
          <input 
            type="file" 
            ref={folderInputRef} 
            onChange={handleFolderUpload} 
            className="hidden" 
            // @ts-ignore
            webkitdirectory="" 
            directory="" 
            multiple 
          />
          
          {user && (
            <button onClick={() => setIsSessionListOpen(true)} className="hidden sm:block px-3 py-1.5 text-sm font-medium text-brand-grey hover:bg-brand-lightGrey dark:text-zinc-400 dark:hover:bg-zinc-800 rounded-md transition-colors">History</button>
          )}

          <button 
            onClick={() => { 
                if(!user) { 
                    setAuthMessage("Log in to brainstorm."); 
                    setIsAuthModalOpen(true); 
                    return; 
                } 
                setIsBrainstormModalOpen(true);
            }} 
            className="hidden sm:block px-3 py-1.5 text-sm font-medium text-white bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 rounded-md transition-all shadow-sm"
          >
            Brainstorm
          </button>

          <button 
             onClick={() => setIsSidebarOpen(!isSidebarOpen)} 
             className="hidden md:block p-1.5 rounded-md text-brand-grey hover:bg-brand-lightGrey dark:text-zinc-400 dark:hover:bg-zinc-800 transition-colors"
             title={isSidebarOpen ? "Close Chat Sidebar" : "Open Chat Sidebar"}
          >
             <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
             </svg>
          </button>

          <button onClick={() => setIsChatOnRight(!isChatOnRight)} className="hidden md:block p-1.5 rounded-md text-brand-grey hover:bg-brand-lightGrey transition-colors" title="Toggle Layout">
             <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" /></svg>
          </button>

          <div className="relative" ref={settingsRef}>
            <button onClick={() => setIsSettingsOpen(!isSettingsOpen)} className="p-1.5 rounded-md text-brand-grey hover:bg-brand-lightGrey transition-colors">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
            </button>
            {isSettingsOpen && (
              <div className="absolute right-0 mt-1 w-56 bg-brand-surface dark:bg-zinc-900 rounded-md shadow-lg border border-brand-lightGrey dark:border-zinc-800 py-1 z-50">
                {user ? (
                  <div className="px-4 py-2 border-b border-brand-lightGrey dark:border-zinc-800"><p className="text-[10px] font-semibold text-brand-grey uppercase">Signed in as</p><p className="text-sm font-bold text-brand-teal dark:text-zinc-200 truncate">{user.name}</p></div>
                ) : (
                  <button onClick={() => { setAuthMessage(''); setIsAuthModalOpen(true); setIsSettingsOpen(false); }} className="w-full text-left px-4 py-2 text-sm font-medium text-brand-teal hover:bg-brand-bg">Log In / Sign Up</button>
                )}
                <button onClick={() => setIsDarkMode(!isDarkMode)} className="w-full text-left px-4 py-2 text-sm text-brand-teal hover:bg-brand-bg flex items-center justify-between">Dark Mode <div className={`w-6 h-3 rounded-full p-0.5 transition-colors ${isDarkMode ? 'bg-brand-teal' : 'bg-brand-lightGrey'}`}><div className={`w-2 h-2 bg-white rounded-full transform transition-transform ${isDarkMode ? 'translate-x-3' : 'translate-x-0'}`}></div></div></button>
                {user && <button onClick={handleLogout} className="w-full text-left px-4 py-2 text-sm text-brand-coral hover:bg-brand-bg border-t border-brand-lightGrey">Log Out</button>}
              </div>
            )}
          </div>
          
          <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="md:hidden p-1.5 text-brand-grey transition-colors"><svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" /></svg></button>
          </div>
      </header>

      {/* --- Main Layout --- */}
      <main className="flex-1 flex overflow-hidden relative">
        {isChatOnRight ? (
          <>
            {Workspace}
            {!isMobile && isSidebarOpen && <div className="hidden md:block w-1 hover:bg-brand-sky/50 cursor-col-resize z-50 transition-colors flex-shrink-0" onMouseDown={startResizing} />}
            <Sidebar 
                width={sidebarWidth}
                isMobile={isMobile}
                isOpen={isSidebarOpen}
                isRight={true}
                onClose={() => setIsSidebarOpen(false)}
                onNewChat={actions.startNewChat}
                onReferenceClick={handleReferenceClick}
                onSourceClick={(title) => {
                    const s = session.allSessions.find(sess => sess.title === title);
                    if (s) { actions.setBrainstormFocusedId(s.id); if(isMobile) setIsSidebarOpen(false); }
                }}
            />
          </>
        ) : (
          <>
            <Sidebar 
                width={sidebarWidth}
                isMobile={isMobile}
                isOpen={isSidebarOpen}
                isRight={false}
                onClose={() => setIsSidebarOpen(false)}
                onNewChat={actions.startNewChat}
                onReferenceClick={handleReferenceClick}
                onSourceClick={(title) => {
                    const s = session.allSessions.find(sess => sess.title === title);
                    if (s) { actions.setBrainstormFocusedId(s.id); if(isMobile) setIsSidebarOpen(false); }
                }}
            />
            {!isMobile && isSidebarOpen && <div className="hidden md:block w-1 hover:bg-brand-sky/50 cursor-col-resize z-50 transition-colors flex-shrink-0" onMouseDown={startResizing} />}
            {Workspace}
          </>
        )}
      </main>
    </div>
  );
};

function App() {
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const unsubscribe = authService.onAuthStateChange((currentUser) => {
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, []);

  return (
      <SessionProvider user={user}>
          <AppContent user={user} />
      </SessionProvider>
  );
}

export default App;