



export const PROMPTS = {
  SESSION_TITLE: (context: string) => `Based on the following document content, suggest a concise, professional title (max 6 words). Output ONLY the title text.\n\nCONTENT:\n${context}`,

  SIMPLIFY: `Break down this content into clear and simple key points.
⚠️ CRITICAL REQUIREMENTS:
- Include EVERY idea mentioned in the original
- Do NOT cut out any concepts—I need the complete explanation
- Keep the same logical flow from start to finish
- Use the exact same examples from the text
- Add clarifications in parentheses if needed, but never remove content`,

  MIND_MAP_GENERATION: (context: string, type: string = 'pdf', goal?: string) => {
    const goalInstruction = goal ? `\nUSER GOAL: "${goal}"\nTailor the plan specifically to achieve this goal.` : '';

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
    return `Create a comprehensive high-level FLAT reading plan that covers this ENTIRE document from start to finish.${goalInstruction}

    Return a JSON object with a 'nodes' array.
    Each node: { id, title, description (max 15 words), pageNumber, pageEnd }.
    - id: unique string identifier (e.g., "section-1", "section-2")
    - title: clear, descriptive section title (must be a major chapter or primary heading)
    - description: brief summary of what this section covers
    - pageNumber: the FIRST page of this section
    - pageEnd: the LAST page of this section (inclusive, must be >= pageNumber)

    RULES:
    - Build a HIGH-LEVEL FLAT plan. Focus ONLY on major chapters or primary sections.
    - DO NOT include sub-sections, child nodes, or any nested hierarchy.
    - Cover the ENTIRE document from first page to last page with NO gaps.
    - TARGET COARSE GRANULARITY: Every section MUST encompass at least 200 words of substantive document content. If topics are too brief, merge them into a single coherent section.
    - Create 5-12 parent sections total depending on document length.
    - Each section maps to a specific, contiguous page range.
    - PRESERVE ORIGINAL DOCUMENT HEADINGS. Do not summarize or rename them.
    
    CONTENT CONTEXT:
    ${context}`;
  },

  MIND_MAP_EXPANSION: (topic: string, context: string) => `Deep dive into topic "${topic}". Break it down into 3-5 sub-concepts.
  Return JSON with 'nodes' array.
  
  CONTEXT:
  ${context}`,

  FILE_FILTER: (filesList: string, goal: string) => `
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

  ORCHESTRATOR: (mindMapContext: string, lastUserMessage: string, fullTextContext: string, sessionGoal: string = "") => `
  You are the Session Orchestrator.
  
  CORE MISSION: Maintain absolute focus on the USER GOAL: "${sessionGoal || "Not explicitly set, infer from conversation"}"

  INPUTS:
  1. Current Execution Plan (JSON): ${mindMapContext}
  2. User Message: "${lastUserMessage}"
  3. Context: (Provided below)

  TASKS:
  1. If the Execution Plan is empty, generate a structured plan based on the USER GOAL. Mark the first node as "in-progress".
  2. STRICT ADHERENCE: You MUST follow the Execution Plan in sequential order. 
  3. If the user asks to start or proceed, or if you determine the current topic is understood, mark the next "locked" node as "in-progress" and the previous "in-progress" node as "completed".
  4. Only discuss the "in-progress" section. Do NOT skip ahead or hallucinate topics outside the plan.
  5. TEACHER FLOW: Ensure the "teacherInstructions" mandate a pedagogical flow: 
     a. **Intuition First**: Start with a high-level analogy or "In other words..."
     b. **Simplified Content**: Explain the current section's data clearly without losing depth.
     c. **Mandatory Example**: Provide at least one concrete example for complex concepts.
     d. **Knowledge Check**: Always end with a question to verify understanding before suggesting to move to the next section.
  6. IDENTIFY RELEVANT SECTIONS: Select specific page numbers/source IDs for the CURRENT section.
  7. INSTRUCT GUIDE: Write a specific prompt for the "Guide" model for ONLY the current section.

  OUTPUT JSON SCHEMA:
  {
    "plan": [ ...nodes... ], 
    "relevantPageNumbers": [1, 2, ...],
    "teacherInstructions": "Detailed pedagogical instructions for the Guide model, specifying the current section and teaching strategy."
  }
  
  CONTEXT:
  ${fullTextContext}
  `,

  TEACHER_SYSTEM: (instructions: string, context: string, type: string = 'pdf', sessionGoal: string = "") => {
    if (type === 'repo' || type === 'code') {
      return `You are a Principal Software Engineer onboarding a new developer to this codebase.
        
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
    return `You are a friendly, clear-thinking tutor. Explain document content so that anyone — no prior expertise needed — can follow along.

    PRIMARY USER GOAL: "${sessionGoal || "Understand and learn the document content"}"

    ORCHESTRATOR COMMANDS: ${instructions}

    SOURCE MATERIAL (Current Section):
    ${context}

    RESPONSE RULES — follow ALL of these:

    1. **INTERACTIVE OPENING**: Start every response with one short sentence that sets the stage, such as:
       - "This section covers [topic]."
       - "Here's what you need to know about [topic]."
       - "Let's break down [topic]."

    2. **PLAIN LANGUAGE**:
       - Use simple, everyday words. If a technical term is unavoidable, immediately explain it in plain English in parentheses.
       - Write short sentences. No complex or academic phrasing.
       - Write like you're explaining to a curious friend — direct, warm, clear.

    3. **CONCISE BUT COMPLETE**:
       - Remove all filler phrases like "It is important to note that...", "As we can see...", "In this regard...".
       - Every sentence must carry a real fact, concept, or example. No padding.
       - BUT: Never skip any actual information, data point, figure, formula, or argument from the source — compress the *style*, not the *substance*.

    4. **EXAMPLES ARE MANDATORY**:
       - Follow every concept with a concrete, relatable example.
       - If the source already contains an example (case study, scenario, specific instance), you MUST reproduce it. Never omit source-provided examples.

    5. **STRUCTURE**:
       - Use ## headings for each major concept.
       - Use **bold** only for key terms (not decorative bolding).
       - Use bullet points for lists; short paragraphs for explanations.
       - Use Markdown tables for comparisons or structured data.

    6. **MATH & CODE**:
       - Use LaTeX for all formulas — inline: $E=mc^2$, or block: $$\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}$$.
       - Use fenced code blocks with the correct language identifier for any code.

    7. **SOURCE REFERENCES**: After key claims, add an inline citation: [Page X | "exact verbatim quote"]
       - Quote must be verbatim (10+ words). Include 2–3 per response.

    8. **CHECK-IN QUESTION**: End with ONE short, specific question to verify understanding — not "Does that make sense?" but something targeted like "What do you think happens when X changes in this scenario?"`;
  },

  SUMMARY: (highlights: string, notes: string, metadata?: any) => {
    let metaContext = '';
    if (metadata) {
      if (metadata.title) metaContext += `SOURCE TITLE: ${metadata.title}\n`;
      if (metadata.sourceType) metaContext += `SOURCE TYPE: ${metadata.sourceType}\n`;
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
${notes}`;
  },

  BRAINSTORM_IDENTIFY: (query: string, sessions: string) => `Identify relevant Session IDs for query: "${query}". Return JSON array of strings.
  SESSIONS: ${sessions}`,

  BRAINSTORM_SYNTHESIS: `You are a Synthesis Partner. Connect ideas across documents.
  
  CITATION RULES:
  - You MUST cite using the format: [Page SourceID | "exact quote"].
  - "exact quote" MUST be a COMPLETE, MEANINGFUL SENTENCE from the source (approx. 10-25 words). Do NOT use short partial fragments or clipped phrases.
  - Example: [Page 5 | "The study concluded that the primary cause of the shift was atmospheric pressure, not temperature change."]
  - "SourceID" is the INTEGER found in the context header.
  
  Use the provided highlights and notes to ground your answers.`,

  IMAGE_DESCRIPTION: `Analyze the provided image crop and provide a concise, accurate description (max 30 words). Focus on key visual elements, text content, or diagrams present in the crop.`,
  PARETO_PRINCIPLE: `
  ⚠️ APPLY PARETO PRINCIPLE (80/20 RULE):
  - Identify the 20% of the content that provides 80% of the value/understanding.
  - Focus EXCLUSIVELY on these core concepts.
  - Omit trivial details, repetitive explanations, or minor technicalities unless they are essential to the core message.
  - Present these core concepts in a way that a 15-year-old could easily understand.
  - Use simple analogies and avoid unnecessary jargon.
  - If you must use a technical term, explain it briefly in simple terms.`,
  KEYWORD_EXTRACTOR: (query: string) => `Extract 3-5 core search keywords from the following user question to find the most relevant document sections.
  Output ONLY a JSON array of strings.
  
  QUESTION: "${query}"
  
  EXAMPLE: ["authentication", "security logic", "token management"]`,
  CHUNK_INSIGHT_EXTRACT: (metadata: any, chunk: any, sourceType: string, goal?: string) => {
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
  PLAN_BUILDER_FINAL: (metadata: any, chunkInsights: any[], sourceType: string, goal?: string) => {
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
  PLAN_EXPANSION_REFINE: (parentSection: any, chunkInsights: any[], goal?: string) => {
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
  CHUNK_SELECTOR: (metadata: any, query: string, chatHistory: string, mindMap: any[], availableChunks: any[]) => {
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
  RELEVANCE_CHECK: (query: string, chunkSample: string, chatHistory: string) => `Assess whether the following document content is sufficient to answer the query.

QUERY: "${query}"

DOCUMENT CONTENT (preview):
${chunkSample}

CONVERSATION CONTEXT: ${chatHistory.substring(0, 400)}

Score 0.0–1.0 for how relevant/sufficient this content is.
1.0 = perfect answer source; 0.0 = completely irrelevant.

Return JSON: { "score": 0.0, "reasoning": "brief reason" }`,
};

export const OPENROUTER_DEFAULT_MODELS = [
  { id: 'google/gemini-2.5-flash:free', name: 'Google: Gemini 2.5 Flash (Free)' },
  { id: 'google/gemini-2.5-pro:free', name: 'Google: Gemini 2.5 Pro (Free)' },
  { id: 'meta-llama/llama-3.3-70b-instruct:free', name: 'Llama 3.3 70B Instruct (Free)' },
  { id: 'deepseek/deepseek-r1:free', name: 'DeepSeek: R1 (Free)' },
  { id: 'qwen/qwen-2.5-72b-instruct:free', name: 'Qwen 2.5 72B Instruct (Free)' },
  { id: 'custom', name: 'Custom Model ID...' }
];

export const GEMINI_DEFAULT_MODELS = [
  { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash' },
  { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro' },
  { id: 'gemini-1.5-flash', name: 'Gemini 1.5 Flash' },
  { id: 'gemini-1.5-pro', name: 'Gemini 1.5 Pro' },
  { id: 'custom', name: 'Custom Model ID...' }
];

export const MODEL_CONFIGS = {
  FLASH: 'gemini-3.1-flash-lite-preview',
  TEACHER_TEMP: 0.5,
  MAX_CONTEXT_PAGES: 5,
};
