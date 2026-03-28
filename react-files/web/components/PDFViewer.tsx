import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useSessionContext } from '../contexts/SessionContext';
import { PDFOutlineItem } from '../types';
import { PDFPage } from './pdf/PDFPage';
import { OutlineNode } from './pdf/OutlineNode';

interface PDFViewerProps {
  fileData: ArrayBuffer | null;
  currentPage: number;
  onPageChange: (page: number) => void;
  totalPages: number;
  activeHighlight?: { page: number; text: string };
  savedHighlights?: Array<{ page: number; text: string }>;
  onToggleHighlight: (text: string, page: number) => void;
  outline?: PDFOutlineItem[];
}

export const PDFViewer: React.FC<PDFViewerProps> = React.memo(({ 
  fileData, 
  currentPage, 
  onPageChange,
  totalPages,
  activeHighlight,
  savedHighlights = [],
  onToggleHighlight,
  outline = []
}) => {
  const { state, actions } = useSessionContext();
  const { isScreenshotMode } = state;
  const { setIsScreenshotMode } = actions;
  const [scale, setScale] = useState(1.2);
  const [pdfDocument, setPdfDocument] = useState<any>(null);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [showOutline, setShowOutline] = useState(false);
  
  const pageRefs = useRef<{[key: number]: HTMLDivElement | null}>({});
  const viewerContainerRef = useRef<HTMLDivElement>(null);
  const lastScrolledPageRef = useRef<number>(currentPage);
  
  const isProgrammaticScrolling = useRef(false);
  const lastActiveHighlight = useRef<{ page: number; text: string } | null>(null);

  useEffect(() => {
    if (window.innerWidth < 640) {
        setScale(0.8);
    }
  }, []);

  useEffect(() => {
    if (!fileData) {
      setPdfDocument(null);
      return;
    }
    const loadPdf = async () => {
      try {
        const bufferCopy = fileData.slice(0);
        const loadingTask = window.pdfjsLib.getDocument({ data: bufferCopy });
        const pdf = await loadingTask.promise;
        setPdfDocument(pdf);
        setRenderError(null);
      } catch (err) {
        console.error("Error loading PDF:", err);
        setRenderError("Failed to load PDF document.");
      }
    };
    loadPdf();
  }, [fileData]);

  // Effect 1: scroll to the correct page when currentPage changes
  useEffect(() => {
    if (currentPage === lastScrolledPageRef.current) return;

    const el = pageRefs.current[currentPage];
    if (el && viewerContainerRef.current) {
        isProgrammaticScrolling.current = true;
        el.scrollIntoView({ behavior: 'auto', block: 'start' });
        lastScrolledPageRef.current = currentPage;
        setTimeout(() => { isProgrammaticScrolling.current = false; }, 300);
    }
  }, [currentPage]);

  // Effect 2: when activeHighlight changes, scroll to the highlighted text within its page.
  // PDF rendering is async, so we retry until the highlight box appears in the DOM.
  useEffect(() => {
    if (!activeHighlight?.text) {
      lastActiveHighlight.current = null;
      return;
    }

    // Only scroll if it's a NEW highlight
    if (
      lastActiveHighlight.current?.page === activeHighlight.page &&
      lastActiveHighlight.current?.text === activeHighlight.text
    ) {
      return;
    }

    lastActiveHighlight.current = activeHighlight;

    const el = pageRefs.current[activeHighlight.page];
    if (!el) return;

    isProgrammaticScrolling.current = true;

    // Ensure the page is visible first
    el.scrollIntoView({ behavior: 'auto', block: 'start' });
    lastScrolledPageRef.current = activeHighlight.page;

    let attempts = 0;
    const tryScrollToHighlight = () => {
      const highlightEl = el.querySelector('.active-highlight-box');
      if (highlightEl) {
        highlightEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        isProgrammaticScrolling.current = false;
      } else if (attempts < 25) {
        attempts++;
        setTimeout(tryScrollToHighlight, 200);
      } else {
        // Highlight element never appeared – just stay on the page
        isProgrammaticScrolling.current = false;
      }
    };
    setTimeout(tryScrollToHighlight, 150);
  }, [activeHighlight]);

  const handlePageVisible = useCallback((pageNum: number) => {
      if (isProgrammaticScrolling.current) return;
      lastScrolledPageRef.current = pageNum;
      onPageChange(pageNum);
  }, [onPageChange]);

  const registerPageRef = useCallback((pageNum: number, el: HTMLDivElement | null) => {
      pageRefs.current[pageNum] = el;
  }, []);

  const handleJumpToPage = (pageNum: number) => {
      onPageChange(pageNum);
      if (window.innerWidth < 768) setShowOutline(false);
  };

  if (!fileData) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-brand-grey bg-brand-pdfBg border-r border-brand-lightGrey">
        <p>No PDF uploaded</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-brand-pdfBg relative">
      <div className="flex items-center justify-between px-4 py-2 bg-brand-surface border-b border-brand-lightGrey shadow-sm z-10 touch-manipulation">
        <div className="flex items-center gap-2">
            <button 
                onClick={() => setShowOutline(!showOutline)}
                className={`p-2 sm:p-1.5 rounded-md transition-colors ${showOutline ? 'bg-brand-teal text-white' : 'hover:bg-brand-lightGrey text-brand-grey'}`}
                title="Bookmarks / Outline"
                disabled={!outline || outline.length === 0}
            >
                 <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 sm:h-4 sm:w-4" viewBox="0 0 20 20" fill="currentColor">
                    <path d="M5 4a2 2 0 012-2h6a2 2 0 012 2v14l-5-2.5L5 18V4z" />
                </svg>
            </button>
            <div className="w-px h-4 bg-brand-lightGrey mx-1"></div>

          <div className="flex items-center gap-1.5 bg-brand-bg/50 px-2 py-0.5 rounded-lg border border-brand-lightGrey/50">
            <input 
              type="number"
              value={state.startPage}
              onChange={(e) => actions.setStartPage(Math.max(1, Math.min(state.endPage, parseInt(e.target.value) || 1)))}
              className="w-10 bg-brand-lightGrey dark:bg-brand-lightGrey text-brand-teal dark:text-brand-teal text-center text-xs font-bold py-0.5 rounded focus:outline-none focus:ring-2 focus:ring-brand-teal/50 shadow-sm"
              title="Start Page"
            />
            <button 
              onClick={() => onPageChange(Math.max(state.startPage, currentPage - 1))}
              disabled={currentPage <= state.startPage}
              className="p-1 rounded-md hover:bg-brand-lightGrey disabled:opacity-30 transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-brand-teal" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
            </button>
            <input 
              type="number"
              value={currentPage}
              onChange={(e) => {
                const val = parseInt(e.target.value);
                if (!isNaN(val)) {
                  onPageChange(Math.max(1, Math.min(totalPages, val)));
                }
              }}
              className="w-10 bg-brand-lightGrey dark:bg-brand-lightGrey text-brand-teal dark:text-brand-teal text-center text-xs font-bold py-0.5 rounded focus:outline-none focus:ring-2 focus:ring-brand-teal/50 shadow-sm"
              title="Current Page"
            />
            <button 
              onClick={() => onPageChange(Math.min(state.endPage, currentPage + 1))}
              disabled={currentPage >= state.endPage}
              className="p-1 rounded-md hover:bg-brand-lightGrey disabled:opacity-30 transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-brand-teal" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
              </svg>
            </button>
            <input 
              type="number"
              value={state.endPage}
              onChange={(e) => actions.setEndPage(Math.max(state.startPage, Math.min(totalPages, parseInt(e.target.value) || totalPages)))}
              className="w-10 bg-brand-lightGrey dark:bg-brand-lightGrey text-brand-teal dark:text-brand-teal text-center text-xs font-bold py-0.5 rounded focus:outline-none focus:ring-2 focus:ring-brand-teal/50 shadow-sm"
              title="End Page"
            />
            
            {(state.startPage > 1 || state.endPage < totalPages) && (
              <button 
                onClick={() => {
                  actions.setStartPage(1);
                  actions.setEndPage(totalPages);
                }}
                className="ml-1 p-1 text-brand-grey hover:text-brand-teal transition-colors"
                title="Reset to full document"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
              </button>
            )}
          </div>
        </div>
        
        <div className="flex items-center gap-2">
           <button 
            onClick={() => setScale(s => Math.max(0.5, s - 0.2))}
            className="p-2 sm:p-1.5 rounded-md hover:bg-brand-lightGrey text-brand-grey"
            title="Zoom Out"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 sm:h-4 sm:w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
            </svg>
          </button>
          <span className="text-xs text-brand-grey w-12 text-center select-none">{Math.round(scale * 100)}%</span>
           <button 
            onClick={() => setScale(s => Math.min(3.0, s + 0.2))}
            className="p-2 sm:p-1.5 rounded-md hover:bg-brand-lightGrey text-brand-grey"
            title="Zoom In"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 sm:h-4 sm:w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
          </button>

          <div className="w-px h-4 bg-brand-lightGrey mx-1"></div>

          <button 
            onClick={() => actions.setIsScreenshotMode(!state.isScreenshotMode)}
            className={`p-2 sm:p-1.5 rounded-md transition-colors ${state.isScreenshotMode ? 'bg-brand-primary text-white shadow-sm' : 'hover:bg-brand-lightGrey text-brand-grey'}`}
            title="Take Screenshot"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 sm:h-4 sm:w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </button>
          
          <div className="w-px h-4 bg-brand-lightGrey mx-1"></div>
          
          <button 
            onClick={actions.downloadPDF}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-brand-primary text-white text-[10px] sm:text-xs font-bold rounded-md hover:bg-brand-primary/90 transition-colors shadow-sm"
            title={savedHighlights.length > 0 ? "Download PDF with highlights" : "Download original PDF"}
          >
            <svg className="w-4 h-4 sm:w-3.5 sm:h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <span className="hidden xs:inline">
                {savedHighlights.length > 0 ? 'DOWNLOAD WITH HIGHLIGHTS' : 'DOWNLOAD PDF'}
            </span>
          </button>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden relative">
          {showOutline && (
              <div className="absolute top-0 left-0 bottom-0 w-64 bg-brand-surface border-r border-brand-lightGrey shadow-xl z-20 flex flex-col animate-in slide-in-from-left duration-200">
                  <div className="p-3 border-b border-brand-lightGrey flex justify-between items-center bg-brand-bg/50">
                      <span className="text-xs font-bold uppercase tracking-wider text-brand-grey">Table of Contents</span>
                      <button onClick={() => setShowOutline(false)} className="text-brand-grey hover:text-brand-teal">
                         <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                        </svg>
                      </button>
                  </div>
                  <div className="flex-1 overflow-y-auto p-2">
                      {outline.length > 0 ? (
                        outline.map((item, i) => <OutlineNode key={i} item={item} onJump={handleJumpToPage} />)
                      ) : (
                          <p className="p-4 text-xs text-brand-grey italic text-center">No bookmarks found.</p>
                      )}
                  </div>
              </div>
          )}

          <div 
            ref={viewerContainerRef}
            className="flex-1 overflow-y-auto bg-brand-pdfBg p-4 transition-colors duration-300 text-center"
          >
            {pdfDocument && Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter(pageNum => pageNum >= state.startPage && pageNum <= state.endPage)
              .map(pageNum => (
                <PDFPage 
                    key={pageNum}
                    pageNumber={pageNum}
                    pdfDocument={pdfDocument}
                    scale={scale}
                    activeHighlight={activeHighlight?.page === pageNum ? activeHighlight.text : undefined}
                    savedHighlights={savedHighlights.filter(h => h.page === pageNum).map(h => h.text)}
                    onToggleHighlight={onToggleHighlight}
                    registerPageRef={registerPageRef}
                    onVisible={handlePageVisible}
                />
            ))}
            {renderError && <div className="p-2 text-red-500 text-sm">{renderError}</div>}
          </div>
      </div>
    </div>
  );
});
