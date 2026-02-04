
import React, { useEffect, useRef, useState } from 'react';
import hljs from 'highlight.js';
import { PDFDocumentData } from '../types';

interface CodeViewerProps {
  data: PDFDocumentData;
  activeHighlight?: { page: number; text: string };
  onToggleHighlight: (text: string, page: number) => void;
}

export const CodeViewer: React.FC<CodeViewerProps> = ({ 
  data, 
  activeHighlight, 
  onToggleHighlight 
}) => {
  const codeRef = useRef<HTMLElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const codeContent = data.pages[0]?.text || '';
  const language = data.codeLanguage || 'plaintext';
  
  // Active highlight state for overlay rendering
  const [highlightCoords, setHighlightCoords] = useState<{ start: number, end: number } | null>(null);

  useEffect(() => {
    if (codeRef.current) {
        // Apply syntax highlighting
        delete codeRef.current.dataset.highlighted;
        hljs.highlightElement(codeRef.current);
    }
  }, [codeContent, language]);

  // Handle activeHighlight by finding text index
  useEffect(() => {
      if (activeHighlight?.text) {
          const index = codeContent.indexOf(activeHighlight.text);
          if (index !== -1) {
              setHighlightCoords({ start: index, end: index + activeHighlight.text.length });
              
              // Scroll logic
              // Simple approximation: line height * line number
              const linesBefore = codeContent.substring(0, index).split('\n').length;
              if (scrollContainerRef.current) {
                  // Approximate line height ~ 20px (1.25rem line-height usually + padding)
                  // Better: scroll to percentage
                  const totalLines = codeContent.split('\n').length;
                  const scrollPos = (linesBefore / totalLines) * scrollContainerRef.current.scrollHeight;
                  scrollContainerRef.current.scrollTo({ top: Math.max(0, scrollPos - 100), behavior: 'smooth' });
              }
          } else {
              setHighlightCoords(null);
          }
      } else {
          setHighlightCoords(null);
      }
  }, [activeHighlight, codeContent]);

  // Render overlay with snippet highlights
  const renderOverlay = () => {
      if (!highlightCoords) return <>{codeContent}</>;

      const before = codeContent.substring(0, highlightCoords.start);
      const highlight = codeContent.substring(highlightCoords.start, highlightCoords.end);
      const after = codeContent.substring(highlightCoords.end);

      return (
          <>
            {before}
            <span 
                className="relative bg-brand-sky/30 dark:bg-indigo-500/30 border-b-2 border-brand-teal dark:border-indigo-400"
            >
                {highlight}
                <button 
                    onClick={(e) => { e.stopPropagation(); onToggleHighlight(highlight, 1); }}
                    className="absolute -top-3 -right-3 z-50 w-5 h-5 flex items-center justify-center bg-brand-teal text-white rounded-full text-xs font-bold hover:scale-110 transition-transform shadow-sm cursor-pointer pointer-events-auto"
                    title="Save Highlight"
                >
                    +
                </button>
            </span>
            {after}
          </>
      );
  };

  return (
    <div className="flex-1 flex flex-col bg-brand-bg dark:bg-zinc-950 font-mono text-sm h-full overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2 bg-brand-surface dark:bg-zinc-900 border-b border-brand-lightGrey dark:border-zinc-800 shrink-0">
            <div className="flex gap-2">
                <div className="w-3 h-3 rounded-full bg-red-500/80"></div>
                <div className="w-3 h-3 rounded-full bg-yellow-500/80"></div>
                <div className="w-3 h-3 rounded-full bg-green-500/80"></div>
            </div>
            <div className="flex items-center gap-2">
                <span className="text-xs text-brand-grey dark:text-zinc-500 font-medium uppercase tracking-wider">
                    {language}
                </span>
                <span className="text-xs text-brand-lightGrey dark:text-zinc-700">|</span>
                <span className="text-xs text-brand-grey dark:text-zinc-500">
                     {codeContent.split('\n').length} lines
                </span>
            </div>
        </div>

        {/* Code Content Container */}
        <div className="flex-1 overflow-auto relative p-4" ref={scrollContainerRef}>
             <div className="relative min-h-full">
                {/* Layer 1: Syntax Highlighting */}
                <pre className="margin-0 p-0 pointer-events-none">
                    <code 
                        ref={codeRef} 
                        className={`language-${language} !bg-transparent !p-0 block`}
                    >
                        {codeContent}
                    </code>
                </pre>

                {/* Layer 2: Interactive Overlay */}
                <div 
                    ref={overlayRef}
                    className="absolute inset-0 whitespace-pre text-transparent font-mono pointer-events-none selection:bg-brand-sky/20 selection:text-transparent"
                    aria-hidden="true"
                    style={{ 
                        // Ensure overlay matches code styling perfectly
                        // highlight.js default font settings usually inherited or specific
                        fontFamily: 'monospace', 
                    }}
                >
                    {renderOverlay()}
                </div>
             </div>
        </div>
    </div>
  );
};
