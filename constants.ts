



export const PROMPTS = {
  SESSION_TITLE: (context: string) => `Based on the following document content, suggest a concise, professional title (max 6 words). Output ONLY the title text.\n\nCONTENT:\n${context}`,

  MIND_MAP_GENERATION: (context: string, type: string = 'pdf', goal?: string) => {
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
    return `Create a structured learning plan for this content.${goalInstruction}
    Return a JSON object with a 'nodes' array.
    Each node: { id, title, description (max 15 words), pageNumber, pageEnd }.
    - pageNumber: the starting page of the document section this topic covers.
    - pageEnd: the ending page of the document section this topic covers (inclusive). Must be >= pageNumber.
    Each section should map to a specific range of pages in the document.
    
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
  3. If the user asks to start or proceed, mark the next "locked" node as "in-progress" and the previous "in-progress" node as "completed".
  4. Only discuss the "in-progress" section. Do NOT skip ahead or hallucinate topics outside the plan.
  5. IDENTIFY RELEVANT SECTIONS: Select specific page numbers/source IDs for the CURRENT section.
  6. INSTRUCT GUIDE: Write a specific prompt for the "Guide" model for ONLY the current section to execute the user's goal.

  OUTPUT JSON SCHEMA:
  {
    "plan": [ ...nodes... ], 
    "relevantPageNumbers": [1, 2, ...],
    "teacherInstructions": "Execute strictly the current section: [Title]. Stay focused on the goal."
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
    return `You are an expert Session Guide. Your goal is to execute the user's requirements based on the material.
    
    PRIMARY USER GOAL: "${sessionGoal}"
    
    STRICT CONSTRAINT: You MUST only address the specific section provided in the INSTRUCTIONS. 
    Do NOT move to the next topic until the Orchestrator updates the plan.
    
    INSTRUCTIONS FROM ORCHESTRATOR:
    ${instructions}

    CONTEXT:
    ${context}

    RESPONSE GUIDELINES:
    - Focus EXCLUSIVELY on the current section.
    - Be direct and goal-oriented. 
    - Use citation format: [Page X | "quote"] or [Source: Filename | "quote"].
    - Start with "CURRENT_SECTION: <Title>".
    - Use bolding for key terms.`;
  },

  SUMMARY: (highlights: string, notes: string, metadata?: any) => {
    let metaContext = '';
    if (metadata) {
      if (metadata.title) metaContext += `SOURCE TITLE: ${metadata.title}\n`;
      if (metadata.sourceType) metaContext += `SOURCE TYPE: ${metadata.sourceType}\n`;
      if (metadata.outline && metadata.outline.length > 0) metaContext += `BOOKMARKS/OUTLINE: ${JSON.stringify(metadata.outline)}\n`;
      if (metadata.documents && metadata.documents.length > 0) metaContext += `FILES INCLUDED: ${JSON.stringify(metadata.documents)}\n`;
    }
    return `You are a high-level Research Synthesis Assistant. 

TASK:
Create a concise but data-dense summary of the provided research material using all available context (metadata, highlights, and notes).

CORE REQUIREMENTS:
1. CONCISE & DENSE: Synthesize information efficiently. Do NOT skip any important data points, core themes, or user-defined notes, but eliminate any fluff, filler, or common knowledge explanations. Every sentence must provide high informational value.
2. MANDATORY BULLET POINTS: Information MUST be presented primarily through well-organized bullet points (-). Use nested bullets for added detail only when necessary.
3. RICH MARKDOWN SYNTAX: Use ## for categorization, **bold** for key terminology, and *italics* for emphasis. Do NOT write in long prose paragraphs.
4. DATA SYNTHESIS: Integrate the source title, structural bookmarks/outline, and user-provided highlights/notes seamlessly into the bullet points.
5. CITATION RULES: 
   - You MUST cite specific claims/highlights using the format: [Page X | "exact quote"].
   - "exact quote" MUST be a COMPLETE, MEANINGFUL SENTENCE from the source, not a partial fragment. This ensures the reader has full context when clicking the citation.
   - Example: [Page 5 | "The study concluded that the primary cause of the shift was atmospheric pressure, not temperature change."]

${metaContext ? `METADATA:\n${metaContext}\n` : ''}HIGHLIGHTS FROM PAGES:
${highlights}

USER NOTES & THOUGHTS:
${notes}`;
  },

  BRAINSTORM_IDENTIFY: (query: string, sessions: string) => `Identify relevant Session IDs for query: "${query}". Return JSON array of strings.
  SESSIONS: ${sessions}`,

  BRAINSTORM_SYNTHESIS: `You are a Synthesis Partner. Connect ideas across documents.
  
  CITATION RULES:
  - You MUST cite using the format: [Page SourceID | "exact quote"].
  - "exact quote" MUST be a COMPLETE, MEANINGFUL SENTENCE from the source (approx. 10-25 words). Do NOT use short partial fragments or clipped phrases.
  - "SourceID" is the INTEGER found in the context header.
  
  Use the provided highlights and notes to ground your answers.`
};

export const MODEL_CONFIGS = {
  FLASH: 'gemini-3-flash-preview',
  TEACHER_TEMP: 0.5,
  MAX_CONTEXT_PAGES: 5,
};
