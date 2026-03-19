const { onRequest } = require("firebase-functions/v2/https");
const corsMiddleware = require('cors')({ origin: true });
const AdmZip = require("adm-zip");
const { GoogleGenAI, Type } = require("@google/genai");

// Constants
const PROMPTS = {
  SESSION_TITLE: (context) => `Based on the following document content, suggest a concise, professional title (max 6 words). Output ONLY the title text.\n\nCONTENT:\n${context}`,

  SIMPLIFY_TEENAGER: `Explain content in simple terms suitable for a 15-year-old.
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

  MIND_MAP_EXPANSION: (topic, context) => `Deep dive into topic "${topic}". Break it down into 3-5 sub-concepts.
  Return JSON with 'nodes' array.
  
  CONTEXT:
  ${context}`,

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

    8. VISUAL EXPLANATIONS (SVG): When the user uses words like "draw", "show me", "diagram", "flowchart", or when a visual aid would significantly improve understanding:
       - Generate clean, responsive SVG code directly in your response.
       - Use viewBox for scaling.
       - Use fill="currentColor" or stroke="currentColor" where appropriate to support light/dark modes.
       - Keep SVGs simple and focused on the concept.

    9. CHECK-IN QUESTION: End with ONE short, specific question to verify understanding — not "Does that make sense?" but something targeted like "What do you think happens when X changes here?".`;  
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
    return `You are a world-class non-fiction writer and technical journalist, known for writing long-form, insightful articles in the style of Medium.

TASK:
Synthesize the provided research material (metadata, highlights, and notes) into a beautifully written, comprehensive, yet concise article. 

STYLE GUIDELINES (MEDIUM-STYLE NARRATIVE):
1. COMPELLING TITLE: Start with a clear, engaging H1 title (# Title) that captures the essence of the synthesis.
2. NARRATIVE FLOW: Write in smooth, professional prose. Avoid dry, academic language. Use a conversational yet authoritative tone.
3. STRUCTURE:
   - INTRODUCTION: A brief, hook-driven opening paragraph that sets the context.
   - THEMATIC SECTIONS: Use H2 (##) for major themes. Each section should feel like a cohesive part of a story, not just a list of facts.
   - INSIGHTFUL ANALYSIS: Don't just list highlights—synthesize them with the user's notes and metadata to uncover deeper patterns or "big picture" takeaways.
   - CONCLUSION: A thoughtful closing paragraph that summarizes the "so what?" of the research.
4. READABILITY: Use short paragraphs (3-5 sentences). Use **bolding** for key concepts and *italics* for emphasis. Use bullet points selectively for lists of items, but prefer narrative explanations.
5. EXAMPLES & DATA: Weave specific data points or examples from the source material naturally into the prose.

${metaContext ? `METADATA:\n${metaContext}\n` : ''}SOURCE HIGHLIGHTS:
${highlights}

USER-PROVIDED NOTES & CONTEXT:
${notes}${imageContext ? `

SESSION IMAGES:
The following images were captured during this session. Embed each image inline at the most relevant point using this EXACT syntax: ![short description]([IMG_N]) — where N is the image number listed below. Use ONLY the placeholder token, NOT a real URL. Weave them naturally into the content, do not list them all at the end.

${imageContext}` : ''}`;  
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
- Source Type: ${sourceType}
- Bookmarks/Outline: ${outlineText}
- Available Chunk Page Ranges:
${chunkRanges || '(no chunks)'}

INSTRUCTIONS:
1. Create sections that cover ALL pages of the document in order — from page 1 to the last page, with no gaps.
2. Each section MUST be mapped to a concrete, contiguous page range drawn from the chunk ranges above.
3. The sections must be sequential: each section's pageEnd+1 should equal the next section's pageNumber.
4. Keep descriptions under 15 words.
5. Set status to "locked" for all nodes.

CRITICAL: The plan is for sequential reading — every page of the document must be covered by exactly one section.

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

  /**
   * Chunked learning plan generation.
   * Called once per 100k-char chunk of extracted PDF text.
   * ~5000 chars of source = 1 section, so a full 100k chunk should yield ~20 sections.
   */
  CHUNKED_PLAN_GENERATION: (metadata, chunkText, chunkIndex, totalChunks, chunkPageStart, chunkPageEnd, previousTitles = []) => {
    // Force a floor of 6 sections if the chunk is significant (~30k+ chars) to ensure density
    const calculatedSections = Math.round(chunkText.length / 5000);
    const expectedSections = chunkText.length > 30000 ? Math.max(calculatedSections, 6) : Math.max(1, calculatedSections);

    const prevSectionsBlock = previousTitles.length > 0 
      ? `\nPREVIOUS SECTIONS (Context for numbering consistency):\n${previousTitles.map((t, i) => `${i+1}. ${t}`).join('\n')}\n`
      : "";

    const metaLines = [
      `Title: ${metadata.title || 'Unknown'}`,
      metadata.author ? `Author: ${metadata.author}` : null,
      metadata.subject ? `Subject: ${metadata.subject}` : null,
      `Total Pages: ${metadata.totalPages}`,
    ].filter(Boolean).join('\n');

    return `You are a Learning Plan Architect. Create a sequential reading plan for a SECTION of a PDF document.

DOCUMENT METADATA:
${metaLines}
${prevSectionsBlock}
CURRENT CHUNK: ${chunkIndex + 1} of ${totalChunks} | Pages ${chunkPageStart}–${chunkPageEnd}

CRITICAL CONTEXT:
This is a PARTIAL CHUNK of a larger document. Do NOT summarize the entire book; focus ONLY on the details within these specific pages. The resulting nodes will be appended to previous chunks. Do NOT write a closing or "Summary" section at the end of this chunk unless it is the very last chunk (${totalChunks}).

TASK:
- Divide the content below into sections for study.
- Use the '--- Page [N] ---' markers in the text to accurately assign 'pageNumber' and 'pageEnd' to each section.
- If the document contains its own numbering system (e.g. "1.1 Introduction"), ALWAYS include that exact numbering in the "title" of each node.
- Use the PREVIOUS SECTIONS above to ensure your numbering continues the sequence logically. If the previous section was "2.4 Conclusion", your first section here should likely be "2.5 ..." or "3.0 ...".
- You MUST provide AT LEAST ${expectedSections} nodes for this chunk to ensure high density.
- Do NOT over-summarize or skip large sections.
- COVER THE ENTIRE RANGE from page ${chunkPageStart} to page ${chunkPageEnd} WITHOUT GAPS. If you jump more than 5-10 pages between nodes, you are skipping too much.
- Every section MUST reference a specific page range within [${chunkPageStart}–${chunkPageEnd}].
- Sections must be ordered by page number and cover the full chunk with no gaps.
- Keep descriptions under 15 words.

CONTENT (${chunkText.length} chars, pages ${chunkPageStart}–${chunkPageEnd}):
${chunkText}

Return JSON: { "nodes": [ { "id": "c${chunkIndex}-s0", "title": string, "description": string (max 15 words), "pageNumber": number, "pageEnd": number } ] }
Note: Ensure the 'id' follows the 'c${chunkIndex}-s' prefix pattern followed by a unique sequence number.`;
  }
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
      status: 'locked'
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

const expandMindMapNode = async (nodeTitle, pages, pageNumberHint) => {
  const ai = getAIClient();
  const pageIndex = pages.findIndex(p => p.pageNumber === pageNumberHint);
  const start = Math.max(0, pageIndex - 2);
  const contextPages = pages.slice(start, start + 5);
  const context = contextPages.map(p => `--- Page ${p.pageNumber} ---\n${p.text}`).join('\n\n');

  try {
    const response = await retryWithBackoff(() => ai.models.generateContent({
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
    return rawNodes.map((n) => ({ ...n, children: [], status: 'unlocked' }));
  } catch (error) {
    console.error("expandMindMapNode error:", error);
    return [];
  }
};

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
    title: { type: Type.STRING },
    description: { type: Type.STRING },
    pageNumber: { type: Type.NUMBER },
    pageEnd: { type: Type.NUMBER },
    status: { type: Type.STRING },
  },
  required: ["id", "title", "description", "pageNumber", "status"],
};

const PLAN_SCHEMA = {
  type: Type.OBJECT,
  properties: { nodes: { type: Type.ARRAY, items: NODE_SCHEMA } },
  required: ["nodes"],
};

/**
 * Build Plan Agent Loop
 * ──────────────────────
 * 1. Creates a rough plan from metadata alone (no content loaded).
 * 2. Iterates over up to 8 evenly-sampled chunks, refining the plan each time.
 * 3. Returns the finalised MindMapNode array.
 */
const buildPlan = async (metadata, chunks, sourceType = 'pdf', goal = '') => {
  const ai = getAIClient();
  let currentNodes = [];

  // Step 1 — initial plan from metadata
  try {
    const initResp = await retryWithBackoff(() => ai.models.generateContent({
      model: MODEL_CONFIGS.FLASH,
      contents: PROMPTS.PLAN_BUILDER_INIT(metadata, sourceType, goal),
      config: { responseMimeType: "application/json", responseSchema: PLAN_SCHEMA },
    }));
    const parsed = extractJSON(initResp.text || "{}");
    currentNodes = parsed?.nodes || [];
    console.log(`buildPlan: initial plan has ${currentNodes.length} nodes`);
  } catch (e) {
    console.error("buildPlan: initial step failed:", e);
  }

  // Step 2 — refine with sampled chunks (max 20, evenly distributed, run in parallel batches of 3)
  if (chunks && chunks.length > 0) {
    const maxSamples = Math.min(chunks.length, 20);
    const step = Math.ceil(chunks.length / maxSamples);
    const sampledChunks = chunks.filter((_, i) => i % step === 0).slice(0, maxSamples);

    const BATCH_SIZE = 3;
    for (let i = 0; i < sampledChunks.length; i += BATCH_SIZE) {
      const batch = sampledChunks.slice(i, i + BATCH_SIZE);
      const results = await Promise.allSettled(
        batch.map(chunk =>
          retryWithBackoff(() => ai.models.generateContent({
            model: MODEL_CONFIGS.FLASH,
            contents: PROMPTS.PLAN_BUILDER_REFINE(currentNodes, chunk, metadata.totalPages, goal),
            config: { responseMimeType: "application/json", responseSchema: PLAN_SCHEMA },
          }))
        )
      );
      for (let j = 0; j < results.length; j++) {
        const res = results[j];
        const chunk = batch[j];
        if (res.status === 'fulfilled') {
          const parsed = extractJSON(res.value.text || "{}");
          if (parsed?.nodes && parsed.nodes.length > 0) {
            currentNodes = parsed.nodes;
            console.log(`buildPlan: refined to ${currentNodes.length} nodes after chunk pages ${chunk.pageStart}–${chunk.pageEnd}`);
          }
        } else {
          console.error(`buildPlan: refine step failed for chunk ${chunk.id}:`, res.reason);
        }
      }
    }
  }

  return currentNodes.map(n => ({ ...n, children: [], status: n.status || 'locked' }));
};

/**
 * Generates a partial learning plan (MindMapNode array) for a single text chunk.
 * Each chunk is up to 100,000 chars; targeting ~5000 chars per section → ~20 nodes.
 */
const generateChunkedPlan = async (chunk, metadata, previousTitles) => {
  const ai = getAIClient();

  try {
    const response = await retryWithBackoff(() => ai.models.generateContent({
      model: MODEL_CONFIGS.FLASH,
      contents: PROMPTS.CHUNKED_PLAN_GENERATION(
        metadata,
        chunk.text,
        chunk.index,
        chunk.totalChunks,
        chunk.pageStart,
        chunk.pageEnd,
        previousTitles
      ),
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
                required: ["id", "title", "description", "pageNumber", "pageEnd"]
              }
            }
          },
          required: ["nodes"]
        }
      }
    }));

    const parsed = extractJSON(response.text || "{}");
    const rawNodes = parsed?.nodes || [];
    return rawNodes.map(n => ({ ...n, children: [], status: 'locked' }));
  } catch (error) {
    console.error(`generateChunkedPlan error for chunk ${chunk.index}:`, error);
    return [];
  }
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
          result = await generateMindMap(params.pages, params.sourceType, params.goal);
          break;
        case 'generateSessionTitle':
          result = await generateSessionTitle(params.pages);
          break;
        case 'expandMindMapNode':
          result = await expandMindMapNode(params.nodeTitle, params.pages, params.pageNumberHint);
          break;
        case 'identifyRelevantSessions':
          result = await identifyRelevantSessions(params.queryText, params.sessions);
          break;
        case 'filterRelevantFiles':
          result = await filterRelevantFiles(params.files, params.goal);
          break;
        case 'buildPlan':
          result = await buildPlan(params.metadata, params.chunks, params.sourceType, params.goal);
          break;
        case 'generateChunkedPlan':
          result = await generateChunkedPlan(params.chunk, params.metadata, params.previousTitles);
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

          // ── SIMPLIFIED: Use in-progress node's page range for focused context ──
          const fullPages = allPages || [];
          const inProgressNode = (currentMindMap || []).find(n => n.status === 'in-progress');

          let contextPages;
          let contextText = context || "";

          if (!contextText) {
            if (inProgressNode) {
              const pageStart = inProgressNode.pageNumber || 1;
              const pageEnd = inProgressNode.pageEnd || pageStart;
              
              // Include a 1-page buffer before and after for continuity
              const bufferStart = Math.max(1, pageStart - 1);
              const bufferEnd = pageEnd + 1;

              contextPages = fullPages.filter(p => p.pageNumber >= bufferStart && p.pageNumber <= bufferEnd);
              
              if (contextPages.length === 0) {
                contextPages = fullPages.slice(0, 10);
                contextText = contextPages
                  .map(p => `--- PAGE ${p.pageNumber} ---\n${p.text}`)
                  .join('\n\n');
              } else {
                contextText = contextPages
                  .map(p => {
                    const isActual = p.pageNumber >= pageStart && p.pageNumber <= pageEnd;
                    const label = isActual ? `ACTUAL SECTION: PAGE ${p.pageNumber}` : `ADJACENT CONTEXT (FOR CONTINUITY): PAGE ${p.pageNumber}`;
                    return `[${label}]\n${p.text}`;
                  })
                  .join('\n\n');
              }
            } else {
              contextPages = fullPages.slice(0, 10);
              contextText = contextPages
                .map(p => `--- PAGE ${p.pageNumber} ---\n${p.text}`)
                .join('\n\n');
            }
          }

          let baseInstructions = inProgressNode
            ? `Explain the section "${inProgressNode.title}" (Actual Pages: ${inProgressNode.pageNumber}–${inProgressNode.pageEnd || inProgressNode.pageNumber}) thoroughly. 
               IMPORTANT: You have been provided with adjacent pages for continuity (labeled as ADJACENT CONTEXT). Use them to understand the flow, but focus your detailed explanation ONLY on the content within the "ACTUAL SECTION" pages. 
               Address the user's specific progress or question: "${lastUserMessage}"`
            : `Answer the user's question based on the document content provided below. Question: "${lastUserMessage}"`;

          const instructions = simplifyMode 
            ? `${baseInstructions}\n\n${PROMPTS.SIMPLIFY_TEENAGER}`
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
          const { highlights, notes, images, metadata, editorContent = "" } = params;
          const ai = getAIClient();
          const highlightContext = (highlights || []).map(h => `[Page ${h.page}] ${h.text}`).join('\n');
          const noteContext = (notes || []).map(n => n.text).join('\n');
          const fullNoteContext = [noteContext, editorContent].filter(Boolean).join('\n\n--- Main Note Content ---\n');

          const imageContext = (images || []).length > 0
            ? (images).map((img, i) => `[IMG_${i + 1}]${img.page ? ` (Page ${img.page})` : ''}: ${img.description}`).join('\n\n')
            : '';

          const streamResponse = await ai.models.generateContentStream({
            model: MODEL_CONFIGS.FLASH,
            contents: [{ role: 'user', parts: [{ text: PROMPTS.SUMMARY(highlightContext, fullNoteContext, metadata, imageContext) }] }],
            config: {
              temperature: 0.7,
              topP: 0.9,
              maxOutputTokens: 2048,
              thinkingConfig: {
                thinkingLevel: "OFF",
              },
            },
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