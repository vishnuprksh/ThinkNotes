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
                <NoteEditor
                    content={session.editorContent || ''}
                    onChange={actions.setEditorContent}
                    title={session.sessionTitle}
                    onTitleChange={actions.setSessionTitle}
                    activeHighlight={activeHighlight?.text}
                    savedHighlights={session.savedHighlights}
                    onToggleHighlight={onToggleHighlight}
                />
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
