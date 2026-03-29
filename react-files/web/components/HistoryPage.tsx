import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const SkeletonRow = () => (
    <div className="flex items-center gap-4 p-4 border-b border-brand-lightGrey/40 animate-pulse">
        <div className="w-10 h-10 rounded-xl bg-brand-lightGrey/30" />
        <div className="flex-1 space-y-2">
            <div className="h-4 w-1/3 bg-brand-lightGrey/30 rounded" />
            <div className="h-3 w-2/3 bg-brand-lightGrey/20 rounded" />
        </div>
        <div className="w-20 h-4 bg-brand-lightGrey/20 rounded" />
    </div>
);

const SkeletonGridItem = () => (
    <div className="bg-brand-surface border border-brand-lightGrey rounded-2xl overflow-hidden shadow-sm animate-pulse">
        <div className="aspect-video bg-brand-lightGrey/30" />
        <div className="p-4 space-y-3">
            <div className="h-4 w-3/4 bg-brand-lightGrey/30 rounded" />
            <div className="h-3 w-1/2 bg-brand-lightGrey/20 rounded" />
        </div>
    </div>
);
import { Session, SessionGroup, SourceType, getLearningPlanProgress } from '../types';
import { sessionService } from '../services/session';
import { useSessionContext } from '../contexts/SessionContext';

interface HistoryPageProps {
  userId: string;
  onSelectSession: (session: Session) => void;
  onBack: () => void;
}

const SOURCE_ICONS: Record<SourceType, { icon: React.ReactNode; color: string; label: string }> = {
  pdf: {
    icon: <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>,
    color: 'text-red-500 bg-red-50 dark:bg-red-950/30',
    label: 'PDF'
  },
  url: {
    icon: <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9" /></svg>,
    color: 'text-blue-500 bg-blue-50 dark:bg-blue-950/30',
    label: 'Web'
  },
  youtube: {
    icon: <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>,
    color: 'text-rose-500 bg-rose-50 dark:bg-rose-950/30',
    label: 'Video'
  },
  note: {
    icon: <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>,
    color: 'text-emerald-500 bg-emerald-50 dark:bg-emerald-950/30',
    label: 'Note'
  },
  brainstorm: {
    icon: <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" /></svg>,
    color: 'text-purple-500 bg-purple-50 dark:bg-purple-950/30',
    label: 'Brainstorm'
  },
  code: {
    icon: <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" /></svg>,
    color: 'bg-emerald-500/10 text-emerald-500',
    label: 'Code'
  },
  repo: {
    icon: <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>,
    color: 'bg-zinc-500/10 text-zinc-500',
    label: 'Repo'
  }
};
function getRelativeTime(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  const weeks = Math.floor(days / 7);
  const months = Math.floor(days / 30);

  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  if (weeks < 5) return `${weeks}w ago`;
  return `${months}mo ago`;
}

function getPreviewText(session: Session): string {
  // Try to get last assistant message as preview
  const lastAssistantMsg = [...session.messages].reverse().find(m => m.role === 'model');
  if (lastAssistantMsg) {
    const clean = lastAssistantMsg.text.replace(/[#*_`~\[\]]/g, '').trim();
    return clean.length > 140 ? clean.slice(0, 140) + '...' : clean;
  }
  // Fall back to summary
  if (session.summary) {
    return session.summary.length > 140 ? session.summary.slice(0, 140) + '...' : session.summary;
  }
  // Fall back to first page content
  if (session.pdfData?.pages?.[0]?.text) {
    const text = session.pdfData.pages[0].text;
    return text.length > 140 ? text.slice(0, 140) + '...' : text;
  }
  return 'No preview available';
}

function getSessionSourceType(session: Session): SourceType {
  if (session.pdfData?.documents?.length > 0) {
    return session.pdfData.documents[0].type;
  }
  return session.pdfData?.sourceType || 'pdf';
}

function getDocCount(session: Session): number {
  return session.pdfData?.documents?.length || 1;
}

type SortMode = 'recent' | 'oldest' | 'alpha';
type FilterMode = 'all' | SourceType;

export const HistoryPage: React.FC<HistoryPageProps> = ({ userId, onSelectSession, onBack }) => {
  const { state: { sessionGroups }, actions } = useSessionContext();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastDoc, setLastDoc] = useState<any>(null);
  const [hasMore, setHasMore] = useState(true);
  const observer = useRef<IntersectionObserver | null>(null);

  const loadSessions = useCallback(async (isInitial = false) => {
    if (!userId || (loading && !isInitial) || (loadingMore && !isInitial)) return;

    if (isInitial) {
      setLoading(true);
    } else {
      setLoadingMore(true);
    }

    try {
      const { sessions: newSessions, lastVisible } = await sessionService.getSessions(userId, 20, isInitial ? null : lastDoc);
      
      if (isInitial) {
        setSessions(newSessions);
      } else {
        setSessions(prev => [...prev, ...newSessions]);
      }
      
      setLastDoc(lastVisible);
      setHasMore(newSessions.length === 20);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Failed to load sessions.');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [userId, lastDoc, loading, loadingMore]);

  useEffect(() => {
    loadSessions(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, sessionGroups.length]);

  const [lastElementRef, setLastElementRef] = useState<((node: HTMLDivElement | null) => void) | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('recent');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [selectedGroup, setSelectedGroup] = useState<string>('all');
  const [viewStyle, setViewStyle] = useState<'grid' | 'list'>(() => {
    return (localStorage.getItem('history_view') as 'grid' | 'list') || 'grid';
  });

  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; sessionId: string } | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  useEffect(() => {
    localStorage.setItem('history_view', viewStyle);
  }, [viewStyle]);

  const lastElementRefCallback = useCallback((node: HTMLDivElement | null) => {
    if (loading || loadingMore) return;
    if (observer.current) observer.current.disconnect();
    observer.current = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && hasMore) {
        loadSessions();
      }
    });
    if (node) observer.current.observe(node);
  }, [loading, loadingMore, hasMore, loadSessions]);

  useEffect(() => {
    const handleClick = () => setContextMenu(null);
    window.addEventListener('click', handleClick);
    return () => window.removeEventListener('click', handleClick);
  }, []);

  const filteredSessions = useMemo(() => {
    let result = [...sessions];

    // Filter by group
    if (selectedGroup !== 'all') {
      result = result.filter(s => (s.groupId || 'general') === selectedGroup);
    }

    // Filter by source type
    if (filterMode !== 'all') {
      result = result.filter(s => getSessionSourceType(s) === filterMode);
    }

    // Filter by search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(s =>
        s.title?.toLowerCase().includes(q) ||
        s.summary?.toLowerCase().includes(q) ||
        s.pdfData?.fileName?.toLowerCase().includes(q)
      );
    }

    // Sort
    switch (sortMode) {
      case 'recent': result.sort((a, b) => b.updatedAt - a.updatedAt); break;
      case 'oldest': result.sort((a, b) => a.updatedAt - b.updatedAt); break;
      case 'alpha': result.sort((a, b) => (a.title || '').localeCompare(b.title || '')); break;
    }

    return result;
  }, [sessions, searchQuery, sortMode, filterMode, selectedGroup]);

  const sourceTypeCounts = useMemo(() => {
    const counts: Record<string, number> = { all: sessions.length };
    sessions.forEach(s => {
      const type = getSessionSourceType(s);
      counts[type] = (counts[type] || 0) + 1;
    });
    return counts;
  }, [sessions]);

  const moveSession = async (groupId: string) => {
    if (contextMenu) {
      const session = sessions.find(s => s.id === contextMenu.sessionId);
      if (session) {
        await actions.handleMoveSessionToGroup(session, groupId);
        setSessions(prev => prev.map(s => s.id === session.id ? { ...s, groupId } : s));
      }
    }
    setContextMenu(null);
  };

  const deleteSession = async (sessionId: string) => {
    if (!window.confirm('Delete this session permanently?')) return;
    try {
      await actions.handleDeleteSession(sessionId);
      setSessions(prev => prev.filter(s => s.id !== sessionId));
    } catch {
      alert('Failed to delete session.');
    }
  };

  const handleContextMenu = (e: React.MouseEvent, sessionId: string) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, sessionId });
  };

  return (
    <div className="h-full flex flex-col bg-brand-bg overflow-hidden">

      {/* Top Bar */}
      <div className="shrink-0 border-b border-brand-lightGrey/60 bg-brand-surface/60 backdrop-blur-lg">
        <div className="px-4 sm:px-6 lg:px-8">
          {/* Main header row */}
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <button
                onClick={onBack}
                className="p-2 -ml-2 rounded-xl text-brand-grey hover:bg-brand-lightGrey/50 transition-colors"
                title="Back to workspace"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
              </button>
              <div>
                <h1 className="text-lg font-bold text-brand-teal">Vault</h1>
                <p className="text-xs text-brand-grey">
                  {filteredSessions.length} session{filteredSessions.length !== 1 ? 's' : ''}
                  {searchQuery && ` matching "${searchQuery}"`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* View toggle */}
              <div className="hidden sm:flex items-center bg-brand-lightGrey/40 rounded-lg p-0.5">
                <button
                  onClick={() => setViewStyle('grid')}
                  className={`p-1.5 rounded-md transition-all ${viewStyle === 'grid' ? 'bg-white shadow-sm text-brand-teal' : 'text-brand-grey hover:text-brand-teal'}`}
                  title="Grid view"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" /></svg>
                </button>
                <button
                  onClick={() => setViewStyle('list')}
                  className={`p-1.5 rounded-md transition-all ${viewStyle === 'list' ? 'bg-white shadow-sm text-brand-teal' : 'text-brand-grey hover:text-brand-teal'}`}
                  title="List view"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" /></svg>
                </button>
              </div>
            </div>
          </div>

          {/* Search & Filters row */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pb-4">
            {/* Search */}
            <div className="relative flex-1 max-w-md">
              <svg xmlns="http://www.w3.org/2000/svg" className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-brand-grey" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                placeholder="Search vault..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 text-sm rounded-xl border border-brand-lightGrey/60 bg-white text-brand-teal placeholder:text-brand-grey/60 dark:placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary transition-all"
              />
              {searchQuery && (
                <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-brand-grey hover:text-brand-teal">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                </button>
              )}
            </div>

            {/* Filters */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
              {/* Group filter */}
              <select
                value={selectedGroup}
                onChange={e => setSelectedGroup(e.target.value)}
                className="text-xs px-3 py-2 rounded-lg border border-brand-lightGrey/60 bg-white text-brand-teal focus:outline-none focus:ring-2 focus:ring-brand-primary/20 cursor-pointer"
              >
                <option value="all">All Groups</option>
                <option value="general">General</option>
                {sessionGroups.map(g => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>

              {/* Sort */}
              <select
                value={sortMode}
                onChange={e => setSortMode(e.target.value as SortMode)}
                className="text-xs px-3 py-2 rounded-lg border border-brand-lightGrey/60 bg-white text-brand-teal focus:outline-none focus:ring-2 focus:ring-brand-primary/20 cursor-pointer"
              >
                <option value="recent">Most Recent</option>
                <option value="oldest">Oldest First</option>
                <option value="alpha">A-Z</option>
              </select>
            </div>
          </div>

          {/* Source type pill filters */}
          <div className="flex items-center gap-1.5 pb-3 overflow-x-auto scrollbar-none">
            {(['all', 'pdf', 'url', 'youtube', 'note', 'brainstorm'] as const).map(type => {
              const count = sourceTypeCounts[type] || 0;
              if (type !== 'all' && count === 0) return null;
              const info = type !== 'all' ? SOURCE_ICONS[type] : null;
              return (
                <button
                  key={type}
                  onClick={() => setFilterMode(type)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all whitespace-nowrap ${filterMode === type
                    ? 'bg-brand-primary text-white shadow-sm shadow-brand-primary/20'
                    : 'bg-brand-lightGrey/40 text-brand-grey hover:bg-brand-lightGrey'
                    }`}
                >
                  {info && <span className={filterMode === type ? 'text-brand-teal' : info.color.split(' ')[0]}>{info.icon}</span>}
                  {type === 'all' ? 'All' : info?.label}
                  <span className={`text-[10px] ${filterMode === type ? 'text-brand-grey' : 'opacity-50'}`}>{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Content */}
          {loading ? (
            <div className={viewStyle === 'grid' ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" : "space-y-4"}>
              {[1, 2, 3, 4, 5, 6].map(i => viewStyle === 'grid' ? <SkeletonGridItem key={i} /> : <SkeletonRow key={i} />)}
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center py-20">
              <div className="w-12 h-12 rounded-full bg-red-50 dark:bg-red-950/30 flex items-center justify-center mb-4">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
              </div>
              <p className="font-medium text-red-600 dark:text-red-400 mb-1">Error loading sessions</p>
              <p className="text-xs text-brand-grey">{error}</p>
            </div>
          ) : filteredSessions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20">
              <div className="w-16 h-16 rounded-2xl bg-brand-lightGrey/30 flex items-center justify-center mb-4">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-brand-grey/40" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                </svg>
              </div>
              <p className="font-medium text-brand-grey mb-1">
                {searchQuery ? 'No matching sessions' : 'No sessions yet'}
              </p>
              <p className="text-xs text-brand-grey/60">
                {searchQuery ? 'Try adjusting your search or filters' : 'Import content to get started'}
              </p>
            </div>
          ) : (
            <>
              <AnimatePresence mode="popLayout">
                <motion.div
                  key={`${viewStyle}-${filterMode}-${selectedGroup}`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className={viewStyle === 'grid' ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" : "space-y-4 bg-white/60 dark:bg-slate-900/60 rounded-3xl border border-brand-lightGrey/40 overflow-hidden shadow-sm"}
                >
                  {filteredSessions.map((session, index) => {
                    const sourceType = getSessionSourceType(session);
                    const sourceInfo = SOURCE_ICONS[sourceType] || SOURCE_ICONS.pdf;
                    const preview = getPreviewText(session);
                    const progress = session.mindMap ? getLearningPlanProgress(session.mindMap) : null;
                    const isFinished = progress?.isFinished;
                    const isLast = index === filteredSessions.length - 1;

                    if (viewStyle === 'grid') {
                      return (
                        <motion.div
                          key={session.id}
                          layout
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: index * 0.05 }}
                          ref={isLast ? lastElementRefCallback : undefined}
                          onContextMenu={e => handleContextMenu(e, session.id)}
                          onMouseEnter={() => setHoveredId(session.id)}
                          onMouseLeave={() => setHoveredId(null)}
                          className={`group relative border rounded-2xl overflow-hidden hover:shadow-lg transition-all duration-200 cursor-pointer ${
                            isFinished 
                              ? 'bg-emerald-50 border-emerald-200 hover:border-emerald-400' 
                              : 'bg-white border-brand-lightGrey/60 hover:border-brand-primary/40'
                          } hover:shadow-brand-primary/5`}
                          onClick={() => onSelectSession(session)}
                        >
                          {/* Gradient accent */}
                          <div className={`h-1 bg-gradient-to-r ${
                            isFinished ? 'from-emerald-400 to-green-500' :
                            sourceType === 'pdf' ? 'from-red-400 to-orange-400' :
                            sourceType === 'url' ? 'from-blue-400 to-cyan-400' :
                              sourceType === 'youtube' ? 'from-rose-400 to-pink-400' :
                                sourceType === 'note' ? 'from-emerald-400 to-teal-400' :
                                  'from-purple-400 to-indigo-400'
                          }`} />

                          <div className="p-4">
                            {/* Header */}
                            <div className="flex items-start justify-between mb-3">
                              <div className="flex items-center gap-2 min-w-0 flex-1">
                                <div className={`shrink-0 w-8 h-8 rounded-lg flex items-center justify-center ${isFinished ? 'bg-emerald-100 text-emerald-600' : sourceInfo.color}`}>
                                  {isFinished ? (
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                    </svg>
                                  ) : sourceInfo.icon}
                                </div>
                                <div className="min-w-0">
                                  <h3 className={`text-sm font-semibold truncate leading-tight ${isFinished ? 'text-emerald-900' : 'text-brand-teal'}`}>
                                    {session.title || 'Untitled'}
                                  </h3>
                                  <p className="text-[10px] text-brand-grey mt-0.5">
                                    {getRelativeTime(session.updatedAt)}
                                  </p>
                                </div>
                              </div>

                              {/* Delete button */}
                              <button
                                onClick={e => { e.stopPropagation(); deleteSession(session.id); }}
                                className="shrink-0 p-1.5 rounded-lg text-brand-grey/40 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 opacity-0 group-hover:opacity-100 transition-all"
                                title="Delete"
                              >
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                                  <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                                </svg>
                              </button>
                            </div>

                            {/* Preview */}
                            <p className={`text-xs leading-relaxed line-clamp-3 mb-3 ${isFinished ? 'text-emerald-800/80' : 'text-brand-grey'}`}>
                              {preview}
                            </p>
                          </div>
                        </motion.div>
                      );
                    }

                    return (
                      <motion.div
                        key={session.id}
                        layout
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.03 }}
                        ref={isLast ? lastElementRefCallback : undefined}
                        onClick={() => onSelectSession(session)}
                        className="group flex items-center p-4 hover:bg-brand-primary/5 transition-colors cursor-pointer border-b border-brand-lightGrey/40 last:border-0"
                      >
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${sourceInfo.color}`}>
                          {sourceInfo.icon}
                        </div>
                        <div className="ml-4 flex-1 min-w-0">
                          <h3 className="text-sm font-semibold text-brand-teal truncate">{session.title}</h3>
                          <p className="text-xs text-brand-grey line-clamp-1">{preview}</p>
                        </div>
                        <div className="ml-4 text-xs text-brand-grey/60 whitespace-nowrap">
                          {getRelativeTime(session.updatedAt)}
                        </div>
                      </motion.div>
                    );
                   })}
                </motion.div>
              </AnimatePresence>

              {hasMore && (
                <div className="py-8 flex justify-center">
                  {loadingMore && (
                    <div className="flex gap-2 items-center text-brand-grey text-sm">
                      <div className="w-4 h-4 border-2 border-brand-teal border-t-transparent rounded-full animate-spin" />
                      Loading more...
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
                              style={{ width: `${progress.percent}%` }}
                            />
                          </div>
                          <span className="text-[9px] font-bold text-brand-primary">
                            {progress.percent}%
                          </span>
                        </div>
                      )}

                      {/* Footer meta */}
                      <div className="flex items-center gap-3 text-[10px] text-brand-grey/70">
                        {docCount > 0 && (
                          <span className="flex items-center gap-1">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                            {docCount} doc{docCount !== 1 ? 's' : ''}
                          </span>
                        )}
                        {msgCount > 0 && (
                          <span className="flex items-center gap-1">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>
                            {msgCount} msg{msgCount !== 1 ? 's' : ''}
                          </span>
                        )}
                        {session.notes?.length > 0 && (
                          <span className="flex items-center gap-1">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                            {session.notes.length} note{session.notes.length !== 1 ? 's' : ''}
                          </span>
                        )}
                        {groupName && (
                          <span className="flex items-center gap-1 ml-auto px-1.5 py-0.5 rounded-full bg-brand-lightGrey/40">
                            {groupName}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* List View */
            <div className="space-y-2">
              {filteredSessions.map(session => {
                const sourceType = getSessionSourceType(session);
                const sourceInfo = SOURCE_ICONS[sourceType] || SOURCE_ICONS.pdf;
                const docCount = getDocCount(session);
                const msgCount = session.messages?.length || 0;
                const preview = getPreviewText(session);
                const groupName = session.groupId && session.groupId !== 'general'
                  ? sessionGroups.find(g => g.id === session.groupId)?.name
                  : null;

                const progress = session.mindMap ? getLearningPlanProgress(session.mindMap) : null;
                const isFinished = progress?.isFinished;

                return (
                  <div
                    key={session.id}
                    onContextMenu={e => handleContextMenu(e, session.id)}
                    className={`group flex items-center gap-4 border rounded-xl p-4 hover:shadow-md transition-all cursor-pointer ${
                      isFinished 
                        ? 'bg-emerald-50 border-emerald-200 hover:border-emerald-400' 
                        : 'bg-white border-brand-lightGrey/60 hover:border-brand-primary/40'
                    }`}
                    onClick={() => onSelectSession(session)}
                  >
                    {/* Icon */}
                    <div className={`shrink-0 w-10 h-10 rounded-xl flex items-center justify-center ${isFinished ? 'bg-emerald-100 text-emerald-600' : sourceInfo.color}`}>
                      {isFinished ? (
                         <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                           <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                         </svg>
                      ) : sourceInfo.icon}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <h3 className={`text-sm font-semibold truncate ${isFinished ? 'text-emerald-900' : 'text-brand-teal'}`}>
                          {session.title || 'Untitled'}
                        </h3>
                        {isFinished && (
                          <span className="shrink-0 text-[10px] px-2 py-0.5 rounded-full bg-emerald-200 text-emerald-700 font-bold uppercase tracking-wider">
                            Done
                          </span>
                        )}
                        {groupName && (
                          <span className="shrink-0 text-[10px] px-2 py-0.5 rounded-full bg-brand-lightGrey/40 text-brand-grey">
                            {groupName}
                          </span>
                        )}
                      </div>
                      <p className={`text-xs truncate ${isFinished ? 'text-emerald-800/80' : 'text-brand-grey'}`}>{preview}</p>
                    </div>

                    {/* Progress Bar (List View) */}
                    {progress && progress.total > 0 && !isFinished && (
                      <div className="hidden md:flex items-center gap-2 w-32 shrink-0">
                        <div className="flex-1 h-1 bg-brand-lightGrey rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-brand-primary"
                            style={{ width: `${progress.percent}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-bold text-brand-primary">{progress.percent}%</span>
                      </div>
                    )}

                    {/* Meta */}
                    <div className="hidden sm:flex items-center gap-4 shrink-0 text-[11px] text-brand-grey/70">
                      {docCount > 0 && <span>{docCount} doc{docCount !== 1 ? 's' : ''}</span>}
                      <span className="text-brand-grey w-16 text-right">{getRelativeTime(session.updatedAt)}</span>
                    </div>

                    {/* Delete */}
                    <button
                      onClick={e => { e.stopPropagation(); deleteSession(session.id); }}
                      className="shrink-0 p-2 rounded-lg text-brand-grey/30 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 opacity-0 group-hover:opacity-100 transition-all"
                      title="Delete"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Context Menu */}
      {contextMenu && (
        <div
          className="fixed z-[100] bg-white border border-brand-lightGrey rounded-xl shadow-xl py-2 w-52 animate-fade-in"
          style={{ top: contextMenu.y, left: Math.min(contextMenu.x, window.innerWidth - 220) }}
        >
          <div className="px-3 py-1.5 text-[10px] font-bold text-brand-grey uppercase tracking-wider">
            Move to Group
          </div>
          <button onClick={() => moveSession('general')} className="w-full text-left px-4 py-2 text-sm text-brand-teal hover:bg-brand-lightGrey/50 transition-colors">
            General
          </button>
          {sessionGroups.map(g => (
            <button key={g.id} onClick={() => moveSession(g.id)} className="w-full text-left px-4 py-2 text-sm text-brand-teal hover:bg-brand-lightGrey/50 transition-colors">
              {g.name}
            </button>
          ))}
          <div className="border-t border-brand-lightGrey mt-1 pt-1">
            <button
              onClick={() => { if (contextMenu) deleteSession(contextMenu.sessionId); setContextMenu(null); }}
              className="w-full text-left px-4 py-2 text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
            >
              Delete Session
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
