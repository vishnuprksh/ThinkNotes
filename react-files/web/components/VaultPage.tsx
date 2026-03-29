import React, { useEffect, useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const SkeletonCard = () => (
    <div className="bg-brand-surface dark:bg-slate-900 border border-brand-lightGrey dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm animate-pulse">
        <div className="h-32 w-full bg-brand-lightGrey/30 dark:bg-slate-800/50" />
        <div className="p-4 space-y-3">
            <div className="h-4 w-3/4 bg-brand-lightGrey/30 dark:bg-slate-800/50 rounded" />
            <div className="h-3 w-1/2 bg-brand-lightGrey/20 dark:bg-slate-800/30 rounded" />
        </div>
    </div>
);

const SkeletonSection = () => (
    <div className="space-y-4">
        <div className="h-6 w-32 bg-brand-lightGrey/30 dark:bg-slate-800/50 rounded mb-4" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map(i => <SkeletonCard key={i} />)}
        </div>
    </div>
);
import { Session, SessionGroup, getLearningPlanProgress } from '../types';
import { sessionService } from '../services/session';
import { useSessionContext } from '../contexts/SessionContext';
import { authService } from '../services/auth';
import { GroupSettingsModal } from './GroupSettingsModal';

const SourcePreview: React.FC<{ session: Session }> = ({ session }) => {
    const imageUrl = session.thumbnailUrl || session.pdfData?.thumbnailUrl;
    const sourceType = session.pdfData?.sourceType;
    const isFinished = session.mindMap && getLearningPlanProgress(session.mindMap).isFinished;

    if (imageUrl) {
        return (
            <div className="h-32 w-full bg-brand-lightGrey relative overflow-hidden border-b border-brand-lightGrey/50">
                <img 
                    src={imageUrl} 
                    alt="Preview" 
                    className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                />
            </div>
        );
    }

    // Fallback Icons & Gradients
    const getFallbackStyles = () => {
        switch (sourceType) {
            case 'youtube':
                return { 
                    gradient: 'from-red-50 to-red-100 dark:from-red-900/10 dark:to-red-800/20',
                    icon: (
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-red-500" viewBox="0 0 20 20" fill="currentColor">
                            <path d="M2 6a2 2 0 012-2h12a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V6zM14.553 7.106A1 1 0 0014 8v4a1 1 0 00.553.894l2 1A1 1 0 0018 13V7a1 1 0 00-1.447-.894l-2 1z" />
                        </svg>
                    )
                };
            case 'pdf':
                return {
                    gradient: 'from-orange-50 to-orange-100 dark:from-orange-900/10 dark:to-orange-800/20',
                    icon: (
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-orange-500" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
                        </svg>
                    )
                };
            case 'note':
                return {
                    gradient: 'from-sky-50 to-sky-100 dark:from-sky-900/10 dark:to-sky-800/20',
                    icon: (
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-brand-sky" viewBox="0 0 20 20" fill="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                    )
                };
            case 'brainstorm':
                return {
                    gradient: 'from-brand-primary/10 to-brand-primary/20 dark:from-brand-primary/5 dark:to-brand-primary/10',
                    icon: (
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-brand-primary" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M13 10V3L4 14h7v7l9-11h-7z" />
                        </svg>
                    )
                };
            case 'url':
            default:
                return {
                    gradient: 'from-teal-50 to-teal-100 dark:from-teal-900/10 dark:to-teal-800/20',
                    icon: (
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-brand-teal" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM4.332 8.027a6.012 6.012 0 011.912-2.706C6.512 5.73 6.974 6 7.5 6A1.5 1.5 0 019 7.5V8a2 2 0 004 0 2 2 0 011.523-1.943A5.977 5.977 0 0116 10c0 .34-.028.675-.083 1H15a2 2 0 00-2 2v2.197A5.973 5.973 0 0110 16v-2a2 2 0 00-2-2 2 2 0 01-2-2 2 2 0 00-1.668-1.973z" clipRule="evenodd" />
                        </svg>
                    )
                };
        }
    };

    const { gradient, icon } = getFallbackStyles();

    return (
        <div className={`h-32 w-full bg-gradient-to-br transition-all duration-300 ${isFinished ? 'from-emerald-100/50 to-emerald-200/50 dark:from-emerald-900/20 dark:to-emerald-800/30' : gradient} flex items-center justify-center border-b border-brand-lightGrey/50`}>
            {icon}
        </div>
    );
};

interface VaultPageProps {
    onSelectSession: (session: Session) => void;
}

export const VaultPage: React.FC<VaultPageProps> = ({
    onSelectSession
}) => {
    const user = authService.getCurrentUser();
    const { state: { sessionGroups }, actions } = useSessionContext();
    const [sessions, setSessions] = useState<Session[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [lastDoc, setLastDoc] = useState<any>(null);
    const [hasMore, setHasMore] = useState(true);
    const observer = useRef<IntersectionObserver | null>(null);

    const loadSessions = useCallback(async (isInitial = false) => {
        if (!user?.id || (loading && !isInitial) || (loadingMore && !isInitial)) return;

        if (isInitial) {
            setLoading(true);
        } else {
            setLoadingMore(true);
        }

        try {
            const { sessions: newSessions, lastVisible } = await sessionService.getSessions(user.id, 12, isInitial ? null : lastDoc);
            
            if (isInitial) {
                setSessions(newSessions);
            } else {
                setSessions(prev => [...prev, ...newSessions]);
            }
            
            setLastDoc(lastVisible);
            setHasMore(newSessions.length === 12);
        } catch (err) {
            console.error(err);
            setError(err instanceof Error ? err.message : "Failed to load sessions.");
        } finally {
            setLoading(false);
            setLoadingMore(false);
        }
    }, [user?.id, lastDoc, loading, loadingMore]);

    useEffect(() => {
        loadSessions(true);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.id]);

    const lastSessionElementRef = useCallback((node: HTMLDivElement | null) => {
        if (loading || loadingMore) return;
        if (observer.current) observer.current.disconnect();
        observer.current = new IntersectionObserver(entries => {
            if (entries[0].isIntersecting && hasMore) {
                loadSessions();
            }
        });
        if (node) observer.current.observe(node);
    }, [loading, loadingMore, hasMore, loadSessions]);

    // Simple refresh for group changes - might want to optimize this later
    const refreshSessions = () => {
        loadSessions(true);
    };

    useEffect(() => {
        if (sessionGroups.length > 0) {
            refreshSessions();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [sessionGroups.length]);

    const handleContextMenu = (e: React.MouseEvent, sessionId: string) => {
        e.preventDefault();
        setContextMenu({ x: e.clientX, y: e.clientY, sessionId });
    };

    const closeContextMenu = () => setContextMenu(null);

    useEffect(() => {
        const handleClick = () => closeContextMenu();
        window.addEventListener('click', handleClick);
        return () => window.removeEventListener('click', handleClick);
    }, []);

    const moveSession = async (groupId: string) => {
        if (contextMenu) {
            const session = sessions.find(s => s.id === contextMenu.sessionId);
            if (session) {
                await actions.handleMoveSessionToGroup(session, groupId);
                setSessions(prev => prev.map(s => s.id === session.id ? { ...s, groupId } : s));
            }
        }
        closeContextMenu();
    };

    const handleSaveGroup = async (data: { name: string; isPrivate: boolean; description: string; emoji: string; backgroundImage: string }) => {
        if (editingGroup) {
            await actions.handleUpdateGroup(editingGroup.id, data);
        } else {
            await actions.handleCreateGroup(data.name, data.isPrivate, data.emoji, data.description, data.backgroundImage);
        }
        setIsGroupModalOpen(false);
        setEditingGroup(null);
    };

    const toggleGroupCollapse = (groupId: string) => {
        setCollapsedGroups(prev => ({ ...prev, [groupId]: !prev[groupId] }));
    };

    const deleteSession = async (sessionId: string) => {
        if (!window.confirm("Are you sure you want to delete this session?")) return;

        // Optimistic update
        const previousSessions = [...sessions];
        setSessions(prev => prev.filter(s => s.id !== sessionId));

        try {
            await actions.handleDeleteSession(sessionId);
        } catch (e) {
            // Rollback on failure
            console.error(e);
            setSessions(previousSessions);
            alert("Failed to delete session.");
        }
    };

    const toggleGroupPrivacy = async (groupId: string, currentPrivate: boolean) => {
        if (groupId === 'general') return;
        try {
            await actions.handleUpdateGroup(groupId, { isPrivate: !currentPrivate });
        } catch (e) {
            console.error(e);
        }
    };

    const groupedSessions: Record<string, Session[]> = {
        'general': []
    };

    sessionGroups.forEach(g => { groupedSessions[g.id] = []; });

    sessions.forEach(s => {
        const gid = s.groupId || 'general';
        if (groupedSessions[gid]) {
            groupedSessions[gid].push(s);
        } else {
            groupedSessions['general'].push(s);
        }
    });

    // RENDER IMPORT OPTIONS REMOVED

    // RENDER EMPTY STATE (NO SESSIONS)
    if (!loading && sessions.length === 0) {
        return (
            <div className="h-full bg-brand-bg transition-colors duration-300 overflow-y-auto flex items-center justify-center p-8">
                <div className="max-w-4xl w-full">
                    <div className="mb-12 text-center">
                        <h1 className="text-4xl font-semibold text-brand-teal mb-4 tracking-tight">
                            Your Vault is Empty
                        </h1>
                        <p className="text-brand-grey font-light text-lg mb-8 max-w-2xl mx-auto">
                            Start your research by adding a new source document, or jump into a brainstorming session.
                        </p>
                        <div className="flex justify-center mb-10">
                            <button
                                onClick={() => actions.enterBrainstormMode('general')}
                                className="px-6 py-3 text-sm font-semibold text-white bg-brand-primary hover:bg-brand-primary/90 rounded-full transition-all shadow-sm flex items-center justify-center gap-2"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                                Do some Brainstorming
                            </button>
                        </div>
                    </div>

                </div>
            </div>
        );
    }

    // RENDER VAULT LIST WITH SESSIONS
    return (
        <div className="flex flex-col h-full bg-brand-bg transition-colors duration-300 relative overflow-hidden">
            {/* Content / Vault List */}
            <div className="flex-1 overflow-y-auto p-4 md:p-8">
                <div className="max-w-screen-2xl mx-auto w-full">

                    <div className="flex justify-between items-center mb-6">
                        <h2 className="text-lg font-bold text-brand-teal dark:text-white flex items-center gap-2">
                            Stored Knowledge
                        </h2>
                        <button
                            onClick={() => { setEditingGroup(null); setIsGroupModalOpen(true); }}
                            className="bg-brand-surface hover:bg-brand-lightGrey border border-brand-lightGrey hover:border-brand-sky px-4 py-1.5 rounded-full transition-colors text-brand-teal text-sm font-medium flex items-center gap-1 shadow-sm"
                            title="Create Group"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
                            </svg>
                            New Group
                        </button>
                    </div>

                    <GroupSettingsModal
                        isOpen={isGroupModalOpen}
                        onClose={() => setIsGroupModalOpen(false)}
                        onSave={handleSaveGroup}
                        initialData={editingGroup}
                    />

                    {loading ? (
                        <div className="space-y-12">
                            <SkeletonSection />
                            <SkeletonSection />
                        </div>
                    ) : error ? (
                        <div className="text-center py-20 text-brand-coral">
                            <p className="font-medium text-lg">Error loading vault sessions.</p>
                            <p className="text-sm mt-2 opacity-80">{error}</p>
                        </div>
                    ) : (
                        <div className="space-y-8">
                            <AnimatePresence>
                                <motion.div
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    className="space-y-8"
                                >
                                    <GroupSection
                                        id="general"
                                        name="General"
                                        isPrivate={false}
                                        sessions={groupedSessions['general']}
                                        onToggleCollapse={toggleGroupCollapse}
                                        isCollapsed={collapsedGroups['general']}
                                        onSelectSession={onSelectSession}
                                        onContextMenu={handleContextMenu}
                                        onDeleteSession={deleteSession}
                                        onUpdateGroup={toggleGroupPrivacy}
                                    />

                                    {sessionGroups.map(group => (
                                        <GroupSection
                                            key={group.id}
                                            id={group.id}
                                            name={group.name}
                                            group={group}
                                            isPrivate={group.isPrivate}
                                            sessions={groupedSessions[group.id]}
                                            onToggleCollapse={toggleGroupCollapse}
                                            isCollapsed={collapsedGroups[group.id]}
                                            onSelectSession={onSelectSession}
                                            onContextMenu={handleContextMenu}
                                            onDeleteGroup={() => actions.handleDeleteGroup(group.id)}
                                            onDeleteSession={deleteSession}
                                            onUpdateGroup={toggleGroupPrivacy}
                                            onEditGroup={() => { setEditingGroup(group); setIsGroupModalOpen(true); }}
                                        />
                                    ))}
                                </motion.div>
                            </AnimatePresence>
                            
                            {hasMore && (
                                <div ref={lastSessionElementRef} className="py-8 flex justify-center">
                                    {loadingMore && (
                                        <div className="flex gap-2 items-center text-brand-grey text-sm">
                                            <div className="w-4 h-4 border-2 border-brand-teal border-t-transparent rounded-full animate-spin" />
                                            Loading more sessions...
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Context Menu Modal for Move */}
            {contextMenu && (
                <div
                    className="fixed z-50 bg-brand-surface border border-brand-lightGrey rounded shadow-lg py-1 w-48 animate-in fade-in zoom-in-95 duration-75"
                    style={{ top: contextMenu.y, left: contextMenu.x - 200 > 0 ? contextMenu.x - 190 : contextMenu.x }}
                >
                    <div className="px-3 py-1.5 text-[10px] font-bold text-brand-grey uppercase tracking-wider border-b border-brand-lightGrey mb-1">
                        Move to Group
                    </div>
                    <button onClick={() => moveSession('general')} className="w-full text-left px-4 py-2 text-sm text-brand-teal hover:bg-brand-bg">
                        General
                    </button>
                    {sessionGroups.map(g => (
                        <button key={g.id} onClick={() => moveSession(g.id)} className="w-full text-left px-4 py-2 text-sm text-brand-teal hover:bg-brand-bg">
                            {g.name}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

const GroupSection = ({
    id, name, group, isPrivate, sessions, onToggleCollapse, isCollapsed, onSelectSession,
    onContextMenu, onDeleteGroup, onDeleteSession, onUpdateGroup, onEditGroup
}: any) => {
    return (
        <div
            className="mb-6 rounded-xl p-4 md:p-6 shadow-sm relative overflow-hidden flex flex-col justify-end"
            style={{
                minHeight: '120px',
                backgroundColor: group?.backgroundImage ? 'rgba(0,0,0,0.5)' : undefined,
                backgroundBlendMode: 'overlay',
                backgroundImage: group?.backgroundImage ? `url(${group.backgroundImage})` : undefined,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
            }}
        >
            <div className={`absolute inset-0 ${group?.backgroundImage ? 'bg-gradient-to-t from-black/80 to-black/10' : 'bg-brand-surface border border-brand-lightGrey/60'} rounded-xl z-0`}></div>

            <div className="flex items-center justify-between group mb-2 z-10 relative mt-auto">
                <div className="flex flex-col">
                    <button
                        onClick={() => onToggleCollapse(id)}
                        className={`flex items-center gap-2 text-sm font-bold tracking-wide transition-colors uppercase ${group?.backgroundImage ? 'text-white hover:text-white/80' : 'text-brand-teal hover:text-brand-sky'}`}
                    >
                        <span className={`transform transition-transform text-brand-grey ${isCollapsed ? '-rotate-90' : 'rotate-0'}`}>▼</span>
                        {group?.emoji && <span className="mr-1">{group.emoji}</span>}
                        {name}
                        <span className={`text-xs font-normal opacity-60 ml-1 px-2 py-0.5 rounded-full ${group?.backgroundImage ? 'bg-white/20' : 'bg-brand-bg'}`}>{sessions.length}</span>
                    </button>
                    {group?.description && (
                        <p className={`text-xs mt-1 max-w-2xl ${group?.backgroundImage ? 'text-white/70' : 'text-brand-grey'}`}>{group.description}</p>
                    )}
                </div>

                <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity">
                    {id !== 'general' && onEditGroup && (
                        <button
                            onClick={(e) => { e.stopPropagation(); onEditGroup(); }}
                            className={`p-1.5 rounded mr-2 transition-colors ${group?.backgroundImage ? 'text-white/70 hover:bg-white/20 hover:text-white' : 'text-brand-grey hover:bg-brand-lightGrey hover:text-brand-teal'}`}
                            title="Edit Group Settings"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                        </button>
                    )}

                    {id !== 'general' && (
                        <button
                            onClick={(e) => { e.stopPropagation(); onUpdateGroup(id, isPrivate); }}
                            className={`p-1.5 rounded mr-2 transition-colors ${isPrivate ? 'text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-900/20' : 'text-green-500 hover:bg-green-50 dark:hover:bg-green-900/20'}`}
                            title={isPrivate ? "Make Public" : "Make Private"}
                        >
                            {isPrivate ? (
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" /></svg>
                            ) : (
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM4.332 8.027a6.012 6.012 0 011.912-2.706C6.512 5.73 6.974 6 7.5 6A1.5 1.5 0 019 7.5V8a2 2 0 004 0 2 2 0 011.523-1.943A5.977 5.977 0 0116 10c0 .34-.028.675-.083 1H15a2 2 0 00-2 2v2.197A5.973 5.973 0 0110 16v-2a2 2 0 00-2-2 2 2 0 01-2-2 2 2 0 00-1.668-1.973z" clipRule="evenodd" /></svg>
                            )}
                        </button>
                    )}

                    {id !== 'general' && onDeleteGroup && (
                        <button onClick={(e) => { e.stopPropagation(); onDeleteGroup(); }} className="text-brand-coral hover:bg-red-50 dark:hover:bg-red-900/20 p-1.5 rounded transition-all">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                            </svg>
                        </button>
                    )}
                </div>
            </div>

            {!isCollapsed && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 3xl:grid-cols-6 gap-4 z-10 relative mt-4">
                    {sessions.length === 0 ? (
                        <div className="text-sm text-brand-grey italic py-2 col-span-full">This group is empty.</div>
                    ) : (
                        sessions.map((session: Session) => {
                            const progress = session.mindMap ? getLearningPlanProgress(session.mindMap) : null;
                            const isFinished = progress?.isFinished;

                            return (
                                <div
                                    key={session.id}
                                    onContextMenu={(e) => onContextMenu(e, session.id)}
                                    onClick={() => onSelectSession(session)}
                                    className={`group relative rounded-2xl border transition-all overflow-hidden cursor-pointer flex flex-col h-full ${
                                        isFinished 
                                            ? 'bg-emerald-50/50 dark:bg-emerald-900/10 border-emerald-200 dark:border-emerald-800/50 hover:border-emerald-400' 
                                            : 'bg-brand-surface border-brand-lightGrey hover:border-brand-teal'
                                    } hover:shadow-sm`}
                                >
                                    <SourcePreview session={session} />
                                    <div className="p-4 flex-1">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="flex-1">
                                                <h3 className={`text-sm font-semibold mb-1 line-clamp-2 ${isFinished ? 'text-emerald-900 dark:text-emerald-100' : 'text-brand-teal'}`}>
                                                    {session.title || 'Untitled Session'}
                                                </h3>
                                                {progress && progress.total > 0 && (
                                                    <div className="flex items-center gap-2 mt-2">
                                                        <div className="flex-1 h-1 bg-brand-lightGrey rounded-full overflow-hidden">
                                                            <div 
                                                                className={`h-full transition-all duration-500 ${isFinished ? 'bg-emerald-500' : 'bg-brand-primary'}`}
                                                                style={{ width: `${progress.percent}%` }}
                                                            />
                                                        </div>
                                                        <span className={`text-[9px] font-bold ${isFinished ? 'text-emerald-600 dark:text-emerald-400' : 'text-brand-primary'}`}>
                                                            {progress.percent}%
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                            <div className="opacity-50 group-hover:opacity-100 transition-opacity">
                                                {session.pdfData?.sourceType === 'youtube' && <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-red-500" viewBox="0 0 20 20" fill="currentColor"><path d="M2 6a2 2 0 012-2h12a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V6zM14.553 7.106A1 1 0 0014 8v4a1 1 0 00.553.894l2 1A1 1 0 0018 13V7a1 1 0 00-1.447-.894l-2 1z" /></svg>}
                                                {session.pdfData?.sourceType === 'pdf' && <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-orange-500" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" /></svg>}
                                                {session.pdfData?.sourceType === 'note' && <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-brand-sky" viewBox="0 0 20 20" fill="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>}
                                                {session.pdfData?.sourceType === 'url' ? <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-brand-teal" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM4.332 8.027a6.012 6.012 0 011.912-2.706C6.512 5.73 6.974 6 7.5 6A1.5 1.5 0 019 7.5V8a2 2 0 004 0 2 2 0 011.523-1.943A5.977 5.977 0 0116 10c0 .34-.028.675-.083 1H15a2 2 0 00-2 2v2.197A5.973 5.973 0 0110 16v-2a2 2 0 00-2-2 2 2 0 01-2-2 2 2 0 00-1.668-1.973z" clipRule="evenodd" /></svg> : null}
                                            </div>
                                        </div>
                                    </div>
                                    <div className={`p-3 mt-auto border-t flex items-center justify-between text-[10px] ${isFinished ? 'bg-emerald-100/30 border-emerald-200/50 text-emerald-700/70' : 'bg-brand-surface border-brand-lightGrey text-brand-grey'}`}>
                                        <span>{new Date(session.updatedAt).toLocaleDateString()}</span>
                                        <div className="flex items-center gap-2">
                                            <span>{new Date(session.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                            {session.highlights && session.highlights.length > 0 && (
                                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-medium ${isFinished ? 'bg-emerald-500/10 text-emerald-600' : 'bg-brand-teal/10 text-brand-teal'}`}>
                                                    {session.highlights.length} highlight{session.highlights.length !== 1 ? 's' : ''}
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    <button
                                        onClick={(e) => { e.stopPropagation(); onDeleteSession(session.id); }}
                                        className="absolute right-2 bottom-2 p-1.5 bg-brand-surface/80 rounded-full shadow-sm text-brand-grey hover:text-brand-coral dark:hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"
                                        title="Delete Session"
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                            <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                                        </svg>
                                    </button>
                                </div>
                            );
                        })
                    )}
                </div>
            )}
        </div>
    );
};
