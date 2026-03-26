
import React, { useState, useRef, useEffect } from 'react';
import { MessageRole, MindMapNode } from '../types';
import { useSessionContext } from '../contexts/SessionContext';
import { MindMapViewer } from './MindMapViewer';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';
import rehypeRaw from 'rehype-raw';

interface ChatInterfaceProps {
    onNewChat: () => void;
    onReferenceClick?: (page: number, snippet?: string) => void;
    onSourceClick?: (title: string) => void;
}

const MarkdownComponents = {
    h1: ({ node, ...props }: any) => <h1 {...props} className="text-xl font-black text-brand-primary mt-6 mb-4 pb-2 border-b border-brand-primary/10 tracking-tight" />,
    h2: ({ node, ...props }: any) => <h2 {...props} className="text-lg font-bold text-brand-primary/90 mt-5 mb-2 tracking-tight" />,
    h3: ({ node, ...props }: any) => <h3 {...props} className="text-base font-bold text-brand-primary/80 mt-4 mb-2 tracking-tight" />,
    p: ({ node, ...props }: any) => <p {...props} className="leading-relaxed mb-4 text-brand-teal/90 text-[15px]" />,
    ul: ({ node, ...props }: any) => <ul {...props} className="list-disc pl-6 mb-4 space-y-2 text-brand-teal/90 text-[15px]" />,
    ol: ({ node, ...props }: any) => <ol {...props} className="list-decimal pl-6 mb-4 space-y-2 text-brand-teal/90 text-[15px]" />,
    blockquote: ({ node, ...props }: any) => <blockquote {...props} className="border-l-4 border-brand-primary/30 pl-4 py-2 my-4 bg-brand-primary/5 rounded-r-lg text-brand-teal/80 italic text-[15px]" />,
    code: ({ node, ...props }: any) => {
        // @ts-ignore
        const inline = props.inline || !String(props.children).includes('\n');
        return inline
            ? <code {...props} className="bg-brand-primary/10 text-brand-primary px-1.5 py-0.5 rounded text-sm font-mono border border-brand-primary/10" />
            : <div className="block my-4"><code {...props} className="block bg-brand-surface p-4 rounded-xl font-mono text-sm overflow-x-auto border border-brand-primary/10 shadow-inner" /></div>;
    },
    a: ({ node, ...props }: any) => {
        const { href, children } = props;
        if (href?.startsWith('#ref:page:')) {
            const parts = href.split(':');
            const pageNum = parseInt(parts[2]);
            // Handle snippet if present after the second colon
            // Format: #ref:page:NUM:snippet or #ref:page:NUM
            const snippetEncoded = parts.slice(3).join(':');
            const snippet = decodeURIComponent(snippetEncoded);

            return (
                <button
                    onClick={(e) => {
                        e.preventDefault();
                        if (window.handleReferenceClick) window.handleReferenceClick(pageNum, snippet);
                    }}
                    className="inline-flex items-center justify-center h-5 px-1.5 mx-0.5 text-xs font-semibold bg-brand-primary/20 text-brand-primary rounded border border-brand-primary/30 hover:bg-brand-primary hover:text-white transition-all shadow-[0_0_8px_rgba(129,140,248,0.3)] hover:shadow-[0_0_12px_rgba(129,140,248,0.6)] align-middle select-none transform translate-y-[-1px]"
                    title={snippet ? `Page ${pageNum}: ${snippet}` : `Go to page ${pageNum}`}
                >
                    {children}
                </button>
            );
        }
        if (href?.startsWith('#ref:source:')) {
            const titleEncoded = href.substring('#ref:source:'.length);
            const title = decodeURIComponent(titleEncoded);
            return (
                <button
                    onClick={(e) => {
                        e.preventDefault();
                        if (window.handleSourceClick) window.handleSourceClick(title);
                    }}
                    className="inline-flex items-center gap-1 mx-0.5 px-2 py-0.5 text-xs font-medium bg-brand-secondary/20 text-brand-secondary border border-brand-secondary/30 rounded hover:bg-brand-secondary hover:text-white transition-all shadow-[0_0_8px_rgba(192,132,252,0.3)] hover:shadow-[0_0_12px_rgba(192,132,252,0.6)] align-middle select-none cursor-pointer"
                >
                    {children}
                </button>
            );
        }
        return <a {...props} className="text-brand-sky hover:underline" target="_blank" rel="noopener noreferrer" />;
    },
    table: ({ node, ...props }: any) => <div className="overflow-x-auto my-4 rounded border border-brand-lightGrey"><table {...props} className="min-w-full divide-y divide-brand-lightGrey dark:divide-zinc-800" /></div>,
    th: ({ node, ...props }: any) => <th {...props} className="px-2 py-1.5 text-left text-xs font-bold text-brand-grey uppercase bg-brand-bg" />,
    td: ({ node, ...props }: any) => <td {...props} className="px-2 py-1.5 text-sm text-brand-teal border-t border-brand-lightGrey" />,
    svg: ({ node, ...props }: any) => (
        <div className="my-4 flex justify-center w-full overflow-hidden rounded-xl bg-white/5 p-4 border border-white/10 shadow-sm">
            <svg 
                {...props} 
                style={{ maxWidth: '100%', height: 'auto', display: 'block' }} 
            />
        </div>
    ),
};

// Extend Window interface for global helpers
declare global {
    interface Window {
        handleReferenceClick?: (page: number, snippet?: string) => void;
        handleSourceClick?: (title: string) => void;
    }
}

export const ChatInterface: React.FC<ChatInterfaceProps> = ({ onNewChat, onReferenceClick, onSourceClick }) => {
    const { state, actions } = useSessionContext();
    const {
        messages, isLoading,
        viewMode, mindMap, isMindMapLoading, allSessions, pdfData,
        progress, statusMessage
    } = state;

    const [input, setInput] = useState('');
    const [selection, setSelection] = useState<{ text: string, x: number, y: number } | null>(null);
    const scrollRef = useRef<HTMLDivElement>(null);
    const messagesRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (input.trim() && !isLoading) {
            actions.sendMessage(input);
            setInput('');
        }
    };

    // --- Helpers ---
    const handleReferenceClickLocal = (page: number, snippet?: string) => {
        if (onReferenceClick) {
            onReferenceClick(page, snippet);
        } else {
            actions.setCurrentPage(page);
        }
    };

    const handleSourceClickLocal = (title: string) => {
        if (onSourceClick) {
            onSourceClick(title);
        } else {
            const s = allSessions.find(sess => sess.title === title);
            if (s) { actions.setBrainstormFocusedId(s.id); }
        }
    };

    // Expose helpers to window for markdown component access
    useEffect(() => {
        window.handleReferenceClick = handleReferenceClickLocal;
        window.handleSourceClick = handleSourceClickLocal;
        return () => {
            window.handleReferenceClick = undefined;
            window.handleSourceClick = undefined;
        };
    }, [onReferenceClick, onSourceClick, actions, allSessions]);

    const handleMouseUp = () => {
        const sel = window.getSelection();
        if (sel && sel.toString().trim().length > 0) {
            const range = sel.getRangeAt(0);
            const rect = range.getBoundingClientRect();

            // Check if selection is within the messages container
            if (messagesRef.current && messagesRef.current.contains(sel.anchorNode)) {
                setSelection({
                    text: sel.toString().trim(),
                    x: rect.left + rect.width / 2,
                    y: rect.top
                });
            }
        } else {
            setSelection(null);
        }
    };

    const handleAddSelectionToNote = () => {
        if (selection) {
            actions.setNotes(prev => [{
                id: Date.now().toString(),
                text: selection.text,
                createdAt: Date.now()
            }, ...prev]);
            setSelection(null);
            window.getSelection()?.removeAllRanges();
        }
    };

    // --- Render Components ---

    const MessageContent = React.memo(({ text, role }: { text: string, role: MessageRole }) => {
        let transformedText = text
            .replace(/\[Page\s+(\d+)(?:\s*\|\s*\"([^"]*)\")?\]/g, (match, p1, p2) => {
                const snippet = p2 ? `:${encodeURIComponent(p2)}` : '';
                return `[p.${p1}](#ref:page:${p1}${snippet})`;
            })
            .replace(/\[Source:\s+([^\]]+)\]/g, (match, p1) => {
                return `[${p1}](#ref:source:${encodeURIComponent(p1)})`;
            });

        // Pedagogical styling for specific sections
        if (role === MessageRole.MODEL) {
            // Highlight "Think of it like..." as an analogy callout
            transformedText = transformedText.replace(/(Think of it like:[^\\n]*)/gi, (match) => {
                return `> 💡 **Analogy:** ${match.replace(/Think of it like:/gi, '').trim()}`;
            });
            // Highlight "In other words..."
            transformedText = transformedText.replace(/(In other words:[^\\n]*)/gi, (match) => {
                return `> 🗣️ **Simplified:** ${match.replace(/In other words:/gi, '').trim()}`;
            });
            // Highlight Examples
            transformedText = transformedText.replace(/(Example:[^\\n]*)/gi, (match) => {
                return `> 📝 **Example:** ${match.replace(/Example:/gi, '').trim()}`;
            });
        }

        return (
            <div className={`text-brand-teal text-sm leading-relaxed w-full ${role === MessageRole.MODEL ? 'prose prose-sm dark:prose-invert max-w-none' : ''}`}>
                <ReactMarkdown
                    remarkPlugins={[remarkGfm, remarkMath]}
                    rehypePlugins={[rehypeKatex, rehypeRaw]}
                    components={MarkdownComponents}
                >
                    {transformedText}
                </ReactMarkdown>
            </div>
        );
    });

    return (
        <div className="flex flex-col flex-1 min-h-0 bg-transparent relative">
            {/* Header */}
            <div className="px-4 py-3 flex items-center justify-between bg-brand-surface z-10 rounded-tl-xl object-contain relative overflow-hidden">
                <div className="flex flex-col">
                    <h3 className="text-xs font-bold text-brand-teal uppercase tracking-widest flex items-center gap-2 drop-shadow-md">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-brand-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                        </svg>
                        Teacher Mode
                    </h3>
                    {state.pdfData?.sourceType === 'note' && (
                        <span className="text-[10px] text-brand-primary font-bold mt-1 uppercase tracking-tighter">
                            Note Mode
                        </span>
                    )}
                    {mindMap.find(n => n.isInProgress) && (
                        <span className="text-[10px] text-brand-primary font-medium mt-0.5 flex items-center gap-1.5 overflow-hidden whitespace-nowrap overflow-ellipsis max-w-[200px]">
                            <span className="w-1.5 h-1.5 rounded-full bg-brand-primary animate-pulse"></span>
                            Current Topic: {mindMap.find(n => n.isInProgress)?.title}
                        </span>
                    )}
                </div>
                <button onClick={onNewChat} className="p-1.5 text-brand-grey hover:text-red-500 rounded-lg hover:bg-red-50 transition-all shadow-sm" title="Clear Chat">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4.5 w-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                </button>
            </div>

            {/* CHAT AREA */}
            <div
                ref={scrollRef}
                className="flex-1 overflow-y-auto px-4 py-6 scroll-smooth"
                onMouseUp={handleMouseUp}
            >
                <div ref={messagesRef} className="max-w-3xl mx-auto space-y-6 pb-4">
                    {/* Intelligent Onboarding / Status */}
                    {messages.length === 0 && (
                        <div className="flex flex-col items-center justify-center py-12 px-4 text-center animate-in fade-in duration-700">
                            <div className="relative w-20 h-20 mb-6">
                                <div className="absolute inset-0 bg-brand-primary/20 rounded-full blur-xl animate-pulse-glow"></div>
                                <div className="relative w-full h-full bg-brand-surface border border-brand-lightGrey rounded-2xl flex items-center justify-center text-brand-teal shadow-lg overflow-hidden">
                                    <div className="absolute inset-0 bg-gradient-to-br from-brand-primary/20 to-brand-secondary/20 opacity-50"></div>
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 relative z-10 text-brand-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.384-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                                    </svg>
                                </div>
                            </div>

                            <h3 className="text-2xl font-black bg-clip-text text-transparent bg-gradient-to-r from-brand-primary via-brand-teal dark:via-white to-brand-secondary mb-3 drop-shadow-sm">
                                How can I help you today?
                            </h3>

                            <div className="space-y-4 max-w-md mx-auto relative z-10 w-full">
                                {!pdfData ? (
                                    <div className="p-4 rounded-xl border border-brand-lightGrey bg-brand-surface/40 backdrop-blur-sm text-brand-grey text-sm font-medium shadow-lg hover:border-brand-primary/30 transition-colors">
                                        <p className="mb-2 text-brand-teal">I'm ready to research, but I need some <span className="text-brand-primary font-bold">sources</span> first.</p>
                                        <p className="opacity-70 text-xs">Upload a PDF, paste a link, or import a repo to get started.</p>
                                    </div>
                                ) : (mindMap.length === 0 && isMindMapLoading) ? (
                                    <div className="p-4 rounded-xl border border-brand-teal/30 bg-brand-teal/10 text-brand-teal text-xs font-medium w-full">
                                        <p className="mb-2 flex items-center justify-between">
                                            <span>✨ {statusMessage || "I'm currently distilling your sources into a Learning Plan..."}</span>
                                            {progress !== null && <span className="text-brand-primary font-bold">{progress}%</span>}
                                        </p>
                                        
                                        {progress !== null && (
                                            <div className="w-full bg-brand-lightGrey/30 rounded-full h-1.5 mb-3 overflow-hidden">
                                                <div 
                                                    className="bg-brand-primary h-full rounded-full transition-all duration-500 ease-out" 
                                                    style={{ width: `${progress}%` }}
                                                ></div>
                                            </div>
                                        )}
                                        
                                        <p className="opacity-80">Check the Plan tab on the right to see the structure emerge.</p>
                                    </div>
                                ) : mindMap.length === 0 ? (
                                    <div className="p-4 rounded-xl border border-brand-sky/30 bg-brand-sky/10 text-brand-sky dark:text-sky-400 text-sm font-medium flex flex-col items-center text-center">
                                        <p className="mb-3">✅ Sources loaded successfully.</p>
                                        <button
                                            onClick={() => actions.createLearningPlan && actions.createLearningPlan()}
                                            className="px-5 py-2.5 bg-brand-sky hover:bg-brand-sky/90 text-white rounded-lg shadow-sm transition-colors font-bold text-xs tracking-wide w-full max-w-[200px]"
                                        >
                                            GENERATE LEARNING PLAN
                                        </button>
                                    </div>
                                ) : (
                                    <p className="text-brand-grey text-sm font-medium">
                                        Plan is active. Ask me anything about your current topic or the whole collection.
                                    </p>
                                )}
                            </div>
                        </div>
                    )}

                    {messages.map((msg) => (
                        <div key={msg.id} className={`flex flex-col ${msg.role === MessageRole.USER ? 'items-end' : 'items-start'} animate-in slide-in-from-bottom-2 fade-in duration-300 group`}>
                            <div className={`text-xs mb-1.5 font-bold uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-opacity ${msg.role === MessageRole.USER ? 'text-brand-grey mr-1' : 'text-brand-primary ml-1'}`}>
                                {msg.role === MessageRole.USER ? 'You' : 'Assistant'}
                            </div>
                            {msg.role === MessageRole.MODEL ? (
                                <div className="w-full pl-0 pr-4 relative">
                                    <div className="bg-zinc-50 dark:bg-zinc-900/40 hover:bg-zinc-100 dark:hover:bg-zinc-900/60 transition-colors rounded-2xl p-6 border border-brand-lightGrey/50 shadow-sm">
                                        <MessageContent text={msg.text} role={msg.role} />
                                    </div>
                                </div>
                            ) : (
                                <div className="bg-brand-surface text-brand-teal px-6 py-4 rounded-3xl rounded-tr-md max-w-[85%] text-[15px] leading-relaxed border border-brand-lightGrey relative overflow-hidden group shadow-sm transition-all hover:shadow-md">
                                    <span className="relative z-10">{msg.text}</span>
                                </div>
                            )}
                        </div>
                    ))}
                    {isLoading && (
                        <div className="flex items-center gap-3 text-brand-grey text-xs pl-2 py-4">
                            <div className="flex gap-1.5 p-2 rounded-full bg-brand-surface/50 border border-brand-lightGrey shadow-inner">
                                <span className="w-1.5 h-1.5 bg-brand-primary rounded-full animate-bounce shadow-[0_0_8px_rgba(129,140,248,0.8)]"></span>
                                <span className="w-1.5 h-1.5 bg-brand-secondary rounded-full animate-bounce [animation-delay:-0.15s] shadow-[0_0_8px_rgba(192,132,252,0.8)]"></span>
                                <span className="w-1.5 h-1.5 bg-brand-accent rounded-full animate-bounce [animation-delay:-0.3s] shadow-[0_0_8px_rgba(45,212,191,0.8)]"></span>
                            </div>
                            <button
                                onClick={() => actions.cancelSendMessage()}
                                className="text-xs px-2.5 py-1.5 border border-red-500/30 text-red-500 rounded-md hover:bg-red-500/10 transition-colors uppercase font-bold tracking-wider"
                            >
                                Stop Generation
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {/* Selection Popup */}
            {selection && (
                <div
                    className="fixed z-[100] transform -translate-x-1/2 -translate-y-full mb-2 animate-in fade-in zoom-in duration-200"
                    style={{ left: selection.x, top: selection.y }}
                >
                    <button
                        onClick={handleAddSelectionToNote}
                        className="bg-brand-primary text-white text-xs font-bold px-3 py-2 rounded-lg shadow-xl hover:bg-brand-primary/90 flex items-center gap-2 border border-white/20 whitespace-nowrap"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
                        </svg>
                        Add to Note
                    </button>
                    <div className="w-2 h-2 bg-brand-primary rotate-45 mx-auto -mt-1 border-r border-b border-white/20"></div>
                </div>
            )}

            {/* INPUT AREA */}
            <div className="p-4 border-t border-brand-lightGrey bg-brand-surface/40 backdrop-blur-xl shrink-0 z-20">
                <div className="max-w-3xl mx-auto w-full relative group">
                    {/* Suggestion Chips */}
                    <div className="flex gap-2 mb-3 overflow-x-auto pb-1 no-scrollbar">
                        <button
                            onClick={() => actions.sendMessage("Explain this in simple terms suitable for a 15-year-old.", undefined, true)}
                            disabled={isLoading || !pdfData}
                            className="flex-shrink-0 px-3 py-1.5 rounded-full bg-brand-primary/10 border border-brand-primary/20 text-brand-primary text-xs font-semibold hover:bg-brand-primary/20 transition-all flex items-center gap-1.5 disabled:opacity-40"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                                <path d="M11 3a1 1 0 10-2 0v1a1 1 0 102 0V3zM15.657 5.757a1 1 0 00-1.414-1.414l-.707.707a1 1 0 001.414 1.414l.707-.707zM18 10a1 1 0 01-1 1h-1a1 1 0 110-2h1a1 1 0 011 1zM5.05 6.464a1 1 0 10-1.414-1.414l.707-.707a1 1 0 101.414 1.414l-.707.707zM5 10a1 1 0 01-1 1H3a1 1 0 110-2h1a1 1 0 011 1zM8 16v-1h4v1a2 2 0 11-4 0zM12 14H8a4 4 0 014-4h.01a4 4 0 014 4z" />
                            </svg>
                            Explain for 15yo
                        </button>
                    </div>

                    <div className="absolute -inset-0.5 bg-brand-lightGrey rounded-full blur opacity-50 group-hover:opacity-100 transition duration-500"></div>
                    <form onSubmit={handleSubmit} className="relative w-full">
                        <textarea
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault();
                                    handleSubmit(e);
                                }
                            }}
                            placeholder={!pdfData ? "Upload sources to unlock full potential..." : "Ask me anything about your sources..."}
                            rows={1}
                            className="w-full bg-brand-surface text-brand-teal placeholder-brand-grey/70 border border-brand-lightGrey rounded-full py-3.5 pl-6 pr-14 text-sm focus:outline-none focus:ring-1 focus:ring-brand-primary/50 focus:border-brand-primary/50 transition-all resize-none overflow-hidden"
                            disabled={isLoading || isMindMapLoading}
                        />
                        <button
                            type="submit"
                            disabled={!input.trim() || isLoading || isMindMapLoading}
                            className="absolute right-2 top-2 p-2 bg-brand-primary text-white rounded-full disabled:opacity-30 transition-all transform hover:scale-105 active:scale-95 shadow-sm"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-8.707l-3-3a1 1 0 00-1.414 1.414L10.586 9H7a1 1 0 100 2h3.586l-1.293 1.293a1 1 0 101.414 1.414l3-3a1 1 0 000-1.414z" clipRule="evenodd" />
                            </svg>
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
};
