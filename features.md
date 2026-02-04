
# ThinkNotes Features & Behavior

## 1. Landing Page (Source Selection)
**Purpose:** Entry point for new sessions. Allows users to choose their source material.
**Access:** Default view when no session is active.
**Interactions:**
- **Import PDF:** Upload one or multiple PDF files.
- **Import URL:** Scrape web pages or articles.
- **Import YouTube:** Fetch video transcripts.
- **Import Repo:** Ingest a GitHub repository or local folder.
- **Create Note:** Start a blank session.
**Logic:**
- Selected source triggers `initializeSession`.
- Redirects to Workspace view.

## 2. Workspace View
**Purpose:** Main research interface.
**Layout:** Split pane (Sidebar for Chat, Main area for Content).
**Components:**
- **Chat Sidebar:** AI interaction, Learning Plan, Notes, Highlights, Summary.
- **Content Viewer:** Renders PDF, HTML, Code, or Note Editor based on source type.
- **Toolbar:** Navigation, zoom, layout toggles.

## 3. Chat Interface (Assistant & Goal Setting)
**Purpose:** The "Brain" of the session. Orchestrates learning and synthesis.
**States:**
- **Empty State (Goal Setting):**
  - **Goal-First Philosophy:** Users MUST define a learning goal before the AI starts teaching.
  - Input: "What is your learning goal?"
  - **New Pipeline:**
    1. User Input (Goal)
    2. AI Refines Goal & Filters Source Files (Repo/Multi-Doc)
    3. AI Generates Learning Plan based on Filtered Context
    4. Session Starts (Teacher Mode)
- **Active State:**
  - Chat history.
  - "Proceed" button to advance through the Learning Plan.
  - "Expand" button to deepen the current topic.
- **Tabs:** Chat, Files (if multi-file), Plan (Mind Map), Highlights, Notes, Summary.

## 4. Learning Plan (Mind Map)
**Purpose:** Structured curriculum generated from the source material and user goal.
**Behavior:**
- Nodes represent topics.
- Statuses: Locked, Unlocked, In-Progress, Completed.
- Clicking a node triggers the Assistant to teach that specific topic.
- Auto-generated upon setting the Goal.

## 5. Content Viewers
- **PDF Viewer:** `pdf.js` based. Supports highlighting.
- **HTML Viewer:** Markdown rendering of scraped web content. Supports highlighting.
- **Code Viewer:** Syntax highlighting for code/repo files.
- **Note Editor:** WYSIWYG Markdown editor for "Note" sessions.

## 6. Brainstorming Mode
**Purpose:** Cross-session synthesis.
**Access:** "Brainstorm" button in header.
**Behavior:**
- Select scope (All Shared Sessions or Specific Group).
- AI loads context from selected sessions.
- Users can ask questions connecting ideas across documents.
- "Brainstorm Board" visualizes source sessions as cards.

## 7. Session Management
- **History:** List of saved sessions.
- **Groups:** Organize sessions into folders (General, Custom).
- **Privacy:** Toggle groups between Private (local/user-only scope) and Shared (available for Brainstorming).
- **Persistence:** Firebase Firestore (Metadata) + Storage (PDFs).

## 8. Highlighting & Summarization
- **Highlighting:**
  - Text selection popup -> "Highlight".
  - Saved to "Highlights" tab.
  - Used by AI for Summary generation.
- **Summary:**
  - Auto-generated/updated based on session content, highlights, and notes.
  - The "End Product" of the session.

## Feature Status
- ☑ Landing Page
- ☑ Workspace Layout
- ☑ Goal-First Chat Flow (Refined with Pipeline)
- ☑ Learning Plan Generation
- ☑ PDF/URL/Repo Import
- ☑ Brainstorming Mode
- ☑ Session Persistence
- ☑ Dark Mode
- ☑ Git Repository Setup (Standard .gitignore & GitHub Sync)
- [x] Host on Firebase
    - [x] Initialize Firebase project
    - [x] Configure Firebase Hosting
    - [x] Deploy to Firebase
