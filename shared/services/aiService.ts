import { PDFPageData, MindMapNode, DocumentAsset, ChatMessage, Session, MessageRole } from "../types";

export const truncateMessageHistory = (messages: ChatMessage[], maxHistory: number = 7): ChatMessage[] => {
  if (messages.length <= maxHistory) return messages;
  
  const systemMessages = messages.filter(m => m.role === MessageRole.SYSTEM);
  const remainingMessages = messages.filter(m => m.role !== MessageRole.SYSTEM);
  
  const truncatedRemaining = remainingMessages.slice(-maxHistory);
  
  return [...systemMessages, ...truncatedRemaining];
};

import { getAppConfig } from "../config";

export const callAI = async (action: string, params: any): Promise<any> => {
  const config = getAppConfig();
  const response = await fetch(config.AI_SERVICE_URL, {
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
  const config = getAppConfig();
  const response = await fetch(config.AI_STREAM_SERVICE_URL, {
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
