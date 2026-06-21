import { PDFPageData, MindMapNode, DocumentAsset, ChatMessage, MessageRole, SessionNote, Session, PDFDocumentData, TextChunk, DocumentMetadata, SessionImage } from "../types";
import { PROMPTS } from "../constants";
import { truncateMessageHistory } from "../../shared/services/aiService";

// --- Settings & Configuration ---

export interface AISettings {
  provider: 'openrouter' | 'gemini';
  model: string;
  openrouterKey: string;
  geminiKey: string;
}

export const getAISettings = (): AISettings => {
  const provider = (localStorage.getItem('thinknotes_ai_provider') as 'openrouter' | 'gemini') || 'openrouter';
  const model = localStorage.getItem('thinknotes_ai_model') || 'google/gemini-2.5-flash:free';
  const openrouterKey = localStorage.getItem('thinknotes_openrouter_api_key') || '';
  const geminiKey = localStorage.getItem('thinknotes_gemini_api_key') || '';
  return { provider, model, openrouterKey, geminiKey };
};

export const saveAISettings = (settings: AISettings) => {
  localStorage.setItem('thinknotes_ai_provider', settings.provider);
  localStorage.setItem('thinknotes_ai_model', settings.model);
  localStorage.setItem('thinknotes_openrouter_api_key', settings.openrouterKey);
  localStorage.setItem('thinknotes_gemini_api_key', settings.geminiKey);
};

// Test Connection Helper
export const testAIConnection = async (settings: AISettings): Promise<boolean> => {
  const apiKey = settings.provider === 'openrouter' ? settings.openrouterKey : settings.geminiKey;
  if (!apiKey.trim()) {
    throw new Error("API key is required to test connection.");
  }

  if (settings.provider === 'openrouter') {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: settings.model || 'google/gemini-2.5-flash:free',
        messages: [{ role: 'user', content: 'Say "OK"' }],
        max_tokens: 5,
      })
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(err || `OpenRouter API error (Status ${res.status})`);
    }
    const data = await res.json();
    return data.choices?.[0]?.message?.content?.toLowerCase().includes('ok') ?? false;
  } else {
    const modelName = settings.model || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey.trim()}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: 'Say "OK"' }] }],
        generationConfig: { maxOutputTokens: 5 }
      })
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(err || `Gemini API error (Status ${res.status})`);
    }
    const data = await res.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text?.toLowerCase().includes('ok') ?? false;
  }
};

// --- Low-Level AI Request Handlers ---

const callLLM = async (
  systemInstruction: string,
  prompt: string,
  jsonMode: boolean = false,
  jsonSchema?: any
): Promise<string> => {
  const settings = getAISettings();
  const apiKey = settings.provider === 'openrouter' ? settings.openrouterKey : settings.geminiKey;
  if (!apiKey.trim()) {
    throw new Error(`API key is missing for ${settings.provider === 'openrouter' ? 'OpenRouter' : 'Gemini'}. Please configure it in AI Provider Settings.`);
  }

  if (settings.provider === 'openrouter') {
    const body: any = {
      model: settings.model || 'google/gemini-2.5-flash:free',
      messages: [
        { role: 'system', content: systemInstruction },
        { role: 'user', content: prompt }
      ],
      temperature: 0.2,
    };
    if (jsonMode) {
      body.response_format = { type: 'json_object' };
    }

    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey.trim()}`,
        'HTTP-Referer': 'https://thinknotes.app',
        'X-Title': 'ThinkNotes',
      },
      body: JSON.stringify(body)
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`OpenRouter API error (${res.status}): ${errText}`);
    }

    const data = await res.json();
    return data.choices?.[0]?.message?.content || '';
  } else {
    const modelName = settings.model || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey.trim()}`;
    const body: any = {
      contents: [
        { role: 'user', parts: [{ text: prompt }] }
      ],
      systemInstruction: {
        parts: [{ text: systemInstruction }]
      },
      generationConfig: {
        temperature: 0.2,
      }
    };
    if (jsonMode) {
      body.generationConfig.responseMimeType = 'application/json';
      if (jsonSchema) {
        body.generationConfig.responseSchema = jsonSchema;
      }
    }

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body)
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini API error (${res.status}): ${errText}`);
    }

    const data = await res.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
  }
};

const callLLMStream = async (
  systemInstruction: string,
  history: ChatMessage[],
  onChunk: (text: string) => void,
  signal?: AbortSignal
): Promise<void> => {
  const settings = getAISettings();
  const apiKey = settings.provider === 'openrouter' ? settings.openrouterKey : settings.geminiKey;
  if (!apiKey.trim()) {
    throw new Error(`API key is missing for ${settings.provider === 'openrouter' ? 'OpenRouter' : 'Gemini'}. Please configure it in AI Provider Settings.`);
  }

  if (settings.provider === 'openrouter') {
    const formattedMessages = history.map(m => ({
      role: m.role === MessageRole.USER ? 'user' : 'assistant',
      content: m.text
    }));
    
    const messages = [
      { role: 'system', content: systemInstruction },
      ...formattedMessages
    ];

    const body = {
      model: settings.model || 'google/gemini-2.5-flash:free',
      messages,
      temperature: 0.2,
      stream: true
    };

    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey.trim()}`,
        'HTTP-Referer': 'https://thinknotes.app',
        'X-Title': 'ThinkNotes',
      },
      body: JSON.stringify(body),
      signal
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`OpenRouter stream API error (${res.status}): ${errText}`);
    }

    const reader = res.body!.getReader();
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
        const cleanLine = line.trim();
        if (!cleanLine) continue;
        if (cleanLine === 'data: [DONE]') continue;
        if (cleanLine.startsWith('data: ')) {
          try {
            const json = JSON.parse(cleanLine.substring(6));
            const delta = json.choices?.[0]?.delta?.content || '';
            if (delta) {
              fullText += delta;
              onChunk(fullText);
            }
          } catch (e) {
            // ignore malformed chunks
          }
        }
      }
    }
  } else {
    const modelName = settings.model || 'gemini-2.5-flash';
    // Append sse for unified parsing
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:streamContent?alt=sse&key=${apiKey.trim()}`;
    
    const contents = history.map(m => ({
      role: m.role === MessageRole.USER ? 'user' : 'model',
      parts: [{ text: m.text }]
    }));

    const body = {
      contents,
      systemInstruction: {
        parts: [{ text: systemInstruction }]
      },
      generationConfig: {
        temperature: 0.2,
      }
    };

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini stream API error (${res.status}): ${errText}`);
    }

    const reader = res.body!.getReader();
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
        const cleanLine = line.trim();
        if (!cleanLine) continue;
        if (cleanLine.startsWith('data: ')) {
          try {
            const json = JSON.parse(cleanLine.substring(6));
            const delta = json.candidates?.[0]?.content?.parts?.[0]?.text || '';
            if (delta) {
              fullText += delta;
              onChunk(fullText);
            }
          } catch (e) {
            // ignore
          }
        }
      }
    }
  }
};

// Helper JSON parser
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

// --- RAG & Plan Schemas ---

const CHUNK_INSIGHT_SCHEMA = {
  type: "OBJECT",
  properties: {
    sections: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          title: { type: "STRING" },
          description: { type: "STRING" },
          level: { type: "NUMBER" },
        },
        required: ["title", "description"],
      },
    },
  },
  required: ["sections"],
};

const PLAN_SCHEMA = {
  type: "OBJECT",
  properties: {
    nodes: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          id: { type: "STRING" },
          numberLabel: { type: "STRING" },
          depth: { type: "NUMBER" },
          title: { type: "STRING" },
          description: { type: "STRING" },
          pageNumber: { type: "NUMBER" },
          pageEnd: { type: "NUMBER" },
          status: { type: "STRING" },
        },
        required: ["id", "title", "description", "pageNumber", "pageEnd", "status"],
      }
    }
  },
  required: ["nodes"],
};

// --- RAG Helpers ---

const getTopRelevantPages = async (allPages: PDFPageData[], query: string, count = 6) => {
  if (!allPages || allPages.length === 0) return [];

  let keywords: string[] = [];
  try {
    const respText = await callLLM(
      "You are an AI assistant designed to extract 3-5 core search keywords from a user query.",
      PROMPTS.KEYWORD_EXTRACTOR(query),
      true
    );
    keywords = extractJSON(respText || "[]") || [];
  } catch (e) {
    console.error("Keyword extraction failed, falling back to query words:", e);
    keywords = query.toLowerCase().split(/\W+/).filter(w => w.length > 3);
  }

  if (keywords.length === 0) return allPages.slice(0, count);

  const rankedPages = allPages.map(page => {
    let score = 0;
    const text = (page.text || "").toLowerCase();
    keywords.forEach(kw => {
      const regex = new RegExp(kw.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
      const matches = text.match(regex);
      if (matches) score += matches.length;
    });
    return { ...page, score };
  });

  return rankedPages
    .sort((a, b) => b.score - a.score || a.pageNumber - b.pageNumber)
    .slice(0, count)
    .sort((a, b) => a.pageNumber - b.pageNumber);
};

const normalizePlanNodes = (nodes: any[]): MindMapNode[] => {
  let mainCounter = 0;
  let subCounter = 0;

  return (nodes || []).map((node) => {
    const depth = Number.isFinite(node.depth) && node.depth > 1 ? 2 : 1;

    if (depth === 1) {
      mainCounter += 1;
      subCounter = 0;
    } else {
      if (mainCounter === 0) {
        mainCounter = 1;
      }
      subCounter += 1;
    }

    const numberLabel = typeof node.numberLabel === 'string' && node.numberLabel.trim().length > 0
      ? node.numberLabel.trim()
      : depth === 1
        ? `${mainCounter}`
        : `${mainCounter}.${subCounter}`;

    return {
      ...node,
      numberLabel,
      depth,
      children: [],
      isGenerated: node.isGenerated ?? false,
      isInProgress: node.isInProgress ?? false,
    };
  });
};

const buildPlan = async (
  metadata: any,
  chunks: any[],
  sourceType = 'pdf',
  goal = ''
): Promise<MindMapNode[]> => {
  const orderedChunks = Array.isArray(chunks)
    ? [...chunks].map((chunk, index) => ({
        id: chunk.id || `chunk-${index}`,
        index: Number.isFinite(chunk.index) ? chunk.index : index,
        pageStart: Number.isFinite(chunk.pageStart) ? chunk.pageStart : (Number.isFinite(chunk.pageNumber) ? chunk.pageNumber : index + 1),
        pageEnd: Number.isFinite(chunk.pageEnd) ? chunk.pageEnd : (Number.isFinite(chunk.pageNumber) ? chunk.pageNumber : index + 1),
        text: typeof chunk.text === 'string' ? chunk.text : '',
        sourceId: chunk.sourceId || metadata.title || 'Document',
      })).sort((a, b) => {
        if (a.pageStart !== b.pageStart) return a.pageStart - b.pageStart;
        if (a.pageEnd !== b.pageEnd) return a.pageEnd - b.pageEnd;
        return (a.index || 0) - (b.index || 0);
      })
    : [];

  const collectedInsights = [];
  let currentStep = 0;
  const totalSteps = orderedChunks.length;

  for (const chunk of orderedChunks) {
    try {
      currentStep++;
      const resp = await callLLM(
        "You are an AI assistant helping a user extract section headings from a document.",
        PROMPTS.CHUNK_INSIGHT_EXTRACT(metadata, chunk, sourceType, goal),
        true,
        CHUNK_INSIGHT_SCHEMA
      );

      const parsed = extractJSON(resp || "{}");
      const sections = Array.isArray(parsed?.sections) ? parsed.sections : [];
      if (sections.length > 0) {
        collectedInsights.push({
          chunkId: chunk.id || `chunk-${chunk.index}`,
          pageStart: chunk.pageStart,
          pageEnd: chunk.pageEnd,
          sections: sections.slice(0, 20).map((section: any) => ({
            title: section.title,
            description: section.description,
            level: Number.isFinite(section.level) ? section.level : 1,
          })),
        });
      }
    } catch (e) {
      console.error(`buildPlan: chunk insight step failed for chunk ${chunk.id}:`, e);
    }
  }

  let finalNodes = [];
  try {
    const finalResp = await callLLM(
      "You are synthesizing the final flat learning plan for a document.",
      PROMPTS.PLAN_BUILDER_FINAL(metadata, collectedInsights, sourceType, goal),
      true,
      PLAN_SCHEMA
    );

    const parsed = extractJSON(finalResp || "{}");
    finalNodes = parsed?.nodes || [];
  } catch (e) {
    console.error("buildPlan: final synthesis step failed:", e);
  }

  if (!finalNodes || finalNodes.length === 0) {
    throw new Error("AI failed to generate a valid learning plan from the document chunks.");
  }

  return normalizePlanNodes(finalNodes);
};

const expandPlanSection = async (
  parentSection: any,
  chunks: any[],
  metadata: any,
  sourceType = 'pdf',
  goal = ''
): Promise<MindMapNode[]> => {
  const sectionChunks = chunks.filter(chunk => 
    chunk.pageStart <= parentSection.pageEnd && chunk.pageEnd >= parentSection.pageNumber
  );
  
  if (sectionChunks.length === 0) {
    console.warn(`expandPlanSection: no chunks found for section pages ${parentSection.pageNumber}–${parentSection.pageEnd}`);
    return [];
  }

  const sectionInsights = [];
  for (const chunk of sectionChunks) {
    try {
      const resp = await callLLM(
        "You are an AI assistant helping a user extract section headings from a document.",
        PROMPTS.CHUNK_INSIGHT_EXTRACT(metadata, chunk, sourceType, goal),
        true,
        CHUNK_INSIGHT_SCHEMA
      );

      const parsed = extractJSON(resp || "{}");
      const sections = Array.isArray(parsed?.sections) ? parsed.sections : [];
      if (sections.length > 0) {
        sectionInsights.push({
          chunkId: chunk.id || `chunk-${chunk.index}`,
          pageStart: chunk.pageStart,
          pageEnd: chunk.pageEnd,
          sections: sections.slice(0, 20).map((section: any) => ({
            title: section.title,
            description: section.description,
            level: Number.isFinite(section.level) ? section.level : 1,
          })),
        });
      }
    } catch (e) {
      console.error(`expandPlanSection: chunk insight extraction failed for chunk ${chunk.id}:`, e);
    }
  }

  let expandedNodes = [];
  try {
    const expansionResp = await callLLM(
      "You are breaking down a single section of a document into more granular sub-sections.",
      PROMPTS.PLAN_EXPANSION_REFINE(parentSection, sectionInsights, goal),
      true,
      PLAN_SCHEMA
    );

    const parsed = extractJSON(expansionResp || "{}");
    expandedNodes = parsed?.nodes || [];
  } catch (e) {
    console.error("expandPlanSection: expansion synthesis failed:", e);
  }

  if (!expandedNodes || expandedNodes.length === 0) {
    console.warn("expandPlanSection: no sub-sections returned, returning empty array");
    return [];
  }

  const normalized = expandedNodes.map((node: any, idx: number) => ({
    ...node,
    depth: 2,
    numberLabel: `${parentSection.numberLabel || '?'}.${idx + 1}`,
    isInProgress: idx === 0,
    isGenerated: false,
    children: [],
  }));

  return normalized;
};

// --- Public Client-side Router Functions ---

export const callAI = async (action: string, params: any): Promise<any> => {
  switch (action) {
    case 'generateMindMap': {
      const rawPages = params.pages || [];
      const normalizedChunks = rawPages.map((page: any, index: number) => ({
        id: page.id || `page-${page.pageNumber || index + 1}`,
        index,
        pageStart: page.pageNumber || index + 1,
        pageEnd: page.pageNumber || index + 1,
        text: page.text || '',
        sourceId: page.sourceId || params.metadata?.title || 'Document',
      }));
      const metadata = {
        title: params.metadata?.title || "Untitled Document",
        sourceType: params.sourceType || 'pdf',
        goal: params.goal
      };
      return await buildPlan(metadata, normalizedChunks, params.sourceType, params.goal);
    }
    case 'generateSessionTitle': {
      const context = (params.pages || []).slice(0, 3).map((p: any) => p.text).join('\n').substring(0, 4000);
      const resp = await callLLM(
        "You are an AI assistant designed to suggest concise session titles.",
        PROMPTS.SESSION_TITLE(context)
      );
      return resp.trim().replace(/^["']|["']$/g, '');
    }
    case 'identifyRelevantSessions': {
      const sessionList = (params.sessions || []).map((s: any) => ({
        id: s.id,
        title: s.title,
        summary: (s.summary || "No summary.").substring(0, 300)
      }));
      const resp = await callLLM(
        "You are a synthesis partner helping the user connect ideas across brainstorm sessions.",
        PROMPTS.BRAINSTORM_IDENTIFY(params.queryText, JSON.stringify(sessionList)),
        true
      );
      return extractJSON(resp || "[]") || [];
    }
    case 'filterRelevantFiles': {
      const files = params.files || [];
      if (files.length <= 1) return files.map((f: any) => f.id);
      const filesList = files.map((f: any) => `ID: ${f.id}, Name: ${f.name}, Type: ${f.type}`).join('\n');
      const resp = await callLLM(
        "You are an expert Research Assistant.",
        PROMPTS.FILE_FILTER(filesList, params.goal),
        true
      );
      return extractJSON(resp || "[]") || files.map((f: any) => f.id);
    }
    case 'buildPlan': {
      return await buildPlan(params.metadata, params.chunks, params.sourceType, params.goal);
    }
    case 'expandPlanSection': {
      return await expandPlanSection(params.parentSection, params.chunks, params.metadata, params.sourceType, params.goal);
    }
    default:
      throw new Error(`Unknown client-side callAI action: ${action}`);
  }
};

export const callAIStream = async (
  action: string,
  params: any,
  onChunk: (text: string) => void,
  onMindMapUpdate?: (nodes: MindMapNode[]) => void,
  signal?: AbortSignal
): Promise<void> => {
  switch (action) {
    case 'generateResponse': {
      const { messages, allPages, currentMindMap, sourceType = 'pdf', sessionGoal = '', simplifyMode = false, isKeywordSearch = false } = params;
      const fullPages = allPages || [];
      const inProgressNode = (currentMindMap || []).find((n: any) => n.isInProgress);

      let contextPages: any[] = [];
      if (isKeywordSearch && fullPages.length > 0) {
        contextPages = await getTopRelevantPages(fullPages, messages[messages.length - 1].text, 6);
      } else if (inProgressNode) {
        const startVal = inProgressNode.pageNumber || 1;
        const endVal = inProgressNode.pageEnd || (startVal + 4);
        const pageStart = Math.max(1, startVal - 1);
        const pageEnd = endVal + 2;
        contextPages = fullPages.filter((p: any) => p.pageNumber >= pageStart && p.pageNumber <= pageEnd);
      }

      if (contextPages.length === 0) {
        contextPages = fullPages.slice(0, 10);
      }

      const contextText = contextPages
        .map(p => `--- PAGE ${p.pageNumber} ---\n${p.text}`)
        .join('\n\n');

      const lastUserMessage = messages[messages.length - 1].text;
      const baseInstructions = isKeywordSearch
        ? `Answer the user's specific question: "${lastUserMessage}" based on the document content provided below. If you don't find it, prioritize the user's goal: "${sessionGoal}".`
        : inProgressNode 
          ? `Explain the section "${inProgressNode.title}" (Pages ${inProgressNode.pageNumber}–${inProgressNode.pageEnd || inProgressNode.pageNumber}) thoroughly. Focus strictly on these specific pages. Address the user's specific progress or question: "${lastUserMessage}"`
          : `Answer the user's question based on the document content provided below. Question: "${lastUserMessage}"`;

      const instructions = simplifyMode 
        ? `${baseInstructions}\n\n${PROMPTS.SIMPLIFY}`
        : baseInstructions;

      const systemInstruction = PROMPTS.TEACHER_SYSTEM(instructions, contextText, sourceType, sessionGoal);
      const history = messages.slice(-6).map((m: any) => ({
        id: m.id || String(Math.random()),
        role: m.role === MessageRole.USER ? MessageRole.USER : MessageRole.MODEL,
        text: m.text
      }));

      // Append system wrapper to the last message as done in backend
      if (history.length > 0 && history[history.length - 1].role === MessageRole.USER) {
        history[history.length - 1].text = `(System: Follow instructions above) ${history[history.length - 1].text}`;
      }

      await callLLMStream(systemInstruction, history, onChunk, signal);
      break;
    }
    case 'generateSummary': {
      const { highlights, notes, metadata, editorContent = "", images = [] } = params;
      const highlightContext = (highlights || []).map((h: any) => `[Page ${h.page}] ${h.text}`).join('\n');
      const noteContext = (notes || []).map((n: any) => n.text).join('\n');
      const fullNoteContext = [noteContext, editorContent].filter(Boolean).join('\n\n--- Main Note Content ---\n');

      const summaryPrompt = PROMPTS.SUMMARY(highlightContext, fullNoteContext, metadata, images);
      
      const history: ChatMessage[] = [
        { id: 'summary-req', role: MessageRole.USER, text: summaryPrompt }
      ];

      await callLLMStream("You are a Quick-Glance Synthesis Assistant.", history, onChunk, signal);
      break;
    }
    case 'generateBrainstormResponse': {
      const { messages, allSessions, relevantIds } = params;
      const context = allSessions
        .map((s: any, i: number) => ({ s, sourceId: i + 1 }))
        .filter(({ s }: any) => relevantIds.includes(s.id))
        .map(({ s, sourceId }: any) => `--- SOURCE ID: ${sourceId} (Title: ${s.title}) ---\nSUMMARY:\n${s.summary || "No summary"}\nNOTES:\n${(s.notes || []).map((n: any) => n.text).join('\n')}`)
        .join('\n\n');

      const history = messages.slice(-6).map((m: any) => ({
        id: m.id || String(Math.random()),
        role: m.role === MessageRole.USER ? MessageRole.USER : MessageRole.MODEL,
        text: m.text
      }));

      if (history.length > 0 && history[history.length - 1].role === MessageRole.USER) {
        history[history.length - 1].text = `CONTEXT:\n${context}\n\nQUERY: ${history[history.length - 1].text}`;
      }

      await callLLMStream(PROMPTS.BRAINSTORM_SYNTHESIS, history, onChunk, signal);
      break;
    }
    default:
      throw new Error(`Unknown client-side callAIStream action: ${action}`);
  }
};

// Re-export specific service functions to match imports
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
  maxHistory: number = 7,
  isDirectQuestion: boolean = true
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
      isKeywordSearch: isDirectQuestion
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
  onUpdate?: (text: string) => void,
  signal?: AbortSignal,
  groupDescription?: string,
  images?: SessionImage[]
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
    { 
      highlights, 
      notes: notes.map(n => ({ text: n.text })), 
      editorContent, 
      metadata,
      images: (images || []).map(img => ({ description: img.description || "" }))
    },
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