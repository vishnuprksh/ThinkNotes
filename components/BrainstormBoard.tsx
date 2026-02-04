
import React, { useEffect, useRef, useState } from 'react';
import { Session } from '../types';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

interface BrainstormBoardProps {
  sessions: Session[];
  focusedSessionId?: string | null;
  onCardClick: (sessionId: string) => void;
  onBackToBoard: () => void;
  savedHighlights: Array<{ page: number, text: string }>;
  onToggleHighlight: (text: string, page: number) => void;
  activeHighlight?: { page: number; text: string };
}

export const BrainstormBoard: React.FC<BrainstormBoardProps> = ({
  sessions,
  focusedSessionId,
  onCardClick,
  onBackToBoard,
  savedHighlights = [],
  onToggleHighlight,
  activeHighlight
}) => {
  const [selectionMenu, setSelectionMenu] = useState<{x: number, y: number, text: string} | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // When focused ID changes, scroll to top
  useEffect(() => {
    if (focusedSessionId) {
       window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [focusedSessionId]);

  // When activeHighlight changes, scroll to it with retries to handle markdown rendering delay
  useEffect(() => {
    if (activeHighlight && focusedSessionId) {
        const attemptScroll = (retries = 3) => {
            const el = document.getElementById('active-brainstorm-highlight');
            if (el) {
                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            } else if (retries > 0) {
                setTimeout(() => attemptScroll(retries - 1), 200);
            }
        };
        attemptScroll();
    }
  }, [activeHighlight, focusedSessionId]);

  // --- Highlight Handling Logic ---
  
  const handleMouseUp = () => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !containerRef.current?.contains(selection.anchorNode)) {
        setSelectionMenu(null);
        return;
    }

    const text = selection.toString().trim();
    if (!text) {
        setSelectionMenu(null);
        return;
    }

    // Determine Page Number (Session Index + 1)
    if (!focusedSessionId) return;
    
    // Calculate position for the menu
    const range = selection.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    
    setSelectionMenu({
        x: rect.left + (rect.width / 2),
        y: rect.top + window.scrollY,
        text: text
    });
  };

  const handleHighlightClick = (e: React.MouseEvent) => {
      e.stopPropagation();
      if (selectionMenu && focusedSessionId) {
          const sessionIndex = sessions.findIndex(s => s.id === focusedSessionId);
          if (sessionIndex !== -1) {
             // Page number is 1-based index of session
             onToggleHighlight(selectionMenu.text, sessionIndex + 1);
          }
          setSelectionMenu(null);
          window.getSelection()?.removeAllRanges();
      }
  };

  // Helper to highlight text within markdown nodes
  const HighlightRenderer = ({ text, pageNum }: { text: string, pageNum: number }) => {
      const saved = savedHighlights.filter(h => h.page === pageNum).map(h => h.text);
      const isActivePage = activeHighlight?.page === pageNum;
      const activeText = isActivePage ? activeHighlight?.text : null;
      
      let allPatterns = [...saved];
      if (activeText) allPatterns.push(activeText);
      
      const uniquePatterns = [...new Set(allPatterns)].filter(Boolean).sort((a, b) => b.length - a.length);
      
      if (uniquePatterns.length === 0) return <>{text}</>;
      
      const patterns = uniquePatterns.map(h => h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
      const regex = new RegExp(`(${patterns})`, 'gi');
      const split = text.split(regex);
      
      return (
          <>
              {split.map((part, i) => {
                  // Determine if this part matches any saved highlight
                  const isSaved = saved.some(s => s.toLowerCase() === part.toLowerCase());
                  // Determine if this part matches the active highlight (specifically requested by chat)
                  const isActive = activeText && activeText.toLowerCase() === part.toLowerCase();
                  
                  // If it is active and NOT saved, show the temporary highlight with + button
                  if (isActive && !isSaved) {
                      return (
                          <span 
                            key={i} 
                            id="active-brainstorm-highlight" 
                            className="relative bg-brand-sky/40 dark:bg-indigo-500/40 rounded px-0.5 mx-0.5 inline-block cursor-pointer border-b-2 border-brand-teal/50 dark:border-indigo-400/50"
                            onClick={(e) => { e.stopPropagation(); onToggleHighlight(part, pageNum); }}
                          >
                              {part}
                              <button 
                                onClick={(e) => { e.stopPropagation(); onToggleHighlight(part, pageNum); }}
                                className="absolute -top-3 -right-3 z-10 w-5 h-5 flex items-center justify-center bg-brand-teal text-white rounded-full text-xs font-bold hover:scale-110 transition-transform shadow-sm animate-bounce"
                                title="Add to highlights"
                              >
                                +
                              </button>
                          </span>
                      );
                  }

                  // If it is saved (even if active), show as saved
                  if (isSaved) {
                      return (
                          <span 
                              key={i} 
                              id={isActive ? "active-brainstorm-highlight" : undefined}
                              className={`bg-brand-peach/50 dark:bg-emerald-500/30 rounded px-0.5 cursor-pointer hover:bg-brand-coral/30 transition-colors ${isActive ? 'ring-2 ring-brand-teal dark:ring-indigo-400' : ''}`}
                              onClick={(e) => {
                                  e.stopPropagation();
                                  onToggleHighlight(part, pageNum);
                              }}
                          >
                              {part}
                          </span>
                      );
                  }
                  
                  return <span key={i}>{part}</span>;
              })}
          </>
      );
  };

  // Markdown Component Configuration
  const getMarkdownComponents = (pageNum: number) => ({
      h1: ({node, children, ...props}: any) => (
          <h1 {...props} className="text-3xl font-bold text-brand-teal dark:text-indigo-300 mt-8 mb-4 border-b border-brand-lightGrey dark:border-indigo-900/50 pb-2">
              {React.Children.map(children, child => typeof child === 'string' ? <HighlightRenderer text={child} pageNum={pageNum}/> : child)}
          </h1>
      ),
      h2: ({node, children, ...props}: any) => (
          <h2 {...props} className="text-2xl font-semibold text-brand-teal dark:text-indigo-200 mt-6 mb-3">
              {React.Children.map(children, child => typeof child === 'string' ? <HighlightRenderer text={child} pageNum={pageNum}/> : child)}
          </h2>
      ),
      h3: ({node, children, ...props}: any) => (
          <h3 {...props} className="text-xl font-medium text-brand-teal dark:text-indigo-100 mt-4 mb-2">
              {React.Children.map(children, child => typeof child === 'string' ? <HighlightRenderer text={child} pageNum={pageNum}/> : child)}
          </h3>
      ),
      p: ({node, children, ...props}: any) => (
          <p {...props} className="leading-relaxed mb-4 text-brand-teal dark:text-zinc-300">
               {React.Children.map(children, child => typeof child === 'string' ? <HighlightRenderer text={child} pageNum={pageNum}/> : child)}
          </p>
      ),
      li: ({node, children, ...props}: any) => (
          <li {...props} className="leading-relaxed mb-1 text-brand-teal dark:text-zinc-300">
               {React.Children.map(children, child => typeof child === 'string' ? <HighlightRenderer text={child} pageNum={pageNum}/> : child)}
          </li>
      ),
      blockquote: ({node, children, ...props}: any) => (
          <blockquote {...props} className="border-l-4 border-brand-teal/50 dark:border-indigo-500/50 pl-4 py-2 my-4 italic text-brand-grey dark:text-slate-400 bg-brand-surface dark:bg-slate-900/50">
               {React.Children.map(children, child => typeof child === 'string' ? <HighlightRenderer text={child} pageNum={pageNum}/> : child)}
          </blockquote>
      ),
      code: ({node, children, ...props}: any) => {
           // @ts-ignore
           const inline = props.inline || !String(children).includes('\n');
           return inline 
              ? <code {...props} className="bg-brand-surface dark:bg-slate-800 text-brand-teal dark:text-indigo-200 px-1.5 py-0.5 rounded font-mono text-sm border border-brand-lightGrey dark:border-slate-700">{children}</code>
              : <code {...props} className="block bg-brand-surface dark:bg-slate-800 p-3 rounded-lg font-mono text-sm overflow-x-auto border border-brand-lightGrey dark:border-slate-700 text-brand-teal dark:text-slate-300 my-4">{children}</code>;
      }
  });

  const focusedSessionIndex = sessions.findIndex(s => s.id === focusedSessionId);
  const focusedSession = sessions[focusedSessionIndex];

  return (
    <div className="flex-1 flex flex-col h-full bg-brand-bg dark:bg-zinc-950 relative overflow-hidden">
        {focusedSessionId && focusedSession ? (
            <div className="flex-1 overflow-y-auto p-4 sm:p-8 relative" ref={containerRef} onMouseUp={handleMouseUp}>
                 <div className="max-w-3xl mx-auto pb-20">
                     <button 
                        onClick={onBackToBoard}
                        className="mb-6 flex items-center gap-2 text-sm text-brand-grey hover:text-brand-teal dark:text-zinc-500 dark:hover:text-indigo-400 transition-colors"
                     >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z" clipRule="evenodd" />
                        </svg>
                        Back to Board
                     </button>

                     <div className="bg-brand-surface dark:bg-slate-900 shadow-xl rounded-xl p-8 sm:p-12 border border-brand-lightGrey dark:border-slate-800 animate-in slide-in-from-right duration-300">
                          <div className="flex justify-between items-start border-b border-brand-lightGrey dark:border-slate-800 pb-6 mb-6">
                              <div>
                                  <h1 className="text-3xl font-bold text-brand-teal dark:text-slate-100 mb-2">{focusedSession.title}</h1>
                                  <p className="text-sm text-brand-grey dark:text-slate-500">Source ID: {focusedSessionIndex + 1}</p>
                              </div>
                              <span className="bg-brand-bg dark:bg-slate-800 text-brand-teal dark:text-slate-300 px-3 py-1 rounded-full text-xs font-medium border border-brand-lightGrey dark:border-slate-700">
                                  {new Date(focusedSession.updatedAt).toLocaleDateString()}
                              </span>
                          </div>
                          
                          <div className="prose prose-lg dark:prose-invert max-w-none">
                              <ReactMarkdown 
                                remarkPlugins={[remarkGfm, remarkMath]} 
                                rehypePlugins={[rehypeKatex]}
                                components={getMarkdownComponents(focusedSessionIndex + 1)}
                              >
                                  {focusedSession.summary || '> No summary available.'}
                              </ReactMarkdown>
                          </div>

                          {/* Notes Section */}
                          {focusedSession.notes && focusedSession.notes.length > 0 && (
                            <div className="mt-12 pt-8 border-t-2 border-dashed border-brand-lightGrey dark:border-zinc-800">
                                <h3 className="text-sm font-bold text-brand-grey dark:text-zinc-500 uppercase tracking-widest mb-6">Notes</h3>
                                {focusedSession.notes.map(note => (
                                    <div key={note.id} className="mb-6 last:mb-0">
                                        <ReactMarkdown 
                                            remarkPlugins={[remarkGfm, remarkMath]} 
                                            rehypePlugins={[rehypeKatex]}
                                            components={getMarkdownComponents(focusedSessionIndex + 1)}
                                        >
                                            {note.text}
                                        </ReactMarkdown>
                                    </div>
                                ))}
                            </div>
                          )}
                     </div>
                 </div>
                 
                 {selectionMenu && (
                    <div 
                        className="fixed z-50 transform -translate-x-1/2 -translate-y-full"
                        style={{ left: selectionMenu.x, top: selectionMenu.y - 10 }}
                    >
                        <button
                            onClick={handleHighlightClick}
                            className="bg-brand-teal text-white text-xs font-medium px-3 py-1.5 rounded shadow-lg hover:bg-brand-sky dark:bg-indigo-600 dark:hover:bg-indigo-500 flex items-center gap-1 animate-in fade-in zoom-in duration-200"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                            </svg>
                            Highlight Selection
                        </button>
                        <div className="w-2 h-2 bg-brand-teal dark:bg-indigo-600 rotate-45 transform origin-center mx-auto -mt-1 shadow-sm"></div>
                    </div>
                )}
            </div>
        ) : (
            <div className="flex-1 overflow-y-auto p-8">
                <div className="max-w-6xl mx-auto">
                    <div className="mb-8 text-center">
                        <h2 className="text-2xl font-bold text-brand-teal dark:text-slate-100 mb-2">Knowledge Board</h2>
                        <p className="text-brand-grey dark:text-slate-400">Select a card to view details or ask the AI to connect ideas.</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {sessions.map((session, idx) => (
                            <div 
                                key={session.id}
                                onClick={() => onCardClick(session.id)}
                                className="group bg-brand-surface dark:bg-slate-900 border border-brand-lightGrey dark:border-slate-800 rounded-xl p-6 hover:shadow-xl hover:border-brand-teal dark:hover:border-indigo-500 transition-all cursor-pointer flex flex-col h-64 relative overflow-hidden"
                            >
                                <div className="absolute top-0 right-0 p-4 opacity-50 text-6xl font-black text-brand-lightGrey/20 dark:text-slate-800 pointer-events-none select-none">
                                    {idx + 1}
                                </div>
                                
                                <h3 className="text-lg font-bold text-brand-teal dark:text-slate-100 mb-3 line-clamp-2 pr-8 group-hover:text-brand-sky dark:group-hover:text-indigo-400 transition-colors">
                                    {session.title}
                                </h3>
                                
                                <div className="flex-1 overflow-hidden relative">
                                    <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-brand-surface dark:from-slate-900 to-transparent pointer-events-none" />
                                    <p className="text-sm text-brand-grey dark:text-slate-400 line-clamp-6 leading-relaxed">
                                        {session.summary ? session.summary.replace(/[#*`]/g, '') : (session.notes?.[0]?.text || "No content")}
                                    </p>
                                </div>

                                <div className="mt-4 pt-4 border-t border-brand-lightGrey dark:border-slate-800 flex justify-between items-center">
                                    <span className="text-xs font-mono text-brand-teal dark:text-slate-500 bg-brand-bg dark:bg-slate-800 px-2 py-1 rounded">
                                        ID: {idx + 1}
                                    </span>
                                    <span className="text-xs text-brand-grey dark:text-slate-500">
                                        {new Date(session.updatedAt).toLocaleDateString()}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        )}
    </div>
  );
};
