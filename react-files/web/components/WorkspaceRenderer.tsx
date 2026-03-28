import React from 'react';
import { useSessionContext } from '../contexts/SessionContext';

import { BrainstormBoard } from './BrainstormBoard';
import { PDFViewer } from './PDFViewer';
import { HTMLViewer } from './HTMLViewer';
import { NoteEditor } from './NoteEditor';

interface WorkspaceRendererProps {
    activeHighlight?: { page: number; text: string };
    onToggleHighlight: (text: string, page: number) => void;
}

export const WorkspaceRenderer: React.FC<WorkspaceRendererProps> = ({
    activeHighlight,
    onToggleHighlight,
}) => {
    const { state: session, actions } = useSessionContext();

    // 1. Brainstorm Mode
    if (session.viewMode === 'brainstorm') {
        return (
            <BrainstormBoard
                sessions={session.allSessions}
                focusedSessionId={session.brainstormFocusedId}
                onCardClick={actions.setBrainstormFocusedId}
                onBackToBoard={() => {
                    actions.setBrainstormFocusedId(null);
                    // Optionally could switch viewMode back if needed, but usually we just clear focus
                }}
                savedHighlights={session.savedHighlights}
                activeHighlight={activeHighlight}
                onToggleHighlight={onToggleHighlight}
            />
        );
    }

    if (!session.pdfData || !session.pdfData.sourceType) {
        return null; // Handled by App.tsx full screen renderer
    }

    // 3. Content Viewers based on Source Type
    switch (session.pdfData.sourceType) {
        case 'note':
            return (
                <div className="flex flex-col h-full bg-brand-bg relative">
                    <div className="flex items-center justify-between px-4 py-2 bg-brand-surface border-b border-brand-lightGrey shadow-sm z-10">
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-brand-teal uppercase tracking-widest hidden sm:inline-block">Note Preview</span>
                        </div>
                        <div className="flex items-center gap-3">
                            <button
                                onClick={() => actions.setEditingNote(true)}
                                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-brand-primary hover:bg-brand-primary/90 rounded-lg transition-all shadow-sm"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                                EDIT NOTE
                            </button>
                        </div>
                    </div>
                    <div className="flex-1 overflow-hidden">
                        <NoteEditor
                            content={session.editorContent || ''}
                            title={session.sessionTitle}
                            onTitleChange={actions.setSessionTitle}
                            readOnly={true}
                            activeHighlight={activeHighlight}
                            savedHighlights={session.savedHighlights}
                            onToggleHighlight={onToggleHighlight}
                        />
                    </div>
                </div>
            );

        case 'pdf':
            return (
                <PDFViewer
                    fileData={session.pdfData.fileData}
                    currentPage={session.currentPage}
                    totalPages={session.pdfData.totalPages}
                    onPageChange={actions.setCurrentPage}
                    activeHighlight={activeHighlight}
                    savedHighlights={session.savedHighlights}
                    onToggleHighlight={onToggleHighlight}
                    outline={session.pdfData.outline}
                />
            );

        case 'url':
        case 'youtube':

            return (
                <HTMLViewer
                    data={session.pdfData}
                    currentPage={session.currentPage}
                    onPageChange={actions.setCurrentPage}
                    activeHighlight={activeHighlight}
                    savedHighlights={session.savedHighlights}
                    onToggleHighlight={onToggleHighlight}
                    outline={session.pdfData.outline}
                />
            );

        default:
            return (
                <div className="flex items-center justify-center h-full text-brand-grey">
                    Unknown Source Type: {session.pdfData.sourceType}
                </div>
            );
    }
};
