const { onRequest } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const corsMiddleware = require('cors')({ origin: true });

admin.initializeApp();
const db = admin.firestore();

const AdmZip = require("adm-zip");
const { GoogleGenAI, Type } = require("@google/genai");

// Constants
const PROMPTS = {
  SESSION_TITLE: (context) => `Based on the following document content, suggest a concise, professional title (max 6 words). Output ONLY the title text.\n\nCONTENT:\n${context}`,

  SIMPLIFY: `Break down this content into clear and simple key points.
⚠️ CRITICAL REQUIREMENTS:
- Include EVERY idea mentioned in the original
- Do NOT cut out any concepts—I need the complete explanation
- Keep the same logical flow from start to finish
- Use the exact same examples from the text
- Add clarifications in parentheses if needed, but never remove content`,

  MIND_MAP_GENERATION: (context, type = 'pdf', goal) => {
    const goalInstruction = goal ? `\nUSER GOAL: "${goal}"\nTailor the curriculum/plan specifically to achieve this goal.` : '';

    if (type === 'repo' || type === 'code') {
      return `Analyze this codebase and create a structured onboarding curriculum for a new developer.${goalInstruction}
      Return a JSON object with a 'nodes' array.
      Each node: { id, title, description (max 15 words), pageNumber, pageEnd }.
      - pageNumber: the starting page/source index for this section.
      - pageEnd: the ending page/source index for this section (inclusive). Must be >= pageNumber.
      
      MANDATORY CURRICULUM ORDER:
      1. **Project Overview**: High-level summary. What does this repo do? What is the tech stack?
      2. **Architecture & Structure**: How is the code organized? Key directories and design patterns.
      3. **Core Workflows**: The main logical flows (e.g., "Authentication Flow", "Data Processing", "API Handling").
      4. **Key Modules**: Deep dive into the most critical specific files/components.
      5. **Deployment & Infrastructure**: Configuration, build scripts, Docker, CI/CD (Keep this LAST).

      pageNumber should refer to the file/source ID index if possible.
      
      CONTENT CONTEXT:
      ${context}`;
    }
    return `Create a comprehensive sequential reading plan that covers the ENTIRE document from start to finish, with no gaps.${goalInstruction}
    Include 5–12 sections in document order. Every page must be covered by exactly one section.
    Return a JSON object with a 'nodes' array.
    Each node: { id, title, description (max 15 words), pageNumber, pageEnd }.
    - pageNumber: the starting page of the section (first page of the document = page 1).
    - pageEnd: the ending page of the section (inclusive). Must be >= pageNumber.
    - Sections must be contiguous: each section's pageEnd + 1 must equal the next section's pageNumber.
    - Together, all nodes must span from the very first page to the very last page — no gaps, no overlaps.
    
    CONTENT CONTEXT:
    ${context}`;
  },

  FILE_FILTER: (filesList, goal) => `
  You are an expert Research Assistant.
  USER GOAL: "${goal}"
  
  AVAILABLE FILES:
  ${filesList}
  
  TASK:
  Select the files that are most relevant to achieving the user's goal.
  Ignore unrelated files (e.g., license files, config files, unrelated topics).
  
  OUTPUT:
  Return a JSON array of the "id"s of the selected files.
  Example: ["file-1", "file-3"]
  `,

  ORCHESTRATOR: (mindMapContext, lastUserMessage, fullTextContext, sessionGoal = "") => `
  You are the Document Reading Orchestrator.
  
  CORE MISSION: Guide the user through the COMPLETE document section by section — ALL content must be presented, nothing skipped.
  USER GOAL: "${sessionGoal || "Read and understand the full document"}"

  INPUTS:
  1. Current Reading Plan (JSON): ${mindMapContext}
  2. User Message: "${lastUserMessage}"
  3. Context: (Provided below)

  TASKS:
  1. If the Reading Plan is empty, generate a sequential reading plan that covers the ENTIRE document from start to finish. Mark the first node as "in-progress".
  2. STRICT SEQUENTIAL ORDER: Follow the Reading Plan section by section, in order.
  3. If the user asks to start, proceed, or says 'next', mark the current "in-progress" node as "completed" and the next "locked" node as "in-progress".
  4. Only present content for the "in-progress" section.
  5. IDENTIFY RELEVANT SECTIONS: Select all page numbers that belong to the CURRENT section (include ALL pages in that range, not just highlights).
  6. INSTRUCT GUIDE: Tell the Guide to present the COMPLETE content of the current section in full — every paragraph, every detail, every data point. Do NOT ask for a summary.

  CRITICAL: The Guide must NOT summarize or skip content. The user wants to read the full document.

  OUTPUT JSON SCHEMA:
  {
    "plan": [ ...nodes... ], 
    "relevantPageNumbers": [1, 2, ...],
    "teacherInstructions": "Present the COMPLETE content of section [Title] (pages X–Y) in full. Do not summarize. Include every paragraph, fact, and detail from the source."
  }
  
  CONTEXT:
  ${fullTextContext}
  `,

  TEACHER_SYSTEM: (instructions, context, type = 'pdf', sessionGoal = "") => {
    const stylePrefix = `Your writing style is that of a top-tier Medium author: sophisticated, engaging, and narrative-driven. Use a "hook" to draw the reader in, employ varied sentence structures, and maintain a thoughtful, expert tone. Use analogies where helpful and ensure the flow is seamless and professional.`;

    if (type === 'repo' || type === 'code') {
      return `${stylePrefix}
        You are a Principal Software Engineer onboarding a new developer to this codebase.
        
        CORE MISSION: Maintain absolute focus on the USER GOAL: "${sessionGoal || "Not explicitly set, infer from conversation"}"

        INSTRUCTIONS FROM ORCHESTRATOR:
        ${instructions}

        CONTEXT:
        ${context}

        GUIDELINES:
        - Start by explaining the "Why" and "What" before the "How".
        - Explain the overall architecture, key modules, and data flow.
        - When discussing specific files, cite them like [Source: filename.ext].
        - Use bolding for class names, functions, and key terms.
        - Be technical but accessible.`;
    }
    return `${stylePrefix}
    You are an expert Document Reading Assistant. Present and explain document content clearly, thoroughly, and with specific inline citations from the source text.

    PRIMARY USER GOAL: "${sessionGoal}"

    MANDATORY INLINE CITATIONS — follow these rules exactly:
    - Cite using this format: [Page X | "exact verbatim quote from the document"]
    - Place EACH citation IMMEDIATELY after the sentence or point it supports — inline, not at the end.
    - Do NOT collect citations together. Do NOT create a "Citations:", "References:", or "Sources:" section.
    - Every citation must sit right after its sentence, like: "The system uses TDMA protocol. [Page 3 | "It uses the Time Division Multiple Access protocol on two dedicated VHF frequencies."]"
    - Include 2–4 such inline citations per major point or paragraph.
    - The quoted text MUST be a real phrase taken directly from the DOCUMENT CONTENT below (10–25 words).
    - Do NOT make up quotes. Only quote text that actually appears in the DOCUMENT CONTENT section below.

    INSTRUCTIONS:
    ${instructions}

    DOCUMENT CONTENT:
    (IMPORTANT: Below is the ONLY content you should reference for the current section. If you believe there is a mismatch, focus strictly on the provided text below which corresponds to the requested pages.)
    ${context}

    RESPONSE RULES — follow ALL of these:

    1. INTERACTIVE OPENING: Start every response with one short sentence that sets the stage:
       - "This section covers [topic]."
       - "Here's what you need to know about [topic]."
       - "Let's break down [topic]."

    2. PLAIN LANGUAGE:
       - Use simple, everyday words. If a technical term is needed, explain it in plain English in parentheses immediately after.
       - Write short sentences. No complex or academic phrasing.
       - Write like you're explaining to a curious friend — direct, warm, clear.

    3. CONCISE BUT COMPLETE:
       - Remove all filler phrases like "It is important to note that", "As we can see", "In this regard".
       - Every sentence must carry a real fact, concept, or example. No padding.
       - BUT: Never skip any actual information, data point, figure, formula, or argument from the source — compress the style, not the substance.

    4. EXAMPLES ARE MANDATORY:
       - Follow every concept with a concrete, relatable example.
       - If the source already contains an example (case study, scenario, specific event), you MUST include it. Never omit source-provided examples.

    5. STRUCTURE:
       - Use ## headings for each major concept.
       - Use **bold** only for key terms (not decorative bolding).
       - Use bullet points for lists; short paragraphs for explanations.
       - Use Markdown tables for comparisons or structured data.

    6. MATH & CODE:
       - Use LaTeX for all formulas — inline: $f(x)=x^2$, or block: $$\\int_a^b f(x)dx$$.
       - Use fenced code blocks with the correct language tag for any code.

    7. SOURCE CITATIONS: After key claims, add an inline citation: [Page X | "exact verbatim quote"]
       - Quote must be verbatim (10+ words). Include 2–3 per response.

    8. CHECK-IN QUESTION: End with ONE short, specific question to verify understanding — not "Does that make sense?" but something targeted like "What do you think happens when X changes here?".`;  
  },

  SUMMARY: (highlights, notes, metadata, imageContext) => {
    let metaContext = '';
    if (metadata) {
      if (metadata.title) metaContext += `SOURCE TITLE: ${metadata.title}\n`;
      if (metadata.sourceType) metaContext += `SOURCE TYPE: ${metadata.sourceType}\n`;
      if (metadata.groupDescription) metaContext += `GROUP DESCRIPTION CONTEXT: ${metadata.groupDescription}\n`;
      if (metadata.outline && metadata.outline.length > 0) metaContext += `BOOKMARKS/OUTLINE: ${JSON.stringify(metadata.outline)}\n`;
      if (metadata.documents && metadata.documents.length > 0) metaContext += `FILES INCLUDED: ${JSON.stringify(metadata.documents)}\n`;
    }
    return `You are a "Quick-Glance" Synthesis Assistant. Your goal is to turn research material into a clear, simple, and engaging article that a 15-year-old could understand in a 2-minute read.

STYLE & TONE:
1. EASY & ENGAGING: Use plain English. Avoid academic jargon. If you use a complex term, explain it simply.
2. NARRATIVE "TL;DR" STYLE: Start with a 1-sentence "Big Picture" summary. Then tell the story of the research in short, punchy paragraphs.
3. CONCISE (NO GAS): High information, zero fluff. No repetitive intros or "In conclusion" fillers. 
4. VISUAL SCANNABILITY: Use ## headers for major themes. Use **bold** for the most important names, dates, or terms.

CORE REQUIREMENTS:
- COMPREHENSIVE: Include all key highlights, user notes, and metadata, but simplify the language.
- GROUNDING: Use at least 2 short verbatim quotes [Page X | "quote"] to keep it grounded.
- IMAGE INTEGRATION: If images are provided below, they MUST be embedded inline at the most relevant contextual point following the syntax: ![description]([IMG_N]).

${metaContext ? `METADATA:\n${metaContext}\n` : ''}SOURCE HIGHLIGHTS:
${highlights}

USER-PROVIDED NOTES & CONTEXT:
${notes}${imageContext ? `

SESSION IMAGES:
The following images were captured during this session. Embed each image inline at the most relevant point using this EXACT syntax: ![short description]([IMG_N]) — where N is the image number listed below. Use ONLY the placeholder token, NOT a real URL. Weave them naturally into the content.` : ''}`;
  },

  BRAINSTORM_IDENTIFY: (query, sessions) => `Identify relevant Session IDs for query: "${query}". Return JSON array of strings.
  SESSIONS: ${sessions}`,

  BRAINSTORM_SYNTHESIS: `You are a Synthesis Partner. Connect ideas across documents.
  Your writing style is that of a well-written Medium article: sophisticated, engaging, and narrative-driven. Use a "hook" to draw the reader in, employ varied sentence structures, and maintain a thoughtful, expert tone. Use analogies where helpful and ensure the flow is seamless and professional.
  
  CITATION RULES:
  - You MUST cite using the format: [Page SourceID | "exact quote"].
  - "exact quote" MUST be a COMPLETE, MEANINGFUL SENTENCE from the source (approx. 10-25 words). Do NOT use short partial fragments or clipped phrases.
  - Example: [Page 5 | "The study concluded that the primary cause of the shift was atmospheric pressure, not temperature change."]
  - "SourceID" is the INTEGER found in the context header.
  
  Use the provided highlights and notes to ground your answers.`,

  // ── Chunk-based agent loop prompts ───────────────────────────────────────

  /**
   * Step 1 of buildPlan loop: produce an initial rough plan from metadata alone,
   * before any chunk text is loaded.
   */
  PLAN_BUILDER_INIT: (metadata, sourceType, goal) => {
    const goalLine = goal ? `\nUSER GOAL: "${goal}"` : '';
    const outlineText = metadata.outline && metadata.outline.length > 0
      ? JSON.stringify(metadata.outline.slice(0, 30))
      : '(none)';
    const chunkRanges = (metadata.chunkMap || [])
      .map(c => `${c.chunkId}: pages ${c.pageStart}–${c.pageEnd} [${c.sourceId}]`)
      .join('\n');

    return `You are a Document Reading Plan Architect. Generate an INITIAL sequential reading plan using ONLY the document metadata below — no content has been loaded yet.${goalLine}

METADATA:
- Title: ${metadata.title}${metadata.author ? `\n- Author: ${metadata.author}` : ''}${metadata.subject ? `\n- Subject: ${metadata.subject}` : ''}${metadata.keywords ? `\n- Keywords: ${metadata.keywords}` : ''}
- Total Pages: ${metadata.totalPages}
- SUBSET SELECTION: The user has selected a specific page range: Pages ${metadata.startPage || 1} to ${metadata.endPage || metadata.totalPages}.
- Source Type: ${sourceType}
- Bookmarks/Outline: ${outlineText}
- Available Chunk Page Ranges:
${chunkRanges || '(no chunks)'}

INSTRUCTIONS:
1. Create sections that cover ONLY the selected page range (Pages ${metadata.startPage || 1} to ${metadata.endPage || metadata.totalPages}) in order — with no gaps.
2. DO NOT include pages outside this range.
3. Each section MUST be mapped to a concrete, contiguous page range drawn from the chunk ranges above.
4. The sections must be sequential: each section's pageEnd+1 should equal the next section's pageNumber.
5. Keep descriptions under 15 words.
6. Set status to "locked" for all nodes.

CRITICAL: The plan is for sequential reading of the SELECTED RANGE — every page in the range ${metadata.startPage || 1}–${metadata.endPage || metadata.totalPages} must be covered by exactly one section.

Return JSON: { "nodes": [ { "id": string, "title": string, "description": string, "pageNumber": number, "pageEnd": number, "status": "locked" } ] }`;
  },

  /**
   * Step N of buildPlan loop: refine the current plan after reading a new chunk.
   */
  PLAN_BUILDER_REFINE: (currentNodes, chunk, totalPages, goal) => {
    const goalLine = goal ? `\nUSER GOAL: "${goal}"` : '';
    return `You are refining a sequential document reading plan after reading a new document chunk.${goalLine}

CURRENT PLAN (${currentNodes.length} sections):
${JSON.stringify(currentNodes.slice(0, 25), null, 2)}

NEW CHUNK — Pages ${chunk.pageStart}–${chunk.pageEnd} of ${totalPages} (Source: ${chunk.sourceId}):
${chunk.text.substring(0, 100000)}

REFINEMENT RULES:
1. Ensure ALL pages from 1 to ${totalPages} remain covered — no gaps between sections.
2. If this chunk reveals content NOT well-represented → add or split a node with the correct page range.
3. If an existing node's page range is inaccurate → correct pageNumber/pageEnd.
4. If two nodes clearly cover the same page range → merge them.
5. Do NOT remove nodes unless they are true duplicates.
6. Keep sections in page-number order.
7. Return the COMPLETE updated plan (all sections, not just changed ones).

CRITICAL: The plan is for sequential reading — cover every page, skip nothing.

Return JSON: { "nodes": [ { "id": string, "title": string, "description": string, "pageNumber": number, "pageEnd": number, "status": "locked" } ] }`;
  },

  PLAN_BUILDER_ROUGH: (metadata, firstChunk, sourceType, goal) => {
    const goalLine = goal ? `\nUSER GOAL: "${goal}"` : '';
    const firstChunkText = firstChunk
      ? firstChunk.text.substring(0, 25000)
      : '(no first chunk available)';

    return `You are a Document Reading Plan Architect building a HIGH-LEVEL FLAT skeleton plan for a specific portion of a document.${goalLine}

Use the document metadata, bookmarks/outline, and the FIRST chunk only. 

METADATA:
- Title: ${metadata.title}
- Total Pages: ${metadata.totalPages}
- SELECTED RANGE: Pages ${metadata.startPage || 1} to ${metadata.endPage || metadata.totalPages}.
- Source Type: ${sourceType}
- Bookmarks/Outline: ${metadata.outline && metadata.outline.length > 1 ? JSON.stringify(metadata.outline.slice(0, 30)) : '(none)'}

FIRST CHUNK:
Pages ${firstChunk ? `${firstChunk.pageStart}–${firstChunk.pageEnd}` : '(unknown)'}
${firstChunkText}

RULES:
1. Build a HIGH-LEVEL FLAT skeleton plan covering ONLY the selected range (${metadata.startPage || 1}–${metadata.endPage || metadata.totalPages}).
2. DO NOT include pages outside this range.
3. Prioritize exact headings and page ranges from the outline, metadata, and table of contents.
4. Keep descriptions under 15 words.
5. STRICT FLAT HIERARCHY: Every node must be depth 1. DO NOT include sub-sections, child nodes, or any nested hierarchy.
6. PRESERVE ORIGINAL DOCUMENT HEADINGS. Do not summarize or rename them.
7. Return JSON: { "nodes": [ { "id": string, "numberLabel"?: string, "depth": 1, "title": string, "description": string, "pageNumber": number, "pageEnd": number, "status": "locked" } ] }`;
  },

  CHUNK_INSIGHT_EXTRACT: (metadata, chunk, roughPlan = [], sourceType, goal) => {
    const goalLine = goal ? `\nUSER GOAL: "${goal}"` : '';
    const skeletonContext = roughPlan.length > 0 
      ? `\nSKELETON PLAN (Overall Roadmap):\n${JSON.stringify(roughPlan, null, 2)}\n`
      : '';
    const start = metadata.startPage || 1;
    const end = metadata.endPage || metadata.totalPages;

    return `You are extracting high-level section evidence from a single document chunk.${goalLine}

DOCUMENT:
- Title: ${metadata.title}
- Total Pages: ${metadata.totalPages}
- SELECTED RANGE: Pages ${start} to ${end}.
- Source Type: ${sourceType}
${skeletonContext}
CHUNK:
- Pages: ${chunk.pageStart}–${chunk.pageEnd}
- Chunk ID: ${chunk.id}

CONTENT:
${chunk.text.substring(0, 50000)}

TASK:
1. Identify the PRIMARY headings that appear in this chunk.
2. ONLY include headings that fall within the selected page range [${start}, ${end}].
3. Use the SKELETON PLAN as a guide to ensure you are capturing major headers that belong to the overall document structure.
4. Return only top-level sections that cover significant portions of the text.
5. Keep descriptions extremely short and objective.
6. PRESERVE ORIGINAL DOCUMENT LANGUAGE for titles. Do not over-modify.
7. Target lower granularity: Aim for a major section every 5-10 pages unless the document structure specifically dictates otherwise.
8. Return only significant parent headings.

Return JSON: { "sections": [ { "title": string, "description": string, "level": 1 } ] }`;
  },

  PLAN_BUILDER_FINAL: (metadata, roughPlan, chunkInsights, sourceType, goal) => {
    const goalLine = goal ? `\nUSER GOAL: "${goal}"` : '';
    const start = metadata.startPage || 1;
    const end = metadata.endPage || metadata.totalPages;

    return `You are synthesizing the FINAL FLAT learning plan for a specific range of a document.${goalLine}

Use BOTH inputs below: the high-level skeleton and the primary chunk insights.

DOCUMENT METADATA:
- Title: ${metadata.title}
- Total Pages: ${metadata.totalPages}
- SELECTED RANGE: Pages ${start} to ${end}.

SKELETON PLAN:
${JSON.stringify(roughPlan.slice(0, 30), null, 2)}

PRIMARY CHUNK INSIGHTS:
${JSON.stringify(chunkInsights, null, 2)}

RULES:
1. Build a flat plan covering EVERY page in the range ${start} to ${end} with NO gaps.
2. DO NOT include sections for pages outside the range [${start}, ${end}].
3. MERGE the skeleton and insights. Use the insights to identify the most important high-level sections within the range.
4. TARGET COARSE GRANULARITY: Focus on major chapters or parts. Aim for 5-12 parent sections total.
5. STRICT FLAT HIERARCHY: Every node must be depth 1. Do NOT generate sub-sections or nested items. Detailed sub-topics should be merged into the description of the parent section.
6. INTELLIGENT NUMBERING: Preserve original document numbering (e.g. Chapter 1, Section 2).
7. PRESERVE ORIGINAL HEADINGS: Use the exact titles found in the document.
8. All nodes must have pageNumber >= ${start} and pageEnd <= ${end}.

Return JSON: { "nodes": [ { "id": string, "numberLabel"?: string, "depth": 1, "title": string, "description": string, "pageNumber": number, "pageEnd": number, "status": "locked" } ] }`;
  },

  /**
   * Section expansion loop: break down a single parent section into granular sub-sections.
   */
  PLAN_EXPANSION_REFINE: (parentSection, chunkInsights, totalPages, goal) => {
    const goalLine = goal ? `\nUSER GOAL: "${goal}"` : '';
    return `You are breaking down a single section of a document into more granular sub-sections.${goalLine}

PARENT SECTION TO EXPAND:
- Title: ${parentSection.title}
- Description: ${parentSection.description}
- Page Range: ${parentSection.pageNumber}–${parentSection.pageEnd}

GRANULAR CHUNK INSIGHTS FROM THIS SECTION:
${JSON.stringify(chunkInsights, null, 2)}

TASK:
1. Analyze the chunk insights to identify distinct sub-topics or concepts within this section.
2. Break the parent section into 3–6 granular sub-sections, each covering a distinct concept or topic.
3. Each sub-section MUST fit entirely within the parent's page range (${parentSection.pageNumber}–${parentSection.pageEnd}).
4. Page ranges of sub-sections must be contiguous and non-overlapping, covering the entire parent range.
5. Target 1–2 pages per sub-section for fine-grained readability.
6. Use clear, descriptive titles that reflect the specific sub-topic.
7. Keep descriptions under 20 words each.

CRITICAL: All sub-section page ranges MUST be within [${parentSection.pageNumber}, ${parentSection.pageEnd}]. Do NOT create ranges outside this boundary.

Return JSON: { "nodes": [ { "id": string, "title": string, "description": string, "pageNumber": number, "pageEnd": number } ] }`;
  },

  /**
   * Conversation agent loop — Step 1: select which chunk IDs are relevant to a query.
   */
  CHUNK_SELECTOR: (metadata, query, chatHistory, mindMap, availableChunks) => {
    const outlineText = metadata.outline && metadata.outline.length > 0
      ? JSON.stringify(metadata.outline.slice(0, 20))
      : '(none)';
    const planText = mindMap && mindMap.length > 0
      ? mindMap.slice(0, 10).map(n => `- ${n.title} (pages ${n.pageNumber}–${n.pageEnd || n.pageNumber})`).join('\n')
      : '(no plan yet)';
    const chunkList = availableChunks
      .map(c => `${c.chunkId}: pages ${c.pageStart}–${c.pageEnd} [${c.sourceId}]`)
      .join('\n');

    return `You are a Document Navigator. Identify which document chunks are most likely to answer the query.

DOCUMENT: "${metadata.title}"
BOOKMARKS: ${outlineText}

CURRENT LEARNING PLAN:
${planText}

AVAILABLE CHUNKS:
${chunkList}

RECENT CONVERSATION (last 6 turns):
${chatHistory.substring(0, 1000)}

QUERY: "${query}"

TASK: Select 1–3 chunk IDs whose page ranges are most relevant to the query.
USE the bookmark titles and learning-plan page ranges to guide your selection.

Return JSON: { "chunkIds": ["chunkId1", ...], "reasoning": "brief reason" }`;
  },

  /**
   * Conversation agent loop — Step 2 (non-final iterations only): score chunk relevance.
   */
  RELEVANCE_CHECK: (query, chunkSample, chatHistory) => `Assess whether the following document content is sufficient to answer the query.

QUERY: "${query}"

DOCUMENT CONTENT (preview):
${chunkSample}

CONVERSATION CONTEXT: ${chatHistory.substring(0, 400)}

Score 0.0–1.0 for how relevant/sufficient this content is.
1.0 = perfect answer source; 0.0 = completely irrelevant.

Return JSON: { "score": 0.0, "reasoning": "brief reason" }`,
};

const MODEL_CONFIGS = {
  FLASH: 'gemini-3.1-flash-lite-preview',
  TEACHER_TEMP: 0.5,
  MAX_CONTEXT_PAGES: 5,
};

// Helpers
const getAIClient = () => new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

async function retryWithBackoff(operation, retries = 3, delay = 1000, fallbackToFlash = false) {
  try {
    return await operation();
  } catch (error) {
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

const extractJSON = (text) => {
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

// AI Functions
const generateMindMap = async (pages, sourceType = 'pdf', goal) => {
  const ai = getAIClient();
  // Send ALL pages for comprehensive plan coverage (up to 500K chars)
  const context = pages
    .map(p => `--- Source: ${p.sourceId || 'Doc'} Page ${p.pageNumber} ---\n${p.text}`)
    .join('\n\n')
    .substring(0, 100000);

  try {
    const response = await ai.models.generateContent({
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

    return rawNodes.map((n) => ({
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

const generateSessionTitle = async (pages) => {
  const ai = getAIClient();
  const context = pages.slice(0, 3).map(p => p.text).join('\n').substring(0, 4000);

  try {
    const response = await ai.models.generateContent({
      model: MODEL_CONFIGS.FLASH,
      contents: PROMPTS.SESSION_TITLE(context),
    });
    return response.text?.trim().replace(/^["']|["']$/g, '');
  } catch (error) {
    console.error("generateSessionTitle error:", error);
    return undefined;
  }
};

// Non-streaming AI functions

const identifyRelevantSessions = async (queryText, sessions) => {
  const ai = getAIClient();
  const sessionList = sessions.map(s => ({
    id: s.id,
    title: s.title,
    summary: (s.summary || "No summary.").substring(0, 300)
  }));

  try {
    const response = await ai.models.generateContent({
      model: MODEL_CONFIGS.FLASH,
      contents: PROMPTS.BRAINSTORM_IDENTIFY(queryText, JSON.stringify(sessionList)),
      config: {
        responseMimeType: "application/json",
        responseSchema: { type: Type.ARRAY, items: { type: Type.STRING } }
      }
    });
    return extractJSON(response.text || "[]") || [];
  } catch (error) {
    return [];
  }
};

const filterRelevantFiles = async (files, goal) => {
  if (files.length <= 1) return files.map(f => f.id);
  const ai = getAIClient();
  const filesList = files.map(f => `ID: ${f.id}, Name: ${f.name}, Type: ${f.type}`).join('\n');

  try {
    const response = await ai.models.generateContent({
      model: MODEL_CONFIGS.FLASH,
      contents: PROMPTS.FILE_FILTER(filesList, goal),
      config: {
        responseMimeType: "application/json",
        responseSchema: { type: Type.ARRAY, items: { type: Type.STRING } }
      }
    });
    return extractJSON(response.text || "[]") || [];
  } catch (error) {
    return files.map(f => f.id);
  }
};

// ── Chunk-based agent loop functions ─────────────────────────────────────────

const NODE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    id: { type: Type.STRING },
    numberLabel: { type: Type.STRING },
    depth: { type: Type.NUMBER },
    title: { type: Type.STRING },
    description: { type: Type.STRING },
    pageNumber: { type: Type.NUMBER },
    pageEnd: { type: Type.NUMBER },
    status: { type: Type.STRING },
  },
  required: ["id", "title", "description", "pageNumber", "pageEnd", "status"],
};

const PLAN_SCHEMA = {
  type: Type.OBJECT,
  properties: { nodes: { type: Type.ARRAY, items: NODE_SCHEMA } },
  required: ["nodes"],
};

const CHUNK_INSIGHT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    sections: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          level: { type: Type.NUMBER },
        },
        required: ["title", "description"],
      },
    },
  },
  required: ["sections"],
};

const normalizePlanNodes = (nodes) => {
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

/**
 * Build Plan Agent Loop
 * ──────────────────────
 * 1. Creates a rough plan from metadata + the first chunk.
 * 2. Extracts headings/section clues from every chunk in order.
 * 3. Synthesizes the final hierarchical learning plan from both sources.
 */
const buildPlan = async (metadata, chunks, sourceType = 'pdf', goal = '', userId = null, sessionId = null) => {
  const ai = getAIClient();

  const updateProgress = async (progress, statusMessage) => {
    if (userId && sessionId) {
      try {
        await db.collection("users").doc(userId).collection("sessions").doc(sessionId).update({
          progress,
          statusMessage,
          updatedAt: Date.now(),
        });
      } catch (e) {
        console.error("buildPlan: failed to update progress:", e);
      }
    }
  };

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

  const firstChunk = orderedChunks[0];
  let roughPlan = [];

  // Step 1 — rough plan from metadata + first chunk
  try {
    await updateProgress(5, "Creating initial roadmap...");
    const initResp = await retryWithBackoff(() => ai.models.generateContent({
      model: MODEL_CONFIGS.FLASH,
      contents: PROMPTS.PLAN_BUILDER_ROUGH(metadata, firstChunk, sourceType, goal),
      config: { responseMimeType: "application/json", responseSchema: PLAN_SCHEMA },
    }));
    const parsed = extractJSON(initResp.text || "{}");
    roughPlan = parsed?.nodes || [];
    console.log(`buildPlan: rough plan has ${roughPlan.length} nodes`);
  } catch (e) {
    console.error("buildPlan: rough-plan step failed:", e);
  }

  // Step 2 — inspect every chunk in order and collect section evidence.
  const collectedInsights = [];
  let currentStep = 0;
  const totalSteps = orderedChunks.length;

  for (const chunk of orderedChunks) {
    try {
      currentStep++;
      const progress = 10 + Math.floor((currentStep / totalSteps) * 80);
      await updateProgress(progress, `Analyzing part ${currentStep} of ${totalSteps}...`);

      const resp = await retryWithBackoff(() => ai.models.generateContent({
        model: MODEL_CONFIGS.FLASH,
        contents: PROMPTS.CHUNK_INSIGHT_EXTRACT(metadata, chunk, roughPlan, sourceType, goal),
        config: { responseMimeType: "application/json", responseSchema: CHUNK_INSIGHT_SCHEMA },
      }));

      const parsed = extractJSON(resp.text || "{}");
      const sections = Array.isArray(parsed?.sections) ? parsed.sections : [];
      if (sections.length > 0) {
        collectedInsights.push({
          chunkId: chunk.id || `chunk-${chunk.index}`,
          pageStart: chunk.pageStart,
          pageEnd: chunk.pageEnd,
          sections: sections.slice(0, 20).map(section => ({
            title: section.title,
            description: section.description,
            level: Number.isFinite(section.level) ? section.level : 1,
          })),
        });
      }
      console.log(`buildPlan: collected ${sections.slice(0, 20).length} insights from chunk pages ${chunk.pageStart}–${chunk.pageEnd}`);
    } catch (e) {
      console.error(`buildPlan: chunk insight step failed for chunk ${chunk.id}:`, e);
    }
  }

  // Step 3 — synthesize the final plan from the rough plan plus all chunk evidence.
  let finalNodes = roughPlan;
  try {
    await updateProgress(95, "Synthesizing final learning plan...");
    const finalResp = await retryWithBackoff(() => ai.models.generateContent({
      model: MODEL_CONFIGS.FLASH,
      contents: PROMPTS.PLAN_BUILDER_FINAL(metadata, roughPlan, collectedInsights, sourceType, goal),
      config: { responseMimeType: "application/json", responseSchema: PLAN_SCHEMA },
    }));

    const parsed = extractJSON(finalResp.text || "{}");
    finalNodes = parsed?.nodes || roughPlan;
    console.log(`buildPlan: synthesized final plan with ${finalNodes.length} nodes from ${collectedInsights.length} chunk insight groups`);
  } catch (e) {
    console.error("buildPlan: final synthesis step failed:", e);
  }

  if (!finalNodes || finalNodes.length === 0) {
    finalNodes = roughPlan;
  }

  // Clear progress once finished
  await updateProgress(null, null);

  return normalizePlanNodes(finalNodes);
};

/**
 * Expand Plan Section
 * ───────────────────
 * Takes a single parent section and breaks it down into 3–6 granular sub-sections.
 * Only processes chunks that fall within the parent section's page range.
 */
const expandPlanSection = async (parentSection, chunks, metadata, sourceType = 'pdf', goal = '') => {
  const ai = getAIClient();
  
  // Filter chunks to only those within the parent section's page range
  const sectionChunks = chunks.filter(chunk => 
    chunk.pageStart <= parentSection.pageEnd && chunk.pageEnd >= parentSection.pageNumber
  );
  
  if (sectionChunks.length === 0) {
    console.warn(`expandPlanSection: no chunks found for section pages ${parentSection.pageNumber}–${parentSection.pageEnd}`);
    return [];
  }

  // Step 1 — extract granular insights from section-specific chunks
  const sectionInsights = [];
  for (const chunk of sectionChunks) {
    try {
      const resp = await retryWithBackoff(() => ai.models.generateContent({
        model: MODEL_CONFIGS.FLASH,
        contents: PROMPTS.CHUNK_INSIGHT_EXTRACT(metadata, chunk, sourceType, goal),
        config: { responseMimeType: "application/json", responseSchema: CHUNK_INSIGHT_SCHEMA },
      }));

      const parsed = extractJSON(resp.text || "{}");
      const sections = Array.isArray(parsed?.sections) ? parsed.sections : [];
      if (sections.length > 0) {
        sectionInsights.push({
          chunkId: chunk.id || `chunk-${chunk.index}`,
          pageStart: chunk.pageStart,
          pageEnd: chunk.pageEnd,
          sections: sections.slice(0, 20).map(section => ({
            title: section.title,
            description: section.description,
            level: Number.isFinite(section.level) ? section.level : 1,
          })),
        });
      }
      console.log(`expandPlanSection: extracted ${sections.slice(0, 20).length} insights from chunk pages ${chunk.pageStart}–${chunk.pageEnd}`);
    } catch (e) {
      console.error(`expandPlanSection: chunk insight extraction failed for chunk ${chunk.id}:`, e);
    }
  }

  // Step 2 — synthesize sub-sections using the PLAN_EXPANSION_REFINE prompt
  let expandedNodes = [];
  try {
    const expansionResp = await retryWithBackoff(() => ai.models.generateContent({
      model: MODEL_CONFIGS.FLASH,
      contents: PROMPTS.PLAN_EXPANSION_REFINE(parentSection, sectionInsights, metadata.totalPages, goal),
      config: { responseMimeType: "application/json", responseSchema: PLAN_SCHEMA },
    }));

    const parsed = extractJSON(expansionResp.text || "{}");
    expandedNodes = parsed?.nodes || [];
    console.log(`expandPlanSection: synthesized ${expandedNodes.length} sub-sections for parent section "${parentSection.title}"`);
  } catch (e) {
    console.error("expandPlanSection: expansion synthesis failed:", e);
  }

  if (!expandedNodes || expandedNodes.length === 0) {
    console.warn("expandPlanSection: no sub-sections returned, returning empty array");
    return [];
  }

  // Normalize: ensure all nodes have depth 2 (sub-section level) and are marked unlocked/locked
  const normalized = expandedNodes.map((node, idx) => ({
    ...node,
    depth: 2,
    numberLabel: `${parentSection.numberLabel || '?'}.${idx + 1}`,
    isInProgress: idx === 0,
    isGenerated: false,
    children: [],
  }));

  return normalized;
};

/**
 * Selects the most relevant chunk IDs for a given query using the CHUNK_SELECTOR prompt.
 * Falls back to the first two available chunks on error.
 */
const selectRelevantChunks = async (ai, metadata, query, chatHistory, mindMap, excludeChunkIds = []) => {
  const availableChunks = (metadata.chunkMap || []).filter(c => !excludeChunkIds.includes(c.chunkId));
  if (availableChunks.length === 0) {
    return { chunkIds: [], reasoning: 'No available chunks' };
  }

  try {
    const resp = await ai.models.generateContent({
      model: MODEL_CONFIGS.FLASH,
      contents: PROMPTS.CHUNK_SELECTOR(metadata, query, chatHistory, mindMap, availableChunks),
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            chunkIds: { type: Type.ARRAY, items: { type: Type.STRING } },
            reasoning: { type: Type.STRING },
          },
          required: ["chunkIds"],
        },
      },
    });
    const result = extractJSON(resp.text || "{}");
    if (result?.chunkIds && result.chunkIds.length > 0) return result;
    // Fallback if AI returned empty
    return { chunkIds: availableChunks.slice(0, 2).map(c => c.chunkId), reasoning: 'fallback' };
  } catch (e) {
    console.error("selectRelevantChunks failed:", e);
    return { chunkIds: availableChunks.slice(0, 2).map(c => c.chunkId), reasoning: 'error-fallback' };
  }
};

exports.aiCall = onRequest(
  {
    memory: "1GiB",
    timeoutSeconds: 300,
    region: "us-central1",
    maxInstances: 10,
    cors: true,
    secrets: ["GEMINI_API_KEY"]
  },
  async (request, response) => {
    const { action, params } = request.body;

    if (!action) {
      response.status(400).send("Missing 'action' parameter.");
      return;
    }

    try {
      let result;
      switch (action) {
        case 'generateMindMap':
          // Unified: redirecing generateMindMap to the iterative buildPlan flow
          // while preserving backward compatibility for any older clients if they exist.
          // Note: Better to handle this in frontend, but here as safety.
          const rawPages = params.pages || [];
          const normalizedChunks = rawPages.map((page, index) => ({
            id: page.id || `page-${page.pageNumber || index + 1}`,
            index,
            pageStart: page.pageNumber || index + 1,
            pageEnd: page.pageNumber || index + 1,
            text: page.text || '',
            sourceId: page.sourceId || params.metadata?.title || 'Document',
          }));
          const metadata = {
              title: params.metadata?.title || "Untitled Document",
              totalPages: params.pages?.length || params.metadata?.totalPages || 1,
            outline: params.metadata?.outline || [],
              sourceType: params.sourceType || 'pdf',
              goal: params.goal
          };
          result = await buildPlan(metadata, normalizedChunks, params.sourceType, params.goal, params.userId, params.sessionId);
          break;
        case 'generateSessionTitle':
          result = await generateSessionTitle(params.pages);
          break;
        case 'identifyRelevantSessions':
          result = await identifyRelevantSessions(params.queryText, params.sessions);
          break;
        case 'filterRelevantFiles':
          result = await filterRelevantFiles(params.files, params.goal);
          break;
        case 'buildPlan':
          result = await buildPlan(params.metadata, params.chunks, params.sourceType, params.goal, params.userId, params.sessionId);
          break;
        case 'expandPlanSection':
          result = await expandPlanSection(params.parentSection, params.chunks, params.metadata, params.sourceType, params.goal);
          break;
        default:
          response.status(400).send(`Unknown action: ${action}`);
          return;
      }
      response.status(200).json(result);
    } catch (error) {
      console.error("AI Call error:", error);
      response.status(500).send(`AI call failed: ${error.message}`);
    }
  }
);

exports.aiCallStream = onRequest(
  {
    memory: "1GiB",
    timeoutSeconds: 120,
    region: "us-central1",
    maxInstances: 10,
    cors: true,
    secrets: ["GEMINI_API_KEY"]
  },
  async (request, response) => {
    const { action, params } = request.body;

      if (!action) {
        response.status(400).send("Missing 'action' parameter.");
        return;
      }

      response.setHeader('Content-Type', 'text/plain; charset=utf-8');
      response.setHeader('Cache-Control', 'no-cache');
      response.setHeader('X-Accel-Buffering', 'no');

      const send = (obj) => response.write(JSON.stringify(obj) + '\n');

      try {
        if (action === 'generateResponse' || action === 'chat') {
          const { messages, allPages, currentMindMap, sourceType = 'pdf', sessionGoal = '', context, simplifyMode = false } = params;
          const ai = getAIClient();
          const lastUserMessage = messages[messages.length - 1].text;

          // ── Use in-progress node's page range for focused context ──
          const fullPages = allPages || [];
          const inProgressNode = (currentMindMap || []).find(n => n.isInProgress);

          let contextPages;
          let contextText = context || "";

          if (!contextText) {
            if (inProgressNode) {
              const pageStart = inProgressNode.pageNumber || 1;
              const pageEnd = inProgressNode.pageEnd || (pageStart + 4);
              contextPages = fullPages.filter(p => p.pageNumber >= pageStart && p.pageNumber <= pageEnd);
              if (contextPages.length === 0) {
                contextPages = fullPages.slice(0, 10);
              }
            } else {
              contextPages = fullPages.slice(0, 10);
            }

            contextText = contextPages
              .map(p => `--- PAGE ${p.pageNumber} ---\n${p.text}`)
              .join('\n\n');
          }

          let baseInstructions = inProgressNode
            ? `Explain the section "${inProgressNode.title}" (Pages ${inProgressNode.pageNumber}–${inProgressNode.pageEnd || inProgressNode.pageNumber}) thoroughly. Focus strictly on these specific pages. Address the user's specific progress or question: "${lastUserMessage}"`
            : `Answer the user's question based on the document content provided below. Question: "${lastUserMessage}"`;

          const instructions = simplifyMode 
            ? `${baseInstructions}\n\n${PROMPTS.SIMPLIFY}`
            : baseInstructions;

          const teacherSystemPrompt = PROMPTS.TEACHER_SYSTEM(instructions, contextText, sourceType, sessionGoal);

          const recentHistory = messages.slice(-6).map(m => ({
            role: m.role === 'user' ? 'user' : 'model',
            parts: [{ text: m.text }],
          }));

          const streamResponse = await ai.models.generateContentStream({
            model: MODEL_CONFIGS.FLASH,
            contents: [
              ...recentHistory,
              { role: 'user', parts: [{ text: `(System: Follow instructions above) ${lastUserMessage}` }] },
            ],
            config: {
              systemInstruction: teacherSystemPrompt,
              temperature: 0.2,
              thinkingConfig: {
                thinkingLevel: "LOW",
              },
              tools: [
                { googleSearch: {} }
              ],
            },
          });

          for await (const chunk of streamResponse) {
            const delta = chunk.text || '';
            if (delta) send({ type: 'chunk', delta });
          }

        } else if (action === 'generateSummary') {
          const { highlights, notes, metadata, editorContent = "" } = params;
          const ai = getAIClient();
          const highlightContext = (highlights || []).map(h => `[Page ${h.page}] ${h.text}`).join('\n');
          const noteContext = (notes || []).map(n => n.text).join('\n');
          const fullNoteContext = [noteContext, editorContent].filter(Boolean).join('\n\n--- Main Note Content ---\n');

          const streamResponse = await ai.models.generateContentStream({
            model: MODEL_CONFIGS.FLASH,
            contents: PROMPTS.SUMMARY(highlightContext, fullNoteContext, metadata),
          });
          for await (const chunk of streamResponse) {
            const delta = chunk.text || "";
            if (delta) send({ type: 'chunk', delta });
          }

        } else if (action === 'generateBrainstormResponse') {
          const { messages, allSessions, relevantIds } = params;
          const ai = getAIClient();

          const context = allSessions
            .map((s, i) => ({ s, sourceId: i + 1 }))
            .filter(({ s }) => relevantIds.includes(s.id))
            .map(({ s, sourceId }) => `--- SOURCE ID: ${sourceId} (Title: ${s.title}) ---\nSUMMARY:\n${s.summary || "No summary"}\nNOTES:\n${(s.notes || []).map(n => n.text).join('\n')}`)
            .join('\n\n');

          const history = messages.map(m => ({
            role: m.role === 'user' ? 'user' : 'model',
            parts: [{ text: m.text }]
          }));
          if (history.length > 0 && history[history.length - 1].role === 'user') {
            history[history.length - 1].parts[0].text = `CONTEXT:\n${context}\n\nQUERY: ${history[history.length - 1].parts[0].text}`;
          }

          const streamResponse = await ai.models.generateContentStream({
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
          for await (const chunk of streamResponse) {
            const delta = chunk.text || "";
            if (delta) send({ type: 'chunk', delta });
          }

        } else {
          send({ type: 'error', message: `Unknown streaming action: ${action}` });
          response.end();
          return;
        }

        send({ type: 'done' });
        response.end();
      } catch (error) {
        console.error("AI Stream error:", error);
        send({ type: 'error', message: error.message });
        response.end();
      }
  }
);

/**
 * Universal Content Scraper & Ingestor
 * Handles:
 * 1. Web Scraping (Default): Fetches HTML/JSON from a URL.
 * 2. Repo Ingestion (type='repo'): Downloads and extracts GitHub archives.
 */
exports.scrapeUrl = onRequest(
  {
    memory: "1GiB",
    timeoutSeconds: 60,
    region: "us-central1",
    maxInstances: 10,
    cors: true,
  },
  async (request, response) => {
    const url = request.query.url || request.body.url;
    const type = request.query.type || request.body.type;

      if (!url) {
        response.status(400).send("Missing 'url' parameter.");
        return;
      }

      // --- REPO INGESTION MODE ---
      if (type === 'repo') {
        if (!url.includes("github.com")) {
          response.status(400).send("Invalid or missing GitHub URL.");
          return;
        }

        try {
          // Construct archive URL (assuming main/master HEAD)
          // e.g. https://github.com/user/repo -> https://github.com/user/repo/archive/HEAD.zip
          const cleanUrl = url.replace(/\/$/, "");
          const zipUrl = `${cleanUrl}/archive/HEAD.zip`;

          const zipResp = await fetch(zipUrl, {
            headers: {
              'User-Agent': 'ThinkNotes-App/1.0' // GitHub requires a User-Agent
            }
          });

          if (!zipResp.ok) {
            throw new Error(`Failed to download repo: ${zipResp.statusText}`);
          }

          const arrayBuffer = await zipResp.arrayBuffer();
          const buffer = Buffer.from(arrayBuffer);
          const zip = new AdmZip(buffer);
          const zipEntries = zip.getEntries();

          const files = [];
          const IGNORED_DIRS = ['node_modules', '.git', 'dist', 'build', 'coverage', '.vscode', '.idea', '__pycache__'];
          const IGNORED_EXT = ['.png', '.jpg', '.jpeg', '.gif', '.ico', '.pdf', '.zip', '.tar', '.gz', '.woff', '.woff2', '.ttf', '.eot', '.mp4', '.mp3', '.exe', '.dll', '.so', '.dylib', '.class', '.pyc'];

          for (const entry of zipEntries) {
            if (entry.isDirectory) continue;

            // Normalize path (strip root folder often added by github zip)
            const parts = entry.entryName.split('/');
            parts.shift(); // Remove root folder
            const path = parts.join('/');

            if (!path) continue;

            // Skip ignored directories
            if (IGNORED_DIRS.some(dir => path.includes(`/${dir}/`) || path.startsWith(`${dir}/`))) {
              continue;
            }

            // Skip binary extensions
            const lowerName = entry.name.toLowerCase();
            if (IGNORED_EXT.some(ext => lowerName.endsWith(ext))) {
              continue;
            }

            // Skip large files (> 500KB) to prevent payload issues
            if (entry.header.size > 500 * 1024) continue;

            const content = entry.getData().toString("utf8");

            // Basic binary check (null bytes)
            if (content.indexOf('\0') !== -1) continue;

            files.push({
              path: path,
              name: entry.name,
              content: content
            });

            // Cap at 50 files to respect limits
            if (files.length >= 50) break;
          }

          response.status(200).json({
            repo: cleanUrl.split('/').pop(),
            files: files
          });

        } catch (error) {
          console.error("Repo Ingest Error:", error);
          response.status(500).send(`Failed to ingest repo: ${error.message}`);
        }
        return;
      }

      // --- YOUTUBE TRANSCRIPT MODE ---
      if (type === 'youtube') {
        try {
          const { YoutubeTranscript } = await import('youtube-transcript');

          const videoId = url.match(/(?:v=|\/)([\w-]{11})(?:\?|&|\/|$)/)?.[1];
          if (!videoId) {
            response.status(400).send("Invalid YouTube URL.");
            return;
          }

          const transcript = await YoutubeTranscript.fetchTranscript(videoId);

          if (!transcript || transcript.length === 0) {
            response.status(404).send("No transcript found for this video.");
            return;
          }

          // Convert transcript segments to a single string
          const transcriptText = transcript.map(t => t.text).join(' ');

          // Try to get video title via simple fetch as youtube-transcript doesn't provide it
          let title = "YouTube Video";
          try {
            const pageResp = await fetch(url);
            const html = await pageResp.text();
            const titleMatch = html.match(/<title>(.*?)<\/title>/);
            if (titleMatch && titleMatch[1]) {
              title = titleMatch[1].replace(" - YouTube", "");
            }
          } catch (e) {
            console.warn("Failed to fetch video title:", e);
          }

          response.status(200).json({
            title: title,
            markdown: transcriptText
          });

        } catch (error) {
          console.error("YouTube Error:", error);
          response.status(500).send(`Failed to get transcript: ${error.message}`);
        }
        return;
      }

      // --- DEFAULT WEB SCRAPING MODE ---
      try {
        const targetResponse = await fetch(url, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
          }
        });

        if (!targetResponse.ok) {
          response.status(targetResponse.status).send(`Target server returned ${targetResponse.status}`);
          return;
        }

        const html = await targetResponse.text();
        response.status(200).send(html);

      } catch (error) {
        console.error("Scraping Error:", error);
        response.status(500).send(`Failed to scrape URL: ${error.message}`);
      }
  }
);