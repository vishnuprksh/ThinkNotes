
export interface PDFPageData {
  pageNumber: number;
  text: string;
  sourceId?: string; // ID of the document this page belongs to
}

export interface PDFOutlineItem {
  title: string;
  pageNumber?: number;
  items: PDFOutlineItem[];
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
  isIndexed?: boolean; // If selected by AI for the session
  isProcessing?: boolean;
  outline?: PDFOutlineItem[];
}

export interface PDFDocumentData {
  sourceType?: SourceType;
  url?: string;
  fileName: string; // Session Name
  totalPages: number;
  pages: PDFPageData[]; // The combined indexed context
  fileData: ArrayBuffer | null; // Legacy single file support (optional)
  storagePath?: string;
  codeLanguage?: string;
  files?: RepoFile[];
  activeFileIndex?: number;
  outline?: PDFOutlineItem[];

  // New Fields for Multi-Doc
  documents: DocumentAsset[];
  activeDocumentId?: string;
  sessionGoal?: string;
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
  title: string;
  description: string;
  pageNumber: number;
  pageEnd?: number;
  children: MindMapNode[];
  status: 'locked' | 'unlocked' | 'in-progress' | 'completed';
}

export interface SessionGroup {
  id: string;
  name: string;
  isPrivate: boolean; // If true, this group is excluded from "All Shared" brainstorming
  userId: string;
  createdAt: number;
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
  highlights: Array<{ page: number, text: string }>;
  notes: SessionNote[];
  summary: string;
  editorContent?: string;
  mindMap?: MindMapNode[];
  status?: SessionStatus;
  sessionGoal?: string;
}