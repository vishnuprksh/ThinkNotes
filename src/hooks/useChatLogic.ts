
import React, { useState, useCallback } from 'react';
import { ChatMessage, MessageRole, MindMapNode, Session, PDFDocumentData, SessionStatus, PDFPageData } from '../types';
import { generateResponse, generateBrainstormResponse, expandMindMapNode, identifyRelevantSessions, refineGoalAndFilterFiles } from '../services/geminiService';
import { generateMindMap } from '../services/aiService';
import { sessionService } from '../services/session';
import { storageService } from '../services/storage';

interface UseChatLogicProps {
    user: any;
    pdfData: PDFDocumentData | null;
    messages: ChatMessage[];
    setMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
    mindMap: MindMapNode[];
    setMindMap: React.Dispatch<React.SetStateAction<MindMapNode[]>>;
    currentSessionId: string | null;
    setCurrentSessionId: React.Dispatch<React.SetStateAction<string | null>>;
    setPdfData: React.Dispatch<React.SetStateAction<PDFDocumentData | null>>;
    setSessionStatus: React.Dispatch<React.SetStateAction<SessionStatus>>;
    setCurrentPage: React.Dispatch<React.SetStateAction<number>>;
    viewMode: 'single' | 'brainstorm';
    allSessions: Session[];
    editorContent: string;
    sessionTitle: string;
    savedHighlights: any[];
    notes: any[];
    summary: string;
    currentGroupId: string;
}

export const useChatLogic = ({
    user, pdfData, messages, setMessages, mindMap, setMindMap, 
    currentSessionId, setCurrentSessionId, setPdfData, setSessionStatus, setCurrentPage,
    viewMode, allSessions, editorContent, sessionTitle, savedHighlights, notes, summary, currentGroupId
}: UseChatLogicProps) => {
    const [isLoading, setIsLoading] = useState(false);
    const [isMindMapLoading, setIsMindMapLoading] = useState(false);
    const [loadingStage, setLoadingStage] = useState<string>("");

    const handleSendMessage = useCallback(async (text: string) => {
        const newUserMsg: ChatMessage = { id: Date.now().toString(), role: MessageRole.USER, text: text };
        setMessages(prev => [...prev, newUserMsg]);
        setIsLoading(true);
        setSessionStatus('ready');

        const responseId = (Date.now() + 1).toString();
        setMessages(prev => [...prev, { id: responseId, role: MessageRole.MODEL, text: "" }]);

        try {
            if (viewMode === 'brainstorm') {
                const relevantIds = await identifyRelevantSessions(text, allSessions);
                await generateBrainstormResponse(
                    [...messages, newUserMsg],
                    allSessions,
                    relevantIds,
                    (streamedText) => {
                         setMessages(prev => prev.map(msg => msg.id === responseId ? { ...msg, text: streamedText } : msg));
                    }
                );
            } else if (pdfData) {
                let pagesToAnalyze = pdfData.pages;
                // If there are documents, filter by activeDocumentId if set
                if (pdfData.documents && pdfData.documents.length > 0 && pdfData.activeDocumentId) {
                     const doc = pdfData.documents.find(d => d.id === pdfData.activeDocumentId);
                     if (doc && doc.pages) pagesToAnalyze = doc.pages;
                }
                
                if (pdfData.sourceType === 'note') {
                        const tempDiv = document.createElement("div");
                        tempDiv.innerHTML = editorContent || "No content yet.";
                        const textContent = tempDiv.textContent || tempDiv.innerText || "";
                        pagesToAnalyze = [{ pageNumber: 1, text: textContent }];
                }

                await generateResponse(
                    [...messages, newUserMsg],
                    pagesToAnalyze,
                    mindMap,
                    (streamedText) => {
                        setMessages(prev => prev.map(msg => msg.id === responseId ? { ...msg, text: streamedText } : msg));
                    },
                    (updatedMap) => {
                        setMindMap(updatedMap);
                    },
                    pdfData.sourceType
                );
            }
        } catch (error) {
            console.error(error);
            setMessages(prev => prev.map(msg => msg.id === responseId ? { ...msg, text: "I encountered an error. Please try again." } : msg));
        } finally {
            setIsLoading(false);
        }
      }, [messages, viewMode, allSessions, pdfData, editorContent, mindMap, setMessages, setMindMap, setSessionStatus]);

    const handleStartAssistant = useCallback(async (userGoal: string) => {
        if (!pdfData) return;
        if (!userGoal.trim()) return;

        setSessionStatus('ready');
        setIsLoading(true);
        setIsMindMapLoading(true);

        try {
            // --- PIPELINE STEP 1: REFINE GOAL & FILTER SOURCES ---
            setLoadingStage("Refining Goal & Indexing Sources...");
            
            let filesList = "";
            if (pdfData.sourceType === 'repo' && pdfData.files) {
                filesList = pdfData.files.map(f => `PATH: ${f.path}`).join('\n');
            } else if (pdfData.documents && pdfData.documents.length > 1) {
                filesList = pdfData.documents.map(d => `ID: ${d.id}, NAME: ${d.name}`).join('\n');
            } else {
                filesList = `DOC: ${pdfData.fileName}`;
            }

            const { improvedGoal, relevantIds } = await refineGoalAndFilterFiles(userGoal, filesList);
            
            // --- PIPELINE STEP 2: CONSTRUCT FILTERED CONTEXT ---
            setLoadingStage("Analyzing Filtered Content...");
            
            let filteredPages: PDFPageData[] = [];
            
            if (pdfData.sourceType === 'repo' && pdfData.files) {
                // For repo, filter files based on paths returned in relevantIds
                // If relevantIds is empty (AI failed), use all files
                const targetFiles = relevantIds.length > 0 
                    ? pdfData.files.filter(f => relevantIds.some(id => f.path.includes(id))) 
                    : pdfData.files;
                
                // Create virtual pages for context
                filteredPages = targetFiles.map((f, i) => ({ 
                    pageNumber: i + 1, 
                    text: `--- FILE: ${f.path} ---\n${f.content}`, 
                    sourceId: f.path 
                }));
            } else if (pdfData.documents && pdfData.documents.length > 1) {
                // For multi-doc, filter documents
                const targetDocs = relevantIds.length > 0
                    ? pdfData.documents.filter(d => relevantIds.includes(d.id))
                    : pdfData.documents;
                
                targetDocs.forEach(d => {
                    if (d.pages) filteredPages.push(...d.pages);
                });
            } else {
                // Single Doc / Note / URL
                if (pdfData.sourceType === 'note') {
                    const tempDiv = document.createElement("div");
                    tempDiv.innerHTML = editorContent || "No content yet.";
                    filteredPages = [{ pageNumber: 1, text: tempDiv.textContent || "" }];
                } else {
                    filteredPages = pdfData.pages;
                }
            }

            // --- PIPELINE STEP 3: GENERATE PLAN ---
            setLoadingStage("Generating Learning Plan...");
            
            const nodes = await generateMindMap(filteredPages, pdfData.sourceType, improvedGoal);
            if (nodes && nodes.length > 0) {
               setMindMap(nodes);
            }
      
            // --- PIPELINE STEP 4: START TEACHING ---
            setLoadingStage("Starting Session...");
            
            const firstTopic = nodes.length > 0 ? nodes[0].title : "the first topic";
            // Inject the generated plan into the prompt so the Teacher is aware of it
            const planOverview = nodes.length > 0 
                ? nodes.map(n => `- ${n.title}`).join('\n')
                : "- [Analysis in progress...]";

            const startText = `I have generated the Learning Plan based on your goal: "${improvedGoal}".
            
            THE GENERATED PLAN:
            ${planOverview}

            1. Briefly welcome me as the Learning Assistant.
            2. Present the plan above to the user.
            3. Ask if I am ready to start with the first section: "${firstTopic}".
            
            IMPORTANT: Do NOT update the status of any plan nodes to 'in-progress' yet. Keep them all 'locked'.
            Keep the response neat and concise.`;
      
            const visibleText = `Start Teaching Session (Goal: ${userGoal})`;
            const visiblePrompt: ChatMessage = { id: Date.now().toString(), role: MessageRole.USER, text: visibleText };
            const payloadPrompt: ChatMessage = { ...visiblePrompt, text: startText };
            const responseId = (Date.now() + 1).toString();
            
            setMessages(prev => [...prev, visiblePrompt, { id: responseId, role: MessageRole.MODEL, text: "" }]);
      
            await generateResponse(
                [...messages, payloadPrompt], 
                filteredPages, // Use the filtered pages for the context of this chat
                nodes, 
                (streamedText) => {
                    setMessages(prev => prev.map(msg => msg.id === responseId ? { ...msg, text: streamedText } : msg));
                },
                (updatedMap) => {
                    const lockedMap = updatedMap.map(n => ({
                        ...n,
                        status: 'locked' as const,
                        children: n.children ? n.children.map(c => ({...c, status: 'locked' as const})) : []
                    }));
                    setMindMap(lockedMap);
                },
                pdfData.sourceType
            );

        } catch (error) {
             console.error("Start Assistant Error:", error);
             setMessages(prev => [...prev, { id: Date.now().toString(), role: MessageRole.MODEL, text: "I encountered an error starting the session. Please try again." }]);
        } finally {
             setIsLoading(false);
             setIsMindMapLoading(false);
             setLoadingStage("");
        }
    }, [pdfData, messages, editorContent, setMessages, setMindMap, setSessionStatus]);

    const handleMindMapNodeClick = useCallback((node: MindMapNode) => {
        const updateTree = (nodes: MindMapNode[]): MindMapNode[] => {
            return nodes.map(n => {
                if (n.id === node.id) {
                    return { ...n, status: 'in-progress' };
                }
                if (n.children && n.children.length > 0) {
                    return { ...n, children: updateTree(n.children) };
                }
                return n;
            });
        };
  
        setMindMap(prev => updateTree(prev));
        if (node.pageNumber) setCurrentPage(node.pageNumber);
        handleSendMessage(`Teach me about "${node.title}" starting from page ${node.pageNumber}.`);
    }, [handleSendMessage, setMindMap, setCurrentPage]);
  
    const handleExpandMindMapNode = useCallback(async (node: MindMapNode) => {
        if (!pdfData) return;
        if (node.children && node.children.length > 0) return;
  
        setIsMindMapLoading(true);
        try {
            const subNodes = await expandMindMapNode(node.title, pdfData.pages, node.pageNumber);
            setMindMap(prev => {
                const updateTree = (nodes: MindMapNode[]): MindMapNode[] => {
                    return nodes.map(n => {
                        if (n.id === node.id) {
                            return { ...n, children: subNodes };
                        }
                        if (n.children) {
                            return { ...n, children: updateTree(n.children) };
                        }
                        return n;
                    });
                };
                return updateTree(prev);
            });
        } catch (e) {
            console.error("Expand node failed", e);
        } finally {
            setIsMindMapLoading(false);
        }
    }, [pdfData, setMindMap]);

    const handleStartNewChat = useCallback(async () => {
        if (!pdfData || !currentSessionId) return;
        
        setIsLoading(true);
  
        try {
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
                  summary: summary,
                  editorContent: editorContent,
                  mindMap: mindMap
              };
              await sessionService.saveSession(oldSession);
            }
  
            const newSessionId = Date.now().toString();
            let newStoragePath = pdfData.storagePath;
            
            if (user && pdfData.sourceType === 'pdf' && pdfData.fileData) {
                try {
                  newStoragePath = await storageService.uploadSessionPDF(user.id, newSessionId, pdfData.fileData);
                } catch(e) {
                  console.warn("Forking PDF upload failed, falling back to shared storage path", e);
                }
            }
  
            setCurrentSessionId(newSessionId);
            setMessages([]);
            setPdfData(prev => prev ? ({ ...prev, storagePath: newStoragePath }) : null);
            setSessionStatus('idle');
            
            if (mindMap.length > 0) {
                setMindMap(prev => prev.map((n, i) => ({
                    ...n, 
                    status: 'locked'
                })));
            }
  
        } catch (error) {
            console.error("Error starting new chat:", error);
        } finally {
            setIsLoading(false);
        }
    }, [pdfData, currentSessionId, user, sessionTitle, messages, savedHighlights, notes, summary, editorContent, mindMap, currentGroupId, setCurrentSessionId, setMessages, setPdfData, setSessionStatus, setMindMap]);

    return {
        isLoading,
        isMindMapLoading,
        loadingStage,
        handleSendMessage,
        handleStartAssistant,
        handleMindMapNodeClick,
        handleExpandMindMapNode,
        handleStartNewChat
    };
};
