import React, { useState, useRef, useEffect } from 'react';
import { MessageRole, MindMapNode } from '../types';
import { useSessionContext } from '../contexts/SessionContext';
import { MindMapViewer } from './MindMapViewer';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';

interface ChatInterfaceProps {
    onNewChat: () => void;
    onReferenceClick?: (page: number, snippet?: string) => void;
    onSourceClick?: (title: string) => void;
}

const MarkdownComponents = {
    h1: ({ node, ...props }: any) => <h1 {...props} className="text-lg font-bold text-brand-teal dark:text-white mt-4 mb-2 pb-1 border-b border-brand-lightGrey dark:border-zinc-800" />,
    h2: ({ node, ...props }: any) => <h2 {...props} className="text-base font-semibold text-brand-teal dark:text-zinc-200 mt-3 mb-1" />,
    h3: ({ node, ...props }: any) => <h3 {...props} className="text-sm font-semibold text-brand-teal dark:text-zinc-200 mt-2 mb-1" />,
    p: ({ node, ...props }: any) => <p {...props} className="leading-relaxed mb-3 text-brand-teal dark:text-zinc-300 text-sm" />,
    ul: ({ node, ...props }: any) => <ul {...props} className="list-disc pl-5 mb-3 space-y-1 text-brand-teal dark:text-zinc-300 text-sm" />,
    ol: ({ node, ...props }: any) => <ol {...props} className="list-decimal pl-5 mb-3 space-y-1 text-brand-teal dark:text-zinc-300 text-sm" />,
    blockquote: ({ node, ...props }: any) => <blockquote {...props} className="border-l-4 border-brand-grey dark:border-zinc-600 pl-3 py-1 my-3 text-brand-grey dark:text-zinc-400 italic text-sm" />,
    code: ({ node, ...props }: any) => {
        // @ts-ignore
        const inline = props.inline || !String(props.children).includes('\n');
        return inline
            ? <code {...props} className="bg-brand-lightGrey/50 dark:bg-zinc-800 text-brand-teal dark:text-zinc-200 px-1.5 py-0.5 rounded text-xs font-mono" />
            : <div className="block my-3"><code {...props} className="block bg-brand-lightGrey/30 dark:bg-zinc-900 p-2 rounded-md font-mono text-xs overflow-x-auto border border-brand-lightGrey dark:border-zinc-800" /></div>;
    },
    a: ({ node, ...props }: any) => <a {...props} className="text-brand-sky hover:underline" target="_blank" rel="noopener noreferrer" />,
    table: ({ node, ...props }: any) => <div className="overflow-x-auto my-4 rounded border border-brand-lightGrey dark:border-zinc-800"><table {...props} className="min-w-full divide-y divide-brand-lightGrey dark:divide-zinc-800" /></div>,
    th: ({ node, ...props }: any) => <th {...props} className="px-2 py-1.5 text-left text-xs font-bold text-brand-grey dark:text-zinc-500 uppercase bg-brand-bg dark:bg-zinc-900" />,
    td: ({ node, ...props }: any) => <td {...props} className="px-2 py-1.5 text-sm text-brand-teal dark:text-zinc-300 border-t border-brand-lightGrey dark:border-zinc-800" />,
};

export const ChatInterface: React.FC<ChatInterfaceProps> = ({ onNewChat, onReferenceClick, onSourceClick }) => {
    const { state, actions } = useSessionContext();
    const {
        messages, isLoading, savedHighlights, notes, summary, isSummaryLoading,
        viewMode, mindMap, isMindMapLoading, loadingStage, allSessions, pdfData
    } = state;

    const [input, setInput] = useState('');
    const [noteInput, setNoteInput] = useState('');
    const [activeTab, setActiveTab] = useState<'chat' | 'files' | 'plan' | 'highlights' | 'notes' | 'summary'>('plan');
    const [teachingGoal, setTeachingGoal] = useState('');
    const scrollRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (activeTab === 'chat' && scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages, activeTab]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (input.trim() && !isLoading) {
            actions.sendMessage(input);
            setInput('');
        }
    };

    const handleStartTeaching = () => {
        if (!teachingGoal.trim()) return;
        actions.startAssistant(teachingGoal);
    };

    const handleAddNote = (e: React.FormEvent) => {
        e.preventDefault();
        if (noteInput.trim()) {
            actions.setNotes(prev => [{ id: Date.now().toString(), text: noteInput.trim(), createdAt: Date.now() }, ...prev]);
            setNoteInput('');
        }
    };

    // --- Helpers ---
    const handleReferenceClick = (page: number, snippet?: string) => {
        if (onReferenceClick) {
            onReferenceClick(page, snippet);
        } else {
            actions.setCurrentPage(page);
        }
    };

    const handleSourceClick = (title: string) => {
        if (onSourceClick) {
            onSourceClick(title);
        } else {
            const s = allSessions.find(sess => sess.title === title);
            if (s) { actions.setBrainstormFocusedId(s.id); }
        }
    };

    const findCurrentNode = (nodes: MindMapNode[]): MindMapNode | null => {
        for (const node of nodes) {
            if (node.status === 'in-progress') return node;
            if (node.children) {
                const found = findCurrentNode(node.children);
                if (found) return found;
            }
        }
        return null;
    };

    const findNextNode = (nodes: MindMapNode[]): MindMapNode | null => {
        const flatList: MindMapNode[] = [];
        const traverse = (n: MindMapNode[]) => {
            for (const node of n) {
                flatList.push(node);
                if (node.children) traverse(node.children);
            }
        };
        traverse(nodes);
        const currentIndex = flatList.findIndex(n => n.status === 'in-progress');
        if (currentIndex === -1) return flatList.length > 0 ? flatList[0] : null;
        if (currentIndex + 1 < flatList.length) return flatList[currentIndex + 1];
        return null;
    };

    const handleExpand = () => {
        if (!mindMap) return;
        const currentNode = findCurrentNode(mindMap);
        if (currentNode) {
            actions.handleExpandMindMapNode(currentNode);
            actions.sendMessage(`Expand on the section "${currentNode.title}" with more detailed sub-topics.`);
        } else {
            actions.sendMessage("Expand on the current topic.");
        }
    };

    const handleProceed = () => {
        if (!mindMap) return;
        const nextNode = findNextNode(mindMap);
        if (nextNode) {
            actions.handleMindMapNodeClick(nextNode);
        } else {
            actions.sendMessage("What should we cover next?");
        }
    };

    const showFilesTab = (pdfData?.sourceType === 'repo' && pdfData.files && pdfData.files.length > 0) || (pdfData?.documents && pdfData.documents.length > 1);

    // --- Render Components ---

    const MessageContent = React.memo(({ text }: { text: string }) => {
        const processedText = text
            // Pull citations up to the previous line if they're on a new line
            .replace(/(\S)\s*\n\s*(\[Page\s+\d+)/g, '$1 $2')
            // Pull punctuation following a citation up to the same line
            .replace(/(\[Page\s+\d+(?:\s*\|\s*"[^"]*")?\])\s*\n\s*([.,!?;:])/g, '$1$2')
            .replace(/\[Page\s+(\d+)(?:\s*\|\s*"([^"]*)")?\]/g, (match, p1, p2) => {
                const s = p2 ? `?s=${encodeURIComponent(p2)}` : '';
                return `[p.${p1}](cite:p:${p1}${s})`;
            })
            .replace(/\[Source:\s+([^\]]+)\]/g, (match, p1) => {
                return `[${p1}](cite:s:${encodeURIComponent(p1)})`;
            });

        return (
            <div className="text-brand-teal dark:text-zinc-200 text-sm leading-relaxed w-full">
                <ReactMarkdown
                    remarkPlugins={[remarkGfm, remarkMath]}
                    rehypePlugins={[rehypeKatex]}
                    components={{
                        ...MarkdownComponents,
                        a: ({ node, ...props }: any) => {
                            const href = props.href || '';
                            if (href.startsWith('cite:p:')) {
                                const parts = href.split(':');
                                const pageInfo = parts[2].split('?s=');
                                const pageNum = parseInt(pageInfo[0]);
                                const snippet = pageInfo[1] ? decodeURIComponent(pageInfo[1]) : undefined;
                                return (
                                    <button
                                        onClick={() => handleReferenceClick(pageNum, snippet)}
                                        className="inline-flex items-center justify-center h-5 px-1.5 ml-1 mr-0.5 text-[10px] font-semibold bg-brand-lightGrey dark:bg-zinc-800 text-brand-grey dark:text-zinc-400 rounded hover:bg-brand-sky hover:text-white dark:hover:bg-blue-600 transition-colors align-middle select-none transform translate-y-[-1px]"
                                        title={snippet || `Go to page ${pageNum}`}
                                    >
                                        p.{pageNum}
                                    </button>
                                );
                            }
                            if (href.startsWith('cite:s:')) {
                                const title = decodeURIComponent(href.split(':')[2]);
                                return (
                                    <button
                                        onClick={() => handleSourceClick(title)}
                                        className="inline-flex items-center gap-1 ml-1 mr-0.5 px-1.5 py-0.5 text-[10px] font-medium bg-brand-lightGrey dark:bg-zinc-800 text-brand-grey dark:text-zinc-400 rounded hover:bg-brand-teal hover:text-white dark:hover:bg-zinc-700 transition-colors align-middle select-none cursor-pointer"
                                    >
                                        {title.length > 20 ? title.substring(0, 20) + '...' : title}
                                    </button>
                                );
                            }
                            return <a {...props} />;
                        }
                    }}
                >
                    {processedText}
                </ReactMarkdown>
            </div>
        );
    });

    return (
        <div className="flex flex-col h-full bg-brand-surface dark:bg-zinc-950 border-r border-brand-lightGrey dark:border-zinc-800">
            {/* Tabs */}
            <div className="px-4 py-2 border-b border-brand-lightGrey dark:border-zinc-800 bg-brand-surface dark:bg-zinc-950 z-10">
                <div className="max-w-3xl mx-auto w-full flex items-center justify-between">
                    <div className="flex gap-4 text-xs font-medium overflow-x-auto no-scrollbar">
                        {[...(viewMode === 'single' ? ['plan'] : []), 'chat', (showFilesTab ? 'files' : ''), 'highlights', 'notes', 'summary'].filter(Boolean).map((tab) => (
                            <button
                                key={tab}
                                onClick={() => setActiveTab(tab as any)}
                                className={`pb-2 border-b-2 transition-colors whitespace-nowrap capitalize flex items-center gap-2 ${activeTab === tab ? 'border-brand-teal text-brand-teal dark:border-white dark:text-white' : 'border-transparent text-brand-grey hover:text-brand-teal dark:text-zinc-500 dark:hover:text-zinc-300'}`}
                            >
                                {tab}
                                {tab === 'plan' && mindMap.length > 0 && <span className="w-1.5 h-1.5 rounded-full bg-brand-teal dark:bg-white"></span>}
                                {tab === 'highlights' && savedHighlights.length > 0 && <span className="bg-brand-lightGrey dark:bg-zinc-800 text-brand-teal dark:text-zinc-300 text-[10px] px-1.5 rounded-full">{savedHighlights.length}</span>}
                                {tab === 'notes' && notes.length > 0 && <span className="bg-brand-lightGrey dark:bg-zinc-800 text-brand-teal dark:text-zinc-300 text-[10px] px-1.5 rounded-full">{notes.length}</span>}
                            </button>
                        ))}
                    </div>
                    {activeTab === 'chat' && (
                        <button onClick={onNewChat} className="p-1.5 text-brand-grey hover:text-brand-teal rounded-md transition-all shrink-0 ml-2" title="New Chat">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                        </button>
                    )}
                </div>
            </div>

            {/* CHAT TAB */}
            {activeTab === 'chat' && (
                <>
                    <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 scroll-smooth bg-brand-surface dark:bg-zinc-950">
                        <div className="max-w-3xl mx-auto space-y-6 h-full pb-4">
                            {messages.length === 0 && (
                                <div className="flex flex-col items-center justify-center h-full px-4 text-center animate-in fade-in duration-500">
                                    <div className="w-16 h-16 bg-brand-teal/5 dark:bg-white/5 rounded-2xl flex items-center justify-center mb-6 text-brand-teal dark:text-zinc-200">
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.384-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                                        </svg>
                                    </div>

                                    <h3 className="text-xl font-semibold text-brand-teal dark:text-zinc-100 mb-2">
                                        {viewMode === 'brainstorm' ? 'Brainstorming Session' : 'Define Your Goal'}
                                    </h3>
                                    <p className="text-brand-grey dark:text-zinc-500 max-w-md mb-8 text-sm">
                                        {viewMode === 'brainstorm'
                                            ? "I can synthesize information across your selected documents. What would you like to discover?"
                                            : "What specifically do you want to learn from this source material?"}
                                    </p>

                                    {viewMode === 'single' && (
                                        <div className="w-full max-w-md space-y-3 relative">
                                            <textarea
                                                value={teachingGoal}
                                                onChange={(e) => setTeachingGoal(e.target.value.slice(0, 150))}
                                                placeholder="e.g. Understand the core architecture... or List 3 project ideas..."
                                                className="w-full px-4 py-3 rounded-xl bg-brand-surface dark:bg-zinc-950 border border-brand-lightGrey dark:border-zinc-800 text-sm focus:ring-2 focus:ring-brand-teal dark:focus:ring-indigo-500 outline-none transition-all dark:text-zinc-200 resize-none h-24 shadow-sm placeholder:text-brand-grey/50"
                                            />
                                            <div className="absolute bottom-16 right-3 text-[10px] text-brand-grey dark:text-zinc-600 font-mono pointer-events-none">
                                                {teachingGoal.length}/150
                                            </div>

                                            <button
                                                onClick={handleStartTeaching}
                                                disabled={isLoading || isMindMapLoading || !teachingGoal.trim()}
                                                className="w-full py-3 bg-brand-teal text-white text-sm rounded-xl hover:bg-brand-sky dark:bg-indigo-600 dark:hover:bg-indigo-500 transition-all font-bold flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-md"
                                            >
                                                {(isLoading || isMindMapLoading) && <div className="w-4 h-4 border-2 border-white/50 border-t-white rounded-full animate-spin"></div>}
                                                {isMindMapLoading ? (loadingStage || 'Processing...') : 'Start Session'}
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}
                            {messages.map((msg) => (
                                <div key={msg.id} className={`flex flex-col ${msg.role === MessageRole.USER ? 'items-end' : 'items-start'} animate-in slide-in-from-bottom-2 fade-in duration-300`}>
                                    <div className={`text-[10px] mb-1 font-medium uppercase tracking-wider ${msg.role === MessageRole.USER ? 'text-brand-grey dark:text-zinc-500 mr-1' : 'text-brand-teal dark:text-zinc-400 ml-1'}`}>
                                        {msg.role === MessageRole.USER ? 'You' : 'ThinkNotes'}
                                    </div>
                                    {msg.role === MessageRole.MODEL ? (
                                        <div className="w-full pl-0 pr-2"><MessageContent text={msg.text} /></div>
                                    ) : (
                                        <div className="bg-brand-lightGrey/50 dark:bg-zinc-800 text-brand-teal dark:text-zinc-100 px-4 py-3 rounded-2xl rounded-tr-sm max-w-[90%] text-sm leading-relaxed shadow-sm">{msg.text}</div>
                                    )}
                                </div>
                            ))}
                            {isLoading && <div className="flex items-center gap-1.5 text-brand-grey text-xs pl-2 py-2 animate-pulse">{loadingStage || "Thinking..."}</div>}
                        </div>
                    </div>

                    <div className="p-4 border-t border-brand-lightGrey dark:border-zinc-800 bg-brand-surface dark:bg-zinc-950 z-20">
                        <div className="max-w-3xl mx-auto w-full">
                            {(!isLoading && viewMode === 'single' && messages.length > 0) && (
                                <div className="grid grid-cols-2 gap-3 mb-4 animate-in slide-in-from-bottom-2 fade-in duration-300">
                                    <button onClick={handleExpand} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-brand-lightGrey dark:border-zinc-700 bg-brand-bg dark:bg-zinc-900 text-brand-teal dark:text-zinc-300 text-xs font-semibold hover:bg-brand-lightGrey/50 transition-colors shadow-sm">
                                        Expand Section
                                    </button>
                                    <button onClick={handleProceed} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-brand-teal hover:bg-brand-teal/90 text-white dark:bg-zinc-200 dark:text-zinc-900 dark:hover:bg-white text-xs font-semibold transition-all shadow-md">
                                        Proceed
                                    </button>
                                </div>
                            )}
                            <form onSubmit={handleSubmit} className="relative w-full">
                                <input type="text" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Type a message..." className="w-full bg-brand-bg dark:bg-zinc-900 text-brand-teal dark:text-zinc-200 placeholder-brand-grey border border-brand-lightGrey dark:border-zinc-700 rounded-lg py-3 pl-4 pr-12 text-sm focus:outline-none focus:ring-1 focus:ring-brand-grey transition-all shadow-sm" disabled={isLoading || isMindMapLoading} />
                                <button type="submit" disabled={!input.trim() || isLoading || isMindMapLoading} className="absolute right-2 top-2 p-1.5 text-brand-grey hover:text-brand-teal disabled:opacity-30 transition-colors">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-8.707l-3-3a1 1 0 00-1.414 1.414L10.586 9H7a1 1 0 100 2h3.586l-1.293 1.293a1 1 0 101.414 1.414l3-3a1 1 0 000-1.414z" clipRule="evenodd" /></svg>
                                </button>
                            </form>
                        </div>
                    </div>
                </>
            )}

            {/* FILES TAB */}
            {activeTab === 'files' && showFilesTab && (
                <div className="flex-1 overflow-y-auto px-4 py-6 scroll-smooth bg-brand-surface dark:bg-zinc-950">
                    <div className="max-w-3xl mx-auto w-full">
                        <div className="mb-4">
                            <h3 className="text-xs font-bold text-brand-grey dark:text-zinc-500 uppercase tracking-widest mb-2">
                                {pdfData?.sourceType === 'repo' ? 'Repository Files' : 'Documents'}
                            </h3>
                            <p className="text-sm text-brand-grey dark:text-zinc-400 mb-4">
                                {pdfData?.sourceType === 'repo' ? pdfData.files?.length : pdfData?.documents?.length} items loaded
                            </p>
                        </div>
                        <div className="space-y-1">
                            {/* REPO FILES */}
                            {pdfData?.sourceType === 'repo' && pdfData?.files?.map((file, idx) => (
                                <button
                                    key={idx}
                                    onClick={() => {
                                        actions.handleSelectRepoFile(idx);
                                    }}
                                    className={`w-full text-left flex items-center gap-3 p-3 rounded-lg border transition-all ${pdfData.activeFileIndex === idx
                                        ? 'bg-brand-teal/5 border-brand-teal/20 dark:bg-indigo-900/30 dark:border-indigo-500/30 text-brand-teal dark:text-indigo-200 shadow-sm'
                                        : 'border-transparent hover:bg-brand-bg dark:hover:bg-zinc-800 text-brand-grey dark:text-zinc-400'
                                        }`}
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 opacity-70" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                    </svg>
                                    <span className="text-sm font-mono truncate">{file.path}</span>
                                </button>
                            ))}

                            {/* PDF/DOCUMENTS */}
                            {pdfData?.sourceType !== 'repo' && pdfData?.documents?.map((doc, idx) => (
                                <button
                                    key={doc.id}
                                    onClick={() => actions.handleSelectDocument(doc.id)}
                                    className={`w-full text-left flex items-center gap-3 p-3 rounded-lg border transition-all ${(pdfData.activeDocumentId === doc.id)
                                        ? 'bg-brand-teal/5 border-brand-teal/20 dark:bg-indigo-900/30 dark:border-indigo-500/30 text-brand-teal dark:text-indigo-200 shadow-sm'
                                        : 'border-transparent hover:bg-brand-bg dark:hover:bg-zinc-800 text-brand-grey dark:text-zinc-400'
                                        }`}
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 opacity-70 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                    </svg>
                                    <div className="flex-1 min-w-0">
                                        <span className="block text-sm font-medium truncate">{doc.name}</span>
                                        <span className="block text-[10px] opacity-60">{doc.pageCount} pages</span>
                                    </div>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* PLAN TAB */}
            {activeTab === 'plan' && viewMode === 'single' && (
                pdfData && mindMap.length === 0 && !isMindMapLoading ? (
                    <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 text-center bg-brand-surface dark:bg-zinc-950">
                        <div className="w-16 h-16 bg-gradient-to-br from-brand-primary/10 to-brand-secondary/10 dark:from-indigo-900/30 dark:to-violet-900/30 rounded-2xl flex items-center justify-center mb-6">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-brand-primary dark:text-brand-secondary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                            </svg>
                        </div>
                        <h3 className="text-lg font-semibold text-brand-teal dark:text-zinc-100 mb-2">Create a Learning Plan</h3>
                        <p className="text-sm text-brand-grey dark:text-zinc-500 max-w-sm mb-6">Tell me your goal and I'll build a structured plan from your document.</p>
                        <form onSubmit={(e) => { e.preventDefault(); if (teachingGoal.trim()) { actions.generateLearningPlan(teachingGoal.trim()); } }} className="w-full max-w-md">
                            <input
                                type="text"
                                value={teachingGoal}
                                onChange={(e) => setTeachingGoal(e.target.value.slice(0, 150))}
                                placeholder="e.g. Learn the key concepts in this paper"
                                maxLength={120}
                                className="w-full bg-brand-bg dark:bg-zinc-900 text-brand-teal dark:text-zinc-200 placeholder-brand-grey border border-brand-lightGrey dark:border-zinc-700 rounded-xl py-3 px-5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary transition-all shadow-sm mb-3"
                            />
                            <button
                                type="submit"
                                disabled={!teachingGoal.trim() || isMindMapLoading}
                                className="w-full px-6 py-3 text-sm font-semibold text-white bg-gradient-to-r from-brand-primary to-brand-secondary hover:from-indigo-600 hover:to-violet-600 rounded-xl shadow-lg shadow-brand-primary/20 hover:shadow-brand-primary/40 transition-all transform hover:-translate-y-0.5 disabled:opacity-40 disabled:cursor-not-allowed disabled:transform-none"
                            >
                                Generate Plan
                            </button>
                        </form>
                    </div>
                ) : (
                    <MindMapViewer
                        nodes={mindMap}
                        onNodeClick={(node) => { actions.handleMindMapNodeClick(node); setActiveTab('chat'); }}
                        onExpandNode={actions.handleExpandMindMapNode}
                        isLoading={isMindMapLoading}
                    />
                )
            )}

            {/* HIGHLIGHTS TAB */}
            {activeTab === 'highlights' && (
                <div className="flex-1 overflow-y-auto px-4 py-6 scroll-smooth bg-brand-surface dark:bg-zinc-950">
                    <div className="max-w-3xl mx-auto w-full space-y-6">
                        {savedHighlights.length === 0 ? <div className="text-center py-10 text-brand-grey dark:text-zinc-500 text-sm">No highlights yet.</div> :
                            savedHighlights.map((highlight, idx) => (
                                <div key={idx} className="group relative bg-brand-bg dark:bg-zinc-900 border border-brand-lightGrey dark:border-zinc-800 rounded p-3 hover:border-brand-grey transition-all cursor-pointer" onClick={() => handleReferenceClick(highlight.page, highlight.text)}>
                                    <div className="flex justify-between items-start gap-3">
                                        <p className="text-brand-teal dark:text-zinc-300 text-sm leading-relaxed border-l-2 border-brand-peach pl-3">"{highlight.text}"</p>
                                        <span className="text-[10px] text-brand-grey">P.{highlight.page}</span>
                                    </div>
                                </div>
                            ))
                        }
                    </div>
                </div>
            )}

            {/* NOTES TAB */}
            {activeTab === 'notes' && (
                <div className="flex-1 flex flex-col overflow-hidden bg-brand-surface dark:bg-zinc-900">
                    <div className="flex-1 overflow-y-auto px-4 py-6">
                        <div className="max-w-3xl mx-auto w-full space-y-4">
                            {notes.map((note) => (
                                <div key={note.id} className="group bg-brand-bg dark:bg-zinc-900 border border-brand-lightGrey dark:border-zinc-800 rounded p-4 hover:border-brand-grey transition-all">
                                    <div className="flex justify-between items-start gap-4">
                                        <div className="flex-1"><p className="text-sm text-brand-teal dark:text-zinc-300 whitespace-pre-wrap leading-relaxed">{note.text}</p></div>
                                        <button onClick={() => actions.setNotes(prev => prev.filter(n => n.id !== note.id))} className="text-brand-grey hover:text-brand-coral opacity-0 group-hover:opacity-100 transition-opacity">×</button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                    <div className="p-4 border-t border-brand-lightGrey dark:border-zinc-800 bg-brand-surface dark:bg-zinc-950 z-20">
                        <form onSubmit={handleAddNote} className="max-w-3xl mx-auto flex gap-2">
                            <textarea value={noteInput} onChange={(e) => setNoteInput(e.target.value)} placeholder="Add a note..." className="flex-1 bg-brand-bg dark:bg-zinc-900 text-brand-teal dark:text-zinc-200 border border-brand-lightGrey dark:border-zinc-700 rounded-lg px-4 py-3 text-sm focus:outline-none focus:ring-1 focus:ring-brand-grey resize-none h-16" />
                            <button type="submit" disabled={!noteInput.trim()} className="bg-brand-teal text-white dark:bg-zinc-800 dark:text-zinc-200 px-4 rounded-lg self-end disabled:opacity-30 hover:bg-brand-teal/90 h-16 transition-colors text-xs font-medium">Add</button>
                        </form>
                    </div>
                </div>
            )}

            {/* SUMMARY TAB */}
            {activeTab === 'summary' && (
                <div className="flex-1 overflow-y-auto px-4 py-6 scroll-smooth bg-brand-surface dark:bg-zinc-950">
                    <div className="max-w-3xl mx-auto w-full">
                        <div className="bg-brand-bg dark:bg-zinc-900 border border-brand-lightGrey dark:border-zinc-800 rounded-lg p-6">
                            <div className="flex items-center justify-between mb-6 pb-4 border-b border-brand-lightGrey dark:border-zinc-800">
                                <div className="flex items-center gap-2">
                                    <h2 className="text-sm font-bold text-brand-teal dark:text-zinc-200 uppercase tracking-wider">Summary</h2>
                                    {isSummaryLoading && <span className="text-xs text-brand-grey italic">Updating...</span>}
                                </div>
                            </div>
                            <div className="prose prose-sm dark:prose-invert max-w-none text-brand-teal dark:text-zinc-300">
                                {summary ? <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]} components={MarkdownComponents}>{summary}</ReactMarkdown> : <p className="text-brand-grey italic">Generating summary...</p>}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};