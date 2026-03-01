# ThinkNotes Codebase Explanation Plan

This is a comprehensive checklist of all aspects of the ThinkNotes codebase that need to be explained in fine-grained detail. We'll go through each item systematically, marking them as completed as we progress.

## Project Overview
- [x] Overall project description and purpose
- [ ] Key features (PDF viewing, chat, brainstorming, etc.)
- [ ] Architecture overview (React + TypeScript + Firebase + AI)

## Configuration and Setup
- [ ] package.json - dependencies, scripts, project metadata
- [ ] vite.config.ts - Vite build configuration
- [ ] tsconfig.json - TypeScript configuration
- [ ] tailwind.config.js - Tailwind CSS configuration
- [ ] postcss.config.js - PostCSS configuration
- [ ] firebase.json - Firebase project configuration
- [ ] firestore.rules - Firestore security rules
- [ ] storage.rules - Firebase Storage security rules
- [ ] cors.json - CORS configuration
- [ ] metadata.json - App metadata
- [ ] manifest.json (in public/) - PWA manifest

## Entry Points and Main Files
- [ ] index.html - HTML template
- [ ] index.tsx - React app entry point
- [ ] index.css - Global styles
- [ ] App.tsx - Main application component

## Type Definitions
- [ ] types.ts - All TypeScript interfaces and types
  - [ ] PDFPageData, PDFOutlineItem
  - [ ] DocumentChunk, ChunkMapEntry, DocumentMetadata
  - [ ] RepoFile, SourceType, DocumentAsset
  - [ ] PDFDocumentData
  - [ ] MessageRole, ChatMessage, GeminiConfig
  - [ ] User, SessionNote, MindMapNode
  - [ ] SessionGroup, SessionStatus, Session

## State Management
- [ ] contexts/SessionContext.tsx - Session context provider
- [ ] hooks/useSession.ts - Main session management hook

## Services Layer
- [ ] services/aiService.ts - AI interaction functions
- [ ] services/auth.ts - Authentication utilities
- [ ] services/authService.ts - Firebase Auth service
- [ ] services/codeService.ts - Code repository handling
- [ ] services/firebase.ts - Firebase configuration
- [ ] services/geminiService.ts - Gemini AI service
- [ ] services/group.ts - Session group management
- [ ] services/pdfService.ts - PDF processing and manipulation
- [ ] services/session.ts - Session CRUD operations
- [ ] services/storage.ts - Firebase Storage operations
- [ ] services/urlService.ts - URL/webpage scraping

## Components
### Main Components
- [ ] components/AuthModal.tsx - Authentication modal
- [ ] components/BrainstormBoard.tsx - Brainstorming interface
- [ ] components/ChatInterface.tsx - Main chat component
- [ ] components/CodeViewer.tsx - Code file viewer
- [ ] components/ExtrasPanel.tsx - Additional tools panel
- [ ] components/GroupSelectionModal.tsx - Group selection for brainstorming
- [ ] components/GroupSettingsModal.tsx - Group creation/settings
- [ ] components/HTMLViewer.tsx - HTML content viewer
- [ ] components/HistoryPage.tsx - Session history
- [ ] components/LandingPage.tsx - Landing/welcome page
- [ ] components/MindMapViewer.tsx - Mind map visualization
- [ ] components/NoteEditor.tsx - Rich text note editor
- [ ] components/PDFViewer.tsx - PDF document viewer
- [ ] components/SessionList.tsx - List of user sessions
- [ ] components/Sidebar.tsx - Application sidebar
- [ ] components/VaultPage.tsx - Main vault/dashboard
- [ ] components/WorkspaceRenderer.tsx - Main workspace layout

### Editor Components (components/editor/)
- [ ] components/editor/BubbleMenu.tsx - Text editor bubble menu
- [ ] components/editor/EditorIcons.tsx - Editor toolbar icons
- [ ] components/editor/EditorToolbar.tsx - Rich text editor toolbar
- [ ] components/editor/SlashMenu.tsx - Slash command menu

### PDF Components (components/pdf/)
- [ ] components/pdf/OutlineNode.tsx - PDF outline tree node
- [ ] components/pdf/PDFPage.tsx - Individual PDF page component

## Firebase Functions
- [ ] functions/index.js - Firebase Cloud Functions
- [ ] functions/package.json - Functions dependencies

## Constants and Utilities
- [ ] constants.ts - Application constants
- [ ] config.ts - Configuration settings

## Public Assets
- [ ] public/manifest.json - PWA manifest
- [ ] public/icon.svg - App icon

## Legacy/Old Code
- [ ] src_old/ - Old source code directory
  - [ ] src_old/App.tsx
  - [ ] src_old/components/
  - [ ] src_old/hooks/
  - [ ] src_old/services/

## Miscellaneous Files
- [ ] features.md - Feature documentation
- [ ] bugfixes.md - Bug fixes and issues
- [ ] youtube_dump.html - YouTube data dump
- [ ] tailwind.config.backup.js - Tailwind backup config
- [ ] README.md - Project documentation