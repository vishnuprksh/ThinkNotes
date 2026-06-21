

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { ChatInterface } from './components/ChatInterface';
import { AuthModal } from './components/AuthModal';
import { SessionList } from './components/SessionList';
import { WorkspaceRenderer } from './components/WorkspaceRenderer';
import { VaultPage } from './components/VaultPage';
import { GroupSelectionModal } from './components/GroupSelectionModal';
import { Sidebar } from './components/Sidebar';
import { ExtrasPanel } from './components/ExtrasPanel';
import { GroupSettingsModal } from './components/GroupSettingsModal';
import { NoteEditor } from './components/NoteEditor';
import { AISettingsModal } from './components/AISettingsModal';
import { getAISettings, AISettings } from './services/aiService';

import { authService } from './services/auth';
import { User } from './types';
import { SessionProvider, useSessionContext } from './contexts/SessionContext';

const AppContent: React.FC<{ user: User | null }> = ({ user }) => {
  const { state: session, actions } = useSessionContext();

  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authMessage, setAuthMessage] = useState<string>("");
  const [isSessionListOpen, setIsSessionListOpen] = useState(false);
  const [isBrainstormModalOpen, setIsBrainstormModalOpen] = useState(false);
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);

  // New state for group selection across all session types
  const [isSessionGroupModalOpen, setIsSessionGroupModalOpen] = useState(false);
  const [pendingSessionType, setPendingSessionType] = useState<'pdf' | 'url' | 'youtube' | 'note' | null>(null);
  const [pendingGroupId, setPendingGroupId] = useState<string>('general');


  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isChatOnRight, setIsChatOnRight] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('layout_chat_right');
      return saved !== null ? saved === 'true' : true;
    }
    return true;
  });
  const [isDarkMode, setIsDarkMode] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('theme_dark');
      return saved !== null ? saved === 'true' : true;
    }
    return true;
  });
  const [sidebarWidth, setSidebarWidth] = useState(() => typeof window !== 'undefined' ? Math.max(320, window.innerWidth * 0.3) : 400);
  const [leftPanelWidth, setLeftPanelWidth] = useState(() => typeof window !== 'undefined' ? window.innerWidth * 0.40 : 400);
  const [rightPanelWidth, setRightPanelWidth] = useState(() => typeof window !== 'undefined' ? window.innerWidth * 0.20 : 300);
  const [resizingPanel, setResizingPanel] = useState<'left' | 'right' | null>(null);
  const [isResizing, setIsResizing] = useState(false);
  const [isMobile, setIsMobile] = useState(typeof window !== 'undefined' ? window.innerWidth < 768 : false);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAISettingsOpen, setIsAISettingsOpen] = useState(false);
  const [aiSettings, setAiSettings] = useState<AISettings>(() => getAISettings());

  const isAIConfigured = useMemo(() => {
    const key = aiSettings.provider === 'openrouter' ? aiSettings.openrouterKey : aiSettings.geminiKey;
    return !!key.trim();
  }, [aiSettings]);

  const [isStartSessionOpen, setIsStartSessionOpen] = useState(false);
  const [importModal, setImportModal] = useState<{ isOpen: boolean, type: 'url' | 'youtube' | null }>({ isOpen: false, type: null });
  const [urlInput, setUrlInput] = useState('');

  const [highlightText, setHighlightText] = useState<string | undefined>(undefined);
  const [highlightPage, setHighlightPage] = useState<number | undefined>(undefined);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);
  const startSessionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    localStorage.setItem('layout_chat_right', String(isChatOnRight));
  }, [isChatOnRight]);

  useEffect(() => {
    localStorage.setItem('layout_chat_right', String(isChatOnRight));
  }, [isChatOnRight]);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (settingsRef.current && !settingsRef.current.contains(target)) setIsSettingsOpen(false);
      if (startSessionRef.current && !startSessionRef.current.contains(target)) setIsStartSessionOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    localStorage.setItem('theme_dark', String(isDarkMode));
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  const processUrlImport = async (input: string, type: 'url' | 'youtube') => {
    setImportModal({ isOpen: false, type: null });
    // Map modal type to service mode
    const serviceMode = type === 'url' ? 'web' : type;
    await actions.importUrl(input, serviceMode as any, pendingGroupId);
    setUrlInput('');
    setPendingGroupId('general'); // Reset after use

    setTimeout(() => {
      if (!authService.getCurrentUser()) {
        setAuthMessage("Log in to save this imported content.");
        setIsAuthModalOpen(true);
      }
    }, 800);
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

  const handleResetWorkspace = async () => {
    if (window.confirm("Are you sure you want to reset your local workspace? This will permanently delete all your sessions, files, notes, and highlights.")) {
      localStorage.clear();
      try {
        const { localDb } = await import('./services/localDb');
        await localDb.clear();
      } catch (err) {
        console.error("Failed to clear localDb:", err);
      }
      window.location.reload();
    }
  };

  const handleSelectSession = async (sessionData: any) => {
    setIsSessionListOpen(false);
    await actions.restoreSession(sessionData);
    if (window.innerWidth < 768) setIsSidebarOpen(false);
  };

  const handleReferenceClick = (page: number, snippet?: string) => {
    actions.setCurrentPage(page);
    if (snippet) {
      setHighlightText(snippet);
      setHighlightPage(page);
    } else {
      setHighlightText(undefined);
      setHighlightPage(undefined);
    }
    if (session.viewMode === 'brainstorm' && session.allSessions[page - 1]) {
      actions.setBrainstormFocusedId(session.allSessions[page - 1].id);
    }
    if (window.innerWidth < 768) setIsSidebarOpen(false);
  };

  const handleToggleHighlight = useCallback((text: string, pageNum?: number) => {
    const targetPage = pageNum || session.currentPage;
    actions.setSavedHighlights(prev => {
      const exists = prev.some(h => h.page === targetPage && h.text === text);
      const next = exists 
        ? prev.filter(h => !(h.page === targetPage && h.text === text))
        : [...prev, { page: targetPage, text }];
      
      // Sort by page number alphabetically as a fallback but primarily numeric
      return [...next].sort((a, b) => a.page - b.page);
    });
  }, [session.currentPage, actions.setSavedHighlights]);

  const activeHighlight = useMemo(() => {
    return highlightPage && highlightText ? { page: highlightPage, text: highlightText } : undefined;
  }, [highlightPage, highlightText]);

  return (
    <div className="flex flex-col h-[100dvh] overflow-hidden bg-brand-bg text-brand-teal transition-colors duration-300">

      {session.isImporting && (
        <div className="fixed inset-0 z-[200] flex flex-col items-center justify-center bg-brand-surface/60 backdrop-blur-md animate-fade-in">
          <div className="relative flex flex-col items-center p-8 rounded-3xl bg-brand-surface/40 dark:bg-brand-lightGrey/50 border border-brand-lightGrey dark:border-brand-lightGrey dark:border-brand-lightGrey shadow-2xl">
            <div className="relative w-20 h-20 mb-6">
              <div className="absolute inset-0 rounded-2xl bg-gradient-to-tr from-brand-primary/20 to-brand-secondary/20 animate-pulse-slow"></div>
              <div className="absolute inset-0 flex items-center justify-center">
                <svg className="w-12 h-12 text-brand-primary animate-bounce" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10" />
                </svg>
              </div>
              <div className="absolute -inset-1 rounded-2xl border-2 border-brand-primary/30 border-t-brand-primary animate-spin"></div>
            </div>

            <h3 className="text-xl font-bold text-brand-teal mb-2">Importing Content</h3>
            <p className="text-sm text-brand-grey max-w-[200px] text-center">
              Please wait while we process your request...
            </p>

            <div className="mt-6 w-48 h-1.5 bg-brand-lightGrey rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-brand-primary to-brand-secondary w-full animate-shimmer bg-[length:200%_100%]"></div>
            </div>
          </div>
        </div>
      )}

      {session.isEditingNote && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/60 backdrop-blur-sm px-4 md:px-20 py-10 animate-fade-in">
          <div className="bg-brand-surface w-full h-full max-w-6xl rounded-3xl shadow-2xl border border-brand-lightGrey/50 overflow-hidden flex flex-col animate-slide-up">
            <NoteEditor
              content={session.editorContent || ''}
              onChange={actions.setEditorContent}
              title={session.sessionTitle}
              onTitleChange={actions.setSessionTitle}
              savedHighlights={session.savedHighlights}
              onToggleHighlight={handleToggleHighlight}
              onDone={() => actions.setEditingNote(false)}
            />
          </div>
        </div>
      )}

      {importModal.isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm px-4 animate-fade-in">
          <div className="bg-brand-surface w-full max-w-lg p-6 rounded-2xl shadow-2xl border border-brand-lightGrey animate-slide-up">
            <h3 className="text-xl font-bold mb-1 text-brand-teal">
              {importModal.type === 'youtube' ? 'Import Video' : 'Import URL'}
            </h3>
            <p className="text-xs text-brand-grey mb-4">
              {importModal.type === 'youtube' ? 'Paste a YouTube video link to import its transcript.' : 'Paste a webpage URL to import and analyze its content.'}
            </p>
            <form onSubmit={(e) => { e.preventDefault(); if (urlInput.trim()) processUrlImport(urlInput, importModal.type!); }}>
              <input
                type="url"
                required
                autoFocus
                placeholder={importModal.type === 'youtube' ? 'https://youtube.com/watch?v=...' : 'https://example.com/article'}
                className="w-full mb-4 px-4 py-3 rounded-lg border bg-brand-bg text-sm focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary transition-all outline-none"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
              />
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => { setImportModal({ isOpen: false, type: null }); setUrlInput(''); }} className="px-4 py-2 text-sm font-medium text-brand-grey hover:bg-brand-lightGrey rounded-lg transition-colors">Cancel</button>
                <button type="submit" className="px-5 py-2 text-sm font-medium bg-brand-primary hover:bg-brand-primary/90 text-white rounded-lg shadow-lg shadow-brand-primary/30 transition-all transform hover:-translate-y-0.5">Import</button>
              </div>
            </form>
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
          if (groupId === 'NEW_GROUP') {
            setIsGroupModalOpen(true);
          } else {
            actions.enterBrainstormMode(groupId);
          }
        }}
      />

      <GroupSelectionModal
        isOpen={isSessionGroupModalOpen}
        onClose={() => {
          setIsSessionGroupModalOpen(false);
          setPendingSessionType(null);
        }}
        groups={session.sessionGroups}
        showBrainstormOption={false}
        title="Select Group"
        description="Choose a group for this new session."
        onConfirm={(groupId) => {
          setIsSessionGroupModalOpen(false);
          if (groupId === 'NEW_GROUP') {
            setIsGroupModalOpen(true);
          } else {
            setPendingGroupId(groupId);
            if (pendingSessionType === 'note') {
              actions.createNote(groupId);
              setPendingSessionType(null);
            } else if (pendingSessionType === 'pdf') {
              fileInputRef.current?.click();
            } else if (pendingSessionType === 'url') {
              setImportModal({ isOpen: true, type: 'url' });
            } else if (pendingSessionType === 'youtube') {
              setImportModal({ isOpen: true, type: 'youtube' });
            }
          }
        }}
      />

      <AISettingsModal
        isOpen={isAISettingsOpen}
        onClose={() => setIsAISettingsOpen(false)}
        onSave={(newSettings) => setAiSettings(newSettings)}
      />

      <GroupSettingsModal
        isOpen={isGroupModalOpen}
        onClose={() => {
          setIsGroupModalOpen(false);
          setPendingSessionType(null);
        }}
        onSave={async (data) => {
          const newGroup = await actions.handleCreateGroup(data.name, data.isPrivate, data.emoji, data.description, data.backgroundImage);
          setIsGroupModalOpen(false);
          if (newGroup) {
            if (pendingSessionType) {
              setPendingGroupId(newGroup.id);
              if (pendingSessionType === 'note') {
                actions.createNote(newGroup.id);
              } else if (pendingSessionType === 'pdf') {
                fileInputRef.current?.click();
              } else if (pendingSessionType === 'url') {
                setImportModal({ isOpen: true, type: 'url' });
              } else if (pendingSessionType === 'youtube') {
                setImportModal({ isOpen: true, type: 'youtube' });
              }
              setPendingSessionType(null);
            } else {
              actions.enterBrainstormMode(newGroup.id);
            }
          }
        }}
      />

      <header className="absolute top-0 left-0 right-0 h-16 bg-brand-bg flex items-center justify-between px-4 sm:px-6 shrink-0 z-[60] transition-all duration-300">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-3 cursor-pointer hover:opacity-80 transition-opacity group" onClick={() => { actions.clearSession(); }} title="Home / Clear Session">
            <div className="relative">
              <div className="absolute inset-0 bg-brand-primary blur-md opacity-20 group-hover:opacity-40 transition-opacity rounded-lg"></div>
              <img src="/icon.svg" alt="ThinkNotes" className="w-8 h-8 rounded-full relative z-10" />
            </div>
            <div className="flex flex-col">
              <h1 className="font-bold text-base tracking-tight text-brand-teal leading-tight group-hover:text-brand-primary transition-colors">ThinkNotes</h1>
              {(session.sessionTitle || session.viewMode === 'brainstorm') ? (
                <h2 className="text-xs font-medium text-brand-grey truncate max-w-[150px] sm:max-w-xs">{session.viewMode === 'brainstorm' ? 'Brainstorming' : session.sessionTitle}</h2>
              ) : (
                <span className="text-xs font-medium text-brand-grey">Intelligent Workspace</span>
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
            onChange={(e) => { 
              if (e.target.files) {
                actions.importFile(e.target.files, pendingGroupId); 
                setPendingGroupId('general'); // Reset
              }
            }}
            className="hidden"
            multiple
          />



          <div className="relative" ref={startSessionRef}>
            <button
              onClick={() => setIsStartSessionOpen(!isStartSessionOpen)}
              className="hidden sm:flex items-center gap-2 px-5 py-2 text-xs font-bold tracking-wider text-white bg-brand-primary hover:bg-brand-primary/90 rounded-full transition-all hover:-translate-y-0.5"
            >
              START A SESSION
              <svg xmlns="http://www.w3.org/2000/svg" className={`h-4 w-4 transition-transform ${isStartSessionOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
            </button>
            {isStartSessionOpen && (
              <div className="absolute right-0 mt-2 w-48 bg-brand-surface rounded-xl shadow-xl border border-brand-lightGrey py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                <button
                  onClick={() => {
                    setPendingSessionType('note');
                    setIsSessionGroupModalOpen(true);
                    setIsStartSessionOpen(false);
                  }}
                  className="w-full text-left px-5 py-2.5 text-sm text-brand-teal hover:bg-brand-lightGrey/40 flex items-center gap-3 transition-colors"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-brand-grey" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                  Note
                </button>
                <button
                  onClick={() => {
                    setPendingSessionType('pdf');
                    setIsSessionGroupModalOpen(true);
                    setIsStartSessionOpen(false);
                  }}
                  className="w-full text-left px-5 py-2.5 text-sm text-brand-teal hover:bg-brand-lightGrey/40 flex items-center gap-3 transition-colors"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-brand-grey" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                  PDF Document
                </button>
                <button
                  onClick={() => {
                    setPendingSessionType('url');
                    setIsSessionGroupModalOpen(true);
                    setIsStartSessionOpen(false);
                  }}
                  className="w-full text-left px-5 py-2.5 text-sm text-brand-teal hover:bg-brand-lightGrey/40 flex items-center gap-3 transition-colors"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-brand-grey" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" /></svg>
                  Web Page
                </button>
                <button
                  onClick={() => {
                    setPendingSessionType('youtube');
                    setIsSessionGroupModalOpen(true);
                    setIsStartSessionOpen(false);
                  }}
                  className="w-full text-left px-5 py-2.5 text-sm text-brand-teal hover:bg-brand-lightGrey/40 flex items-center gap-3 transition-colors"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-brand-red" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                  YouTube Video
                </button>
                <div className="border-t border-brand-lightGrey my-1"></div>
                <button
                  onClick={() => {
                    if (!user) {
                      setAuthMessage("Log in to brainstorm.");
                      setIsAuthModalOpen(true);
                      return;
                    }
                    setIsBrainstormModalOpen(true);
                    setIsStartSessionOpen(false);
                  }}
                  className="w-full text-left px-5 py-2.5 text-sm font-semibold text-brand-primary hover:bg-brand-primary/10 flex items-center gap-3 transition-colors"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M13 6a3 3 0 11-6 0 3 3 0 016 0zM18 8a2 2 0 11-4 0 2 2 0 014 0zM14 15a4 4 0 00-8 0v3h8v-3zM6 8a2 2 0 11-4 0 2 2 0 014 0zM16 18v-3a5.972 5.972 0 00-.75-2.906A3.005 3.005 0 0119 15v3h-3zM4.75 12.094A5.973 5.973 0 004 15v3H1v-3a3 3 0 013.75-2.906z" /></svg>
                  Brainstorm
                </button>
              </div>
            )}
          </div>

          {!isAIConfigured && (
            <button
              onClick={() => setIsAISettingsOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold text-amber-600 dark:text-amber-500 bg-amber-500/10 border border-amber-500/20 hover:bg-amber-500/20 transition-all cursor-pointer animate-pulse shrink-0"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <span className="hidden sm:inline">Configure AI Key</span>
            </button>
          )}

          <div className="relative" ref={settingsRef}>
            <button onClick={() => setIsSettingsOpen(!isSettingsOpen)} className="p-2 rounded-full text-brand-grey hover:bg-brand-lightGrey/50 transition-colors">
              <div className="w-7 h-7 rounded-full bg-brand-bg flex items-center justify-center">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-brand-grey" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
              </div>
            </button>
            {isSettingsOpen && (
              <div className="absolute right-0 mt-2 w-64 bg-brand-surface rounded-xl shadow-xl border border-brand-lightGrey py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                {user ? (
                  <div className="px-5 py-3 border-b border-brand-lightGrey">
                    <p className="text-xs font-bold text-brand-grey uppercase tracking-wider mb-1">Workspace Status</p>
                    <p className="text-sm font-bold text-brand-teal truncate">Local & Offline</p>
                    <p className="text-xs text-brand-grey truncate">No Authentication Required</p>
                  </div>
                ) : null}

                <div className="py-2">
                  <button
                    onClick={() => { setIsAISettingsOpen(true); setIsSettingsOpen(false); }}
                    className="w-full text-left px-5 py-2.5 text-sm text-brand-teal hover:bg-brand-lightGrey/40 flex items-center gap-3 transition-colors"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-brand-grey flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                    </svg>
                    <span>AI Provider Settings</span>
                  </button>

                  <button
                    onClick={() => { setIsDarkMode(!isDarkMode); setIsSettingsOpen(false); }}
                    className="w-full text-left px-5 py-2.5 text-sm text-brand-teal hover:bg-brand-lightGrey/40 flex items-center gap-3 transition-colors"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={isDarkMode ? "M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" : "M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"} />
                    </svg>
                    <span>{isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
                  </button>
                </div>

                {user && (
                  <div className="border-t border-brand-lightGrey pt-2">
                    <button onClick={handleResetWorkspace} className="w-full text-left px-5 py-2.5 text-sm text-brand-coral hover:bg-brand-coral/10 transition-colors flex items-center gap-2">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                      Reset Local Workspace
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
      <main className="flex-1 flex overflow-hidden relative pt-16">
        {(!session.pdfData?.sourceType && session.viewMode !== 'brainstorm') ? (
          <div className="w-full flex-1 overflow-auto bg-brand-bg">
            <VaultPage onSelectSession={handleSelectSession} />
          </div>
        ) : isMobile ? (
          // Mobile View: Still use a toggle/overlay approach for Chat
          <div className="flex-1 flex flex-col relative">
            {!isSidebarOpen ? (
              <WorkspaceRenderer
                activeHighlight={activeHighlight}
                onToggleHighlight={handleToggleHighlight}
              />
            ) : (
              <div className="flex-1 flex flex-col bg-brand-surface border-t border-brand-lightGrey dark:border-brand-lightGrey">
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
                  className="p-3 bg-brand-surface border-t border-brand-lightGrey text-xs font-bold text-center hover:bg-brand-lightGrey/50 transition-colors"
                >
                  Close Assistant
                </button>
              </div>
            )}
          </div>
        ) : (
          // Desktop: 3-Window Workspace
          <div className="flex-1 flex overflow-hidden w-full p-2 gap-2">
            {/* 1. Preview Panel (Left) */}
            <div style={{ width: leftPanelWidth }} className="flex-shrink-0 flex flex-col min-w-0 bg-brand-surface border border-brand-lightGrey/60 rounded-3xl overflow-hidden shadow-sm relative">
              <WorkspaceRenderer
                activeHighlight={activeHighlight}
                onToggleHighlight={handleToggleHighlight}
              />
            </div>

            {/* Splitter 1 */}
            <div
              className="w-1.5 hover:bg-brand-lightGrey/50 rounded-full cursor-col-resize z-50 transition-colors flex-shrink-0"
              onMouseDown={(e) => startResizing(e, 'left')}
            />

            {/* 2. Chat Panel (Center) */}
            <div className="flex-1 flex flex-col min-w-0 bg-brand-surface border border-brand-lightGrey/60 rounded-3xl overflow-hidden shadow-sm">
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
              className="w-1.5 hover:bg-brand-lightGrey/50 rounded-full cursor-col-resize z-50 transition-colors flex-shrink-0"
              onMouseDown={(e) => startResizing(e, 'right')}
            />

            {/* 3. Extras Panel (Right) */}
            <div style={{ width: rightPanelWidth }} className="flex-shrink-0 flex flex-col min-w-0 bg-brand-surface border border-brand-lightGrey/60 rounded-3xl overflow-hidden shadow-sm">
              <ExtrasPanel onReferenceClick={handleReferenceClick} />
            </div>
          </div>
        )}
      </main>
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
      <div className="fixed inset-0 flex items-center justify-center bg-brand-bg">
        <div className="w-10 h-10 border-4 border-brand-primary/30 border-t-brand-primary rounded-full animate-spin filter drop-shadow-[0_0_8px_rgba(129,140,248,0.5)]" />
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