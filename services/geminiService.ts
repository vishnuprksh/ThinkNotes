



import { GoogleGenAI, Type, GenerateContentResponse } from "@google/genai";
import { ChatMessage, MessageRole, PDFPageData, SessionNote, Session, MindMapNode, DocumentAsset, PDFDocumentData } from "../types";
import { PROMPTS, MODEL_CONFIGS } from "../constants";

// --- Configuration & Helpers ---

const getAIClient = () => new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY });

/**
 * Retry wrapper for API calls to handle Rate Limits (429)
 */
async function retryWithBackoff<T>(
  operation: () => Promise<T>,
  retries = 3,
  delay = 1000,
  fallbackToFlash = false
): Promise<T> {
  try {
    return await operation();
  } catch (error: any) {
    if ((error?.status === 429 || error?.code === 429 || error?.status === 503) && retries > 0) {
      console.warn(`API Rate Limit hit. Retrying in ${delay}ms... (${retries} retries left)`);
      await new Promise(resolve => setTimeout(resolve, delay));
      return retryWithBackoff(operation, retries - 1, delay * 2, fallbackToFlash);
    }

    if (fallbackToFlash && (error?.status === 429 || error?.code === 429)) {
      console.warn("Switching to fallback due to quota exhaustion.");
      throw new Error("FALLBACK_TO_FLASH");
    }

    throw error;
  }
}

const extractJSON = (text: string) => {
  try {
    return JSON.parse(text);
  } catch (e) {
    const match = text.match(/\[[\s\S]*\]|\{[\s\S]*\}/);
    if (match) {
      try { return JSON.parse(match[0]); } catch (e2) { return null; }
    }
    return null;
  }
};

// --- Core Services ---

export const filterRelevantFiles = async (files: DocumentAsset[], goal: string): Promise<string[]> => {
  if (files.length <= 1) return files.map(f => f.id);

  const ai = getAIClient();
  const filesList = files.map(f => `ID: ${f.id}, Name: ${f.name}, Type: ${f.type}`).join('\n');

  try {
    const response: GenerateContentResponse = await ai.models.generateContent({
      model: MODEL_CONFIGS.FLASH,
      contents: PROMPTS.FILE_FILTER(filesList, goal),
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: { type: Type.STRING }
        }
      }
    });
    return extractJSON(response.text || "[]") || [];
  } catch (error) {
    console.error("Filter files error:", error);
    // Fallback: Return all files if AI fails
    return files.map(f => f.id);
  }
};

export const generateSessionTitle = async (pages: PDFPageData[]): Promise<string | undefined> => {
  const ai = getAIClient();
  const context = pages.slice(0, 3).map(p => p.text).join('\n').substring(0, 4000);

  try {
    const response: GenerateContentResponse = await ai.models.generateContent({
      model: MODEL_CONFIGS.FLASH,
      contents: PROMPTS.SESSION_TITLE(context),
    });
    return response.text?.trim().replace(/^["']|["']$/g, '');
  } catch (error) {
    console.error("generateSessionTitle error:", error);
    return undefined;
  }
};

export const generateMindMap = async (pages: PDFPageData[], sourceType: string = 'pdf', goal?: string): Promise<MindMapNode[]> => {
  const ai = getAIClient();
  // Sample roughly 20 pages or chunks evenly distributed
  const step = Math.ceil(pages.length / 20);
  const contextPages = pages.filter((_, i) => i % step === 0);
  const context = contextPages.map(p => `--- Source: ${p.sourceId || 'Doc'} Page ${p.pageNumber} ---\n${p.text}`).join('\n\n').substring(0, 30000);

  try {
    const response: GenerateContentResponse = await ai.models.generateContent({
      model: MODEL_CONFIGS.FLASH,
      contents: PROMPTS.MIND_MAP_GENERATION(context, sourceType, goal),
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            nodes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  pageNumber: { type: Type.NUMBER },
                  pageEnd: { type: Type.NUMBER },
                },
                required: ["id", "title", "description", "pageNumber"]
              }
            }
          },
          required: ["nodes"]
        }
      }
    });

    const parsed = extractJSON(response.text || "{}");
    const rawNodes = parsed?.nodes || (Array.isArray(parsed) ? parsed : []);

    return rawNodes.map((n: any) => ({
      ...n,
      children: [],
      status: 'locked'
    }));
  } catch (error) {
    console.error("generateMindMap error:", error);
    return [];
  }
};

export const expandMindMapNode = async (
  nodeTitle: string,
  pages: PDFPageData[],
  pageNumberHint: number
): Promise<MindMapNode[]> => {
  const ai = getAIClient();

  // Find context around the hint
  const pageIndex = pages.findIndex(p => p.pageNumber === pageNumberHint);
  const start = Math.max(0, pageIndex - 2);
  const contextPages = pages.slice(start, start + 5);
  const context = contextPages.map(p => `--- Page ${p.pageNumber} ---\n${p.text}`).join('\n\n');

  try {
    const response = await retryWithBackoff<GenerateContentResponse>(() => ai.models.generateContent({
      model: MODEL_CONFIGS.FLASH,
      contents: PROMPTS.MIND_MAP_EXPANSION(nodeTitle, context),
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            nodes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  pageNumber: { type: Type.NUMBER },
                  pageEnd: { type: Type.NUMBER },
                },
                required: ["id", "title", "description", "pageNumber"]
              }
            }
          },
          required: ["nodes"]
        }
      }
    }));

    const parsed = extractJSON(response.text || "{}");
    const rawNodes = parsed?.nodes || (Array.isArray(parsed) ? parsed : []);

    return rawNodes.map((n: any) => ({
      ...n,
      children: [],
      status: 'unlocked'
    }));
  } catch (error) {
    console.error("expandMindMapNode error:", error);
    return [];
  }
};

// Detect if user message is a navigation command that requires the orchestrator
const isNavigationCommand = (msg: string) => {
  const nav = /^\s*(next|proceed|continue|start|begin|go to|move on|section|chapter)/i;
  return nav.test(msg.trim());
};

export const generateResponse = async (
  messages: ChatMessage[],
  allPages: PDFPageData[],
  currentMindMap: MindMapNode[],
  onStream: (text: string) => void,
  onMindMapUpdate: (nodes: MindMapNode[]) => void,
  sourceType: string = 'pdf',
  sessionGoal: string = "",
  signal?: AbortSignal,
  chunks?: any[],
  metadata?: any
): Promise<void> => {
  const ai = getAIClient();
  const lastUserMessage = messages[messages.length - 1].text;

  if (signal?.aborted) return;

  // --- Find current in-progress plan node ---
  const findInProgress = (nodes: MindMapNode[]): MindMapNode | null => {
    for (const n of nodes) {
      if (n.status === 'in-progress') return n;
      if (n.children?.length) { const c = findInProgress(n.children); if (c) return c; }
    }
    return null;
  };
  const inProgressNode = findInProgress(currentMindMap);

  // --- STEP 1: ORCHESTRATOR (skip for follow-ups when plan exists) ---
  let orchestrationResult: any = {};

  const needsOrchestrator =
    currentMindMap.length === 0 ||              // No plan yet
    isNavigationCommand(lastUserMessage) ||      // User navigating
    messages.length <= 2;                        // First or second message

  if (needsOrchestrator) {
    // Build a compact index for the orchestrator — just page numbers + first 200 chars each
    const compactIndex = allPages
      .map(p => `[P${p.pageNumber}|${p.sourceId || 'doc'}]: ${p.text.substring(0, 200).replace(/\n/g, ' ')}`)
      .join('\n')
      .substring(0, 40000);

    const mindMapContext = JSON.stringify(currentMindMap);

    try {
      const orchestratorResponse = await retryWithBackoff<GenerateContentResponse>(() => ai.models.generateContent({
        model: MODEL_CONFIGS.FLASH,
        contents: PROMPTS.ORCHESTRATOR(mindMapContext, lastUserMessage, compactIndex, sessionGoal),
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              plan: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    title: { type: Type.STRING },
                    description: { type: Type.STRING },
                    pageNumber: { type: Type.NUMBER },
                    status: { type: Type.STRING, enum: ['locked', 'unlocked', 'in-progress', 'completed'] }
                  },
                  required: ["id", "title", "description", "pageNumber", "status"]
                }
              },
              relevantPageNumbers: { type: Type.ARRAY, items: { type: Type.NUMBER } },
              teacherInstructions: { type: Type.STRING }
            },
            required: ["plan", "relevantPageNumbers", "teacherInstructions"]
          }
        }
      }));

      if (signal?.aborted) return;
      orchestrationResult = extractJSON(orchestratorResponse.text || "{}");

      if (orchestrationResult?.plan && Array.isArray(orchestrationResult.plan)) {
        onMindMapUpdate(orchestrationResult.plan);
      }
    } catch (e) {
      console.error("Orchestrator failed:", e);
      orchestrationResult = {
        relevantPageNumbers: allPages.slice(0, 5).map(p => p.pageNumber),
        teacherInstructions: "Answer the user's request based on the document."
      };
    }
  } else {
    // Fast-path: derive context from the in-progress plan node directly
    const pageStart = inProgressNode?.pageNumber ?? 1;
    const pageEnd = (inProgressNode as any)?.pageEnd ?? pageStart + 4;
    const relevantNums = allPages
      .filter(p => p.pageNumber >= pageStart && p.pageNumber <= pageEnd)
      .map(p => p.pageNumber);
    orchestrationResult = {
      relevantPageNumbers: relevantNums.length > 0 ? relevantNums : allPages.slice(0, 5).map(p => p.pageNumber),
      teacherInstructions: inProgressNode
        ? `Answer the user's question about the current section: "${inProgressNode.title}". Stay focused on pages ${pageStart}-${pageEnd}.`
        : "Answer the user's request based on the document."
    };
  }

  if (signal?.aborted) return;

  // --- STEP 2: TEACHER ---
  const relevantPages = allPages.filter(p =>
    (orchestrationResult.relevantPageNumbers || []).includes(p.pageNumber)
  );

  const teacherContextPages = relevantPages.length > 0 ? relevantPages : allPages.slice(0, 5);
  // Limit context sent to teacher to avoid token bloat
  const teacherContextText = teacherContextPages
    .map(p => `--- PAGE ${p.pageNumber} (Source: ${p.sourceId}) ---\n${p.text.substring(0, 3000)}`)
    .join('\n\n')
    .substring(0, 50000);
  const teacherSystemPrompt = PROMPTS.TEACHER_SYSTEM(orchestrationResult.teacherInstructions, teacherContextText, sourceType, sessionGoal);

  const recentHistory = messages.slice(-6).map(m => ({
    role: (m.role === MessageRole.USER ? 'user' : 'model') as 'user' | 'model',
    parts: [{ text: m.text }]
  }));

  try {
    await retryWithBackoff(async () => {
      const response = await ai.models.generateContentStream({
        model: MODEL_CONFIGS.FLASH,
        contents: [
          ...recentHistory,
          { role: 'user', parts: [{ text: `(System: Follow instructions) ${lastUserMessage}` }] }
        ],
        config: {
          systemInstruction: teacherSystemPrompt,
          temperature: MODEL_CONFIGS.TEACHER_TEMP,
        },
      });

      let fullText = "";
      for await (const chunk of response) {
        if (signal?.aborted) break;
        const c = chunk as GenerateContentResponse;
        fullText += c.text || "";
        onStream(fullText);
      }
    }, 2, 2000, true);
  } catch (error: any) {
    if (error.message === "FALLBACK_TO_FLASH") {
      if (signal?.aborted) return;
      const response = await ai.models.generateContentStream({
        model: MODEL_CONFIGS.FLASH,
        contents: [
          ...recentHistory,
          { role: 'user', parts: [{ text: `(System: Follow instructions) ${lastUserMessage}` }] }
        ],
        config: { systemInstruction: teacherSystemPrompt },
      });

      let fullText = "";
      for await (const chunk of response) {
        if (signal?.aborted) break;
        const c = chunk as GenerateContentResponse;
        fullText += c.text || "";
        onStream(fullText);
      }
    } else {
      console.error("Teacher generation failed:", error);
      throw error;
    }
  }
};

export const generateSummary = async (
  pdfData: PDFDocumentData,
  highlights: Array<{ page: number, text: string }>,
  notes: SessionNote[],
  onUpdate: (text: string) => void
): Promise<void> => {
  const ai = getAIClient();

  const highlightContext = highlights.map(h => `[Page ${h.page}] ${h.text}`).join('\n');
  const noteContext = notes.map(n => n.text).join('\n');

  const metadata = {
    title: pdfData.fileName,
    sourceType: pdfData.sourceType,
    outline: pdfData.outline || [],
    documents: pdfData.documents?.map((d: any) => ({ name: d.name, type: d.type })) || []
  };

  try {
    const response = await ai.models.generateContentStream({
      model: MODEL_CONFIGS.FLASH,
      contents: PROMPTS.SUMMARY(highlightContext, noteContext, metadata),
    });

    let fullText = "";
    for await (const chunk of response) {
      const c = chunk as GenerateContentResponse;
      fullText += c.text || "";
      onUpdate(fullText);
    }
  } catch (error) {
    console.error("generateSummary error:", error);
  }
};

export const identifyRelevantSessions = async (
  queryText: string,
  sessions: Session[]
): Promise<string[]> => {
  const ai = getAIClient();
  const sessionList = sessions.map(s => ({
    id: s.id,
    title: s.title,
    summary: s.summary?.substring(0, 300) || "No summary."
  }));

  try {
    const response: GenerateContentResponse = await ai.models.generateContent({
      model: MODEL_CONFIGS.FLASH,
      contents: PROMPTS.BRAINSTORM_IDENTIFY(queryText, JSON.stringify(sessionList)),
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: { type: Type.STRING }
        }
      }
    });
    return extractJSON(response.text || "[]") || [];
  } catch (error) {
    return [];
  }
};

export const generateBrainstormResponse = async (
  messages: ChatMessage[],
  allSessions: Session[],
  relevantIds: string[],
  onStream: (text: string) => void,
  signal?: AbortSignal
): Promise<void> => {
  const ai = getAIClient();

  const context = allSessions
    .map((s, i) => ({ s, sourceId: i + 1 }))
    .filter(({ s }) => relevantIds.includes(s.id))
    .map(({ s, sourceId }) => (
      `--- SOURCE ID: ${sourceId} (Title: ${s.title}) ---\nSUMMARY:\n${s.summary || "No summary"}\nNOTES:\n${(s.notes || []).map(n => n.text).join('\n')}`
    )).join('\n\n');

  const history = messages.map(m => ({
    role: (m.role === MessageRole.USER ? 'user' : 'model') as 'user' | 'model',
    parts: [{ text: m.text }]
  }));

  if (history.length > 0 && history[history.length - 1].role === 'user') {
    history[history.length - 1].parts[0].text = `CONTEXT:\n${context}\n\nQUERY: ${history[history.length - 1].parts[0].text}`;
  }

  if (signal?.aborted) return;

  try {
    const response = await ai.models.generateContentStream({
      model: MODEL_CONFIGS.FLASH,
      contents: history,
      config: {
        systemInstruction: PROMPTS.BRAINSTORM_SYNTHESIS,
      },
    });

    let fullText = "";
    for await (const chunk of response) {
      if (signal?.aborted) break;
      const c = chunk as GenerateContentResponse;
      fullText += c.text || "";
      onStream(fullText);
    }
  } catch (error) {
    console.error("generateBrainstormResponse error:", error);
    throw error;
  }
};
