
export interface PDFPageData {
  pageNumber: number;
  text: string;
  sourceId?: string;
}

export interface PDFOutlineItem {
  title: string;
  pageNumber?: number;
  items: PDFOutlineItem[];
}

export interface DocumentChunk {
  id: string;
  pageStart: number;
  pageEnd: number;
  text: string;
  sourceId: string;
}

export interface ChunkMapEntry {
  chunkId: string;
  pageStart: number;
  pageEnd: number;
  sourceId: string;
}

export interface DocumentMetadata {
  title: string;
  author?: string;
  subject?: string;
  keywords?: string;
  totalPages: number;
  outline: PDFOutlineItem[];
  chunkMap: ChunkMapEntry[];
  sourceType?: string;
  documents?: Array<{ id: string; name: string; type: string; pageCount?: number }>;
}

export interface RepoFile {
  path: string;
  name: string;
  content: string;
  language: string;
}

export type SourceType = 'pdf' | 'url' | 'youtube' | 'note' | 'brainstorm' | 'code' | 'repo';

export interface DocumentAsset {
  id: string;
  name: string;
  type: SourceType;
  content?: string;
  url?: string;
  fileData?: ArrayBuffer | null;
  pages?: PDFPageData[];
  pageCount?: number;
  language?: string;
  isIndexed?: boolean;
  isProcessing?: boolean;
  outline?: PDFOutlineItem[];
  chunks?: DocumentChunk[];
  thumbnailData?: string;
  thumbnailUrl?: string;
  documentMetadata?: DocumentMetadata;
}

export interface TextChunk {
  index: number;
  text: string;
  pageStart: number;
  pageEnd: number;
  totalChunks: number;
}

export interface PDFDocumentData {
  sourceType?: SourceType;
  url?: string;
  fileName: string;
  totalPages: number;
  pages: PDFPageData[];
  fileData: ArrayBuffer | null;
  storagePath?: string;
  extractedTextStoragePath?: string;
  codeLanguage?: string;
  files?: RepoFile[];
  activeFileIndex?: number;
  outline?: PDFOutlineItem[];
  documents: DocumentAsset[];
  activeDocumentId?: string;
  sessionGoal?: string;
  chunks?: DocumentChunk[];
  metadata?: DocumentMetadata;
  thumbnailData?: string;
  thumbnailUrl?: string;
  startPage?: number;
  endPage?: number;
}

export enum MessageRole {
  USER = 'user',
  MODEL = 'model',
  SYSTEM = 'system'
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  text: string;
  isThinking?: boolean;
}

export interface GeminiConfig {
  temperature?: number;
  topK?: number;
  topP?: number;
}

export interface User {
  id: string;
  email: string;
  name: string;
}

export interface SessionNote {
  id: string;
  text: string;
  createdAt: number;
}

export interface MindMapNode {
  id: string;
  numberLabel?: string;
  depth?: number;
  title: string;
  description: string;
  pageNumber: number;
  pageEnd?: number;
  isGenerated: boolean;
  isInProgress: boolean;
  selected?: boolean;
  children?: MindMapNode[];
  pedagogicalMetaData?: {
    keyAnalogy?: string;
    prerequisiteConcepts?: string[];
  };
}

export function getLearningPlanProgress(mindMap: MindMapNode[]) {
  const total = mindMap ? mindMap.length : 0;
  const completed = mindMap ? mindMap.filter(node => node.isGenerated).length : 0;

  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  return {
    total,
    completed,
    percent,
    isFinished: total > 0 && completed === total
  };
}

export interface SessionGroup {
  id: string;
  name: string;
  isPrivate: boolean;
  userId: string;
  createdAt: number;
  emoji?: string;
  backgroundImage?: string;
  description?: string;
}

export type SessionStatus = 'uploading' | 'idle' | 'analyzing' | 'ready';

export interface Session {
  id: string;
  userId: string;
  groupId?: string;
  title: string;
  updatedAt: number;
  pdfData: PDFDocumentData;
  messages: ChatMessage[];
  highlights: Array<{ page: number; text: string }>;
  notes: SessionNote[];
  summary: string;
  editorContent?: string;
  mindMap?: MindMapNode[];
  mindMapUrl?: string; // New field for Firebase Storage URL
  status?: SessionStatus;
  progress?: number;
  statusMessage?: string;
  sessionGoal?: string;
  thumbnailUrl?: string;
}
