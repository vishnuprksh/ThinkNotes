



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

  ORCHESTRATOR: (mindMapContext: string, lastUserMessage: string, fullTextContext: string) => `
  You are the Orchestrator for a Learning Assistant.
  
  INPUTS:
  1. Current Learning Plan (JSON): ${mindMapContext}
  2. User Message: "${lastUserMessage}"
  3. Context: (Provided below)

  TASKS:
  1. If the Learning Plan is empty or invalid, generate a structured plan.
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
