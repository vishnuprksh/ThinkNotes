
import React, { useMemo } from 'react';
import { useSessionContext } from '../contexts/SessionContext';
import { BrainstormBoard } from './BrainstormBoard';
import { NoteEditor } from './NoteEditor';
import { CodeViewer } from './CodeViewer';
import { HTMLViewer } from './HTMLViewer';
import { PDFViewer } from './PDFViewer';
import { LandingPage } from './LandingPage';
import { PDFDocumentData } from '../types';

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

  // 1. Repo & Code Handling (Single View, switching content via state)
  if (pdfData.sourceType === 'repo' || pdfData.sourceType === 'code') {
      return (
          <CodeViewer 
            data={pdfData}
            activeHighlight={activeHighlight?.text ? activeHighlight : undefined}
            onToggleHighlight={(text, page) => actions.setSavedHighlights(prev => [...prev, {page, text}])}
          />
      );
  }

  // 2. Note Handling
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

  // 3. Multi-Document Handling (PDF, URL, YouTube)
  // Attempt to resolve the active sub-document if it exists in the 'documents' array
  let viewerData = pdfData;
  const activeDoc = pdfData.documents && pdfData.documents.length > 0 
      ? (pdfData.documents.find(d => d.id === pdfData.activeDocumentId) || pdfData.documents[0])
      : null;
  
  if (activeDoc) {
      viewerData = {
          ...pdfData,
          sourceType: activeDoc.type,
          fileName: activeDoc.name,
          totalPages: activeDoc.pageCount || 1,
          pages: activeDoc.pages || [{ pageNumber: 1, text: activeDoc.content || '' }],
          fileData: activeDoc.fileData || null,
          codeLanguage: activeDoc.language
      };
  }

  // Render based on the resolved data type
  if (viewerData.sourceType === 'url' || viewerData.sourceType === 'youtube') {
      return (
          <HTMLViewer 
            data={viewerData}
            currentPage={currentPage}
            onPageChange={actions.setCurrentPage}
            activeHighlight={activeHighlight?.text ? activeHighlight : undefined}
            savedHighlights={savedHighlights}
            onToggleHighlight={(text, page) => actions.setSavedHighlights(prev => [...prev, {page, text}])}
            outline={pdfData.outline}
          />
      );
  }

  // Default fallback to PDF Viewer
  return (
      <PDFViewer 
        fileData={viewerData.fileData || null}
        currentPage={currentPage}
        totalPages={viewerData.totalPages || 0}
        onPageChange={actions.setCurrentPage}
        activeHighlight={activeHighlight?.text ? activeHighlight : undefined}
        savedHighlights={savedHighlights}
        onToggleHighlight={(text, page) => actions.setSavedHighlights(prev => [...prev, {page, text}])}
        outline={pdfData.outline}
      />
  );
};
