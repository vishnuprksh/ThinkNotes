const express = require("express");
const path = require("path");
const cors = require("cors");
const AdmZip = require("adm-zip");

const Type = {
  OBJECT: "object",
  ARRAY: "array",
  STRING: "string",
  NUMBER: "number",
};

// Constants
const PROMPTS = {
  SESSION_TITLE: (context) => `Based on the following document content, suggest a concise, professional title (max 6 words). Output ONLY the title text.\n\nCONTENT:\n${context}`,

  PARETO_PRINCIPLE: `
  ⚠️ APPLY PARETO PRINCIPLE (80/20 RULE):
  - Identify the 20% of the content that provides 80% of the value/understanding.
  - Focus EXCLUSIVELY on these core concepts.
  - Omit trivial details, repetitive explanations, or minor technicalities unless they are essential to the core message.
  - Present these core concepts in a way that a 15-year-old could easily understand.
  - Use simple analogies and avoid unnecessary jargon.
  - If you must use a technical term, explain it briefly in simple terms.`,

  SIMPLIFY: `Break down this content into clear and simple key points.
  ⚠️ CRITICAL REQUIREMENTS:
  - Focus on the most important 20% of the information that conveys 80% of the value.
  - Use simple language suitable for a 15-year-old.
  - Keep the logical flow but simplify the presentation.
  - Use relatable analogies to explain complex parts.`,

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
    return `Create a comprehensive sequential reading plan that covers the SELECTED RANGE of the document from start to finish, with no gaps.${goalInstruction}
    Include 3–12 sections in document order. Every page in the selected range must be covered by exactly one section.
    Return a JSON object with a 'nodes' array.
    Each node: { id, title, description (max 15 words), pageNumber, pageEnd }.
    - pageNumber: the starting page of the section (relative to the original document).
    - pageEnd: the ending page of the section (inclusive). Must be >= pageNumber.
    - Sections must be contiguous: each section's pageEnd + 1 must equal the next section's pageNumber.
    - Together, all nodes must span exactly the range provided in the content context — no gaps, no overlaps.
    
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

    3. CONCISE BUT COMPLETE (PARETO 80/20):
       - Find the 20% of the information that provides 80% of the value.
       - Focus strictly on these core concepts.
       - Remove all filler phrases like "It is important to note that", "As we can see", "In this regard".
       - Every sentence must carry a real fact, concept, or example. No padding.
       - Aim for clarity that a 15-year-old would understand. Use analogies for anything complex.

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

  SUMMARY: (highlights, notes, metadata, images) => {
    let metaContext = '';
    if (metadata) {
      if (metadata.title) metaContext += `SOURCE TITLE: ${metadata.title}\n`;
      if (metadata.sourceType) metaContext += `SOURCE TYPE: ${metadata.sourceType}\n`;
      if (metadata.groupDescription) metaContext += `GROUP DESCRIPTION CONTEXT: ${metadata.groupDescription}\n`;
      if (metadata.outline && metadata.outline.length > 0) metaContext += `BOOKMARKS/OUTLINE: ${JSON.stringify(metadata.outline)}\n`;
      if (metadata.documents && metadata.documents.length > 0) metaContext += `FILES INCLUDED: ${JSON.stringify(metadata.documents)}\n`;
    }

    let imageString = '';
    if (images && images.length > 0) {
      imageString = '\nSESSION IMAGES (Use [IMG_N] to embed):\n' + 
        images.map((img, i) => `[IMG_${i + 1}]: ${img.description || 'Image ' + (i + 1)}`).join('\n');
    }

    return `You are a "Quick-Glance" Synthesis Assistant. Your goal is to turn research material into a clear, simple, and engaging article that a 15-year-old could understand in a 2-minute read.

TL;DR STYLE & TONE:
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
${notes}${imageString ? `\n\n${imageString}\n\nWeave these images naturally into the content using the ![description]([IMG_N]) syntax.` : ''}`;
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

  KEYWORD_EXTRACTOR: (query) => `Extract 3-5 core search keywords from the following user question to find the most relevant document sections.
  Output ONLY a JSON array of strings.
  
  QUESTION: "${query}"
  
  EXAMPLE: ["authentication", "security logic", "token management"]`,

  // ── Chunk-based agent loop prompts ───────────────────────────────────────

  CHUNK_INSIGHT_EXTRACT: (metadata, chunk, sourceType, goal) => {
    const goalLine = goal ? `\nUSER GOAL: "${goal}"` : '';
    const start = metadata.startPage || 1;
    const end = metadata.endPage || metadata.totalPages;

    return `You are extracting high-level section evidence from a single document chunk.${goalLine}

DOCUMENT:
- Title: ${metadata.title}
- SELECTED RANGE: Pages ${start} to ${end}.
- Source Type: ${sourceType}

CHUNK:
- Pages: ${chunk.pageStart}–${chunk.pageEnd}
- Chunk ID: ${chunk.id}

CONTENT:
${chunk.text.substring(0, 50000)}

TASK:
1. Identify the PRIMARY headings that appear in this chunk.
2. ONLY include headings that fall within the selected page range [${start}, ${end}].
3. Return only top-level sections that cover significant portions of the text.
4. Keep descriptions extremely short and objective.
5. NAMING RULES:
   - If a section title is available in the content (e.g., heading, chapter title), use it DIRECTLY.
   - Otherwise, create a concise name based on the core topic.
6. Target lower granularity: Aim for a major section every 5-10 pages unless the document structure specifically dictates otherwise.
7. Return only significant parent headings.

Return JSON: { "sections": [ { "title": string, "description": string, "level": 1 } ] }`;
  },

  PLAN_BUILDER_FINAL: (metadata, chunkInsights, sourceType, goal) => {
    const goalLine = goal ? `\nUSER GOAL: "${goal}"` : '';
    const start = metadata.startPage || 1;
    const end = metadata.endPage || metadata.totalPages;

    return `You are synthesizing the FINAL FLAT learning plan for a specific range of a document.${goalLine}

Use the primary chunk insights and bookmarks below to build a structural roadmap.

DOCUMENT METADATA:
- Title: ${metadata.title}
- SELECTED RANGE: Pages ${start} to ${end}.

PRIMARY CHUNK INSIGHTS:
${JSON.stringify(chunkInsights, null, 2)}

RULES:
1. Build a flat plan covering EVERY page in the range ${start} to ${end} with NO gaps.
2. DO NOT include sections for pages outside the range [${start}, ${end}].
3. Use the chunk insights and bookmarks to identify the most important high-level sections within the range.
4. TARGET INCREASED GRANULARITY: Every section MUST encompass at least 50 words of substantive document content. If topics are too brief, merge them into a single coherent section. Aim for 8-20 parent sections total.
5. STRICT FLAT HIERARCHY: Every node must be depth 1. Do NOT generate sub-sections or nested items. Detailed sub-topics should be merged into the description of the parent section.
6. INTELLIGENT NUMBERING: Preserve original document numbering (e.g. Chapter 1, Section 2).
7. PRESERVE ORIGINAL HEADINGS: Use the exact titles found in the document.
8. All nodes must have pageNumber >= ${start} and pageEnd <= ${end}.

Return JSON: { "nodes": [ { "id": string, "numberLabel"?: string, "depth": 1, "title": string, "description": string, "pageNumber": number, "pageEnd": number, "status": "locked" } ] }`;
  },

  PLAN_EXPANSION_REFINE: (parentSection, chunkInsights, goal) => {
    const goalLine = goal ? `\nUSER GOAL: "${goal}"` : '';
    return `You are breaking down a single section of a document into more granular sub-sections.${goalLine}

PARENT SECTION TO EXPAND:
- Title: ${parentSection.title}
- Description: ${parentSection.description}
- Page Range: ${parentSection.pageNumber}–${parentSection.pageEnd}

GRANULAR CHUNK INSIGHTS FROM THIS SECTION:
${JSON.stringify(chunkInsights, null, 2)}

TASK:
1. Analyze the chunk insights to identify distinct topics or concepts within this section.
2. Break the parent section into 2–4 granular sections, each covering a distinct concept or topic.
3. Each section MUST fit entirely within the parent's page range (${parentSection.pageNumber}–${parentSection.pageEnd}).
4. Page ranges of sections must be contiguous and non-overlapping, covering the entire parent range.
5. Target at least 50 words of content per section for meaningful depth. If a topic is too small, merge it into an adjacent one.
6. NAMING RULES:
   - If a subsection title is available in the content (e.g., sub-heading, specific part name), use it DIRECTLY.
   - Otherwise, create a clear, descriptive title based on the specific topic.
7. Keep descriptions under 20 words each.

CRITICAL: All section page ranges MUST be within [${parentSection.pageNumber}, ${parentSection.pageEnd}]. Do NOT create ranges outside this boundary.

Return JSON: { "nodes": [ { "id": string, "title": string, "description": string, "pageNumber": number, "pageEnd": number } ] }`;
  },

  CHUNK_SELECTOR: (metadata, query, chatHistory, mindMap, availableChunks) => {
    const outlineText = (metadata.outline && metadata.outline.length > 0)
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
  FLASH: process.env.OPENROUTER_MODEL || 'google/gemini-2.5-flash:free',
  TEACHER_TEMP: 0.5,
  MAX_CONTEXT_PAGES: 5,
};

// Helpers
const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";

const getOpenRouterHeaders = () => {
  if (!process.env.OPENROUTER_API_KEY) {
    throw new Error("OPENROUTER_API_KEY is required for backend AI calls.");
  }

  return {
    "Content-Type": "application/json",
    "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY}`,
    "HTTP-Referer": process.env.OPENROUTER_SITE_URL || "https://thinknotes.app",
    "X-Title": process.env.OPENROUTER_APP_NAME || "ThinkNotes",
  };
};

const getTextFromPart = (part) => {
  if (typeof part === "string") return part;
  if (part?.text) return part.text;
  return "";
};

const normalizeOpenRouterMessages = (contents, systemInstruction) => {
  const messages = [];

  if (systemInstruction) {
    messages.push({ role: "system", content: systemInstruction });
  }

  if (typeof contents === "string") {
    messages.push({ role: "user", content: contents });
    return messages;
  }

  if (Array.isArray(contents)) {
    contents.forEach((entry) => {
      if (typeof entry === "string") {
        messages.push({ role: "user", content: entry });
        return;
      }

      const role = entry.role === "model" ? "assistant" : (entry.role || "user");
      const content = Array.isArray(entry.parts)
        ? entry.parts.map(getTextFromPart).filter(Boolean).join("\n")
        : (entry.text || "");

      if (content) {
        messages.push({ role, content });
      }
    });
  }

  return messages;
};

const createOpenRouterClient = () => ({
  models: {
    generateContent: async ({ model, contents, config = {} }) => {
      const wantsJsonObject = config.responseMimeType === "application/json"
        && config.responseSchema?.type !== Type.ARRAY;

      const response = await fetch(OPENROUTER_API_URL, {
        method: "POST",
        headers: getOpenRouterHeaders(),
        body: JSON.stringify({
          model: model || MODEL_CONFIGS.FLASH,
          messages: normalizeOpenRouterMessages(contents, config.systemInstruction),
          temperature: config.temperature ?? 0.2,
          response_format: wantsJsonObject
            ? { type: "json_object" }
            : undefined,
        }),
      });

      if (!response.ok) {
        const details = await response.text();
        const error = new Error(details || `OpenRouter API error (${response.status})`);
        error.status = response.status;
        throw error;
      }

      const data = await response.json();
      return { text: data.choices?.[0]?.message?.content || "" };
    },
    generateContentStream: async function* ({ model, contents, config = {} }) {
      const response = await fetch(OPENROUTER_API_URL, {
        method: "POST",
        headers: getOpenRouterHeaders(),
        body: JSON.stringify({
          model: model || MODEL_CONFIGS.FLASH,
          messages: normalizeOpenRouterMessages(contents, config.systemInstruction),
          temperature: config.temperature ?? 0.2,
          stream: true,
        }),
      });

      if (!response.ok) {
        const details = await response.text();
        const error = new Error(details || `OpenRouter stream API error (${response.status})`);
        error.status = response.status;
        throw error;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          const cleanLine = line.trim();
          if (!cleanLine || cleanLine === "data: [DONE]" || !cleanLine.startsWith("data: ")) {
            continue;
          }

          try {
            const payload = JSON.parse(cleanLine.slice(6));
            const text = payload.choices?.[0]?.delta?.content || "";
            if (text) yield { text };
          } catch (e) {
            console.warn("Ignoring malformed OpenRouter stream chunk:", e);
          }
        }
      }
    },
  },
});

const getAIClient = () => createOpenRouterClient();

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

/**
 * Keyword-based RAG Logic
 */
const getTopRelevantPages = async (ai, allPages, query, count = 6) => {
  if (!allPages || allPages.length === 0) return [];

  let keywords = [];
  try {
    const resp = await ai.models.generateContent({
      model: MODEL_CONFIGS.FLASH,
      contents: PROMPTS.KEYWORD_EXTRACTOR(query),
    });
    keywords = extractJSON(resp.text || "[]") || [];
    console.log(`Keyword Extraction: Found [${keywords.join(', ')}] for query: "${query}"`);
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

// AI Functions
const generateMindMap = async (pages, sourceType = 'pdf', goal) => {
  const ai = getAIClient();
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

const buildPlan = async (metadata, chunks, sourceType = 'pdf', goal = '', userId = null, sessionId = null) => {
  const ai = getAIClient();

  const updateProgress = async (progress, statusMessage) => {
    if (userId && sessionId && statusMessage) {
      console.log(`buildPlan progress for ${userId}/${sessionId}: ${progress}% - ${statusMessage}`);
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

  const collectedInsights = [];
  let currentStep = 0;
  const totalSteps = orderedChunks.length;

  for (const chunk of orderedChunks) {
    try {
      currentStep++;
      const progress = 5 + Math.floor((currentStep / totalSteps) * 85);
      await updateProgress(progress, `Analyzing part ${currentStep} of ${totalSteps}...`);

      const resp = await retryWithBackoff(() => ai.models.generateContent({
        model: MODEL_CONFIGS.FLASH,
        contents: PROMPTS.CHUNK_INSIGHT_EXTRACT(metadata, chunk, sourceType, goal),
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

  let finalNodes = [];
  try {
    await updateProgress(95, "Synthesizing final learning plan...");
    const finalResp = await retryWithBackoff(() => ai.models.generateContent({
      model: MODEL_CONFIGS.FLASH,
      contents: PROMPTS.PLAN_BUILDER_FINAL(metadata, collectedInsights, sourceType, goal),
      config: { responseMimeType: "application/json", responseSchema: PLAN_SCHEMA },
    }));

    const parsed = extractJSON(finalResp.text || "{}");
    finalNodes = parsed?.nodes || [];
    console.log(`buildPlan: synthesized final plan with ${finalNodes.length} nodes from ${collectedInsights.length} chunk insight groups`);
  } catch (e) {
    console.error("buildPlan: final synthesis step failed:", e);
  }

  if (!finalNodes || finalNodes.length === 0) {
    throw new Error("AI failed to generate a valid learning plan from the document chunks.");
  }

  await updateProgress(null, null);

  return normalizePlanNodes(finalNodes);
};

const expandPlanSection = async (parentSection, chunks, metadata, sourceType = 'pdf', goal = '') => {
  const ai = getAIClient();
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

  let expandedNodes = [];
  try {
    const expansionResp = await retryWithBackoff(() => ai.models.generateContent({
      model: MODEL_CONFIGS.FLASH,
      contents: PROMPTS.PLAN_EXPANSION_REFINE(parentSection, sectionInsights, goal),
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

// Express App Setup
const app = express();

app.use(cors());
app.use(express.json({ limit: "15mb" })); // Large payload size for documents

// Health Check
app.get("/health", (req, res) => {
  res.status(200).send("OK");
});

// aiCall handler
app.post("/aiCall", async (req, res) => {
  const { action, params } = req.body;

  if (!action) {
    res.status(400).send("Missing 'action' parameter.");
    return;
  }

  try {
    let result;
    switch (action) {
      case 'generateMindMap': {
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
          sourceType: params.sourceType || 'pdf',
          goal: params.goal
        };
        result = await buildPlan(metadata, normalizedChunks, params.sourceType, params.goal, params.userId, params.sessionId);
        break;
      }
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
        res.status(400).send(`Unknown action: ${action}`);
        return;
    }
    res.status(200).json(result);
  } catch (error) {
    console.error("AI Call error:", error);
    res.status(500).send(`AI call failed: ${error.message}`);
  }
});

// aiCallStream handler
app.post("/aiCallStream", async (req, res) => {
  const { action, params } = req.body;

  if (!action) {
    res.status(400).send("Missing 'action' parameter.");
    return;
  }

  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  const send = (obj) => res.write(JSON.stringify(obj) + '\n');

  try {
    if (action === 'generateResponse' || action === 'chat') {
      const { messages, allPages, currentMindMap, sourceType = 'pdf', sessionGoal = '', context, simplifyMode = false, isKeywordSearch = false } = params;
      const ai = getAIClient();
      const lastUserMessage = messages[messages.length - 1].text;

      const fullPages = allPages || [];
      const inProgressNode = (currentMindMap || []).find(n => n.isInProgress);

      let contextPages = [];
      
      if (isKeywordSearch && fullPages.length > 0) {
        contextPages = await getTopRelevantPages(ai, fullPages, lastUserMessage, 6);
        console.log(`RAG Flow: Selecting top 6 pages based on keywords (Pages: ${contextPages.map(p => p.pageNumber).join(', ')})`);
      } else if (inProgressNode) {
        const startVal = inProgressNode.pageNumber || 1;
        const endVal = inProgressNode.pageEnd || (startVal + 4);
        const pageStart = Math.max(1, startVal - 1);
        const pageEnd = endVal + 2;

        contextPages = fullPages.filter(p => p.pageNumber >= pageStart && p.pageNumber <= pageEnd);
      }

      if (contextPages.length === 0) {
        contextPages = fullPages.slice(0, 10);
        console.log("Context Fallback: No session or keyword hits, defaulting to first 10 pages.");
      }

      const contextText = context || contextPages
        .map(p => `--- PAGE ${p.pageNumber} ---\n${p.text}`)
        .join('\n\n');

      let baseInstructions = isKeywordSearch
        ? `Answer the user's specific question: "${lastUserMessage}" based on the document content provided below. If you don't find it, prioritize the user's goal: "${sessionGoal}".`
        : inProgressNode 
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
      const { highlights, notes, metadata, editorContent = "", images = [] } = params;
      const ai = getAIClient();
      const highlightContext = (highlights || []).map(h => `[Page ${h.page}] ${h.text}`).join('\n');
      const noteContext = (notes || []).map(n => n.text).join('\n');
      const fullNoteContext = [noteContext, editorContent].filter(Boolean).join('\n\n--- Main Note Content ---\n');

      const streamResponse = await ai.models.generateContentStream({
        model: MODEL_CONFIGS.FLASH,
        contents: PROMPTS.SUMMARY(highlightContext, fullNoteContext, metadata, images),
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
      res.end();
      return;
    }

    send({ type: 'done' });
    res.end();
  } catch (error) {
    console.error("AI Stream error:", error);
    send({ type: 'error', message: error.message });
    res.end();
  }
});

// scrapeUrl handler
const scrapeHandler = async (req, res) => {
  const url = req.query.url || req.body.url;
  const type = req.query.type || req.body.type;

  if (!url) {
    res.status(400).send("Missing 'url' parameter.");
    return;
  }

  // --- REPO INGESTION MODE ---
  if (type === 'repo') {
    if (!url.includes("github.com")) {
      res.status(400).send("Invalid or missing GitHub URL.");
      return;
    }

    try {
      const cleanUrl = url.replace(/\/$/, "");
      const zipUrl = `${cleanUrl}/archive/HEAD.zip`;

      const zipResp = await fetch(zipUrl, {
        headers: {
          'User-Agent': 'ThinkNotes-App/1.0'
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

        const parts = entry.entryName.split('/');
        parts.shift();
        const path = parts.join('/');

        if (!path) continue;

        if (IGNORED_DIRS.some(dir => path.includes(`/${dir}/`) || path.startsWith(`${dir}/`))) {
          continue;
        }

        const lowerName = entry.name.toLowerCase();
        if (IGNORED_EXT.some(ext => lowerName.endsWith(ext))) {
          continue;
        }

        if (entry.header.size > 500 * 1024) continue;

        const content = entry.getData().toString("utf8");

        if (content.indexOf('\0') !== -1) continue;

        files.push({
          path: path,
          name: entry.name,
          content: content
        });

        if (files.length >= 50) break;
      }

      res.status(200).json({
        repo: cleanUrl.split('/').pop(),
        files: files
      });

    } catch (error) {
      console.error("Repo Ingest Error:", error);
      res.status(500).send(`Failed to ingest repo: ${error.message}`);
    }
    return;
  }

  // --- YOUTUBE TRANSCRIPT MODE ---
  if (type === 'youtube') {
    try {
      const { YoutubeTranscript } = await import('youtube-transcript');

      const videoId = url.match(/(?:v=|\/)([\w-]{11})(?:\?|&|\/|$)/)?.[1];
      if (!videoId) {
        res.status(400).send("Invalid YouTube URL.");
        return;
      }

      const transcript = await YoutubeTranscript.fetchTranscript(videoId);

      if (!transcript || transcript.length === 0) {
        res.status(404).send("No transcript found for this video.");
        return;
      }

      const transcriptText = transcript.map(t => t.text).join(' ');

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

      res.status(200).json({
        title: title,
        markdown: transcriptText
      });

    } catch (error) {
      console.error("YouTube Error:", error);
      res.status(500).send(`Failed to get transcript: ${error.message}`);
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
      res.status(targetResponse.status).send(`Target server returned ${targetResponse.status}`);
      return;
    }

    const html = await targetResponse.text();
    res.status(200).send(html);

  } catch (error) {
    console.error("Scraping Error:", error);
    res.status(500).send(`Failed to scrape URL: ${error.message}`);
  }
};

app.get("/scrapeUrl", scrapeHandler);
app.post("/scrapeUrl", scrapeHandler);

// --- Serve built frontend ---
const distPath = path.join(__dirname, "web", "dist");
app.use(express.static(distPath));

// SPA fallback: serve index.html for all non-API routes
app.get("*", (req, res) => {
  if (req.path.startsWith("/aiCall") || req.path.startsWith("/aiCallStream") || req.path.startsWith("/scrapeUrl") || req.path.startsWith("/health")) {
    return res.status(404).send("Not found");
  }
  res.sendFile(path.join(distPath, "index.html"));
});

// Start server
const PORT = process.env.PORT || 10000;
app.listen(PORT, () => {
  console.log(`ThinkNotes Service running on port ${PORT}`);
});