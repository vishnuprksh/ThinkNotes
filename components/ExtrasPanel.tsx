
import React, { useState } from 'react';
import { useSessionContext } from '../contexts/SessionContext';
import { MessageRole, MindMapNode } from '../types';
import { MindMapViewer } from './MindMapViewer';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';

interface ExtrasPanelProps {
    onReferenceClick?: (page: number, snippet?: string) => void;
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
            ? <code {...props} className="bg-white/10 text-brand-primary px-1.5 py-0.5 rounded text-xs font-mono border border-white/5" />
            : <div className="block my-3"><code {...props} className="block bg-brand-surface p-3 rounded-xl font-mono text-xs overflow-x-auto border border-white/10 shadow-inner" /></div>;
    },
    a: ({ node, ...props }: any) => {
        const { href, children } = props;
        if (href?.startsWith('#ref:page:')) {
            const parts = href.split(':');
            const pageNum = parseInt(parts[2]);
            const snippetEncoded = parts.slice(3).join(':');
            const snippet = decodeURIComponent(snippetEncoded);

            return (
                <button
                    onClick={(e) => {
                        e.preventDefault();
                        if (window.handleReferenceClick) window.handleReferenceClick(pageNum, snippet);
                    }}
                    className="inline-flex items-center justify-center h-5 px-1.5 mx-0.5 text-xs font-semibold bg-brand-primary/20 text-brand-primary rounded border border-brand-primary/30 hover:bg-brand-primary hover:text-white transition-all shadow-[0_0_8px_rgba(129,140,248,0.3)] hover:shadow-[0_0_12px_rgba(129,140,248,0.6)] align-middle select-none transform translate-y-[-1px]"
                    title={snippet || `Go to page ${pageNum}`}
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
    table: ({ node, ...props }: any) => <div className="overflow-x-auto my-4 rounded border border-brand-lightGrey dark:border-zinc-800"><table {...props} className="min-w-full divide-y divide-brand-lightGrey dark:divide-zinc-800" /></div>,
    th: ({ node, ...props }: any) => <th {...props} className="px-2 py-1.5 text-left text-xs font-bold text-brand-grey dark:text-zinc-500 uppercase bg-brand-bg dark:bg-zinc-900" />,
    td: ({ node, ...props }: any) => <td {...props} className="px-2 py-1.5 text-sm text-brand-teal dark:text-zinc-300 border-t border-brand-lightGrey dark:border-zinc-800" />,
};

export const ExtrasPanel: React.FC<ExtrasPanelProps> = ({ onReferenceClick }) => {
    const { state, actions } = useSessionContext();
    const {
        savedHighlights, notes, summary, isSummaryLoading,
        viewMode, mindMap, isMindMapLoading, pdfData
    } = state;

    const [activeTab, setActiveTab] = useState<'plan' | 'highlights' | 'notes' | 'summary'>('plan');
    const [noteInput, setNoteInput] = useState('');
    const [planGoalInput, setPlanGoalInput] = useState('');

    // Ensure we don't stay on 'plan' tab if we enter brainstorm mode
    React.useEffect(() => {
        if (viewMode === 'brainstorm' && activeTab === 'plan') {
            setActiveTab('summary');
        }
    }, [viewMode, activeTab]);

    const handleAddNote = (e: React.FormEvent) => {
        e.preventDefault();
        if (noteInput.trim()) {
            actions.setNotes(prev => [{ id: Date.now().toString(), text: noteInput.trim(), createdAt: Date.now() }, ...prev]);
            setNoteInput('');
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

    return (
        <div className="flex flex-col h-full bg-transparent relative">
            {/* Tabs */}
            <div className="px-4 pt-3 pb-0 bg-brand-surface/60 backdrop-blur-md z-10 sticky top-0 border-b border-white/5 rounded-tr-xl">
                <div className="w-full flex items-center justify-between">
                    <div className="flex gap-4 text-xs font-semibold overflow-x-auto no-scrollbar">
                        {['plan', 'highlights', 'notes', 'summary']
                            .filter(tab => !(viewMode === 'brainstorm' && tab === 'plan'))
                            .map((tab) => (
                                <button
                                    key={tab}
                                    onClick={() => setActiveTab(tab as any)}
                                    className={`pb-3 border-b-2 transition-all whitespace-nowrap capitalize flex items-center gap-2 ${activeTab === tab ? 'border-brand-primary text-brand-primary drop-shadow-[0_0_8px_rgba(129,140,248,0.8)]' : 'border-transparent text-brand-grey hover:text-white'}`}
                                >
                                    {tab}
                                    {tab === 'plan' && mindMap.length > 0 && <span className="w-1.5 h-1.5 rounded-full bg-brand-primary"></span>}
                                    {tab === 'highlights' && savedHighlights.length > 0 && <span className="bg-brand-lightGrey text-white text-xs px-1.5 rounded-full">{savedHighlights.length}</span>}
                                    {tab === 'notes' && notes.length > 0 && <span className="bg-brand-lightGrey text-white text-xs px-1.5 rounded-full">{notes.length}</span>}
                                </button>
                            ))}
                    </div>
                </div>
            </div>

            <div className="flex-1 overflow-hidden relative">
                {/* PLAN TAB */}
                {activeTab === 'plan' && (
                    (pdfData && mindMap.length === 0 && !isMindMapLoading) ? (
                        <div className="flex flex-col items-center justify-center h-full px-6 py-12 text-center bg-transparent">
                            <div className="relative w-24 h-24 mb-8">
                                <div className="absolute inset-0 bg-brand-primary/20 rounded-full blur-2xl animate-pulse-glow"></div>
                                <div className="relative w-full h-full bg-brand-bg border border-white/10 rounded-2xl flex items-center justify-center text-white shadow-xl overflow-hidden">
                                    <div className="absolute inset-0 bg-gradient-to-br from-brand-primary/30 to-brand-secondary/30 opacity-60"></div>
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-brand-primary relative z-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                                    </svg>
                                </div>
                            </div>
                            <h3 className="text-xl font-bold text-white mb-2 tracking-tight drop-shadow-sm">Create a Learning Plan</h3>
                            <p className="text-sm text-brand-grey max-w-sm mb-8">Tell me your goal and I'll build a structured plan from your document.</p>
                            <form onSubmit={(e) => { e.preventDefault(); if (planGoalInput.trim()) { actions.generateLearningPlan(planGoalInput.trim()); setPlanGoalInput(''); } }} className="w-full max-w-md relative z-10">
                                <input
                                    type="text"
                                    value={planGoalInput}
                                    onChange={(e) => setPlanGoalInput(e.target.value)}
                                    placeholder="e.g. Learn the key concepts"
                                    maxLength={120}
                                    className="w-full bg-brand-surface/80 backdrop-blur-md text-white placeholder-brand-grey/70 border border-white/10 rounded-xl py-3.5 px-5 text-sm focus:outline-none focus:ring-1 focus:ring-brand-primary/50 focus:border-brand-primary/50 transition-all shadow-inner mb-4"
                                />
                                <button
                                    type="submit"
                                    disabled={!planGoalInput.trim()}
                                    className="w-full px-6 py-3.5 text-sm font-bold tracking-wide text-white bg-gradient-to-r from-brand-primary to-brand-secondary hover:from-brand-primary hover:to-brand-primary rounded-xl shadow-[0_4px_16px_rgba(129,140,248,0.4)] hover:shadow-[0_4px_24px_rgba(129,140,248,0.6)] transition-all transform hover:-translate-y-0.5 disabled:opacity-40 disabled:cursor-not-allowed border border-white/10"
                                >
                                    Generate Plan
                                </button>
                            </form>
                        </div>
                    ) : (
                        <MindMapViewer
                            nodes={mindMap}
                            onNodeClick={(node) => { actions.handleMindMapNodeClick(node); }}
                            onExpandNode={actions.handleExpandMindMapNode}
                            isLoading={isMindMapLoading}
                        />
                    )
                )}

                {/* HIGHLIGHTS TAB */}
                {activeTab === 'highlights' && (
                    <div className="h-full overflow-y-auto px-4 py-6 scroll-smooth bg-transparent">
                        <div className="w-full space-y-6">
                            {savedHighlights.length === 0 ? <div className="text-center py-10 text-brand-grey text-sm">No highlights yet.</div> :
                                savedHighlights.map((highlight, idx) => (
                                    <div key={idx} className="group relative bg-brand-surface/80 backdrop-blur-sm border border-white/5 rounded-xl p-4 hover:border-brand-primary/40 focus-within:border-brand-primary/40 transition-all cursor-pointer shadow-inner">
                                        <div className="flex justify-between items-start gap-4">
                                            <p className="text-white text-sm leading-relaxed border-l-2 border-brand-accent pl-3">"{highlight.text}"</p>
                                            <span className="text-xs text-brand-grey font-mono bg-white/5 px-2 py-1 rounded">P.{highlight.page}</span>
                                        </div>
                                    </div>
                                ))
                            }
                        </div>
                    </div>
                )}

                {/* NOTES TAB */}
                {activeTab === 'notes' && (
                    <div className="h-full flex flex-col overflow-hidden bg-transparent">
                        <div className="flex-1 overflow-y-auto px-4 py-6">
                            <div className="w-full space-y-4">
                                {notes.map((note) => (
                                    <div key={note.id} className="group bg-brand-surface/80 backdrop-blur-sm border border-white/5 rounded-xl p-4 hover:border-white/20 transition-all shadow-inner">
                                        <div className="flex justify-between items-start gap-4">
                                            <div className="flex-1"><p className="text-sm text-white whitespace-pre-wrap leading-relaxed">{note.text}</p></div>
                                            <button onClick={() => actions.setNotes(prev => prev.filter(n => n.id !== note.id))} className="text-brand-grey hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity bg-white/5 hover:bg-white/10 rounded-md w-6 h-6 flex items-center justify-center -mt-1 -mr-1">×</button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                        <div className="p-4 border-t border-white/5 bg-brand-surface/80 backdrop-blur-xl">
                            <form onSubmit={handleAddNote} className="flex gap-2">
                                <textarea value={noteInput} onChange={(e) => setNoteInput(e.target.value)} placeholder="Add a note..." className="flex-1 bg-brand-bg text-white border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-1 focus:ring-brand-primary focus:border-brand-primary resize-none h-16 shadow-inner" />
                                <button type="submit" disabled={!noteInput.trim()} className="bg-brand-primary text-white px-5 rounded-xl self-end disabled:opacity-30 hover:bg-brand-primary/90 h-16 transition-colors text-xs font-bold tracking-wider shadow-[0_0_12px_rgba(129,140,248,0.3)]">ADD</button>
                            </form>
                        </div>
                    </div>
                )}

                {/* SUMMARY TAB */}
                {activeTab === 'summary' && (
                    <div className="h-full overflow-y-auto px-4 py-6 scroll-smooth bg-transparent">
                        <div className="w-full">
                            <div className="bg-brand-surface/80 backdrop-blur-sm border border-white/5 rounded-xl p-6 shadow-inner relative overflow-hidden">
                                <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-brand-primary via-brand-secondary to-brand-accent opacity-50"></div>
                                <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/5">
                                    <div className="flex items-center gap-2">
                                        <h2 className="text-sm font-bold text-white uppercase tracking-wider drop-shadow-sm">Summary</h2>
                                        {isSummaryLoading && <span className="text-xs text-brand-primary animate-pulse blur-[0.5px]">Updating...</span>}
                                    </div>
                                </div>
                                <div className="prose prose-sm prose-invert max-w-none text-white/90 font-medium">
                                    {summary ? <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]} components={MarkdownComponents}>{summary}</ReactMarkdown> : <p className="text-brand-grey italic">Generating summary...</p>}
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Action Buttons for Plan (if any nodes present) */}
            {activeTab === 'plan' && mindMap.length > 0 && (
                <div className="p-4 border-t border-white/5 bg-brand-surface/80 backdrop-blur-xl z-20 sticky bottom-0">
                    <div className="grid grid-cols-2 gap-3">
                        <button onClick={handleExpand} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-white/10 bg-brand-surface text-brand-primary text-xs font-bold tracking-wider hover:bg-white/5 transition-colors shadow-inner">
                            Expand Section
                        </button>
                        <button onClick={handleProceed} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-brand-primary to-brand-secondary text-white text-xs font-bold tracking-wider hover:from-indigo-500 hover:to-violet-500 transition-all shadow-lg hover:shadow-brand-primary/30 border border-white/10 hover:-translate-y-0.5 transform">
                            Proceed Next
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};
