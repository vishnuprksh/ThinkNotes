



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
  // Send ALL pages for comprehensive plan generation
  const context = pages
    .map(p => `--- Page ${p.pageNumber} ---\n${p.text}`)
    .join('\n\n')
    .substring(0, 500000);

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
      isGenerated: false,
      isInProgress: false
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
      isGenerated: false,
      isInProgress: false
    }));
  } catch (error) {
    console.error("expandMindMapNode error:", error);
    return [];
  }
};

export const generateResponse = async (
  messages: ChatMessage[],
  allPages: PDFPageData[],
  currentMindMap: MindMapNode[],
  onStream: (text: string) => void,
  onMindMapUpdate: (nodes: MindMapNode[]) => void,
  sourceType: string = 'pdf',
  sessionGoal: string = "",
  simplifyMode: boolean = false,
  signal?: AbortSignal
): Promise<void> => {
  const ai = getAIClient();
  const lastUserMessage = messages[messages.length - 1].text;

  if (signal?.aborted) return;

  // Find the in-progress plan node
  const findInProgress = (nodes: MindMapNode[]): MindMapNode | null => {
    for (const n of nodes) {
      if (n.isInProgress) return n;
      const c = findInProgress(n.children || []);
      if (c) return c;
    }
    return null;
  };
  const inProgressNode = findInProgress(currentMindMap);

  // Determine relevant pages and instructions based on plan state
  let relevantPages: PDFPageData[];
  let baseInstructions: string;

  if (inProgressNode) {
    const pageStart = inProgressNode.pageNumber;
    const pageEnd = inProgressNode.pageEnd || pageStart + 3;
    relevantPages = allPages.filter(p => p.pageNumber >= pageStart && p.pageNumber <= pageEnd);
    if (relevantPages.length === 0) relevantPages = allPages.slice(0, 5);
    baseInstructions = `Explain the section "${inProgressNode.title}" (Pages ${pageStart}-${pageEnd}) in thorough detail. Cover every important concept, definition, data point, and finding. Include references to the exact text.`;
  } else {
    // No specific section - use first pages or keyword search
    relevantPages = allPages.slice(0, 10);
    baseInstructions = `Answer the user's question based on the document content. Include page references.`;
  }

    instructions = simplifyMode 
    ? `${baseInstructions}\n\n${PROMPTS.SIMPLIFY}`
    : baseInstructions;

  try {
    const orchestratorResponse = await retryWithBackoff<GenerateContentResponse>(() => ai.models.generateContent({
      model: MODEL_CONFIGS.FLASH,
      contents: [
        { role: "user", parts: [{ text: PROMPTS.ORCHESTRATOR(JSON.stringify(currentMindMap), lastUserMessage, relevantPages.map(p => `--- Page ${p.pageNumber || p.index} ---\n${p.text}`).join('\n\n'), sessionGoal) }] }
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            isSystemAction: { type: Type.BOOLEAN },
            planUpdate: { 
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  status: { type: Type.STRING, enum: ["locked", "in-progress", "completed"] },
                }
              }
            },
            teacherInstructions: { type: Type.STRING },
          },
          required: ["isSystemAction", "planUpdate", "teacherInstructions"]
        }
      }
    }));

    const orchestratorData = extractJSON(orchestratorResponse.text || "{}");
    if (orchestratorData?.planUpdate) {
      // Logic to update mind map nodes based on planUpdate
      const updateNodes = (nodes: MindMapNode[]): MindMapNode[] => {
        return nodes.map(node => {
          const update = orchestratorData.planUpdate.find((u: any) => u.id === node.id);
          let newNode = { ...node };
          if (update) {
            newNode.isInProgress = update.status === "in-progress";
            // Map status strings to whatever internal boolean/enum markers are used if needed
          }
          if (node.children) newNode.children = updateNodes(node.children);
          return newNode;
        });
      };
      onMindMapUpdate(updateNodes(currentMindMap));
    }
  } catch (err) {
    console.error("Orchestrator error:", err);
  }

  const contextText = relevantPages
    .map(p => `--- PAGE ${p.pageNumber} ---\n${p.text}`)
    .join('\n\n');

  const systemPrompt = PROMPTS.TEACHER_SYSTEM(instructions, contextText, sourceType, sessionGoal);

  const recentHistory = messages.slice(-6).map(m => ({
    role: (m.role === MessageRole.USER ? 'user' : 'model') as 'user' | 'model',
    parts: [{ text: m.text }]
  }));

  try {
    const responseArr = await ai.models.generateContentStream({
      model: MODEL_CONFIGS.FLASH,
      contents: recentHistory,
      config: {
        systemInstruction: systemPrompt,
        temperature: 0.2,
        tools: [
          { googleSearch: {} } as any
        ],
      },
    });

    let fullText = "";
    for await (const chunk of (responseArr as any)) {
      if (signal?.aborted) break;
      const c = chunk as GenerateContentResponse;
      fullText += c.text || "";
      onStream(fullText);
    }
  } catch (error) {
    console.error("Generation failed:", error);
    throw error;
  }
};

export const generateImageDescription = async (base64Image: string): Promise<string> => {
  const ai = getAIClient();
  const base64Data = base64Image.split(',')[1] || base64Image;

  try {
    const response = await retryWithBackoff<GenerateContentResponse>(() => ai.models.generateContent({
      model: MODEL_CONFIGS.FLASH,
      contents: [
        {
          role: "user",
          parts: [
            { text: PROMPTS.IMAGE_DESCRIPTION },
            {
              inlineData: {
                mimeType: "image/png",
                data: base64Data
              }
            }
          ]
        }
      ]
    }));

    return response.text?.trim() || "";
  } catch (error) {
    console.error("generateImageDescription error:", error);
    return "";
  }
};

export const generateSummary = async (
  pdfData: PDFDocumentData,
  highlights: Array<{ page: number, text: string }>,
  notes: SessionNote[],
  editorContent?: string,
  onUpdate?: (text: string) => void,
  signal?: AbortSignal,
  groupDescription?: string
): Promise<void> => {
  if (!onUpdate) return;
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
        temperature: 0.2,
        thinkingConfig: {
          thinkingLevel: "LOW",
        },
        tools: [
          { googleSearch: {} }
        ],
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
