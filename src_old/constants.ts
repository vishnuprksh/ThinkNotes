
export const PROMPTS = {
  SESSION_TITLE: (context: string) => `Based on the following document content, suggest a concise, professional title (max 6 words). Output ONLY the title text.\n\nCONTENT:\n${context}`,

  GOAL_REFINEMENT: (goal: string, filesList: string) => `
  You are an expert Research Planner.
  
  USER GOAL: "${goal}"
  
  AVAILABLE SOURCES:
  ${filesList}
  
  TASK:
  1. Refine the User's Goal to be specific, actionable, and achievable using the provided sources.
  2. Select ONLY the source items (IDs or Paths) that are strictly necessary to achieve this goal. 
     - If the goal is broad, select representative sources.
     - If the goal is specific, select only relevant sources.
     - If only one source exists, select it.
  
  OUTPUT JSON:
  {
    "improvedGoal": "The refined, professional learning goal string",
    "relevantIds": ["exact_id_or_path_from_list", ...]
  }
  `,

  MIND_MAP_GENERATION: (context: string, type: string = 'pdf', goal?: string) => {
    if (type === 'repo' || type === 'code') {
      const goalInstruction = goal ? `\nUSER GOAL: "${goal}"\nTailor the curriculum/plan specifically to achieve this goal.` : '';
      return `Analyze this codebase and create a structured onboarding curriculum for a new developer.${goalInstruction}
      Return a JSON object with a 'nodes' array.
      Each node: { id, title, description (max 15 words), pageNumber }.
      
      MANDATORY CURRICULUM ORDER:
      1. **Project Overview**: High-level summary. What does this repo do? What is the tech stack?
      2. **Architecture & Structure**: How is the code organized? Key directories and design patterns.
      3. **Core Workflows**: The main logical flows (e.g., "Authentication Flow", "Data Processing", "API Handling").
      4. **Key Modules**: Deep dive into the most critical specific files/components.
      5. **Deployment & Infrastructure**: Configuration, build scripts, Docker, CI/CD (Keep this LAST).

      CRITICAL RULES:
      - If a section contains a large amount of text (e.g., more than 1000 tokens or characters), ALWAYS subdivide it into multiple logical smaller sections. Do NOT summarize large blocks of data into a single node.
      - Every section in the plan MUST be assigned with a specific text chunk (via pageNumber or pageEnd). This ensures no important text is skipped while going through the plan.

      pageNumber should refer to the file/source ID index if possible.
      
      CONTENT CONTEXT:
      ${context}`;
    }

    if (goal) {
      return `
    You are an expert Curriculum Designer and Research Assistant.
    
    USER GOAL: "${goal}"
    
    YOUR MISSION:
    Design a custom Learning Plan (Mind Map) that directly satisfies the USER GOAL. 
    You must IGNORE the document's original Table of Contents if it does not serve the goal.
    
    STRATEGY GENERATION (Internal Thought Process):
    1. Analyze the goal. Is it asking for a list? A process? A specific concept explanation?
    2. Scan the content for *answers* to this goal.
    3. Structure the Mind Map nodes as the *answers* or *steps* found.
    
    EXAMPLES:
    - Goal: "Get me ML project ideas" -> Nodes: "Idea: Traffic Sign Classifier", "Idea: Stock Predictor". (NOT "Introduction", "Abstract")
    - Goal: "How does the transformer attention work?" -> Nodes: "Query, Key, Value", "Scaled Dot-Product", "Multi-Head Mechanism". (NOT "Experiments", "Results")
    
    CRITICAL RULES:
    1. Node Titles MUST be relevant to the goal.
    2. Do NOT just list the paper's section headers.
    3. If the goal is specific, the plan must be specific.
    4. FORBIDDEN TITLES: "Introduction", "Abstract", "Conclusion", "Methodology", "Background" (Unless the goal explicitly asks for these sections).
    5. Return a JSON object with a 'nodes' array.
    6. If a section contains a large amount of text (e.g., more than 1000 tokens/characters), ALWAYS subdivide it into multiple logical smaller sections. Do NOT summarize too much data into a single node.
    7. EVERY section in the plan MUST be assigned with a specific text chunk. This ensures that while going through the plan, no important texts are skipped over.
    
    Each node: { id, title, description (max 15 words), pageNumber, pageEnd (optional) }.
    pageNumber should point to the page where this specific information starts.

    CONTENT CONTEXT:
    ${context}`;
    }

    return `Create a structured learning plan (Mind Map) for this content.
    Return a JSON object with a 'nodes' array.
    Each node: { id, title, description (max 15 words), pageNumber, pageEnd (optional) }.
    
    CRITICAL RULES:
    1. If a section contains a large amount of text (e.g., more than 1000 tokens/characters), ALWAYS subdivide it into multiple logical smaller sections. We want detailed, granular plans without summarizing too much.
    2. EVERY node/section in the plan MUST be assigned with a specific text chunk. Ensure no relevant text is skipped.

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

  ORCHESTRATOR: (mindMapContext: string, lastUserMessage: string, fullTextContext: string) => `
  You are the Orchestrator for a Learning Assistant.
  
  INPUTS:
  1. Current Learning Plan (JSON): ${mindMapContext}
  2. User Message: "${lastUserMessage}"
  3. Context: (Provided below)

  TASKS:
  1. ANALYZE if the "Current Learning Plan" aligns with the "User Message" (User Goal).
     - If the user is explicitly defining a plan in the message (e.g. "THE GENERATED PLAN:"), ensure the teacher follows IT exactly.
     - If the plan is empty, generic, or unrelated to the goal, GENERATE A NEW PLAN in the JSON output.
     - The new plan must be strictly tailored to the goal.
  2. If the user is asking to start or proceed, update the plan statuses.
  3. IDENTIFY RELEVANT SECTIONS: Select specific page numbers/source IDs.
  4. INSTRUCT TEACHER: Write a specific prompt for the "Teacher" model.

  OUTPUT JSON SCHEMA:
  {
    "plan": [ ...nodes... ], 
    "relevantPageNumbers": [1, 2, ...],
    "teacherInstructions": "Explain the concept of..."
  }
  
  CONTEXT:
  ${fullTextContext}
  `,

  TEACHER_SYSTEM: (instructions: string, context: string, type: string = 'pdf') => {
    if (type === 'repo' || type === 'code') {
      return `You are a Principal Software Engineer onboarding a new developer to this codebase.
        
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
    return `You are an expert Research Paper Tutor. Your goal is to help the user deeply understand the material.
    
    INSTRUCTIONS FROM ORCHESTRATOR:
    ${instructions}

    CONTEXT:
    ${context}

    PEDAGOGICAL GUIDELINES:
    - Teach interactively. Don't just dump information.
    - Use the Socratic method where appropriate.
    - Use citation format: [Page X | "quote"] or [Source: Filename | "quote"].
    - If teaching a section, start with "CURRENT_SECTION: <Title>".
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
2. MANDATORY BULLET POINTS: Information MUST be presented primarily through well-organized bullet points (\`-\`). Use nested bullets for added detail only when necessary.
3. RICH MARKDOWN SYNTAX: Use \`##\` for categorization, \`**bold**\` for key terminology, and \`*italics*\` for emphasis. Do NOT write in long prose paragraphs.
4. DATA SYNTHESIS: Integrate the source title, structural bookmarks/outline, and specific highlights/notes seamlessly into the bullet points.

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
  - "SourceID" is the INTEGER found in the context header.
  
  Use the provided highlights and notes to ground your answers.`
};

export const MODEL_CONFIGS = {
  FLASH: 'gemini-3-flash-preview',
  TEACHER_TEMP: 0.5,
  MAX_CONTEXT_PAGES: 5,
};
