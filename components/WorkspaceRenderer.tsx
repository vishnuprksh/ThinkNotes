
import React from 'react';
import { useSessionContext } from '../contexts/SessionContext';
import { LandingPage } from './LandingPage';
import { BrainstormBoard } from './BrainstormBoard';
import { PDFViewer } from './PDFViewer';
import { HTMLViewer } from './HTMLViewer';
import { CodeViewer } from './CodeViewer';

interface WorkspaceRendererProps {
    activeHighlight?: { page: number; text: string };
    onToggleHighlight: (text: string, page: number) => void;
    onUploadPDF: () => void;
    onImportURL: () => void;
    onImportYoutube: () => void;
    onImportCode: () => void;
    onImportRepo: () => void;
    onCreateNote: () => void;
}

export const WorkspaceRenderer: React.FC<WorkspaceRendererProps> = ({
    activeHighlight,
    onToggleHighlight,
    onUploadPDF,
    onImportURL,
    onImportYoutube,
    onImportCode,
    onImportRepo,
    onCreateNote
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

    // 2. Landing Page (No Active Document)
    if (!session.pdfData || !session.pdfData.sourceType) {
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

    // 3. Content Viewers based on Source Type
    switch (session.pdfData.sourceType) {
        case 'pdf':
        case 'note': // Notes essentially behave like PDFs for now regarding viewer logic (or uses PDFViewer with empty/generated fileData)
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
        case 'web':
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

        case 'code':
        case 'repo':
            return (
                <CodeViewer
                    data={session.pdfData}
                    activeHighlight={activeHighlight}
                    onToggleHighlight={onToggleHighlight}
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
