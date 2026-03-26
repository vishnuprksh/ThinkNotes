
import { useState, useEffect, useCallback, useRef } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../services/firebase';
import { ChatMessage, MessageRole, PDFDocumentData, Session, SessionNote, User, MindMapNode, SessionGroup, DocumentAsset, SessionStatus, SessionImage } from "../types";
import { sessionService } from '../services/session';
import { groupService } from '../services/group';
import { storageService } from '../services/storage';
import { generateResponse, generateSummary, identifyRelevantSessions, generateBrainstormResponse, generateMindMap, generateSessionTitle, callAI } from '../services/aiService';
import { extractTextFromPDF, downloadHighlightedPDF, createDocumentAssetFromPDF, downloadOriginalPDF, chunkPagesByCharacters } from '../services/pdfService';
import { scrapeUrl, scrapeYoutubeVideo } from '../services/urlService';

const paginateEditorContent = (html: string): { pages: Array<{ pageNumber: number, text: string }>, totalPages: number } => {
    const tempDiv = document.createElement("div");
    tempDiv.innerHTML = html || "";
    const textContent = tempDiv.textContent || tempDiv.innerText || "";
    
    const charsPerPage = 3500;
    const totalLength = textContent.length;
    const totalPages = Math.max(1, Math.ceil(totalLength / charsPerPage));
    const pages = [];
    
    for (let i = 0; i < totalPages; i++) {
        pages.push({
            pageNumber: i + 1,
            text: textContent.substring(i * charsPerPage, (i + 1) * charsPerPage)
        });
    }
    
    return { pages, totalPages };
};

export const useSession = (user: User | null) => {
    const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
    const [pdfData, setPdfData] = useState<PDFDocumentData | null>(null);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [savedHighlights, setSavedHighlights] = useState<Array<{ page: number, text: string }>>([]);
    const [notes, setNotes] = useState<SessionNote[]>([]);
    const [sessionImages, setSessionImages] = useState<SessionImage[]>([]);
    const [summary, setSummary] = useState<string>("");
    const [sessionTitle, setSessionTitle] = useState<string>("");
    const [currentGroupId, setCurrentGroupId] = useState<string>('general');
    const [editorContent, setEditorContent] = useState<string>("");
    const [mindMap, setMindMap] = useState<MindMapNode[]>([]);
    const [sessionStatus, setSessionStatus] = useState<SessionStatus>('idle');
    const [sessionGoal, setSessionGoal] = useState<string>("");

    const [currentPage, setCurrentPage] = useState<number>(1);
    const [isScreenshotMode, setIsScreenshotMode] = useState(false);
    const [viewMode, setViewMode] = useState<'single' | 'brainstorm'>('single');
    const [isLoading, setIsLoading] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [progress, setProgress] = useState<number | null>(null);
    const [statusMessage, setStatusMessage] = useState<string | null>(null);
    const [isImporting, setIsImporting] = useState(false);
    const [isSummaryLoading, setIsSummaryLoading] = useState(false);
    const [isMindMapLoading, setIsMindMapLoading] = useState(false);
    const [allSessions, setAllSessions] = useState<Session[]>([]);
    const [sessionGroups, setSessionGroups] = useState<SessionGroup[]>([]);
    const [currentAbortController, setCurrentAbortController] = useState<AbortController | null>(null);
    const [brainstormFocusedId, setBrainstormFocusedId] = useState<string | null>(null);
    const [isEditingNote, setIsEditingNote] = useState(false);

    const clearInProgress = useCallback((nodes: MindMapNode[]): MindMapNode[] => {
        return nodes.map(node => ({
            ...node,
            isInProgress: false
        }));
    }, []);

    useEffect(() => {
        if (!user) {
            setSessionGroups([]);
        } else {
            groupService.getGroups(user.id).then(setSessionGroups);
        }
    }, [user]);

    useEffect(() => {
        if (!user || !currentSessionId) {
            setProgress(null);
            setStatusMessage(null);
            return;
        }

        const sessionRef = doc(db, 'users', user.id, 'sessions', currentSessionId);
        const unsubscribe = onSnapshot(sessionRef, (snapshot) => {
            if (snapshot.exists()) {
                const data = snapshot.data();
                setProgress(data.progress ?? null);
                setStatusMessage(data.statusMessage ?? null);
            }
        });

        return () => unsubscribe();
    }, [user, currentSessionId]);

    const handleCreateGroup = async (name: string, isPrivate: boolean, emoji?: string, description?: string, backgroundImage?: string): Promise<SessionGroup | null> => {
        if (!user) return null;
        try {
            const group = await groupService.createGroup(user.id, name, isPrivate, emoji, description, backgroundImage);
            setSessionGroups(prev => [...prev, group]);
            return group;
        } catch (e) {
            console.error("Failed to create group", e);
            return null;
        }
    };

    const handleUpdateGroup = async (groupId: string, data: Partial<SessionGroup>) => {
        if (!user) return;
        try {
            await groupService.updateGroup(user.id, groupId, data);
            setSessionGroups(prev => prev.map(g => g.id === groupId ? { ...g, ...data } : g));
        } catch (e) {
            console.error("Failed to update group", e);
        }
    };

    const handleDeleteGroup = async (groupId: string) => {
        if (!user) return;
        if (!window.confirm("Delete this group? Sessions will move to 'General'.")) return;

        // Optimistic update
        const previousGroups = [...sessionGroups];
        setSessionGroups(prev => prev.filter(g => g.id !== groupId));

        try {
            await groupService.deleteGroup(user.id, groupId);
        } catch (e) {
            // Rollback on failure
            console.error("Failed to delete group", e);
            setSessionGroups(previousGroups);
            alert("Failed to delete group.");
        }
    };

    const handleDeleteSession = async (sessionId: string) => {
        if (!user) return;

        // Optimistic update
        const previousSessions = [...allSessions];
        setAllSessions(prev => prev.filter(s => s.id !== sessionId));

        let previousSessionState: any = null;
        if (currentSessionId === sessionId) {
            previousSessionState = { pdfData, messages, savedHighlights, notes, sessionImages, summary, mindMap, sessionTitle, editorContent, currentSessionId, viewMode, currentGroupId };
            setPdfData(null);
            setMessages([]);
            setSavedHighlights([]);
            setNotes([]);
            setSessionImages([]);
            setSummary("");
            setMindMap([]);
            setSessionTitle("");
            setEditorContent("");
            setCurrentSessionId(null);
            setViewMode('single');
            setCurrentGroupId('general');
        }

        try {
            await sessionService.deleteSession(user.id, sessionId);
        } catch (e) {
            // Rollback on failure
            console.error("Failed to delete session", e);
            setAllSessions(previousSessions);
            if (previousSessionState) {
                setPdfData(previousSessionState.pdfData);
                setMessages(previousSessionState.messages);
                setSavedHighlights(previousSessionState.savedHighlights);
                setNotes(previousSessionState.notes);
                setSessionImages(previousSessionState.sessionImages);
                setSummary(previousSessionState.summary);
                setMindMap(previousSessionState.mindMap);
                setSessionTitle(previousSessionState.sessionTitle);
                setEditorContent(previousSessionState.editorContent);
                setCurrentSessionId(previousSessionState.currentSessionId);
                setViewMode(previousSessionState.viewMode);
                setCurrentGroupId(previousSessionState.currentGroupId);
            }
            throw e;
        }
    };

    const handleMoveSessionToGroup = async (session: Session, newGroupId: string) => {
        if (!user) return;
        const updatedSession = { ...session, groupId: newGroupId };
        try {
            await sessionService.saveSession(updatedSession);
            if (currentSessionId === session.id) {
                setCurrentGroupId(newGroupId);
            }
        } catch (e) {
            console.error("Failed to move session", e);
        }
    };

    const handleCreateLearningPlan = useCallback(async (goalOverride?: string) => {
        let targetData = pdfData;
        if (!targetData) return;
        
        const goal = goalOverride || sessionGoal || "Provide a comprehensive overview of the material";
        if (goalOverride) setSessionGoal(goalOverride);

        setIsMindMapLoading(true);
        setMindMap([]);
        try {
            let pages = targetData.pages;
            
            // Handle note source type by paginating content
            if (targetData.sourceType === 'note') {
                const { pages: notePages } = paginateEditorContent(editorContent);
                pages = notePages;
                targetData = { ...targetData, pages, totalPages: pages.length };
            }

            // Lazy-load pages from Storage if they were stripped (restored session)
            if ((!pages || pages.length === 0) && targetData.extractedTextStoragePath && user && currentSessionId) {
                pages = await storageService.getExtractedPages(user.id, currentSessionId, targetData.extractedTextStoragePath);
                setPdfData(prev => prev ? { ...prev, pages } : prev);
                targetData = { ...targetData, pages };
            }

            if (!pages || pages.length === 0) {
                throw new Error("No page content available for plan generation");
            }

            const metadata = {
                title: targetData.metadata?.title || targetData.fileName,
                author: targetData.metadata?.author,
                subject: targetData.metadata?.subject,
                keywords: targetData.metadata?.keywords,
                totalPages: targetData.totalPages,
                outline: targetData.outline || [],
                chunkMap: targetData.metadata?.chunkMap || [],
                sourceType: targetData.sourceType,
                goal: goal,
            };
            
            const chunks = chunkPagesByCharacters(pages);
            const plan: MindMapNode[] = await callAI('buildPlan', { 
                metadata, 
                chunks, 
                sourceType: targetData.sourceType, 
                goal: goal,
                userId: user.id,
                sessionId: currentSessionId
            });

            // Set first node in-progress
            setMindMap(plan.map((node, i) => ({
                ...node,
                isInProgress: i === 0,
                isGenerated: false
            })));
        } catch (e) {
            console.error("Create learning plan failed", e);
        } finally {
            setIsMindMapLoading(false);
        }
    }, [pdfData, user, currentSessionId, sessionGoal, editorContent]);

    const expandCurrentNode = useCallback(async () => {
        if (!pdfData || !mindMap || mindMap.length === 0) return;
        
        // Helper to find node recursively
        const findInProgressNode = (nodes: MindMapNode[]): MindMapNode | null => {
            for (const node of nodes) {
                if (node.isInProgress) return node;
                if (node.children) {
                    const found = findInProgressNode(node.children);
                    if (found) return found;
                }
            }
            return null;
        };

        const currentNode = findInProgressNode(mindMap);
        if (!currentNode) {
            console.warn("No in-progress section found");
            return;
        }

        // PREVIEW: Guard against expanding small sections (1 page or less)
        const isSmallSection = (currentNode.pageEnd || currentNode.pageNumber) <= currentNode.pageNumber;
        if (isSmallSection) {
            console.warn("Small section can not be subdivided");
            return;
        }
        
        // Skip if already expanded (has children)
        if (currentNode.children && currentNode.children.length > 0) {
            console.warn("Section already expanded");
            return;
        }

        setIsMindMapLoading(true);
        try {
            let pages = pdfData.pages;
            
            // Handle note source type
            if (pdfData.sourceType === 'note') {
                const { pages: notePages } = paginateEditorContent(editorContent);
                pages = notePages;
            }

            // Lazy-load pages from Storage if needed
            if ((!pages || pages.length === 0) && pdfData.extractedTextStoragePath && user && currentSessionId) {
                pages = await storageService.getExtractedPages(user.id, currentSessionId, pdfData.extractedTextStoragePath);
            }

            if (!pages || pages.length === 0) {
                throw new Error("No page content available for section expansion");
            }

            // Filter pages to only those within the section's page range
            const sectionPages = pages.filter(p => 
                p.pageNumber >= currentNode.pageNumber && p.pageNumber <= (currentNode.pageEnd || currentNode.pageNumber)
            );

            if (sectionPages.length === 0) {
                throw new Error("No pages found within section range");
            }

            const metadata = {
                title: pdfData.metadata?.title || pdfData.fileName,
                totalPages: pdfData.totalPages,
                sourceType: pdfData.sourceType,
                goal: sessionGoal,
                chunkMap: pdfData.metadata?.chunkMap || [],
            };

            const chunks = chunkPagesByCharacters(sectionPages);
            const children: MindMapNode[] = await callAI('expandPlanSection', {
                parentSection: currentNode,
                chunks,
                metadata,
                sourceType: pdfData.sourceType,
                goal: sessionGoal,
            });

            // Update mindMap with the new sub-nodes
            const updateMindMapWithChildren = (nodes: MindMapNode[]): MindMapNode[] => {
                return nodes.map(node => {
                    if (node.id === currentNode.id) {
                        return {
                            ...node,
                            isGenerated: true,
                            isInProgress: false,
                            children: children.map((c, i) => ({
                                ...c,
                                isInProgress: i === 0,
                                isGenerated: false,
                                pageNumber: c.pageNumber || node.pageNumber // ensure fallback to parent range
                            }))
                        };
                    }
                    if (node.children) {
                        const updatedChildren = updateMindMapWithChildren(node.children);
                        return {
                            ...node,
                            children: updatedChildren
                        };
                    }
                    return node;
                });
            };

            setMindMap(prev => {
                const clearedMap = clearInProgress(prev);
                return updateMindMapWithChildren(clearedMap);
            });

        } catch (e) {
            console.error("Expand section failed", e);
        } finally {
            setIsMindMapLoading(false);
        }
    }, [pdfData, mindMap, user, currentSessionId, sessionGoal, editorContent]);

    const handleInitializeSession = useCallback(async (data: PDFDocumentData, targetGroupId = 'general') => {
        setViewMode('single');
        setMessages([]);
        setPdfData(null);
        setSavedHighlights([]);
        setNotes([]);
        setSessionImages([]);
        setSummary("");
        setMindMap([]);
        setSessionTitle(data.fileName);
        setEditorContent("");
        setCurrentGroupId(targetGroupId);
        setSessionStatus('idle');
        setSessionGoal("");

        const newSessionId = Math.floor(10000000 + Math.random() * 90000000).toString();
        setCurrentSessionId(newSessionId);

        try {
            if (data.sourceType !== 'note') {
                generateSessionTitle(data.pages).then(generatedTitle => {
                    if (generatedTitle) setSessionTitle(generatedTitle);
                });
            }

            let updatedData = data;
            if (user && data.sourceType === 'pdf' && data.fileData) {
                try {
                    const [pdfUrl, textUrl] = await Promise.all([
                        storageService.uploadSessionPDF(user.id, newSessionId, data.fileData),
                        storageService.uploadExtractedPages(user.id, newSessionId, data.pages),
                    ]);
                    updatedData = { ...updatedData, storagePath: pdfUrl, extractedTextStoragePath: textUrl };
                } catch (uploadError) {
                    console.error("Background upload failed:", uploadError);
                }
            }

            if (user && updatedData.thumbnailData) {
                try {
                    const thumbUrl = await storageService.uploadSessionThumbnail(user.id, newSessionId, updatedData.thumbnailData);
                    updatedData = { ...updatedData, thumbnailUrl: thumbUrl };
                } catch (thumbError) {
                    console.error("Thumbnail upload failed:", thumbError);
                }
                // Free up memory
                delete updatedData.thumbnailData;
            }

            setPdfData(updatedData);
            setCurrentPage(1);
        } catch (error) {
            setMessages([{ id: 'error', role: MessageRole.MODEL, text: "Error initializing session." }]);
        }
    }, [user, handleCreateLearningPlan]);

    const handleRestoreSession = useCallback(async (session: Session) => {
        try {
            setIsImporting(true);
            setViewMode('single');
            setMessages([]);
            setPdfData(null);
            setBrainstormFocusedId(null);

            const fullSession = await sessionService.getSessionById(session.id);

            if (fullSession) {
                if (fullSession.pdfData.sourceType === 'brainstorm') {
                    setViewMode('brainstorm');
                    if (user) {
                        const userSessions = await sessionService.getSessions(user.id);
                        const targetGroupId = fullSession.groupId || 'general';

                        let filteredSessions: Session[] = [];
                        if (targetGroupId === 'general') {
                            const privateGroupIds = new Set(sessionGroups.filter(g => g.isPrivate).map(g => g.id));
                            filteredSessions = userSessions.filter(s => {
                                if (s.id === fullSession.id) return false;
                                const gid = s.groupId || 'general';
                                if (gid === 'general') return true;
                                return !privateGroupIds.has(gid);
                            });
                        } else {
                            filteredSessions = userSessions.filter(s => s.groupId === targetGroupId && s.id !== fullSession.id);
                        }

                        setAllSessions(filteredSessions);
                    }
                }

                setPdfData(fullSession.pdfData);
                setMessages(fullSession.messages);
                setSavedHighlights(fullSession.highlights);
                setNotes(fullSession.notes || []);
                setSessionImages(fullSession.images || []);
                setSummary(fullSession.summary);
                setSessionTitle(fullSession.title);
                setEditorContent(fullSession.editorContent || "");
                setMindMap(fullSession.mindMap || []);
                setCurrentGroupId(fullSession.groupId || 'general');
                setCurrentSessionId(fullSession.id);
                setCurrentPage(1);
                setSessionStatus('ready');
                setSessionGoal(fullSession.sessionGoal || fullSession.pdfData?.sessionGoal || "");

                // Lazy-load extracted page text from Storage for PDF sessions
                // (pages are no longer stored in Firestore — they live in extracted_text.json)
                if (
                    fullSession.pdfData.sourceType === 'pdf' &&
                    fullSession.pdfData.extractedTextStoragePath &&
                    (!fullSession.pdfData.pages || fullSession.pdfData.pages.length === 0)
                ) {
                    storageService.getExtractedPages(
                        fullSession.userId,
                        fullSession.id,
                        fullSession.pdfData.extractedTextStoragePath
                    ).then(pages => {
                        setPdfData(prev => prev ? { ...prev, pages } : prev);
                    }).catch(err => console.error("Failed to lazy-load extracted pages:", err));
                }
            }
        } catch (error) {
            console.error("Failed to restore session", error);
        } finally {
            setIsImporting(false);
        }
    }, [user]);

    const handleSelectDocument = useCallback((documentId: string) => {
        setPdfData(prev => prev ? ({
            ...prev,
            activeDocumentId: documentId
        }) : null);
        setCurrentPage(1);
    }, []);

    const handleStartNewChat = useCallback(async () => {
        if (!pdfData || !currentSessionId) return;

        // Note: We intentionally skip setIsLoading(true) here to prevent a loading state 
        // in the UI during what should be an instantaneous session fork.

        try {
            // FIRE-AND-FORGET: Save the old session to history in the background
            if (user) {
                const oldSession: Session = {
                    id: currentSessionId,
                    userId: user.id,
                    groupId: currentGroupId,
                    title: sessionTitle || pdfData.fileName,
                    updatedAt: Date.now(),
                    pdfData: pdfData,
                    messages: messages,
                    highlights: savedHighlights,
                    notes: notes,
                    images: sessionImages,
                    summary: summary,
                    editorContent: editorContent,
                    mindMap: mindMap,
                    thumbnailUrl: pdfData.thumbnailUrl
                };
                sessionService.saveSession(oldSession).catch(err => 
                    console.error("Background session save failed:", err)
                );
            }

            // INSTANT UI RESET: Clear messages and generate new ID immediately
            const newSessionId = Math.floor(10000000 + Math.random() * 90000000).toString();
            let newStoragePath = pdfData.storagePath;

            // Handle PDF forking background task
            if (user && pdfData.sourceType === 'pdf' && pdfData.fileData) {
                // Background upload if necessary, but don't block UI
                storageService.uploadSessionPDF(user.id, newSessionId, pdfData.fileData)
                    .then(path => {
                        setPdfData(prev => prev ? ({ ...prev, storagePath: path }) : null);
                    })
                    .catch(e => console.warn("Background PDF fork failed:", e));
            }

            setCurrentSessionId(newSessionId);
            setMessages([]);
            setPdfData(prev => prev ? ({ ...prev, storagePath: newStoragePath }) : null);
            setSessionStatus('idle');

            if (mindMap.length > 0) {
                setMindMap(prev => prev.map((n, i) => ({
                    ...n,
                    isGenerated: false,
                    isInProgress: false
                })));
            }

        } catch (error) {
            console.error("Error starting new chat:", error);
        }
    }, [pdfData, currentSessionId, user, sessionTitle, messages, savedHighlights, notes, summary, editorContent, mindMap, currentGroupId]);

    const handleSendMessage = useCallback(async (text: string, mindMapOverride?: MindMapNode[], simplifyMode: boolean = false) => {
        const abortController = new AbortController();
        setCurrentAbortController(abortController);
        const newUserMsg: ChatMessage = { id: Date.now().toString(), role: MessageRole.USER, text: text };
        setMessages(prev => [...prev, newUserMsg]);
        setIsLoading(true);
        setSessionStatus('ready');
        const activeMindMap = mindMapOverride ?? mindMap;

        if (messages.length === 0) {
            setSessionGoal(text);
        }

        if (viewMode === 'brainstorm' && messages.length === 1) {
            const cleanText = text.trim();
            const displayTitle = cleanText.length > 50 ? cleanText.substring(0, 50) + '...' : cleanText;
            setSessionTitle(`Brainstorm: ${displayTitle}`);
        }

        const responseId = (Date.now() + 1).toString();
        setMessages(prev => [...prev, { id: responseId, role: MessageRole.MODEL, text: "" }]);

        try {
            if (viewMode === 'brainstorm') {
                const relevantIds = await identifyRelevantSessions(text, allSessions);

                // Privacy enforcement: strip notes from sessions belonging to private groups
                const privateGroupIds = new Set(sessionGroups.filter(g => g.isPrivate).map(g => g.id));
                const privacyFilteredSessions = allSessions.map(session => {
                    if (session.groupId && privateGroupIds.has(session.groupId)) {
                        return { ...session, notes: [] }; // Strip notes for private groups
                    }
                    return session;
                });

                await generateBrainstormResponse(
                    [...messages, newUserMsg],
                    privacyFilteredSessions,
                    relevantIds,
                    (streamedText) => {
                        setMessages(prev => prev.map(msg => msg.id === responseId ? { ...msg, text: streamedText } : msg));
                    }
                );
            } else if (pdfData) {
                let pagesToAnalyze = pdfData.pages;
                if (pdfData.sourceType === 'note') {
                    const { pages } = paginateEditorContent(editorContent);
                    pagesToAnalyze = pages;
                }

                await generateResponse(
                    [...messages, newUserMsg],
                    pagesToAnalyze,
                    activeMindMap,
                    (streamedText) => {
                        setMessages(prev => prev.map(msg => msg.id === responseId ? { ...msg, text: streamedText } : msg));
                    },
                    (updatedMap) => {
                        setMindMap(updatedMap);
                    },
                    pdfData.sourceType,
                    sessionGoal || (messages.length === 0 ? text : ""),
                    simplifyMode,
                    abortController.signal
                );
            }
        } catch (error) {
            console.error(error);
            setMessages(prev => prev.map(msg => msg.id === responseId ? { ...msg, text: "I encountered an error. Please try again." } : msg));
        } finally {
            setIsLoading(false);
            setCurrentAbortController(null);
        }
    }, [messages, viewMode, allSessions, pdfData, editorContent, mindMap, sessionGoal]);

    const handleCancelSendMessage = useCallback(() => {
        if (currentAbortController) {
            currentAbortController.abort();
            setCurrentAbortController(null);
            setIsLoading(false);
        }
    }, [currentAbortController]);



    const handleSelectMindMapNode = useCallback((node: MindMapNode) => {
        const updateNode = (n: MindMapNode): MindMapNode => {
            const isTarget = n.id === node.id;
            
            const updatedNode: MindMapNode & { selected?: boolean } = {
                ...n,
                selected: isTarget,
                isInProgress: isTarget,
            };

            if (n.children && n.children.length > 0) {
                updatedNode.children = n.children.map(updateNode);
            }

            return updatedNode;
        };

        setMindMap(prev => {
            const clearedMap = clearInProgress(prev);
            return clearedMap.map(updateNode);
        });
        if (node.pageNumber) {
            setCurrentPage(node.pageNumber);
        }
    }, [setCurrentPage, clearInProgress]);

    const updateMindMapNode = useCallback((nodeId: string, updates: Partial<MindMapNode>, currentMap?: MindMapNode[]) => {
        const mapToUse = currentMap || mindMap;
        const updateNode = (nodes: MindMapNode[]): MindMapNode[] => {
            return nodes.map(n => {
                if (n.id === nodeId) {
                    return { ...n, ...updates };
                }
                if (n.children && n.children.length > 0) {
                    return { ...n, children: updateNode(n.children) };
                }
                return n;
            });
        };

        const updated = updateNode(mapToUse);
        if (!currentMap) {
            setMindMap(updated);
        }
        return updated;
    }, [mindMap]);

    const explainCurrentNode = useCallback((node: MindMapNode, updatedMap?: MindMapNode[]) => {
        const baseMap = updatedMap || mindMap;
        const processNode = (nodes: MindMapNode[]): MindMapNode[] => {
            return nodes.map(n => {
                const isTarget = n.id === node.id;
                const updated: MindMapNode & { selected?: boolean } = {
                    ...n,
                    isGenerated: isTarget ? true : n.isGenerated,
                    isInProgress: isTarget ? true : n.isInProgress,
                    selected: isTarget
                };
                if (n.children) {
                    updated.children = processNode(n.children);
                }
                return updated;
            });
        };

        const finalMap = processNode(baseMap);
        setMindMap(finalMap);

        if (node.pageNumber) setCurrentPage(node.pageNumber);
        handleSendMessage(
            `Explain this section in detail: "${node.title}". Focus on pages ${node.pageNumber}${node.pageEnd ? `-${node.pageEnd}` : ''}.`,
            finalMap
        );
    }, [handleSendMessage, mindMap, setCurrentPage]);

    const goToNextNode = useCallback((updatedMap?: MindMapNode[]) => {
        const baseMap = updatedMap || mindMap;
        if (!baseMap || baseMap.length === 0) return;

        // Helper to find node and its parent recursively
        const findNodeInTree = (nodes: MindMapNode[], targetId: string, parent: MindMapNode | null = null): { node: MindMapNode, parent: MindMapNode | null } | null => {
            for (const node of nodes) {
                if (node.id === targetId) return { node, parent };
                if (node.children) {
                    const result = findNodeInTree(node.children, targetId, node);
                    if (result) return result;
                }
            }
            return null;
        };

        // Helper to find the current in-progress node anywhere in the tree
        const findInProgressNode = (nodes: MindMapNode[]): MindMapNode | null => {
            for (const node of nodes) {
                if (node.isInProgress) return node;
                if (node.children) {
                    const found = findInProgressNode(node.children);
                    if (found) return found;
                }
            }
            return null;
        };

        const currentNode = findInProgressNode(baseMap);

        let nextNode: MindMapNode | null = null;

        if (!currentNode) {
            // No in-progress node, start with first node
            nextNode = baseMap[0];
        } else {
            const treeInfo = findNodeInTree(baseMap, currentNode.id);
            if (treeInfo) {
                const { parent: parentNode } = treeInfo;

                // Priority:
                // 1. First child of current node
                if (currentNode.children && currentNode.children.length > 0) {
                    nextNode = currentNode.children[0];
                } else {
                    // 2. Next sibling of current node
                    const siblings = parentNode ? parentNode.children! : baseMap;
                    const currentIndex = siblings.findIndex(n => n.id === currentNode.id);
                    if (currentIndex < siblings.length - 1) {
                        nextNode = siblings[currentIndex + 1];
                    } else if (parentNode) {
                        // 3. Keep going up to find next sibling of some ancestor
                        let currentParent = parentNode;
                        while (currentParent) {
                            const ancestorInfo = findNodeInTree(baseMap, currentParent.id);
                            const ancestorsSiblings = ancestorInfo?.parent ? ancestorInfo.parent.children! : baseMap;
                            const parentIndex = ancestorsSiblings.findIndex(n => n.id === currentParent.id);
                            
                            if (parentIndex < ancestorsSiblings.length - 1) {
                                nextNode = ancestorsSiblings[parentIndex + 1];
                                break;
                            }
                            
                            if (!ancestorInfo?.parent) break;
                            currentParent = ancestorInfo.parent;
                        }
                    }
                }
            }
        }

        if (nextNode) {
            const processNode = (nodes: MindMapNode[]): MindMapNode[] => {
                return nodes.map(n => {
                    const isTarget = n.id === nextNode!.id;
                    const isCurrent = currentNode && n.id === currentNode.id;
                    const updated: MindMapNode & { selected?: boolean } = {
                        ...n,
                        isInProgress: isTarget,
                        isGenerated: isCurrent ? true : n.isGenerated,
                        selected: isTarget
                    };
                    if (n.children) {
                        updated.children = processNode(n.children);
                    }
                    return updated;
                });
            };
            setMindMap(prev => {
                const clearedMap = clearInProgress(prev);
                return processNode(clearedMap);
            });
            if (nextNode.pageNumber) setCurrentPage(nextNode.pageNumber);
        }
    }, [mindMap, setCurrentPage, clearInProgress]);

    const handleToggleMindMapNodeStatus = useCallback((node: MindMapNode) => {
        const toggleNode = (nodes: MindMapNode[]): MindMapNode[] => {
            return nodes.map(n => {
                if (n.id === node.id) {
                    return { ...n, isGenerated: !n.isGenerated };
                }
                if (n.children && n.children.length > 0) {
                    return {
                        ...n,
                        children: toggleNode(n.children)
                    };
                }
                return n;
            });
        };
        setMindMap(prev => toggleNode(prev));
    }, []);

    const lastSavedState = useRef<string | null>(null);

    useEffect(() => {
        if (!user || !currentSessionId || !pdfData) return;

        const saveTimeout = setTimeout(() => {
            // Skip auto-save if AI is processing a mind map to prevent write exhaustion
            if (isMindMapLoading || isSaving) return;

            const sessionToSave: Session = {
                id: currentSessionId,
                userId: user.id,
                groupId: currentGroupId,
                title: sessionTitle || (viewMode === 'brainstorm' ? "Brainstorming Session" : pdfData.fileName),
                updatedAt: Date.now(),
                pdfData: pdfData,
                messages: messages,
                highlights: savedHighlights,
                notes: notes,
                images: sessionImages,
                summary: summary,
                editorContent: editorContent,
                mindMap: mindMap,
                sessionGoal: sessionGoal,
                thumbnailUrl: pdfData.thumbnailUrl
            };

            const comparableState = JSON.stringify({ ...sessionToSave, updatedAt: 0 });
            if (lastSavedState.current !== comparableState) {
                setIsSaving(true);
                sessionService.saveSession(sessionToSave)
                    .then(() => {
                        lastSavedState.current = comparableState;
                        setIsSaving(false);
                    })
                    .catch(err => {
                        console.error("Auto-save failed:", err);
                        setIsSaving(false);
                    });
            }
        }, 2000);

        return () => clearTimeout(saveTimeout);
    }, [messages, savedHighlights, notes, summary, user, currentSessionId, pdfData, sessionTitle, editorContent, viewMode, mindMap, currentGroupId, sessionGoal, isSaving]);

    const handleRecreateSummary = async () => {
        if (!pdfData || isSummaryLoading) return;
        
        // Clear current summary to show activity
        setSummary("");
        setIsSummaryLoading(true);
        let resultText = "";
        
        try {
            const group = sessionGroups.find(g => g.id === currentGroupId);
            await generateSummary(
                pdfData, 
                savedHighlights, 
                notes, 
                editorContent || "", 
                (text) => {
                    resultText = text;
                    // Replace [IMG_N] placeholders with real markdown image syntax in real-time
                    const processed = (sessionImages || []).reduce((t, img, i) => {
                        return t.replaceAll(`[IMG_${i + 1}]`, img.imageUrl);
                    }, text);
                    setSummary(processed);
                }, 
                undefined, 
                group?.description
            );

            // If summary is still empty after generation, set a fallback message to prevent loops
            if (!resultText || resultText.trim() === "") {
                setSummary("The content was insufficient for summary generation. Please add more highlights or notes.");
            }
        } catch (e) {
            console.error("Summary update failed:", e);
            setSummary("Could not generate summary at this time. Please try again later.");
        } finally {
            setIsSummaryLoading(false);
        }
    };

    useEffect(() => {
        if (pdfData?.sourceType === 'note' && editorContent) {
            const plainText = editorContent.replace(/<[^>]+>/g, ' ').trim();
            if (plainText.length > 0) {
                const firstLine = plainText.split('\n')[0];
                const candidateTitle = firstLine.length > 40 ? firstLine.substring(0, 40) + '...' : firstLine;
                if (sessionTitle === 'Untitled Note' || sessionTitle === '') {
                    setSessionTitle(candidateTitle);
                }
            }
        }
    }, [editorContent, pdfData, sessionTitle]);

    const importFile = async (input: File | FileList, targetGroupId: string = 'general') => {
        setIsImporting(true);
        try {
            const files = input instanceof FileList ? Array.from(input) : [input];
            if (files.length === 0) return;

            // Process the first file as the primary document (for backward compatibility / active view)
            const mainFile = files[0];

            // Reject PDFs larger than 100 MB
            const MAX_PDF_SIZE = 100 * 1024 * 1024;
            if (mainFile.size > MAX_PDF_SIZE) {
                alert(`"${mainFile.name}" is too large (${(mainFile.size / (1024 * 1024)).toFixed(1)} MB). The maximum supported PDF size is 100 MB.`);
                return;
            }

            const data = await extractTextFromPDF(mainFile);

            // If there are multiple files, process the rest and add them to the documents array
            if (files.length > 1) {
                const otherFiles = files.slice(1);
                const otherAssets = await Promise.all(otherFiles.map(f => createDocumentAssetFromPDF(f)));

                data.documents.push(...otherAssets);

                // Combine pages for a continuous view if desired, or just update metadata
                // Here we append pages to data.pages so the viewer can see everything
                let currentCount = data.totalPages;

                otherAssets.forEach(asset => {
                    const assetPages = asset.pages || [];
                    const adjustedPages = assetPages.map(p => ({
                        ...p,
                        pageNumber: p.pageNumber + currentCount
                    }));
                    data.pages.push(...adjustedPages);
                    currentCount += (asset.pageCount || 0);
                });

                data.totalPages = currentCount;
            }

            data.sourceType = 'pdf';
            await handleInitializeSession(data, targetGroupId);
        } catch (e) {
            console.error("PDF Import Error:", e);
            alert("Failed to parse PDF.");
        } finally {
            setIsImporting(false);
        }
    };

    const importUrl = async (input: string, mode: 'web' | 'youtube', targetGroupId: string = 'general') => {
        setIsImporting(true);
        try {
            let data: PDFDocumentData;
            if (mode === 'youtube') {
                data = await scrapeYoutubeVideo(input);
            } else {
                data = await scrapeUrl(input);
            }

            await handleInitializeSession(data, targetGroupId);
        } catch (error) {
            alert(`Failed to process: ${error instanceof Error ? error.message : "Unknown error"}`);
        } finally {
            setIsImporting(false);
        }
    };

    const createNote = (targetGroupId: string = 'general') => {
        const data: PDFDocumentData = {
            sourceType: 'note',
            fileName: 'Untitled Note',
            totalPages: 1,
            pages: [{ pageNumber: 1, text: '' }],
            fileData: null,
            documents: []
        };
        handleInitializeSession(data, targetGroupId);
        setIsEditingNote(true);
    };

    const enterBrainstormMode = async (targetGroupId: string | 'all_shared' = 'all_shared') => {
        if (!user) throw new Error("Login required");
        setIsImporting(true);
        try {
            // Always fetch the freshest groups from DB to ensure privacy settings are up to date
            const freshGroups = await groupService.getGroups(user.id);
            const allUserSessions = await sessionService.getSessions(user.id);
            let filteredSessions: Session[] = [];

            if (targetGroupId === 'all_shared') {
                const privateGroupIds = new Set(freshGroups.filter(g => g.isPrivate).map(g => g.id));
                filteredSessions = allUserSessions.filter(s => {
                    const gid = s.groupId || 'general';
                    // Only include sessions from 'general' and non-private groups
                    if (gid === 'general') return true;
                    return !privateGroupIds.has(gid);
                });
            } else {
                // For a specific group, only load sessions that EXACTLY match that group
                filteredSessions = allUserSessions.filter(s => s.groupId === targetGroupId);
            }

            if (filteredSessions.length === 0 && targetGroupId === 'all_shared') {
                alert("No sessions found in this scope.");
                setIsImporting(false);
                return;
            }

            setAllSessions(filteredSessions);

            const newSessionId = Math.floor(10000000 + Math.random() * 90000000).toString();

            const virtualPages = filteredSessions
                .filter(s => s.id !== newSessionId) // Avoid self-reference loop
                .map((s, i) => ({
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
            setSavedHighlights([]);
            setNotes([]);
            // setSummary(""); // Don't clear summary if we want to preserve it, but usually brainstorm sessions generate their own.
            // However, the user wants to avoid self-reference in the knowledge board summary.
            setSummary(""); 
            setMindMap([]);

            setCurrentSessionId(newSessionId);
            setSessionTitle("Brainstorming " + new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' }));

            // Fix: Dynamically assign the group so brainstorm sessions for private groups stay in that private group,
            // preventing them from becoming 'general' and shared.
            setCurrentGroupId(targetGroupId === 'all_shared' ? 'general' : targetGroupId);

            setMessages([{
                id: 'brainstorm-welcome',
                role: MessageRole.MODEL,
                text: `Welcome to the Brainstorm Board (${filteredSessions.length} sources loaded). I have loaded your sessions. Ask me to connect ideas, and I will find the relevant research for you.`
            }]);

            setViewMode('brainstorm');
            setBrainstormFocusedId(null);
        } catch (error) {
            console.error(error);
            alert("Failed to load sessions.");
        } finally {
            setIsImporting(false);
        }
    };

    const downloadPDF = async () => {
        if (!pdfData?.fileData) return;

        if (savedHighlights.length > 0) {
            await downloadHighlightedPDF(pdfData.fileData, savedHighlights);
        } else {
            await downloadOriginalPDF(pdfData.fileData, pdfData.fileName);
        }
    };

    const handleAddSessionImage = useCallback(async (base64Data: string, description: string, pageNumber?: number) => {
        if (!user || !currentSessionId) return;
        try {
            const imageId = `${Date.now()}-${Math.floor(Math.random() * 1000)}`;
            const imageUrl = await storageService.uploadSessionImage(user.id, currentSessionId, base64Data, imageId);

            const newImage: SessionImage = {
                id: imageId,
                imageUrl,
                description,
                pageNumber,
                timestamp: Date.now()
            };

            setSessionImages(prev => [newImage, ...prev]);
        } catch (error) {
            console.error("Error adding session image:", error);
        }
    }, [user, currentSessionId]);

    return {
        state: {
            pdfData,
            messages,
            savedHighlights,
            notes,
            sessionImages,
            summary,
            sessionTitle,
            editorContent,
            mindMap,
            currentPage,
            isScreenshotMode,
            viewMode,
            isLoading,
            isImporting,
            isSummaryLoading,
            isMindMapLoading,
            progress,
            statusMessage,
            allSessions,
            brainstormFocusedId,
            isEditingNote,
            sessionGroups,
            currentGroupId,
            sessionStatus,
            sessionGoal
        },
        actions: {
            setPdfData,
            setMessages,
            setSavedHighlights,
            setNotes,
            setSessionImages,
            setSummary,
            setSessionTitle,
            setEditorContent,
            setMindMap,
            setCurrentPage,
            setIsScreenshotMode,
            setViewMode,
            setBrainstormFocusedId,
            setEditingNote: setIsEditingNote,
            initializeSession: handleInitializeSession,
            restoreSession: handleRestoreSession,
            handleAddSessionImage,
            startNewChat: handleStartNewChat,
            sendMessage: handleSendMessage,
            cancelSendMessage: handleCancelSendMessage,
            handleSelectMindMapNode,
            explainCurrentNode,
            goToNextNode,
            handleToggleMindMapNodeStatus,
            updateMindMapNode,
            importFile,
            importUrl,
            handleSelectDocument,
            createNote,
            enterBrainstormMode,
            downloadPDF,
            createLearningPlan: handleCreateLearningPlan,
            expandCurrentNode,
            recreateSummary: handleRecreateSummary,
            clearSession: () => {
                setPdfData(null);
                setMessages([]);
                setSavedHighlights([]);
                setNotes([]);
                setSummary("");
                setMindMap([]);
                setSessionTitle("");
                setEditorContent("");
                setCurrentSessionId(null);
                setViewMode('single');
                setCurrentGroupId('general');
                setSessionStatus('idle');
            },
            handleCreateGroup,
            handleUpdateGroup,
            handleDeleteGroup,
            handleDeleteSession,
            handleMoveSessionToGroup
        }
    };
};
