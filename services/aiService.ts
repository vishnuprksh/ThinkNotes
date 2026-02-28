import { PDFPageData, MindMapNode, DocumentAsset, ChatMessage, MessageRole, SessionNote, Session, PDFDocumentData, DocumentChunk, DocumentMetadata } from "../types";
import { APP_CONFIG } from "../config";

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
  goal?: string,
  metadata?: DocumentMetadata,
  chunks?: DocumentChunk[]
): Promise<MindMapNode[]> => {
  // Use the chunk-based buildPlan agent loop when chunks + metadata are available
  if (metadata && chunks && chunks.length > 0) {
    return await callAI('buildPlan', { metadata, chunks, sourceType, goal });
  }
  // Legacy: sample pages directly
  return await callAI('generateMindMap', { pages, sourceType, goal });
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

const pruneRelevantPages = (pages: PDFPageData[], query: string, maxPages: number = 15): PDFPageData[] => {
  if (pages.length <= maxPages) return pages;

  // Simple heuristic: 
  // 1. Keep the first page (usually abstract/intro)
  // 2. Keep pages matching keywords in query
  // 3. Keep a few pages around the current query? (Actually we don't have current page here easily)

  const keywords = query.toLowerCase().split(/\s+/).filter(w => w.length > 3);
  const scores = pages.map(page => {
    let score = 0;
    if (page.pageNumber === 1) score += 10;
    keywords.forEach(word => {
      if (page.text.toLowerCase().includes(word)) score += 5;
    });
    return { page, score };
  });

  return scores
    .sort((a, b) => b.score - a.score)
    .slice(0, maxPages)
    .sort((a, b) => a.page.pageNumber - b.page.pageNumber)
    .map(s => s.page);
};

export const generateResponse = async (
  messages: ChatMessage[],
  allPages: PDFPageData[],
  currentMindMap: MindMapNode[],
  onStream: (text: string) => void,
  onMindMapUpdate: (nodes: MindMapNode[]) => void,
  sourceType: string = 'pdf',
  sessionGoal: string = '',
  signal?: AbortSignal,
  chunks?: DocumentChunk[],
  metadata?: DocumentMetadata
): Promise<void> => {
  const enhancedMessages = [
    { id: 'system-concise', role: MessageRole.SYSTEM, text: "Be extremely concise and direct. Focus on accuracy over verbosity. Use citations [p.X] inline. There is no need for long-winded explanations unless specifically asked." },
    ...messages
  ];

  const params: Record<string, any> = {
    messages: enhancedMessages.map(m => ({ role: m.role, text: m.text })),
    currentMindMap,
    sourceType,
    sessionGoal,
  };

  // Prefer the chunk-based agent loop for new sessions; fall back to allPages for legacy
  if (chunks && chunks.length > 0 && metadata) {
    params.chunks = chunks;
    params.metadata = metadata;
  } else {
    params.allPages = pruneRelevantPages(allPages, messages[messages.length - 1]?.text || "");
  }

  await callAIStream('generateResponse', params, onStream, onMindMapUpdate, signal);
};

export const generateSummary = async (
  pdfData: PDFDocumentData,
  highlights: Array<{ page: number; text: string }>,
  notes: SessionNote[],
  editorContent?: string,
  onUpdate?: (text: string) => void,
  signal?: AbortSignal,
  groupDescription?: string
): Promise<void> => {
  const metadata = {
    title: pdfData.fileName,
    sourceType: pdfData.sourceType,
    outline: pdfData.outline || [],
    documents: pdfData.documents?.map(d => ({ name: d.name, type: d.type })) || [],
    ...(groupDescription && { groupDescription })
  };
  await callAIStream(
    'generateSummary',
    { highlights, notes: notes.map(n => ({ text: n.text })), editorContent, metadata },
    onUpdate || (() => { }),
    undefined,
    signal
  );
};

export const generateBrainstormResponse = async (
  messages: ChatMessage[],
  allSessions: Session[],
  relevantIds: string[],
  onStream: (text: string) => void,
  signal?: AbortSignal
): Promise<void> => {
  await callAIStream(
    'generateBrainstormResponse',
    {
      messages: messages.map(m => ({ role: m.role, text: m.text })),
      allSessions: allSessions.map(s => ({ id: s.id, title: s.title, summary: s.summary, notes: s.notes })),
      relevantIds
    },
    onStream,
    undefined,
    signal
  );
};