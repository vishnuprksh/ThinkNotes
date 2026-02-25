
import { useState, useEffect, useCallback } from 'react';
import { ChatMessage, MessageRole, PDFDocumentData, Session, SessionNote, User, MindMapNode, SessionGroup, DocumentAsset, SessionStatus } from "../types";
import { sessionService } from '../services/session';
import { groupService } from '../services/group';
import { storageService } from '../services/storage';
import { generateResponse, generateSummary, identifyRelevantSessions, generateBrainstormResponse, expandMindMapNode } from '../services/geminiService';
import { generateMindMap, generateSessionTitle } from '../services/aiService';
import { extractTextFromPDF, downloadHighlightedPDF, createDocumentAssetFromPDF } from '../services/pdfService';
import { scrapeUrl, scrapeYoutubeVideo } from '../services/urlService';
import { processRepoUpload, ingestRepoFromUrl, createCodeSessionData } from '../services/codeService';
import { useImportLogic } from './useImportLogic';
import { useChatLogic } from './useChatLogic';

export const useSession = (user: User | null) => {
    // --- State ---
    const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
    const [pdfData, setPdfData] = useState<PDFDocumentData | null>(null);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [savedHighlights, setSavedHighlights] = useState<Array<{ page: number, text: string }>>([]);
    const [notes, setNotes] = useState<SessionNote[]>([]);
    const [summary, setSummary] = useState<string>("");
    const [sessionTitle, setSessionTitle] = useState<string>("");
    const [currentGroupId, setCurrentGroupId] = useState<string>('general');
    const [editorContent, setEditorContent] = useState<string>("");
    const [mindMap, setMindMap] = useState<MindMapNode[]>([]);
    const [sessionStatus, setSessionStatus] = useState<SessionStatus>('idle');
    const [currentPage, setCurrentPage] = useState<number>(1);
    const [viewMode, setViewMode] = useState<'single' | 'brainstorm'>('single');
    const [isSummaryLoading, setIsSummaryLoading] = useState(false);
    const [allSessions, setAllSessions] = useState<Session[]>([]);
    const [sessionGroups, setSessionGroups] = useState<SessionGroup[]>([]);
    const [brainstormFocusedId, setBrainstormFocusedId] = useState<string | null>(null);

    // --- Core Methods ---
    const handleInitializeSession = useCallback(async (data: PDFDocumentData, targetGroupId = 'general') => {
        setViewMode('single');
        setMessages([]);
        setPdfData(null);
        setSavedHighlights([]);
        setNotes([]);
        setSummary("");
        setMindMap([]);
        setSessionTitle(data.fileName);
        setEditorContent("");
        setCurrentGroupId(targetGroupId);
        setSessionStatus('idle');

        const newSessionId = Date.now().toString();
        setCurrentSessionId(newSessionId);

        try {
            if (data.sourceType !== 'note' && data.sourceType !== 'code' && data.sourceType !== 'repo') {
                generateSessionTitle(data.pages).then(generatedTitle => {
                    if (generatedTitle) setSessionTitle(generatedTitle);
                });
            }

            let updatedData = data;
            if (user && data.sourceType === 'pdf' && data.fileData) {
                try {
                    const downloadUrl = await storageService.uploadSessionPDF(user.id, newSessionId, data.fileData);
                    updatedData = { ...data, storagePath: downloadUrl };
                } catch (uploadError) {
                    console.error("Background upload failed:", uploadError);
                }
            }

            setPdfData(updatedData);
            setCurrentPage(1);
        } catch (error) {
            setMessages([{ id: 'error', role: MessageRole.MODEL, text: "Error initializing session." }]);
        }
    }, [user]);

    // --- Logic Hooks ---
    const { isImporting, importFile, importRepo, importUrl, createNote } = useImportLogic({
        user,
        onInitialize: handleInitializeSession
    });

    const {
        isLoading, isMindMapLoading, loadingStage,
        handleSendMessage, handleStartAssistant,
        handleMindMapNodeClick, handleExpandMindMapNode, handleStartNewChat
    } = useChatLogic({
        user, pdfData, messages, setMessages, mindMap, setMindMap,
        currentSessionId, setCurrentSessionId, setPdfData, setSessionStatus, setCurrentPage,
        viewMode, allSessions, editorContent, sessionTitle, savedHighlights, notes, summary, currentGroupId
    });

    // --- Group Management ---
    useEffect(() => {
        if (user) {
            groupService.getGroups(user.id).then(setSessionGroups);
        } else {
            setSessionGroups([]);
        }
    }, [user]);

    const handleCreateGroup = async (name: string, isPrivate: boolean) => {
        if (!user) return null;
        try {
            const group = await groupService.createGroup(user.id, name, isPrivate);
            setSessionGroups(prev => [...prev, group]);
            return group;
        } catch (e) {
            console.error("Failed to create group", e);
            return null;
        }
    };

    const handleUpdateGroup = async (groupId: string, data: Partial<SessionGroup>) => {
        if (!user) return;
        await groupService.updateGroup(user.id, groupId, data);
        setSessionGroups(prev => prev.map(g => g.id === groupId ? { ...g, ...data } : g));
    };

    const handleDeleteGroup = async (groupId: string) => {
        if (!user) return;
        if (!window.confirm("Delete this group? Sessions will move to 'General'.")) return;
        await groupService.deleteGroup(user.id, groupId);
        setSessionGroups(prev => prev.filter(g => g.id !== groupId));
    };

    // --- Session Management ---
    const handleRestoreSession = useCallback(async (session: Session) => {
        setViewMode('single');
        setMessages([]); setPdfData(null); setBrainstormFocusedId(null);

        const fullSession = await sessionService.getSessionById(session.id);
        if (fullSession) {
            if (fullSession.pdfData.sourceType === 'brainstorm') {
                setViewMode('brainstorm');
                if (user) setAllSessions(await sessionService.getSessions(user.id));
            }

            setPdfData(fullSession.pdfData);
            setMessages(fullSession.messages);
            setSavedHighlights(fullSession.highlights);
            setNotes(fullSession.notes || []);
            setSummary(fullSession.summary);
            setSessionTitle(fullSession.title);
            setEditorContent(fullSession.editorContent || "");
            setMindMap(fullSession.mindMap || []);
            setCurrentGroupId(fullSession.groupId || 'general');
            setCurrentSessionId(fullSession.id);
            setCurrentPage(1);
            setSessionStatus('ready');
        }
    }, [user]);

    const handleDeleteSession = async (sessionId: string) => {
        if (!user) return;
        await sessionService.deleteSession(user.id, sessionId);
        if (currentSessionId === sessionId) {
            // Clear current session
            setPdfData(null); setMessages([]); setSavedHighlights([]); setNotes([]);
            setSummary(""); setMindMap([]); setSessionTitle(""); setEditorContent("");
            setCurrentSessionId(null); setViewMode('single'); setCurrentGroupId('general');
        }
        setAllSessions(prev => prev.filter(s => s.id !== sessionId));
    };

    const handleMoveSessionToGroup = async (session: Session, newGroupId: string) => {
        if (!user) return;
        await sessionService.saveSession({ ...session, groupId: newGroupId });
        if (currentSessionId === session.id) setCurrentGroupId(newGroupId);
    };

    // --- Effects (Auto-Save, Auto-Summary) ---
    useEffect(() => {
        if (!user || !currentSessionId || !pdfData) return;
        const saveTimeout = setTimeout(() => {
            const sessionToSave: Session = {
                id: currentSessionId, userId: user.id, groupId: currentGroupId,
                title: sessionTitle || (viewMode === 'brainstorm' ? "Brainstorming Session" : pdfData.fileName),
                updatedAt: Date.now(), pdfData: pdfData, messages: messages,
                highlights: savedHighlights, notes: notes, summary: summary,
                editorContent: editorContent, mindMap: mindMap
            };
            sessionService.saveSession(sessionToSave).catch(err => console.error("Auto-save failed:", err));
        }, 2000);
        return () => clearTimeout(saveTimeout);
    }, [messages, savedHighlights, notes, summary, user, currentSessionId, pdfData, sessionTitle, editorContent, viewMode, mindMap, currentGroupId]);

    useEffect(() => {
        if (!pdfData || (savedHighlights.length === 0 && notes.length === 0)) {
            if (savedHighlights.length === 0 && notes.length === 0) setSummary("");
            return;
        }
        const timeoutId = setTimeout(async () => {
            setIsSummaryLoading(true);
            try { await generateSummary(pdfData.pages, savedHighlights, notes, setSummary); }
            catch (e) { console.error(e); }
            finally { setIsSummaryLoading(false); }
        }, 2000);
        return () => clearTimeout(timeoutId);
    }, [savedHighlights, notes, pdfData]);

    // --- Brainstorm Mode Logic ---
    const enterBrainstormMode = async (targetGroupId: string | 'all_shared' = 'all_shared') => {
        if (!user) throw new Error("Login required");
        const allUserSessions = await sessionService.getSessions(user.id);
        let filteredSessions: Session[] = [];

        if (targetGroupId === 'all_shared') {
            const privateGroupIds = sessionGroups.filter(g => g.isPrivate).map(g => g.id);
            filteredSessions = allUserSessions.filter(s => {
                if (!s.groupId || s.groupId === 'general') return true;
                return !privateGroupIds.includes(s.groupId);
            });
        } else {
            filteredSessions = allUserSessions.filter(s => s.groupId === targetGroupId);
        }

        if (filteredSessions.length === 0) { alert("No sessions found in this scope."); return; }

        setAllSessions(filteredSessions);
        const virtualPages = filteredSessions.map((s, i) => ({
            pageNumber: i + 1,
            text: `## ${s.title}\n\n${s.summary || 'No summary available.'}\n\n`
        }));

        const virtualPdfData: PDFDocumentData = {
            fileName: targetGroupId === 'all_shared' ? "Brainstorm: Shared Knowledge" : `Brainstorm: Group Scope`,
            sourceType: 'brainstorm',
            totalPages: filteredSessions.length,
            pages: virtualPages,
            fileData: null,
            documents: []
        };

        setPdfData(virtualPdfData);
        setSavedHighlights([]); setNotes([]); setSummary(""); setMindMap([]);

        const newSessionId = Date.now().toString();
        setCurrentSessionId(newSessionId);
        setSessionTitle("Brainstorming " + new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' }));
        setCurrentGroupId('general');

        setMessages([{
            id: 'brainstorm-welcome',
            role: MessageRole.MODEL,
            text: `Welcome to the Brainstorm Board (${filteredSessions.length} sources loaded). I have loaded your sessions. Ask me to connect ideas, and I will find the relevant research for you.`
        }]);

        setViewMode('brainstorm');
        setBrainstormFocusedId(null);
    };

    const handleSelectDocument = useCallback((documentId: string) => {
        setPdfData(prev => prev ? ({ ...prev, activeDocumentId: documentId }) : null);
        setCurrentPage(1);
    }, []);

    const handleSelectRepoFile = useCallback((index: number) => {
        if (!pdfData || !pdfData.files || !pdfData.files[index]) return;
        const selectedFile = pdfData.files[index];
        setPdfData(prev => prev ? ({
            ...prev, activeFileIndex: index, codeLanguage: selectedFile.language,
            pages: [{ pageNumber: 1, text: selectedFile.content }]
        }) : null);
        setMindMap([]);
    }, [pdfData]);

    const downloadPDF = async () => {
        if (pdfData?.fileData && savedHighlights.length > 0) {
            await downloadHighlightedPDF(pdfData.fileData, savedHighlights);
        }
    };

    return {
        state: {
            pdfData, messages, savedHighlights, notes, summary, sessionTitle,
            editorContent, mindMap, currentPage, viewMode, isLoading, isImporting,
            isSummaryLoading, isMindMapLoading, loadingStage, allSessions, brainstormFocusedId,
            sessionGroups, currentGroupId, sessionStatus
        },
        actions: {
            setPdfData, setMessages, setSavedHighlights, setNotes, setSummary,
            setSessionTitle, setEditorContent, setMindMap, setCurrentPage,
            setViewMode, setBrainstormFocusedId,
            initializeSession: handleInitializeSession,
            restoreSession: handleRestoreSession,
            startNewChat: handleStartNewChat,
            sendMessage: handleSendMessage,
            startSession: (goal: string) => handleSendMessage(goal),
            startAssistant: handleStartAssistant,
            handleMindMapNodeClick, handleExpandMindMapNode,
            importFile, importUrl, importRepo,
            handleSelectRepoFile, handleSelectDocument, createNote,
            enterBrainstormMode, downloadPDF,
            generateLearningPlan: async (goal: string) => {
                if (!pdfData) return;
                setMindMap([]);
                try {
                    const nodes = await generateMindMap(pdfData.pages, pdfData.sourceType, goal);
                    setMindMap(nodes);
                } catch (e) {
                    console.error("Generate learning plan failed", e);
                }
            },
            clearSession: () => {
                setPdfData(null); setMessages([]); setSavedHighlights([]); setNotes([]);
                setSummary(""); setMindMap([]); setSessionTitle(""); setEditorContent("");
                setCurrentSessionId(null); setViewMode('single'); setCurrentGroupId('general');
                setSessionStatus('idle');
            },
            handleCreateGroup, handleUpdateGroup, handleDeleteGroup,
            handleDeleteSession, handleMoveSessionToGroup
        }
    };
};
