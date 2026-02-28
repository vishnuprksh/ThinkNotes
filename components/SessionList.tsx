import React, { useEffect, useState } from 'react';
import { Session } from '../types';
import { sessionService } from '../services/session';
import { useSessionContext } from '../contexts/SessionContext';

interface SessionListProps {
    userId: string;
    isOpen: boolean;
    onClose: () => void;
    onSelectSession: (session: Session) => void;
}

export const SessionList: React.FC<SessionListProps> = ({ userId, isOpen, onClose, onSelectSession }) => {
    const { state: { sessionGroups }, actions } = useSessionContext();
    const [sessions, setSessions] = useState<Session[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [contextMenu, setContextMenu] = useState<{ x: number, y: number, sessionId: string } | null>(null);
    const [creatingGroup, setCreatingGroup] = useState(false);
    const [newGroupName, setNewGroupName] = useState('');
    const [isPrivate, setIsPrivate] = useState(false);

    const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

    useEffect(() => {
        if (isOpen && userId) {
            setLoading(true);
            setError(null);
            sessionService.getSessions(userId)
                .then(setSessions)
                .catch(err => {
                    console.error(err);
                    setError(err instanceof Error ? err.message : "Failed to load sessions.");
                })
                .finally(() => setLoading(false));
        }
    }, [isOpen, userId, sessionGroups]);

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

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-40 flex justify-end">
            <div
                className="absolute inset-0 bg-black/20 backdrop-blur-sm transition-opacity"
                onClick={onClose}
            />

            <div className="relative w-full max-w-sm bg-brand-surface dark:bg-slate-950 h-full shadow-2xl border-l border-brand-lightGrey dark:border-slate-800 transform transition-transform animate-in slide-in-from-right duration-300 flex flex-col">
                <div className="p-5 border-b border-brand-lightGrey dark:border-slate-800 flex justify-between items-center bg-brand-bg/50 dark:bg-slate-900/50">
                    <h2 className="text-lg font-bold text-brand-teal dark:text-slate-100">Saved Sessions</h2>
                    <div className="flex gap-2">
                        <button
                            onClick={() => setCreatingGroup(true)}
                            className="p-2 hover:bg-brand-lightGrey dark:hover:bg-slate-800 rounded-full transition-colors text-brand-teal dark:text-slate-300"
                            title="Create Group"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
                            </svg>
                        </button>
                        <button
                            onClick={onClose}
                            className="p-2 hover:bg-brand-lightGrey dark:hover:bg-slate-800 rounded-full transition-colors"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-brand-grey" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                            </svg>
                        </button>
                    </div>
                </div>

                {creatingGroup && (
                    <form onSubmit={createGroup} className="p-4 bg-brand-bg border-b border-brand-lightGrey animate-in slide-in-from-top-2">
                        <input
                            autoFocus
                            type="text"
                            placeholder="Group Name"
                            value={newGroupName}
                            onChange={e => setNewGroupName(e.target.value)}
                            className="w-full mb-3 px-3 py-2 rounded border border-brand-lightGrey bg-white text-sm focus:ring-1 focus:ring-brand-teal outline-none text-brand-teal"
                        />
                        <div className="flex items-center justify-between mb-3">
                            <label className="flex items-center gap-2 text-xs text-brand-grey cursor-pointer">
                                <input type="checkbox" checked={isPrivate} onChange={e => setIsPrivate(e.target.checked)} className="rounded text-brand-teal focus:ring-0" />
                                Keep Private
                            </label>
                        </div>
                        <div className="flex justify-end gap-2">
                            <button type="button" onClick={() => setCreatingGroup(false)} className="text-xs px-3 py-1.5 rounded hover:bg-gray-200 text-brand-grey">Cancel</button>
                            <button type="submit" disabled={!newGroupName.trim()} className="text-xs px-3 py-1.5 rounded bg-brand-teal text-white disabled:opacity-50">Create</button>
                        </div>
                    </form>
                )}

                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {loading ? (
                        <div className="flex justify-center py-10">
                            <div className="w-6 h-6 border-2 border-brand-teal dark:border-indigo-500 border-t-transparent rounded-full animate-spin" />
                        </div>
                    ) : error ? (
                        <div className="text-center py-10 text-brand-coral px-4">
                            <p className="font-medium">Error loading sessions</p>
                            <p className="text-xs mt-2 opacity-80">{error}</p>
                        </div>
                    ) : (
                        <>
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
                        </>
                    )}
                </div>
            </div>

            {contextMenu && (
                <div
                    className="fixed z-50 bg-white border border-brand-lightGrey rounded shadow-lg py-1 w-48 animate-in fade-in zoom-in-95 duration-75"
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
    id, name, isPrivate, sessions, onToggleCollapse, isCollapsed, onSelectSession,
    onContextMenu, onDeleteGroup, onDeleteSession, onUpdateGroup
}: any) => {
    return (
        <div className="mb-2">
            <div className="flex items-center justify-between group mb-2 px-1">
                <button
                    onClick={() => onToggleCollapse(id)}
                    className="flex items-center gap-2 text-xs font-bold text-brand-grey uppercase tracking-wider hover:text-brand-teal transition-colors"
                >
                    <span className={`transform transition-transform ${isCollapsed ? '-rotate-90' : 'rotate-0'}`}>▼</span>
                    {name}
                    <span className="text-[10px] font-normal opacity-50 ml-1">({sessions.length})</span>
                </button>

                <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity">
                    {id !== 'general' && (
                        <button
                            onClick={(e) => { e.stopPropagation(); onUpdateGroup(id, isPrivate); }}
                            className={`p-1 rounded mr-1 ${isPrivate ? 'text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-900/20' : 'text-green-500 hover:bg-green-50 dark:hover:bg-green-900/20'}`}
                            title={isPrivate ? "Make Public" : "Make Private"}
                        >
                            {isPrivate ? (
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" /></svg>
                            ) : (
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM4.332 8.027a6.012 6.012 0 011.912-2.706C6.512 5.73 6.974 6 7.5 6A1.5 1.5 0 019 7.5V8a2 2 0 004 0 2 2 0 011.523-1.943A5.977 5.977 0 0116 10c0 .34-.028.675-.083 1H15a2 2 0 00-2 2v2.197A5.973 5.973 0 0110 16v-2a2 2 0 00-2-2 2 2 0 01-2-2 2 2 0 00-1.668-1.973z" clipRule="evenodd" /></svg>
                            )}
                        </button>
                    )}

                    {id !== 'general' && onDeleteGroup && (
                        <button onClick={(e) => { e.stopPropagation(); onDeleteGroup(); }} className="text-brand-coral hover:bg-red-50 dark:hover:bg-red-900/20 p-1 rounded transition-all">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                            </svg>
                        </button>
                    )}
                </div>
            </div>

            {!isCollapsed && (
                <div className="space-y-2 pl-2 border-l-2 border-brand-lightGrey ml-1.5">
                    {sessions.length === 0 ? (
                        <div className="text-xs text-brand-grey italic pl-3 py-1">Empty</div>
                    ) : (
                        sessions.map((session: Session) => (
                            <div
                                key={session.id}
                                onContextMenu={(e) => onContextMenu(e, session.id)}
                                className="group relative w-full rounded-lg border border-brand-lightGrey bg-brand-surface hover:border-brand-teal hover:shadow-sm transition-all overflow-hidden cursor-context-menu"
                            >
                                <button
                                    onClick={() => onSelectSession(session)}
                                    className="w-full text-left p-3 pr-8"
                                >
                                    <h3 className="text-sm font-medium text-brand-teal mb-0.5 truncate">
                                        {session.title || 'Untitled'}
                                    </h3>
                                    <div className="flex items-center justify-between text-[10px] text-brand-grey">
                                        <span>{new Date(session.updatedAt).toLocaleDateString()}</span>
                                    </div>
                                </button>

                                <button
                                    onClick={(e) => { e.stopPropagation(); onDeleteSession(session.id); }}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-brand-grey hover:text-brand-coral dark:hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"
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
