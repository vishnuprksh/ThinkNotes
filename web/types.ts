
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

/** A ~5000-token slice of a document used for chunk-based AI access */
export interface DocumentChunk {
  id: string;
  pageStart: number;
  pageEnd: number;
  text: string;
  sourceId: string;
}

/** Maps a chunkId to the page range it covers */
export interface ChunkMapEntry {
  chunkId: string;
  pageStart: number;
  pageEnd: number;
  sourceId: string;
}

/**
 * Lightweight metadata extracted from a document at upload time.
 * Used as the primary index for the chunk-based agent loops.
 */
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
  isIndexed?: boolean; // If selected by AI for the session
  isProcessing?: boolean;
  outline?: PDFOutlineItem[];
  /** ~5000-token chunks produced at upload time */
  chunks?: DocumentChunk[];
  /** Temporary base64 data generated during upload before storage */
  thumbnailData?: string;
  /** Download URL for thumbnail stored in Firebase */
  thumbnailUrl?: string;
  /** Lightweight metadata used for the agent-loop plan builder */
  documentMetadata?: DocumentMetadata;
}

/** A slice of extracted PDF pages grouped by character count for AI plan generation */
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
  fileName: string; // Session Name
  totalPages: number;
  pages: PDFPageData[]; // The combined indexed context
  fileData: ArrayBuffer | null; // Legacy single file support (optional)
  storagePath?: string;
  /** Firebase Storage URL for extracted_text.json — pages[] loaded from here on session restore */
  extractedTextStoragePath?: string;
  codeLanguage?: string;
  files?: RepoFile[];
  activeFileIndex?: number;
  outline?: PDFOutlineItem[];

  // New Fields for Multi-Doc
  documents: DocumentAsset[];
  activeDocumentId?: string;
  sessionGoal?: string;

  // Chunk-based MCP fields (set at upload time for new sessions)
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

export interface SessionImage {
  id: string;
  imageUrl: string;
  description: string;
  pageNumber?: number;
  timestamp: number;
}

export interface MindMapNode {
  id: string;
  numberLabel?: string;
  depth?: number;
  title: string;
  description: string;
  pageNumber: number;
  pageEnd?: number;
  children: MindMapNode[];
  isGenerated: boolean;
  isInProgress: boolean;
}

/**
 * Calculates learning plan progress based on MindMapNode tree statuses.
 */
export function getLearningPlanProgress(mindMap: MindMapNode[]) {
    if (!mindMap || !Array.isArray(mindMap)) {
        return { total: 0, completed: 0, percent: 0, isFinished: false };
    }
    let total = 0;
    let completed = 0;

    const traverse = (nodes: MindMapNode[]) => {
        if (!nodes || !Array.isArray(nodes)) return;
        for (const node of nodes) {
            total++;
            if (node.isGenerated) {
                completed++;
            }
            if (node.children && node.children.length > 0) {
                traverse(node.children);
            }
        }
    };

    traverse(mindMap);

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
  isPrivate: boolean; // If true, this group is excluded from "All Shared" brainstorming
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
  highlights: Array<{ page: number, text: string }>;
  notes: SessionNote[];
  images?: SessionImage[];
  summary: string;
  editorContent?: string;
  mindMap?: MindMapNode[];
  mindMapUrl?: string; // New field for Firebase Storage URL
  status?: SessionStatus;
  sessionGoal?: string;
  thumbnailUrl?: string;
}