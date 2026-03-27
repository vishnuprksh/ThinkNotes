
import React, { useRef, useEffect, useState } from 'react';
import { useSessionContext } from '../contexts/SessionContext';
import { PDFDocumentData, PDFOutlineItem } from '../types';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

interface HTMLViewerProps {
    data: PDFDocumentData;
    currentPage: number;
    onPageChange: (page: number) => void;
    activeHighlight?: { page: number, text: string };
    savedHighlights?: Array<{ page: number, text: string }>;
    onToggleHighlight: (text: string, page: number) => void;
    outline?: PDFOutlineItem[];
}

export const HTMLViewer: React.FC<HTMLViewerProps> = ({
    data,
    currentPage,
    onPageChange,
    activeHighlight,
    savedHighlights = [],
    onToggleHighlight,
    outline
}) => {
    const { state, actions } = useSessionContext();
    const containerRef = useRef<HTMLDivElement>(null);
    const [selectionMenu, setSelectionMenu] = useState<{x: number, y: number, text: string} | null>(null);
    const [showOutline, setShowOutline] = useState(false);

    // Scroll to page
    useEffect(() => {
        if (containerRef.current) {
            const pageEl = document.getElementById(`html-page-${currentPage}`);
            if (pageEl) {
                if (activeHighlight?.text) {
                    setTimeout(() => {
                        // Find the highlight element within this page
                        const highlightEl = pageEl.querySelector(`[data-highlight-text="${encodeURIComponent(activeHighlight.text)}"]`);
                        if (highlightEl) {
                             highlightEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        } else {
                             pageEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }
                    }, 100);
                } else {
                    pageEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            }
        }
    }, [currentPage, activeHighlight]);

    // Handle Text Selection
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

        const range = selection.getRangeAt(0);
        const rect = range.getBoundingClientRect();
        
        // Find which page this selection belongs to
        let pageNumber = currentPage;
        let node: Node | null = selection.anchorNode;
        while(node && node !== containerRef.current) {
            if (node instanceof HTMLElement && node.dataset.page) {
                pageNumber = parseInt(node.dataset.page);
                break;
            }
            node = node.parentNode;
        }

        // Relative position for the menu
        setSelectionMenu({
            x: rect.left + (rect.width / 2),
            y: rect.top + window.scrollY, // Use global scroll Y for fixed/absolute positioning context
            text: text
        });
    };

    const handleHighlightClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (selectionMenu) {
            onToggleHighlight(selectionMenu.text, currentPage);
            setSelectionMenu(null);
            window.getSelection()?.removeAllRanges();
        }
    };

    // Helper to highlight text within markdown nodes
    const HighlightRenderer = ({ text, pageNum }: { text: string, pageNum: number }) => {
        // Prepare list of highlights to process
        // We separate saved vs active to handle styles differently
        const pageSavedHighlights = savedHighlights.filter(h => h.page === pageNum).map(h => h.text);
        
        // Check if active highlight is on this page
        const activeText = (activeHighlight?.page === pageNum) ? activeHighlight.text : null;
        
        // Combined unique list for splitting string
        const allHighlights = [...pageSavedHighlights];
        if (activeText) allHighlights.push(activeText);
        
        const uniqueHighlights = [...new Set(allHighlights)].sort((a, b) => b.length - a.length);
        if (uniqueHighlights.length === 0) return <>{text}</>;

        const patterns = uniqueHighlights.map(h => h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
        if (!patterns) return <>{text}</>;
        
        const regex = new RegExp(`(${patterns})`, 'gi');
        const split = text.split(regex);
        
        return (
            <>
                {split.map((part, i) => {
                    const isSaved = pageSavedHighlights.some(h => h.toLowerCase() === part.toLowerCase());
                    const isActive = activeText && activeText.toLowerCase() === part.toLowerCase();
                    
                    if (isActive && !isSaved) {
                        return (
                            <span 
                                key={i} 
                                data-highlight-text={encodeURIComponent(part)}
                                className="relative bg-brand-sky/40 border-b-2 border-brand-teal rounded-sm px-0.5 animate-pulse mx-0.5 shadow-[0_0_12px_rgba(59,130,246,0.5)]"
                            >
                                {part}
                                <button 
                                    onClick={(e) => { e.stopPropagation(); onToggleHighlight(part, pageNum); }}
                                    className="absolute -top-3 -right-3 z-10 w-4 h-4 flex items-center justify-center bg-brand-primary text-white rounded-full text-[10px] font-bold hover:scale-110 transition-transform shadow-sm border border-white/20"
                                    title="Save Highlight"
                                >
                                    +
                                </button>
                            </span>
                        );
                    }

                    if (isSaved) {
                        return (
                            <span 
                                key={i} 
                                data-highlight-text={isActive ? encodeURIComponent(part) : undefined}
                                className={`
                                    rounded-sm px-0.5 cursor-pointer transition-all border-b-2 border-brand-teal/80 mx-0.5
                                    ${isActive ? 'bg-brand-sky/60 ring-2 ring-brand-teal ring-inset animate-pulse' : 'bg-brand-sky/40 shadow-[0_0_8px_rgba(59,130,246,0.4)]'}
                                    hover:bg-brand-sky/60
                                `}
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

    // Render text with highlights
    const renderPageContent = (text: string, pageNum: number) => {
        // Custom markdown components to intercept text and highlight
        const components: any = {
            h1: ({node, children, ...props}: any) => (
                <h1 {...props} className="text-xl font-bold text-brand-teal dark:text-indigo-300 mt-6 mb-4 border-b border-brand-lightGrey dark:border-indigo-900/50 pb-2">
                    {React.Children.map(children, child => typeof child === 'string' ? <HighlightRenderer text={child} pageNum={pageNum}/> : child)}
                </h1>
            ),
            h2: ({node, children, ...props}: any) => (
                <h2 {...props} className="text-lg font-semibold text-brand-teal dark:text-indigo-200 mt-5 mb-3">
                    {React.Children.map(children, child => typeof child === 'string' ? <HighlightRenderer text={child} pageNum={pageNum}/> : child)}
                </h2>
            ),
            h3: ({node, children, ...props}: any) => (
                <h3 {...props} className="text-base font-medium text-brand-teal dark:text-indigo-100 mt-4 mb-2">
                     {React.Children.map(children, child => typeof child === 'string' ? <HighlightRenderer text={child} pageNum={pageNum}/> : child)}
                </h3>
            ),
            p: ({node, children, ...props}: any) => (
                <p {...props} className="leading-7 mb-4 text-sm text-brand-teal dark:text-slate-200 font-serif">
                     {React.Children.map(children, child => typeof child === 'string' ? <HighlightRenderer text={child} pageNum={pageNum}/> : child)}
                </p>
            ),
            li: ({node, children, ...props}: any) => (
                <li {...props} className="text-sm leading-7 text-brand-teal dark:text-slate-200 font-serif">
                     {React.Children.map(children, child => typeof child === 'string' ? <HighlightRenderer text={child} pageNum={pageNum}/> : child)}
                </li>
            ),
            blockquote: ({node, children, ...props}: any) => (
                <blockquote {...props} className="border-l-4 border-brand-teal/50 dark:border-indigo-500/50 pl-4 py-2 my-4 italic text-brand-grey dark:text-slate-400 bg-brand-surface dark:bg-slate-900/50 text-sm">
                     {React.Children.map(children, child => typeof child === 'string' ? <HighlightRenderer text={child} pageNum={pageNum}/> : child)}
                </blockquote>
            ),
            code: ({node, children, ...props}: any) => {
                 // @ts-ignore
                 const inline = props.inline || !String(children).includes('\n');
                 return inline 
                    ? <code {...props} className="bg-brand-surface dark:bg-slate-800 text-brand-teal dark:text-indigo-200 px-1.5 py-0.5 rounded font-mono text-xs border border-brand-lightGrey dark:border-slate-700">{children}</code>
                    : <code {...props} className="block bg-brand-surface dark:bg-slate-800 p-3 rounded-lg font-mono text-xs overflow-x-auto border border-brand-lightGrey dark:border-slate-700 text-brand-teal dark:text-slate-300 my-4">{children}</code>;
            }
        };

        return (
            <ReactMarkdown 
                remarkPlugins={[remarkGfm, remarkMath]} 
                rehypePlugins={[rehypeKatex]}
                components={components}
            >
                {text}
            </ReactMarkdown>
        );
    };

    return (
        <div className="flex-1 flex flex-col h-full bg-brand-pdfBg dark:bg-slate-950 relative">
             {/* Toolbar for HTML Viewer */}
             <div className="flex items-center justify-between px-4 py-2 bg-brand-surface dark:bg-slate-900 border-b border-brand-lightGrey dark:border-slate-800 shadow-sm z-10 shrink-0">
                <div className="flex items-center gap-2">
                    {outline && outline.length > 0 && (
                        <button 
                            onClick={() => setShowOutline(!showOutline)}
                            className={`flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${showOutline ? 'bg-brand-teal text-white' : 'bg-brand-bg text-brand-teal hover:bg-brand-lightGrey dark:bg-slate-800'}`}
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                <path d="M5 4a2 2 0 012-2h6a2 2 0 012 2v14l-5-2.5L5 18V4z" />
                            </svg>
                            Table of Contents
                        </button>
                    )}
                </div>
                
                <div className="flex items-center gap-2">
                    <button 
                        onClick={() => actions.setIsScreenshotMode(!state.isScreenshotMode)}
                        className={`p-2 sm:p-1.5 rounded-md transition-colors ${state.isScreenshotMode ? 'bg-brand-primary text-white shadow-sm' : 'hover:bg-brand-lightGrey dark:hover:bg-slate-800 text-brand-grey'}`}
                        title="Take Screenshot"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 sm:h-4 sm:w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                    </button>
                </div>
             </div>

            <div className="flex-1 flex overflow-hidden relative">
                 {/* Outline Sidebar */}
                 {showOutline && outline && (
                    <div className="absolute top-0 left-0 bottom-0 w-64 bg-brand-surface border-r border-brand-lightGrey shadow-xl z-20 flex flex-col animate-in slide-in-from-left duration-200">
                        <div className="p-3 border-b border-brand-lightGrey flex justify-between items-center bg-brand-bg/50">
                            <span className="text-xs font-bold uppercase tracking-wider text-brand-grey">Outline</span>
                            <button onClick={() => setShowOutline(false)} className="text-brand-grey hover:text-brand-teal">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                                </svg>
                            </button>
                        </div>
                        <div className="flex-1 overflow-y-auto p-2">
                             {outline.map((item, i) => (
                                <button 
                                    key={i} 
                                    onClick={() => {
                                        if (item.pageNumber) {
                                            onPageChange(item.pageNumber);
                                            if (window.innerWidth < 768) setShowOutline(false);
                                        }
                                    }}
                                    className="w-full text-left py-1.5 px-2 text-sm hover:bg-brand-lightGrey rounded transition-colors text-brand-teal"
                                >
                                    {item.title}
                                </button>
                             ))}
                        </div>
                    </div>
                 )}

                <div 
                    className="flex-1 overflow-y-auto bg-brand-pdfBg dark:bg-slate-950 p-4 sm:p-8 transition-colors duration-300"
                    onMouseUp={handleMouseUp}
                    ref={containerRef}
                >
                    <div className="max-w-3xl mx-auto space-y-8 pb-20">
                        <div className="text-center mb-8 border-b border-brand-lightGrey dark:border-slate-800 pb-4">
                            <h1 className="text-xl font-bold text-brand-teal dark:text-slate-100 mb-2">{data.fileName}</h1>
                            <a href={data.url} target="_blank" rel="noopener noreferrer" className="text-xs text-brand-coral hover:underline dark:text-indigo-400 truncate max-w-md mx-auto block">
                                {data.url}
                            </a>
                        </div>

                        {data.pages.map((page) => (
                            <div 
                                key={page.pageNumber} 
                                id={`html-page-${page.pageNumber}`}
                                data-page={page.pageNumber}
                                className="bg-brand-surface dark:bg-slate-900 shadow-md p-8 sm:p-12 min-h-[500px] border border-brand-lightGrey dark:border-slate-800 transition-colors"
                            >
                                <div className="flex justify-between items-center mb-6 text-xs text-brand-grey dark:text-slate-500 uppercase tracking-widest border-b border-brand-lightGrey dark:border-slate-800 pb-2">
                                    <span>Page {page.pageNumber}</span>
                                    <span>{data.pages.length} Pages</span>
                                </div>
                                {renderPageContent(page.text, page.pageNumber)}
                            </div>
                        ))}
                    </div>

                    {/* Manual Highlight Tooltip */}
                    {selectionMenu && (
                        <div 
                            className="fixed z-50 transform -translate-x-1/2 -translate-y-full animate-in zoom-in-95 fade-in duration-100"
                            style={{ left: selectionMenu.x, top: selectionMenu.y - 12 }}
                        >
                            <div className="flex flex-col items-center">
                                <button
                                    onClick={handleHighlightClick}
                                    className="bg-brand-teal text-white text-[11px] font-bold px-3 py-1.5 rounded-lg shadow-xl hover:bg-brand-primary transition-all flex items-center gap-1.5 border border-white/20 whitespace-nowrap active:scale-95"
                                >
                                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                                    </svg>
                                    HIGHLIGHT
                                </button>
                                <div className="w-2.5 h-2.5 bg-brand-teal rotate-45 -mt-1.5 shadow-sm border-r border-b border-white/10"></div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
