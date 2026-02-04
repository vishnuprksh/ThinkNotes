
import { useState, useEffect, useCallback } from 'react';
import { ChatMessage, MessageRole, PDFDocumentData, Session, SessionNote, User, MindMapNode, SessionGroup, DocumentAsset, SessionStatus } from "../types";
import { sessionService } from '../services/session';
import { groupService } from '../services/group';
import { storageService } from '../services/storage';
import { generateResponse, generateSummary, generateSessionTitle, identifyRelevantSessions, generateBrainstormResponse, generateMindMap, expandMindMapNode } from '../services/geminiService';
import { extractTextFromPDF, downloadHighlightedPDF, createDocumentAssetFromPDF } from '../services/pdfService';
import { scrapeUrl, scrapeYoutubeVideo } from '../services/urlService';
import { processRepoUpload, ingestRepoFromUrl, createCodeSessionData } from '../services/codeService';

export const useSession = (user: User | null) => {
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
  const [isLoading, setIsLoading] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isSummaryLoading, setIsSummaryLoading] = useState(false);
  const [isMindMapLoading, setIsMindMapLoading] = useState(false);
  const [allSessions, setAllSessions] = useState<Session[]>([]);
  const [sessionGroups, setSessionGroups] = useState<SessionGroup[]>([]);
  const [brainstormFocusedId, setBrainstormFocusedId] = useState<string | null>(null);

  useEffect(() => {
      if (user) {
          groupService.getGroups(user.id).then(setSessionGroups);
      } else {
          setSessionGroups([]);
      }
  }, [user]);

  const handleCreateGroup = async (name: string, isPrivate: boolean): Promise<SessionGroup | null> => {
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
      try {
          await groupService.deleteGroup(user.id, groupId);
          setSessionGroups(prev => prev.filter(g => g.id !== groupId));
      } catch (e) {
          console.error("Failed to delete group", e);
      }
  };

  const handleDeleteSession = async (sessionId: string) => {
      if (!user) return;
      try {
          await sessionService.deleteSession(user.id, sessionId);
          
          if (currentSessionId === sessionId) {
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
          }
          
          setAllSessions(prev => prev.filter(s => s.id !== sessionId));
      } catch (e) {
          console.error("Failed to delete session", e);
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
                    setAllSessions(userSessions);
                 }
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
     } catch (error) {
         console.error("Failed to restore session", error);
     } finally {
         setIsImporting(false);
     }
  }, [user]);

  const handleSelectRepoFile = useCallback((index: number) => {
      if (!pdfData || !pdfData.files || !pdfData.files[index]) return;
      
      const selectedFile = pdfData.files[index];
      
      setPdfData(prev => prev ? ({
          ...prev,
          activeFileIndex: index,
          codeLanguage: selectedFile.language,
          pages: [{ pageNumber: 1, text: selectedFile.content }]
      }) : null);

      setMindMap([]); 
  }, [pdfData]);

  const handleSelectDocument = useCallback((documentId: string) => {
      setPdfData(prev => prev ? ({
          ...prev,
          activeDocumentId: documentId
      }) : null);
      setCurrentPage(1);
  }, []);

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
  }, [pdfData, currentSessionId, user, sessionTitle, messages, savedHighlights, notes, summary, editorContent, mindMap, currentGroupId]);

  const handleSendMessage = useCallback(async (text: string) => {
    const newUserMsg: ChatMessage = { id: Date.now().toString(), role: MessageRole.USER, text: text };
    setMessages(prev => [...prev, newUserMsg]);
    setIsLoading(true);
    setSessionStatus('ready');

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
  }, [messages, viewMode, allSessions, pdfData, editorContent, mindMap]);

  const handleStartSession = useCallback((goal: string) => {
      handleSendMessage(goal);
  }, [handleSendMessage]);

  const handleStartAssistant = useCallback(async () => {
      if (!pdfData) return;
      setSessionStatus('ready');

      let currentMap = mindMap;

      if (mindMap.length === 0) {
          setIsMindMapLoading(true);
          try {
              const nodes = await generateMindMap(pdfData.pages, pdfData.sourceType);
              if (nodes && nodes.length > 0) {
                 setMindMap(nodes);
                 currentMap = nodes;
              }
          } catch(e) {
              console.error(e);
          } finally {
              setIsMindMapLoading(false);
          }
      }

      setIsLoading(true);
      const firstTopic = currentMap.length > 0 ? currentMap[0].title : "the first topic";
      const startText = `I have generated the Learning Plan.
      1. Briefly welcome me as the Learning Assistant.
      2. List the main section titles from the plan (as bullet points).
      3. Ask if I am ready to start with the first section: "${firstTopic}".
      IMPORTANT: Do NOT update the status of any plan nodes to 'in-progress' yet. Keep them all 'locked'.
      Keep the response neat and concise.`;

      const visibleText = "Start Teaching Session";
      const visiblePrompt: ChatMessage = { id: Date.now().toString(), role: MessageRole.USER, text: visibleText };
      const payloadPrompt: ChatMessage = { ...visiblePrompt, text: startText };
      const responseId = (Date.now() + 1).toString();
      
      setMessages(prev => [...prev, visiblePrompt, { id: responseId, role: MessageRole.MODEL, text: "" }]);

      try {
            let pagesToAnalyze = pdfData.pages;
            if (pdfData.sourceType === 'note') {
                    const tempDiv = document.createElement("div");
                    tempDiv.innerHTML = editorContent || "No content yet.";
                    const textContent = tempDiv.textContent || tempDiv.innerText || "";
                    pagesToAnalyze = [{ pageNumber: 1, text: textContent }];
            }

            await generateResponse(
                [...messages, payloadPrompt], 
                pagesToAnalyze,
                currentMap, 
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
           setMessages(prev => prev.map(msg => msg.id === responseId ? { ...msg, text: "I encountered an error. Please try again." } : msg));
      } finally {
           setIsLoading(false);
      }
  }, [pdfData, mindMap, messages, editorContent]);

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
  }, [handleSendMessage]);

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
  }, [pdfData]);

  useEffect(() => {
    if (!user || !currentSessionId || !pdfData) return;

    const saveTimeout = setTimeout(() => {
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
            summary: summary,
            editorContent: editorContent,
            mindMap: mindMap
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
        try {
            await generateSummary(pdfData.pages, savedHighlights, notes, setSummary);
        } catch (e) {
            console.error(e);
        } finally {
            setIsSummaryLoading(false);
        }
    }, 2000); 

    return () => clearTimeout(timeoutId);
  }, [savedHighlights, notes, pdfData]);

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

  const importFile = async (input: File | FileList) => {
      setIsImporting(true);
      try {
        const files = input instanceof FileList ? Array.from(input) : [input];
        if (files.length === 0) return;

        // Process the first file as the primary document (for backward compatibility / active view)
        const mainFile = files[0];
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
        await handleInitializeSession(data);
      } catch (e) {
          console.error("PDF Import Error:", e);
          alert("Failed to parse PDF.");
      } finally {
          setIsImporting(false);
      }
  };

  const importRepo = async (fileList: FileList) => {
      setIsImporting(true);
      try {
          const data = await processRepoUpload(fileList);
          let targetGroupId = 'general';
          if (user) {
              const group = await handleCreateGroup(data.fileName, true);
              if (group) targetGroupId = group.id;
          }
          await handleInitializeSession(data, targetGroupId);
      } catch (error) {
          alert(`Import failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      } finally {
          setIsImporting(false);
      }
  };

  const importUrl = async (input: string, mode: 'web' | 'youtube' | 'repo' | 'code') => {
      setIsImporting(true);
      try {
          let data: PDFDocumentData;
          if (mode === 'youtube') {
              data = await scrapeYoutubeVideo(input);
          } else if (mode === 'repo') {
              data = await ingestRepoFromUrl(input);
          } else if (mode === 'code') {
              data = createCodeSessionData(input);
          } else {
              data = await scrapeUrl(input);
          }
          
          // Auto-group repos
          let targetGroupId = 'general';
          if (mode === 'repo' && user) {
              const group = await handleCreateGroup(data.fileName, true);
              if (group) targetGroupId = group.id;
          }

          await handleInitializeSession(data, targetGroupId);
      } catch (error) {
          alert(`Failed to process: ${error instanceof Error ? error.message : "Unknown error"}`);
      } finally {
          setIsImporting(false);
      }
  };

  const createNote = () => {
    const data: PDFDocumentData = {
        sourceType: 'note',
        fileName: 'Untitled Note',
        totalPages: 1,
        pages: [{ pageNumber: 1, text: '' }],
        fileData: null,
        documents: []
    };
    handleInitializeSession(data);
  };

  const enterBrainstormMode = async (targetGroupId: string | 'all_shared' = 'all_shared') => {
      if (!user) throw new Error("Login required");
      setIsImporting(true);
      try {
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

          if (filteredSessions.length === 0) {
              alert("No sessions found in this scope.");
              setIsImporting(false);
              return;
          }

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
          setSavedHighlights([]); 
          setNotes([]); 
          setSummary(""); 
          setMindMap([]);
          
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
      } catch (error) {
          console.error(error);
          alert("Failed to load sessions.");
      } finally {
          setIsImporting(false);
      }
  };

  const downloadPDF = async () => {
      if (pdfData?.fileData && savedHighlights.length > 0) {
          await downloadHighlightedPDF(pdfData.fileData, savedHighlights);
      }
  };

  return {
      state: {
          pdfData,
          messages,
          savedHighlights,
          notes,
          summary,
          sessionTitle,
          editorContent,
          mindMap,
          currentPage,
          viewMode,
          isLoading,
          isImporting,
          isSummaryLoading,
          isMindMapLoading,
          allSessions,
          brainstormFocusedId,
          sessionGroups,
          currentGroupId,
          sessionStatus
      },
      actions: {
          setPdfData,
          setMessages,
          setSavedHighlights,
          setNotes,
          setSummary,
          setSessionTitle,
          setEditorContent,
          setMindMap,
          setCurrentPage,
          setViewMode,
          setBrainstormFocusedId,
          initializeSession: handleInitializeSession,
          restoreSession: handleRestoreSession,
          startNewChat: handleStartNewChat,
          sendMessage: handleSendMessage,
          startSession: handleStartSession,
          startAssistant: handleStartAssistant,
          handleMindMapNodeClick,
          handleExpandMindMapNode,
          importFile,
          importUrl,
          importRepo,
          handleSelectRepoFile,
          handleSelectDocument,
          createNote,
          enterBrainstormMode,
          downloadPDF,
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
