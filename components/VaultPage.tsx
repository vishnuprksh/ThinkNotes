import React, { useEffect, useState } from 'react';
import { Session } from '../types';
import { sessionService } from '../services/session';
import { useSessionContext } from '../contexts/SessionContext';
import { authService } from '../services/auth';

interface VaultPageProps {
    onUploadPDF: () => void;
    onImportURL: () => void;
    onImportYoutube: () => void;
    onImportRepo: () => void;
    onImportCode: () => void;
    onCreateNote: () => void;
    onSelectSession: (session: Session) => void;
}

export const VaultPage: React.FC<VaultPageProps> = ({
    onUploadPDF,
    onImportURL,
    onImportYoutube,
    onImportRepo,
    onImportCode,
    onCreateNote,
    onSelectSession
}) => {
    const user = authService.getCurrentUser();
    const { state: { sessionGroups }, actions } = useSessionContext();
    const [sessions, setSessions] = useState<Session[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [contextMenu, setContextMenu] = useState<{ x: number, y: number, sessionId: string } | null>(null);
    const [creatingGroup, setCreatingGroup] = useState(false);
    const [newGroupName, setNewGroupName] = useState('');
    const [isPrivate, setIsPrivate] = useState(false);

    const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

    const refreshSessions = () => {
        if (user?.id) {
            setLoading(true);
            setError(null);
            sessionService.getSessions(user.id)
                .then(setSessions)
                .catch(err => {
                    console.error(err);
                    setError(err instanceof Error ? err.message : "Failed to load sessions.");
                })
                .finally(() => setLoading(false));
        } else {
            setLoading(false);
            setSessions([]);
        }
    };

    useEffect(() => {
        refreshSessions();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.id, sessionGroups]);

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

    const createGroup = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newGroupName.trim()) return;
        await actions.handleCreateGroup(newGroupName, isPrivate);
        setCreatingGroup(false);
        setNewGroupName('');
        setIsPrivate(false);
    };

    const toggleGroupCollapse = (groupId: string) => {
        setCollapsedGroups(prev => ({ ...prev, [groupId]: !prev[groupId] }));
    };

    const deleteSession = async (sessionId: string) => {
        if (!window.confirm("Are you sure you want to delete this session?")) return;
        try {
            await actions.handleDeleteSession(sessionId);
            setSessions(prev => prev.filter(s => s.id !== sessionId));
        } catch (e) {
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

    // RENDER IMPORT OPTIONS
    const renderImportOptions = (isSmall = false) => {
        const gridClass = isSmall
            ? "flex flex-wrap gap-2 justify-center"
            : "grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-12";

        const buttonClass = isSmall
            ? "group flex items-center gap-2 px-3 py-2 bg-brand-surface dark:bg-zinc-900 border border-brand-lightGrey dark:border-zinc-800 rounded-lg hover:border-brand-sky dark:hover:border-indigo-500 transition-colors shadow-sm text-sm"
            : "group flex flex-col items-center text-center p-6 bg-brand-surface dark:bg-zinc-900 border border-brand-lightGrey dark:border-zinc-800 rounded-lg hover:border-brand-sky dark:hover:border-indigo-500 transition-colors shadow-sm";

        return (
            <div className={gridClass}>
                <button onClick={onCreateNote} className={buttonClass}>
                    <div className={`${isSmall ? '' : 'mb-4'} text-brand-teal dark:text-zinc-300 group-hover:text-brand-sky dark:group-hover:text-indigo-400 transition-colors`}>
                        <svg xmlns="http://www.w3.org/2000/svg" className={isSmall ? 'h-4 w-4' : 'h-8 w-8'} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                    </div>
                    <div className={isSmall ? "text-left" : ""}>
                        <h3 className="font-medium text-brand-teal dark:text-zinc-200">Note</h3>
                        {!isSmall && <p className="text-sm text-brand-grey dark:text-zinc-500 mt-1">Start writing from scratch.</p>}
                    </div>
                </button>

                <button onClick={onUploadPDF} className={buttonClass}>
                    <div className={`${isSmall ? '' : 'mb-4'} text-brand-teal dark:text-zinc-300 group-hover:text-brand-sky dark:group-hover:text-indigo-400 transition-colors`}>
                        <svg xmlns="http://www.w3.org/2000/svg" className={isSmall ? 'h-4 w-4' : 'h-8 w-8'} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                    </div>
                    <div className={isSmall ? "text-left" : ""}>
                        <h3 className="font-medium text-brand-teal dark:text-zinc-200">PDF</h3>
                        {!isSmall && <p className="text-sm text-brand-grey dark:text-zinc-500 mt-1">Analyze research papers.</p>}
                    </div>
                </button>

                <button onClick={onImportURL} className={buttonClass}>
                    <div className={`${isSmall ? '' : 'mb-4'} text-brand-teal dark:text-zinc-300 group-hover:text-brand-sky dark:group-hover:text-indigo-400 transition-colors`}>
                        <svg xmlns="http://www.w3.org/2000/svg" className={isSmall ? 'h-4 w-4' : 'h-8 w-8'} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" /></svg>
                    </div>
                    <div className={isSmall ? "text-left" : ""}>
                        <h3 className="font-medium text-brand-teal dark:text-zinc-200">Article</h3>
                        {!isSmall && <p className="text-sm text-brand-grey dark:text-zinc-500 mt-1">Summarize web articles.</p>}
                    </div>
                </button>

                <button onClick={onImportYoutube} className={buttonClass}>
                    <div className={`${isSmall ? '' : 'mb-4'} text-brand-teal dark:text-zinc-300 group-hover:text-brand-sky dark:group-hover:text-indigo-400 transition-colors`}>
                        <svg xmlns="http://www.w3.org/2000/svg" className={isSmall ? 'h-4 w-4' : 'h-8 w-8'} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" /><path fillRule="evenodd" d="M21 12c0 1.268-.63 2.39-1.593 3.068a3.745 3.745 0 01-1.043 3.296 3.745 3.745 0 01-3.296 1.043A3.745 3.745 0 0112 21c-1.268 0-2.39-.63-3.068-1.593a3.746 3.746 0 01-3.296-1.043 3.745 3.745 0 01-1.043-3.296A3.745 3.745 0 013 12c0-1.268.63-2.39 1.593-3.068a3.745 3.745 0 011.043-3.296 3.746 3.746 0 013.296-1.043A3.746 3.746 0 0112 3c1.268 0 2.39.63 3.068 1.593a3.746 3.746 0 013.296 1.043 3.746 3.746 0 011.043 3.296A3.745 3.745 0 0121 12z" clipRule="evenodd" /></svg>
                    </div>
                    <div className={isSmall ? "text-left" : ""}>
                        <h3 className="font-medium text-brand-teal dark:text-zinc-200">Video</h3>
                        {!isSmall && <p className="text-sm text-brand-grey dark:text-zinc-500 mt-1">Analyze YouTube videos.</p>}
                    </div>
                </button>

                <button onClick={onImportRepo} className={buttonClass}>
                    <div className={`${isSmall ? '' : 'mb-4'} text-brand-teal dark:text-zinc-300 group-hover:text-brand-sky dark:group-hover:text-indigo-400 transition-colors`}>
                        <svg xmlns="http://www.w3.org/2000/svg" className={isSmall ? 'h-4 w-4' : 'h-8 w-8'} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" /></svg>
                    </div>
                    <div className={isSmall ? "text-left" : ""}>
                        <h3 className="font-medium text-brand-teal dark:text-zinc-200">Repo {!isSmall && <span className="text-xs font-normal opacity-70">(experimental)</span>}</h3>
                        {!isSmall && <p className="text-sm text-brand-grey dark:text-zinc-500 mt-1">Analyze local repositories.</p>}
                    </div>
                </button>

                <button onClick={onImportCode} className={buttonClass}>
                    <div className={`${isSmall ? '' : 'mb-4'} text-brand-teal dark:text-zinc-300 group-hover:text-brand-sky dark:group-hover:text-indigo-400 transition-colors`}>
                        <svg xmlns="http://www.w3.org/2000/svg" className={isSmall ? 'h-4 w-4' : 'h-8 w-8'} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" /></svg>
                    </div>
                    <div className={isSmall ? "text-left" : ""}>
                        <h3 className="font-medium text-brand-teal dark:text-zinc-200">Code</h3>
                        {!isSmall && <p className="text-sm text-brand-grey dark:text-zinc-500 mt-1">Analyze code snippets.</p>}
                    </div>
                </button>
            </div>
        );
    };

    // RENDER EMPTY STATE (NO SESSIONS)
    if (!loading && sessions.length === 0) {
        return (
            <div className="h-full bg-brand-bg dark:bg-zinc-950 transition-colors duration-300 overflow-y-auto flex items-center justify-center p-8">
                <div className="max-w-4xl w-full">
                    <div className="mb-12 text-center">
                        <h1 className="text-4xl font-semibold text-brand-teal dark:text-white mb-4 tracking-tight">
                            Your Vault is Empty
                        </h1>
                        <p className="text-brand-grey dark:text-zinc-400 font-light text-lg mb-8 max-w-2xl mx-auto">
                            Start your research by adding a new source document, or jump into a brainstorming session.
                        </p>
                        <div className="flex justify-center mb-10">
                            <button
                                onClick={() => actions.enterBrainstormMode('general')}
                                className="px-6 py-3 text-sm font-semibold text-white bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 rounded-lg transition-all shadow-md flex items-center justify-center gap-2"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                                Do some Brainstorming
                            </button>
                        </div>
                    </div>

                    <h3 className="text-center font-bold text-brand-teal dark:text-zinc-200 mb-6 tracking-wide uppercase text-sm opacity-50">Create New Session</h3>
                    {renderImportOptions()}
                </div>
            </div>
        );
    }

    // RENDER VAULT LIST WITH SESSIONS
    return (
        <div className="flex flex-col h-full bg-brand-bg dark:bg-zinc-950 transition-colors duration-300 relative overflow-hidden">
            {/* Top bar with quick import buttons */}
            <div className="p-4 border-b border-brand-lightGrey dark:border-zinc-800 bg-brand-surface dark:bg-zinc-900/50 flex flex-col md:flex-row items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-brand-teal dark:text-white mb-1">Vault</h1>
                    <p className="text-xs text-brand-grey dark:text-zinc-400">Manage your past sessions, or create a new one.</p>
                </div>
                <div>
                    {renderImportOptions(true)}
                </div>
            </div>

            {/* Content / Vault List */}
            <div className="flex-1 overflow-y-auto p-4 md:p-8">
                <div className="max-w-6xl mx-auto">

                    <div className="flex justify-between items-center mb-6">
                        <h2 className="text-lg font-bold text-brand-teal dark:text-slate-100 flex items-center gap-2">
                            Stored Knowledge
                        </h2>
                        <button
                            onClick={() => setCreatingGroup(true)}
                            className="bg-brand-surface hover:bg-brand-lightGrey border border-brand-lightGrey dark:bg-zinc-800 border-zinc-700 hover:border-brand-sky px-4 py-1.5 rounded-full transition-colors text-brand-teal dark:text-zinc-200 text-sm font-medium flex items-center gap-1 shadow-sm"
                            title="Create Group"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
                            </svg>
                            New Group
                        </button>
                    </div>

                    {creatingGroup && (
                        <form onSubmit={createGroup} className="mb-6 p-4 max-w-sm rounded-lg bg-white dark:bg-zinc-900 shadow-sm border border-brand-lightGrey dark:border-zinc-800 animate-in slide-in-from-top-2">
                            <input
                                autoFocus
                                type="text"
                                placeholder="Group Name"
                                value={newGroupName}
                                onChange={e => setNewGroupName(e.target.value)}
                                className="w-full mb-3 px-3 py-2 rounded border border-brand-lightGrey dark:border-zinc-700 bg-brand-bg dark:bg-zinc-950 text-sm focus:ring-1 focus:ring-brand-teal outline-none text-brand-teal dark:text-zinc-200"
                            />
                            <div className="flex items-center justify-between mb-3">
                                <label className="flex items-center gap-2 text-xs text-brand-grey dark:text-zinc-400 cursor-pointer">
                                    <input type="checkbox" checked={isPrivate} onChange={e => setIsPrivate(e.target.checked)} className="rounded text-brand-teal focus:ring-0" />
                                    Keep Private
                                </label>
                            </div>
                            <div className="flex justify-end gap-2">
                                <button type="button" onClick={() => setCreatingGroup(false)} className="text-xs px-3 py-1.5 rounded hover:bg-gray-200 dark:hover:bg-zinc-700 text-brand-grey dark:text-zinc-400">Cancel</button>
                                <button type="submit" disabled={!newGroupName.trim()} className="text-xs px-3 py-1.5 rounded bg-brand-teal text-white disabled:opacity-50">Create</button>
                            </div>
                        </form>
                    )}

                    {loading ? (
                        <div className="flex justify-center py-20">
                            <div className="w-8 h-8 border-2 border-brand-teal dark:border-indigo-500 border-t-transparent rounded-full animate-spin" />
                        </div>
                    ) : error ? (
                        <div className="text-center py-20 text-brand-coral">
                            <p className="font-medium text-lg">Error loading vault sessions.</p>
                            <p className="text-sm mt-2 opacity-80">{error}</p>
                        </div>
                    ) : (
                        <div className="space-y-8">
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
                                    isPrivate={group.isPrivate}
                                    sessions={groupedSessions[group.id]}
                                    onToggleCollapse={toggleGroupCollapse}
                                    isCollapsed={collapsedGroups[group.id]}
                                    onSelectSession={onSelectSession}
                                    onContextMenu={handleContextMenu}
                                    onDeleteGroup={() => actions.handleDeleteGroup(group.id)}
                                    onDeleteSession={deleteSession}
                                    onUpdateGroup={toggleGroupPrivacy}
                                />
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Context Menu Modal for Move */}
            {contextMenu && (
                <div
                    className="fixed z-50 bg-white dark:bg-zinc-900 border border-brand-lightGrey dark:border-zinc-700 rounded shadow-lg py-1 w-48 animate-in fade-in zoom-in-95 duration-75"
                    style={{ top: contextMenu.y, left: contextMenu.x - 200 > 0 ? contextMenu.x - 190 : contextMenu.x }}
                >
                    <div className="px-3 py-1.5 text-[10px] font-bold text-brand-grey dark:text-zinc-500 uppercase tracking-wider border-b border-brand-lightGrey dark:border-zinc-800 mb-1">
                        Move to Group
                    </div>
                    <button onClick={() => moveSession('general')} className="w-full text-left px-4 py-2 text-sm text-brand-teal dark:text-zinc-300 hover:bg-brand-bg dark:hover:bg-zinc-800">
                        General
                    </button>
                    {sessionGroups.map(g => (
                        <button key={g.id} onClick={() => moveSession(g.id)} className="w-full text-left px-4 py-2 text-sm text-brand-teal dark:text-zinc-300 hover:bg-brand-bg dark:hover:bg-zinc-800">
                            {g.name}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

const GroupSection = ({
    id, name, isPrivate, sessions, onToggleCollapse, isCollapsed, onSelectSession,
    onContextMenu, onDeleteGroup, onDeleteSession, onUpdateGroup
}: any) => {
    return (
        <div className="mb-6 bg-brand-surface dark:bg-zinc-900/30 rounded-xl p-4 md:p-6 border border-brand-lightGrey dark:border-zinc-800/60 shadow-sm">
            <div className="flex items-center justify-between group mb-4">
                <button
                    onClick={() => onToggleCollapse(id)}
                    className="flex items-center gap-2 text-sm font-bold text-brand-teal dark:text-zinc-200 tracking-wide hover:text-brand-sky transition-colors uppercase"
                >
                    <span className={`transform transition-transform text-brand-grey ${isCollapsed ? '-rotate-90' : 'rotate-0'}`}>▼</span>
                    {name}
                    <span className="text-xs font-normal opacity-60 ml-1 bg-brand-bg dark:bg-zinc-800 px-2 py-0.5 rounded-full">{sessions.length}</span>
                </button>

                <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity">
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
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {sessions.length === 0 ? (
                        <div className="text-sm text-brand-grey dark:text-zinc-600 italic py-2 col-span-full">This group is empty.</div>
                    ) : (
                        sessions.map((session: Session) => (
                            <div
                                key={session.id}
                                onContextMenu={(e) => onContextMenu(e, session.id)}
                                onClick={() => onSelectSession(session)}
                                className="group relative rounded-xl border border-brand-lightGrey dark:border-zinc-800 bg-white dark:bg-zinc-950 hover:border-brand-teal dark:hover:border-indigo-500 hover:shadow-md transition-all overflow-hidden cursor-pointer flex flex-col h-full"
                            >
                                <div className="p-4 flex-1">
                                    <div className="flex items-start justify-between gap-2">
                                        <h3 className="text-sm font-semibold text-brand-teal dark:text-zinc-100 mb-1 line-clamp-2">
                                            {session.title || 'Untitled Session'}
                                        </h3>
                                        <div className="opacity-50 group-hover:opacity-100 transition-opacity">
                                            {session.pdfData?.sourceType === 'youtube' && <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-red-500" viewBox="0 0 20 20" fill="currentColor"><path d="M2 6a2 2 0 012-2h12a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V6zM14.553 7.106A1 1 0 0014 8v4a1 1 0 00.553.894l2 1A1 1 0 0018 13V7a1 1 0 00-1.447-.894l-2 1z" /></svg>}
                                            {session.pdfData?.sourceType === 'pdf' && <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-orange-500" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" /></svg>}
                                            {session.pdfData?.sourceType === 'note' && <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-brand-sky" viewBox="0 0 20 20" fill="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>}
                                            {session.pdfData?.sourceType === 'url' ? <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-brand-teal" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM4.332 8.027a6.012 6.012 0 011.912-2.706C6.512 5.73 6.974 6 7.5 6A1.5 1.5 0 019 7.5V8a2 2 0 004 0 2 2 0 011.523-1.943A5.977 5.977 0 0116 10c0 .34-.028.675-.083 1H15a2 2 0 00-2 2v2.197A5.973 5.973 0 0110 16v-2a2 2 0 00-2-2 2 2 0 01-2-2 2 2 0 00-1.668-1.973z" clipRule="evenodd" /></svg> : null}
                                            {session.pdfData?.sourceType === 'code' || session.pdfData?.sourceType === 'repo' ? <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-blue-500" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M12.316 3.051a1 1 0 01.633 1.265l-4 12a1 1 0 11-1.898-.632l4-12a1 1 0 011.265-.633zM5.707 6.293a1 1 0 010 1.414L3.414 10l2.293 2.293a1 1 0 11-1.414 1.414l-3-3a1 1 0 010-1.414l3-3a1 1 0 011.414 0zm8.586 0a1 1 0 011.414 0l3 3a1 1 0 010 1.414l-3 3a1 1 0 11-1.414-1.414L16.586 10l-2.293-2.293a1 1 0 010-1.414z" clipRule="evenodd" /></svg> : null}
                                        </div>
                                    </div>
                                </div>
                                <div className="bg-brand-bg/50 dark:bg-zinc-900/50 p-3 mt-auto border-t border-brand-lightGrey/50 dark:border-zinc-800/50 flex items-center justify-between text-[10px] text-brand-grey dark:text-zinc-500">
                                    <span>{new Date(session.updatedAt).toLocaleDateString()}</span>
                                    <span>{new Date(session.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                </div>

                                <button
                                    onClick={(e) => { e.stopPropagation(); onDeleteSession(session.id); }}
                                    className="absolute right-2 bottom-2 p-1.5 bg-white/80 dark:bg-zinc-900/80 rounded-full shadow-sm text-brand-grey hover:text-brand-coral dark:text-zinc-500 dark:hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"
                                    title="Delete Session"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                        <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                                    </svg>
                                </button>
                            </div>
                        ))
                    )}
                </div>
            )}
        </div>
    );
};
