import { PDFPageData, MindMapNode, DocumentAsset, ChatMessage, MessageRole, SessionNote, Session, PDFDocumentData, TextChunk, DocumentMetadata, SessionImage } from "../types";
import { APP_CONFIG } from "../config";
import { truncateMessageHistory } from "../../shared/services/aiService";

export const callAI = async (action: string, params: any): Promise<any> => {
  const response = await fetch(APP_CONFIG.AI_SERVICE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, params }),
  });
  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`AI service error (${response.status}): ${errText}`);
  }
  return await response.json();
};

export const callAIStream = async (
  action: string,
  params: any,
  onChunk: (text: string) => void,
  onMindMapUpdate?: (nodes: MindMapNode[]) => void,
  signal?: AbortSignal
): Promise<void> => {
  const response = await fetch(APP_CONFIG.AI_STREAM_SERVICE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, params }),
    signal,
  });
  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`AI stream error (${response.status}): ${errText}`);
  }

  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const event = JSON.parse(line);
        if (event.type === 'chunk') {
          fullText += event.delta;
          onChunk(fullText);
        } else if (event.type === 'mindmap' && onMindMapUpdate) {
          onMindMapUpdate(event.nodes);
        } else if (event.type === 'done') {
          return;
        } else if (event.type === 'error') {
          throw new Error(event.message);
        }
      } catch (e: any) {
        if (e.message && !e.message.startsWith('AI stream')) continue;
        throw e;
      }
    }
  }
};

export const generateMindMap = async (
  pages: PDFPageData[],
  sourceType: string = 'pdf',
  goal?: string
): Promise<MindMapNode[]> => {
  return await callAI('generateMindMap', { pages, sourceType, goal });
};

/**
 * Generates a learning plan for a PDF by calling the AI once per 100k-char chunk sequentially.
 * Each chunk yields ~20 sections (targeting ~5000 chars/section), with page-range metadata.
 * Results are merged into a single ordered MindMapNode array.
 */
export const generateChunkedLearningPlan = async (
  chunks: TextChunk[],
  metadata: DocumentMetadata
): Promise<MindMapNode[]> => {
  const allNodes: MindMapNode[] = [];

  for (const chunk of chunks) {
    // Pass only the titles of recent nodes to avoid hitting context limits but provide numbering flow
    const previousTitles = allNodes.slice(-30).map(n => n.title);
    const nodes: MindMapNode[] = await callAI('generateChunkedPlan', { 
      chunk, 
      metadata,
      previousTitles 
    });
    allNodes.push(...nodes);
  }

  // Set first node to in-progress, rest locked
  return allNodes.map((node, i) => ({
    ...node,
    status: i === 0 ? 'in-progress' : 'locked',
    children: node.children ?? [],
  }));
};

export const generateSessionTitle = async (pages: PDFPageData[]): Promise<string | undefined> => {
  return await callAI('generateSessionTitle', { pages });
};

export const expandMindMapNode = async (
  nodeTitle: string,
  pages: PDFPageData[],
  pageNumberHint: number
): Promise<MindMapNode[]> => {
  return await callAI('expandMindMapNode', { nodeTitle, pages, pageNumberHint });
};

export const identifyRelevantSessions = async (
  queryText: string,
  sessions: Session[]
): Promise<string[]> => {
  return await callAI('identifyRelevantSessions', { queryText, sessions });
};

export const filterRelevantFiles = async (files: DocumentAsset[], goal: string): Promise<string[]> => {
  return await callAI('filterRelevantFiles', { files, goal });
};

export const generateResponse = async (
  messages: ChatMessage[],
  allPages: PDFPageData[],
  currentMindMap: MindMapNode[],
  onStream: (text: string) => void,
  onMindMapUpdate: (nodes: MindMapNode[]) => void,
  sourceType: string = 'pdf',
  sessionGoal: string = '',
  simplifyMode: boolean = false,
  signal?: AbortSignal,
  maxHistory: number = 7
): Promise<void> => {
  const truncatedMessages = truncateMessageHistory(messages, maxHistory);
  await callAIStream(
    'generateResponse',
    {
      messages: truncatedMessages.map(m => ({ role: m.role, text: m.text })),
      allPages,
      currentMindMap,
      sourceType,
      sessionGoal,
      simplifyMode,
    },
    onStream,
    onMindMapUpdate,
    signal
  );
};

export const generateSummary = async (
  pdfData: PDFDocumentData,
  highlights: Array<{ page: number; text: string }>,
  notes: SessionNote[],
  editorContent?: string,
  images?: SessionImage[],
  onUpdate?: (text: string) => void,
  signal?: AbortSignal,
  groupDescription?: string
): Promise<void> => {
  console.log('[aiService] Starting generateSummary...', { 
    file: pdfData.fileName, 
    highlightCount: highlights.length, 
    noteCount: notes.length,
    imageCount: images?.length || 0,
    hasEditorContent: !!editorContent 
  });

  const hasContent = highlights.length > 0 || 
                     notes.length > 0 || 
                     (images && images.length > 0) || 
                     (editorContent && editorContent.length > 50);

  if (!hasContent) {
    console.warn('[aiService] No meaningful content found for summary generation.');
    if (onUpdate) onUpdate("Add some highlights, notes, or editor content to generate a summary!");
    return;
  }

  const metadata = {
    title: pdfData.fileName,
    sourceType: pdfData.sourceType,
    outline: pdfData.outline || [],
    documents: pdfData.documents?.map(d => ({ name: d.name, type: d.type })) || [],
    ...(groupDescription && { groupDescription })
  };
  
  let totalLength = 0;
  try {
    await callAIStream(
      'generateSummary',
      { 
        highlights, 
        notes: notes.map(n => ({ text: n.text })), 
        images: images?.map(i => ({ description: i.description, page: i.pageNumber })),
        editorContent, 
        metadata 
      },
      (text) => {
        totalLength = text.length;
        if (onUpdate) onUpdate(text);
      },
      undefined,
      signal
    );
  } catch (error) {
    console.error('[aiService] generateSummary error:', error);
    throw error; // Let the caller (useSession) handle the UI update
  }

  console.log('[aiService] generateSummary completed.', { totalLength });
};

export const generateBrainstormResponse = async (
  messages: ChatMessage[],
  allSessions: Session[],
  relevantIds: string[],
  onStream: (text: string) => void,
  signal?: AbortSignal,
  maxHistory: number = 7
): Promise<void> => {
  const truncatedMessages = truncateMessageHistory(messages, maxHistory);
  await callAIStream(
    'generateBrainstormResponse',
    {
      messages: truncatedMessages.map(m => ({ role: m.role, text: m.text })),
      allSessions: allSessions.map(s => ({ id: s.id, title: s.title, summary: s.summary, notes: s.notes })),
      relevantIds
    },
    onStream,
    undefined,
    signal
  );
};