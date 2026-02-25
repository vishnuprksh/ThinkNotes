

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ChatInterface } from './components/ChatInterface';
import { AuthModal } from './components/AuthModal';
import { SessionList } from './components/SessionList';
import { WorkspaceRenderer } from './components/WorkspaceRenderer';
import { GroupSelectionModal } from './components/GroupSelectionModal';
import { Sidebar } from './components/Sidebar';
import { ExtrasPanel } from './components/ExtrasPanel';
import { HistoryPage } from './components/HistoryPage';
import { authService } from './services/auth';
import { User } from './types';
import { SessionProvider, useSessionContext } from './contexts/SessionContext';

const AppContent: React.FC<{ user: User | null }> = ({ user }) => {
  const { state: session, actions } = useSessionContext();

  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authMessage, setAuthMessage] = useState<string>("");
  const [isSessionListOpen, setIsSessionListOpen] = useState(false);
  const [isBrainstormModalOpen, setIsBrainstormModalOpen] = useState(false);
  const [currentView, setCurrentView] = useState<'workspace' | 'history'>('workspace');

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
  const [leftPanelWidth, setLeftPanelWidth] = useState(() => typeof window !== 'undefined' ? window.innerWidth * 0.35 : 400);
  const [rightPanelWidth, setRightPanelWidth] = useState(() => typeof window !== 'undefined' ? window.innerWidth * 0.35 : 400);
  const [resizingPanel, setResizingPanel] = useState<'left' | 'right' | null>(null);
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

  const startResizing = useCallback((e: React.MouseEvent, panel: 'left' | 'right') => {
    e.preventDefault();
    setResizingPanel(panel);
    setIsResizing(true);
  }, []);

  const stopResizing = useCallback(() => {
    setIsResizing(false);
    setResizingPanel(null);
  }, []);

  const resize = useCallback((e: MouseEvent) => {
    if (isResizing && resizingPanel) {
      if (resizingPanel === 'left') {
        let newWidth = e.clientX;
        if (newWidth > 200 && newWidth < window.innerWidth * 0.6) {
          setLeftPanelWidth(newWidth);
        }
      } else if (resizingPanel === 'right') {
        let newWidth = window.innerWidth - e.clientX;
        if (newWidth > 200 && newWidth < window.innerWidth * 0.6) {
          setRightPanelWidth(newWidth);
        }
      }
    }
  }, [isResizing, resizingPanel]);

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

      {session.isImporting && (
        <div className="fixed inset-0 z-[200] flex flex-col items-center justify-center bg-brand-surface/60 dark:bg-zinc-950/60 backdrop-blur-md animate-fade-in">
          <div className="relative flex flex-col items-center p-8 rounded-3xl bg-white/40 dark:bg-white/5 border border-white/20 dark:border-white/10 shadow-2xl">
            <div className="relative w-20 h-20 mb-6">
              <div className="absolute inset-0 rounded-2xl bg-gradient-to-tr from-brand-primary/20 to-brand-secondary/20 animate-pulse-slow"></div>
              <div className="absolute inset-0 flex items-center justify-center">
                <svg className="w-12 h-12 text-brand-primary animate-bounce" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10" />
                </svg>
              </div>
              <div className="absolute -inset-1 rounded-2xl border-2 border-brand-primary/30 border-t-brand-primary animate-spin"></div>
            </div>

            <h3 className="text-xl font-bold text-brand-teal dark:text-white mb-2">Importing Content</h3>
            <p className="text-sm text-brand-grey dark:text-zinc-400 max-w-[200px] text-center">
              Please wait while we process your request...
            </p>

            <div className="mt-6 w-48 h-1.5 bg-brand-lightGrey dark:bg-zinc-800 rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-brand-primary to-brand-secondary w-full animate-shimmer bg-[length:200%_100%]"></div>
            </div>
          </div>
        </div>
      )}

      {importModal.isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm px-4 animate-fade-in">
          <div className="bg-brand-surface dark:bg-zinc-900 w-full max-w-xl p-6 rounded-2xl shadow-2xl border border-brand-lightGrey dark:border-zinc-800 animate-slide-up">
            <h3 className="text-xl font-bold mb-4 text-brand-teal dark:text-white">
              {importModal.type === 'repo' ? 'Import Repository' : (importModal.type === 'youtube' ? 'Import YouTube Videos' : 'Import Content')}
            </h3>

            {importModal.type === 'repo' ? (
              <div className="space-y-4">
                <button
                  onClick={() => { folderInputRef.current?.click(); }}
                  className="w-full flex items-center justify-center gap-3 p-6 border-2 border-dashed border-brand-lightGrey dark:border-zinc-700 rounded-xl hover:border-brand-primary dark:hover:border-indigo-500 hover:bg-brand-primary/5 transition-all text-brand-grey dark:text-zinc-400 hover:text-brand-primary dark:hover:text-indigo-400 group"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 group-hover:scale-110 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" /></svg>
                  <span className="font-medium">Upload Local Folder</span>
                </button>

                <div className="relative flex items-center py-2">
                  <div className="flex-grow border-t border-brand-lightGrey dark:border-zinc-800"></div>
                  <span className="flex-shrink-0 mx-4 text-xs font-semibold text-brand-grey uppercase tracking-wider">Or via GitHub URL</span>
                  <div className="flex-grow border-t border-brand-lightGrey dark:border-zinc-800"></div>
                </div>

                <form onSubmit={(e) => { e.preventDefault(); if (urlInput.trim()) processUrlImport(urlInput, 'repo'); }}>
                  <input
                    type="url"
                    placeholder="https://github.com/username/repo"
                    className="w-full mb-4 px-4 py-3 rounded-lg border bg-brand-bg dark:bg-zinc-950 text-sm focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary transition-all outline-none"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                  />
                  <div className="flex justify-end gap-3">
                    <button type="button" onClick={() => setImportModal({ isOpen: false, type: null })} className="px-4 py-2 text-sm font-medium text-brand-grey hover:bg-brand-lightGrey rounded-lg transition-colors">Cancel</button>
                    <button type="submit" className="px-5 py-2 text-sm font-medium bg-brand-primary hover:bg-brand-primary/90 text-white rounded-lg shadow-lg shadow-brand-primary/30 transition-all transform hover:-translate-y-0.5">Import</button>
                  </div>
                </form>
              </div>
            ) : (
              <form onSubmit={(e) => { e.preventDefault(); if (urlInput.trim()) processUrlImport(urlInput, importModal.type!); }}>
                {importModal.type === 'code' ? (
                  <textarea
                    required
                    placeholder="Paste your code snippet here..."
                    className="w-full h-40 mb-4 px-4 py-3 rounded-lg border bg-brand-bg dark:bg-zinc-950 text-sm font-mono resize-none focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary transition-all outline-none"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                  />
                ) : (
                  <textarea
                    required
                    placeholder={importModal.type === 'youtube' ? "https://youtube.com/watch?v=...\nhttps://youtu.be/..." : "https://example.com/article1\nhttps://example.com/article2"}
                    className="w-full h-40 mb-4 px-4 py-3 rounded-lg border bg-brand-bg dark:bg-zinc-950 text-sm font-mono resize-none focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary transition-all outline-none"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                  />
                )}
                {importModal.type !== 'code' && <p className="text-xs text-brand-grey mb-4">Enter one URL per line.</p>}
                <div className="flex justify-end gap-3">
                  <button type="button" onClick={() => setImportModal({ isOpen: false, type: null })} className="px-4 py-2 text-sm font-medium text-brand-grey hover:bg-brand-lightGrey rounded-lg transition-colors">Cancel</button>
                  <button type="submit" className="px-5 py-2 text-sm font-medium bg-brand-primary hover:bg-brand-primary/90 text-white rounded-lg shadow-lg shadow-brand-primary/30 transition-all transform hover:-translate-y-0.5">Import</button>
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

      <header className="absolute top-0 left-0 right-0 h-14 bg-brand-surface/80 dark:bg-zinc-900/80 backdrop-blur-md border-b border-brand-lightGrey/50 dark:border-zinc-800/50 flex items-center justify-between px-4 sm:px-6 shrink-0 z-50 transition-all duration-300">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity" onClick={() => { actions.clearSession(); setCurrentView('workspace'); }} title="Home / Clear Session">
            <img src="/icon.svg" alt="ThinkNotes" className="w-8 h-8 rounded-lg shadow-md" />
            <div className="flex flex-col">
              <h1 className="font-bold text-sm tracking-tight text-brand-teal dark:text-zinc-100 leading-tight">ThinkNotes</h1>
              {(session.sessionTitle || session.viewMode === 'brainstorm') ? (
                <h2 className="text-[10px] font-medium text-brand-grey dark:text-zinc-400 truncate max-w-[150px] sm:max-w-xs">{session.viewMode === 'brainstorm' ? 'Brainstorming' : session.sessionTitle}</h2>
              ) : (
                <span className="text-[10px] font-medium text-brand-grey dark:text-zinc-500">Intelligent Workspace</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Hidden Inputs for File/Folder Upload logic triggered by Landing Page */}
          <input
            type="file"
            accept="application/pdf"
            ref={fileInputRef}
            onChange={(e) => { if (e.target.files) actions.importFile(e.target.files); }}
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
            <button onClick={() => setCurrentView(currentView === 'history' ? 'workspace' : 'history')} className={`hidden sm:inline-flex items-center px-3 py-1.5 text-xs font-medium rounded-lg transition-all gap-2 ${currentView === 'history' ? 'bg-brand-primary/10 text-brand-primary dark:bg-indigo-500/10 dark:text-indigo-400' : 'text-brand-grey hover:bg-brand-lightGrey/50 dark:text-zinc-400 dark:hover:bg-zinc-800'}`}>
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              History
            </button>
          )}

          <button
            onClick={() => {
              if (!user) {
                setAuthMessage("Log in to brainstorm.");
                setIsAuthModalOpen(true);
                return;
              }
              setIsBrainstormModalOpen(true);
            }}
            className="hidden sm:block px-4 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-brand-primary to-brand-secondary hover:from-indigo-600 hover:to-violet-600 rounded-full transition-all shadow-lg shadow-brand-primary/20 hover:shadow-brand-primary/40 transform hover:-translate-y-0.5"
          >
            Brainstorm
          </button>

          <div className="w-px h-6 bg-brand-lightGrey dark:bg-zinc-800 mx-1 hidden md:block"></div>

          <div className="relative" ref={settingsRef}>
            <button onClick={() => setIsSettingsOpen(!isSettingsOpen)} className="p-2 rounded-full text-brand-grey hover:bg-brand-lightGrey/50 dark:text-zinc-400 dark:hover:bg-zinc-800 transition-colors">
              <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-brand-lightGrey to-white dark:from-zinc-700 dark:to-zinc-600 flex items-center justify-center shadow-sm">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-brand-grey dark:text-zinc-300" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
              </div>
            </button>
            {isSettingsOpen && (
              <div className="absolute right-0 mt-2 w-64 bg-brand-surface dark:bg-zinc-900 rounded-xl shadow-xl border border-brand-lightGrey dark:border-zinc-800 py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                {user ? (
                  <div className="px-5 py-3 border-b border-brand-lightGrey dark:border-zinc-800">
                    <p className="text-[10px] font-bold text-brand-grey uppercase tracking-wider mb-1">Signed in as</p>
                    <p className="text-sm font-bold text-brand-teal dark:text-zinc-100 truncate">{user.name}</p>
                    <p className="text-xs text-brand-grey dark:text-zinc-500 truncate">{user.email}</p>
                  </div>
                ) : (
                  <button onClick={() => { setAuthMessage(''); setIsAuthModalOpen(true); setIsSettingsOpen(false); }} className="w-full text-left px-5 py-3 text-sm font-medium text-brand-primary hover:bg-brand-bg dark:hover:bg-zinc-800 transition-colors">
                    Log In / Sign Up
                  </button>
                )}

                <div className="py-2">
                  {user && (
                    <button
                      onClick={() => { setCurrentView(currentView === 'history' ? 'workspace' : 'history'); setIsSettingsOpen(false); }}
                      className="w-full text-left px-5 py-2.5 text-sm text-brand-teal dark:text-zinc-300 hover:bg-brand-bg dark:hover:bg-zinc-800 flex items-center gap-3 transition-colors sm:hidden"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                      <span>{currentView === 'history' ? 'Back to Workspace' : 'History'}</span>
                    </button>
                  )}
                  <button
                    onClick={() => { setIsSidebarOpen(!isSidebarOpen); setIsSettingsOpen(false); }}
                    className="w-full text-left px-5 py-2.5 text-sm text-brand-teal dark:text-zinc-300 hover:bg-brand-bg dark:hover:bg-zinc-800 flex items-center gap-3 transition-colors"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
                    <span>{isSidebarOpen ? 'Close Chat Sidebar' : 'Open Chat Sidebar'}</span>
                  </button>
                  <button
                    onClick={() => { setIsChatOnRight(!isChatOnRight); setIsSettingsOpen(false); }}
                    className="w-full text-left px-5 py-2.5 text-sm text-brand-teal dark:text-zinc-300 hover:bg-brand-bg dark:hover:bg-zinc-800 flex items-center gap-3 transition-colors"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" /></svg>
                    <span>Toggle Layout</span>
                  </button>
                  <button onClick={() => setIsDarkMode(!isDarkMode)} className="w-full text-left px-5 py-2.5 text-sm text-brand-teal dark:text-zinc-300 hover:bg-brand-bg dark:hover:bg-zinc-800 flex items-center justify-between transition-colors group">
                    <span>Dark Mode</span>
                    <div className={`w-9 h-5 rounded-full p-0.5 transition-colors duration-300 ${isDarkMode ? 'bg-brand-primary' : 'bg-zinc-300 group-hover:bg-zinc-400'}`}>
                      <div className={`w-4 h-4 bg-white rounded-full shadow-sm transform transition-transform duration-300 ${isDarkMode ? 'translate-x-4' : 'translate-x-0'}`}></div>
                    </div>
                  </button>
                </div>

                {user && (
                  <div className="border-t border-brand-lightGrey dark:border-zinc-800 pt-2">
                    <button onClick={handleLogout} className="w-full text-left px-5 py-2.5 text-sm text-brand-coral hover:bg-brand-coral/10 transition-colors flex items-center gap-2">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
                      Log Out
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="md:hidden p-2 text-brand-grey transition-colors"><svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" /></svg></button>
        </div>
      </header>

      {/* --- Main Layout --- */}
      {currentView === 'history' && user ? (
        <main className="flex-1 flex overflow-hidden relative pt-14">
          <HistoryPage
            userId={user.id}
            onSelectSession={(sessionData) => {
              setCurrentView('workspace');
              handleSelectSession(sessionData);
            }}
            onBack={() => setCurrentView('workspace')}
          />
        </main>
      ) : (
        <main className="flex-1 flex overflow-hidden relative pt-14">
          {isMobile ? (
            // Mobile View: Still use a toggle/overlay approach for Chat
            <div className="flex-1 flex flex-col relative">
              {!isSidebarOpen ? (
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
              ) : (
                <div className="flex-1 flex flex-col bg-brand-surface dark:bg-zinc-950">
                  <ChatInterface
                    onNewChat={actions.startNewChat}
                    onReferenceClick={handleReferenceClick}
                    onSourceClick={(title) => {
                      const s = session.allSessions.find(sess => sess.title === title);
                      if (s) { actions.setBrainstormFocusedId(s.id); }
                    }}
                  />
                  <button
                    onClick={() => setIsSidebarOpen(false)}
                    className="p-3 bg-brand-lightGrey dark:bg-zinc-800 text-xs font-bold text-center"
                  >
                    Close Assistant
                  </button>
                </div>
              )}
            </div>
          ) : (
            // Desktop: 3-Window Workspace
            <div className="flex-1 flex overflow-hidden w-full">
              {/* 1. Preview Panel (Left) */}
              <div style={{ width: leftPanelWidth }} className="flex-shrink-0 flex flex-col min-w-0 border-r border-brand-lightGrey dark:border-zinc-800 bg-brand-surface">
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

              {/* Splitter 1 */}
              <div
                className="w-1.5 hover:bg-brand-primary/20 cursor-col-resize z-50 transition-colors flex-shrink-0 border-x border-transparent"
                onMouseDown={(e) => startResizing(e, 'left')}
              />

              {/* 2. Chat Panel (Center) */}
              <div className="flex-1 flex flex-col min-w-0 bg-brand-bg dark:bg-zinc-950">
                <ChatInterface
                  onNewChat={actions.startNewChat}
                  onReferenceClick={handleReferenceClick}
                  onSourceClick={(title) => {
                    const s = session.allSessions.find(sess => sess.title === title);
                    if (s) { actions.setBrainstormFocusedId(s.id); }
                  }}
                />
              </div>

              {/* Splitter 2 */}
              <div
                className="w-1.5 hover:bg-brand-primary/20 cursor-col-resize z-50 transition-colors flex-shrink-0 border-x border-transparent"
                onMouseDown={(e) => startResizing(e, 'right')}
              />

              {/* 3. Extras Panel (Right) */}
              <div style={{ width: rightPanelWidth }} className="flex-shrink-0 flex flex-col min-w-0">
                <ExtrasPanel onReferenceClick={handleReferenceClick} />
              </div>
            </div>
          )}
        </main>
      )}
    </div>
  );
};

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthChecked, setIsAuthChecked] = useState(false);

  useEffect(() => {
    const unsubscribe = authService.onAuthStateChange((currentUser) => {
      setUser(currentUser);
      setIsAuthChecked(true);
    });
    return () => unsubscribe();
  }, []);

  if (!isAuthChecked) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-brand-bg dark:bg-zinc-950">
        <div className="w-8 h-8 border-4 border-brand-teal/30 border-t-brand-teal rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <AuthModal
        isOpen={true}
        onClose={() => { }}
        onLoginSuccess={(loggedInUser) => setUser(loggedInUser)}
        required={true}
      />
    );
  }

  return (
    <SessionProvider user={user}>
      <AppContent user={user} />
    </SessionProvider>
  );
}

export default App;