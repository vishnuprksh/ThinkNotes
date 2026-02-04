import React from 'react';
import { useSessionContext } from '../contexts/SessionContext';
import { BrainstormBoard } from './BrainstormBoard';
import { NoteEditor } from './NoteEditor';
import { CodeViewer } from './CodeViewer';
import { HTMLViewer } from './HTMLViewer';
import { PDFViewer } from './PDFViewer';
import { LandingPage } from './LandingPage';

interface WorkspaceRendererProps {
    onUploadPDF: () => void;
    onImportURL: () => void;
    onImportYoutube: () => void;
    onImportRepo: () => void;
    onImportCode: () => void;
    onCreateNote: () => void;
    activeHighlight?: { page: number, text: string };
    onToggleHighlight: (text: string, page: number) => void;
}

export const WorkspaceRenderer: React.FC<WorkspaceRendererProps> = ({ 
    onUploadPDF, onImportURL, onImportYoutube, onImportRepo, onImportCode, onCreateNote, activeHighlight, onToggleHighlight 
}) => {
  const { state, actions } = useSessionContext();
  const { 
      viewMode, pdfData, isImporting, allSessions, brainstormFocusedId, 
      savedHighlights, editorContent, sessionTitle, currentPage 
  } = state;

  const renderImportingAnimation = () => (
    <div className="flex flex-col items-center justify-center h-full bg-brand-bg dark:bg-zinc-950 p-8">
      <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-4 border-brand-teal dark:border-zinc-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-brand-grey dark:text-zinc-500 text-sm font-medium">Processing Content...</p>
      </div>
    </div>
  );

  if (isImporting) return renderImportingAnimation();

  if (viewMode === 'brainstorm') {
      return (
          <BrainstormBoard 
              sessions={allSessions}
              focusedSessionId={brainstormFocusedId}
              onCardClick={actions.setBrainstormFocusedId}
              onBackToBoard={() => actions.setBrainstormFocusedId(null)}
              savedHighlights={savedHighlights}
              onToggleHighlight={(text, page) => actions.setSavedHighlights(prev => [...prev, {page, text}])} 
              activeHighlight={activeHighlight?.text ? activeHighlight : undefined}
          />
      );
  }

  if (!pdfData) {
      return (
         <LandingPage 
           onUploadPDF={onUploadPDF}
           onImportURL={onImportURL}
           onImportYoutube={onImportYoutube}
           onImportRepo={onImportRepo}
           onImportCode={onImportCode}
           onCreateNote={onCreateNote}
         />
      );
  }

  // Handle Note Type
  if (pdfData.sourceType === 'note') {
      return (
          <NoteEditor 
            content={editorContent}
            onChange={actions.setEditorContent}
            title={sessionTitle || pdfData.fileName}
            onTitleChange={actions.setSessionTitle}
            activeHighlight={activeHighlight?.text}
            savedHighlights={savedHighlights.filter(h => h.page === 1)}
            onToggleHighlight={(text, page) => actions.setSavedHighlights(prev => [...prev, {page, text}])}
          />
      );
  }

  // Handle Code Type OR Repo Type (Since repo displays active file as code)
  if (pdfData.sourceType === 'code' || pdfData.sourceType === 'repo') {
      return (
          <CodeViewer 
            data={pdfData}
            activeHighlight={activeHighlight?.text ? activeHighlight : undefined}
            onToggleHighlight={(text, page) => actions.setSavedHighlights(prev => [...prev, {page, text}])}
          />
      );
  }

  // Handle HTML/URL Type
  if (pdfData.sourceType === 'url' || pdfData.sourceType === 'youtube') {
      return (
          <HTMLViewer 
            data={pdfData}
            currentPage={currentPage}
            onPageChange={actions.setCurrentPage}
            activeHighlight={activeHighlight?.text ? activeHighlight : undefined}
            savedHighlights={savedHighlights}
            onToggleHighlight={(text, page) => actions.setSavedHighlights(prev => [...prev, {page, text}])}
            outline={pdfData.outline}
          />
      );
  }

  // Default: PDF Type
  return (
      <PDFViewer 
        fileData={pdfData.fileData || null}
        currentPage={currentPage}
        totalPages={pdfData.totalPages || 0}
        onPageChange={actions.setCurrentPage}
        activeHighlight={activeHighlight?.text ? activeHighlight : undefined}
        savedHighlights={savedHighlights}
        onToggleHighlight={(text, page) => actions.setSavedHighlights(prev => [...prev, {page, text}])}
        outline={pdfData.outline}
      />
  );
};