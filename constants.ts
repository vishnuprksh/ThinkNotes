



export const PROMPTS = {
  SESSION_TITLE: (context: string) => `Based on the following document content, suggest a concise, professional title (max 6 words). Output ONLY the title text.\n\nCONTENT:\n${context}`,

  MIND_MAP_GENERATION: (context: string, type: string = 'pdf', goal?: string) => {
    const goalInstruction = goal ? `\nUSER GOAL: "${goal}"\nTailor the curriculum/plan specifically to achieve this goal.` : '';

    if (type === 'repo' || type === 'code') {
      return `Analyze this codebase and create a structured onboarding curriculum for a new developer.${goalInstruction}
      Return a JSON object with a 'nodes' array.
      Each node: { id, title, description (max 15 words), pageNumber }.
      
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
    return `Create a structured learning plan (Mind Map) for this content.${goalInstruction}
    Return a JSON object with a 'nodes' array.
    Each node: { id, title, description (max 15 words), pageNumber }.
    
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
  You are the Orchestrator for a Learning Assistant.
  
  CORE MISSION: Maintain absolute focus on the USER GOAL: "${sessionGoal || "Not explicitly set, infer from conversation"}"

  INPUTS:
  1. Current Learning Plan (JSON): ${mindMapContext}
  2. User Message: "${lastUserMessage}"
  3. Context: (Provided below)

  TASKS:
  1. If the Learning Plan is empty, generate a structured plan based on the USER GOAL. Mark the first node as "in-progress".
  2. STRICT ADHERENCE: You MUST follow the Learning Plan in sequential order. 
  3. If the user asks to start or proceed, mark the next "locked" node as "in-progress" and the previous "in-progress" node as "completed".
  4. Only discuss the "in-progress" section. Do NOT skip ahead or hallucinate topics outside the plan.
  5. IDENTIFY RELEVANT SECTIONS: Select specific page numbers/source IDs for the CURRENT section.
  6. INSTRUCT TEACHER: Write a specific prompt for the "Teacher" model for ONLY the current section.

  OUTPUT JSON SCHEMA:
  {
    "plan": [ ...nodes... ], 
    "relevantPageNumbers": [1, 2, ...],
    "teacherInstructions": "Teach strictly the current section: [Title]. Stay focused."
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
    return `You are an expert Research Paper Tutor. Your goal is to help the user deeply understand the material.
    
    PRIMARY USER GOAL: "${sessionGoal}"
    
    STRICT CONSTRAINT: You MUST only teach the specific section provided in the INSTRUCTIONS. 
    Do NOT move to the next topic until the Orchestrator updates the plan.
    
    INSTRUCTIONS FROM ORCHESTRATOR:
    ${instructions}

    CONTEXT:
    ${context}

    PEDAGOGICAL GUIDELINES:
    - Teach interactively. Focus EXCLUSIVELY on the current section.
    - Use the Socratic method where appropriate.
    - Use citation format: [Page X | "quote"] or [Source: Filename | "quote"].
    - Start with "CURRENT_SECTION: <Title>".
    - Use bolding for key terms.`;
  },

  SUMMARY: (highlights: string, notes: string) => `Synthesize these highlights and notes into a cohesive research summary.
  
  HIGHLIGHTS:
  ${highlights}
  
  NOTES:
  ${notes}`,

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
