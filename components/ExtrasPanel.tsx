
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
            ? <code {...props} className="bg-brand-lightGrey/50 dark:bg-zinc-800 text-brand-teal dark:text-zinc-200 px-1.5 py-0.5 rounded text-xs font-mono" />
            : <div className="block my-3"><code {...props} className="block bg-brand-lightGrey/30 dark:bg-zinc-900 p-2 rounded-md font-mono text-xs overflow-x-auto border border-brand-lightGrey dark:border-zinc-800" /></div>;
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
                    className="inline-flex items-center justify-center h-5 px-1.5 mx-0.5 text-[10px] font-semibold bg-brand-lightGrey dark:bg-zinc-800 text-brand-grey dark:text-zinc-400 rounded hover:bg-brand-sky hover:text-white dark:hover:bg-blue-600 transition-colors align-middle select-none transform translate-y-[-1px]"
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
                    className="inline-flex items-center gap-1 mx-0.5 px-1.5 py-0.5 text-[10px] font-medium bg-brand-lightGrey dark:bg-zinc-800 text-brand-grey dark:text-zinc-400 rounded hover:bg-brand-teal hover:text-white dark:hover:bg-zinc-700 transition-colors align-middle select-none cursor-pointer"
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
        <div className="flex flex-col h-full bg-brand-surface dark:bg-zinc-950 border-l border-brand-lightGrey dark:border-zinc-800">
            {/* Tabs */}
            <div className="px-4 pt-3 pb-0 bg-brand-surface dark:bg-zinc-950 z-10 sticky top-0 backdrop-blur-sm bg-opacity-90 dark:bg-opacity-90">
                <div className="w-full flex items-center justify-between border-b border-brand-lightGrey dark:border-zinc-800">
                    <div className="flex gap-4 text-xs font-medium overflow-x-auto no-scrollbar">
                        {['plan', 'highlights', 'notes', 'summary'].map((tab) => (
                            <button
                                key={tab}
                                onClick={() => setActiveTab(tab as any)}
                                className={`pb-3 border-b-2 transition-all whitespace-nowrap capitalize flex items-center gap-2 ${activeTab === tab ? 'border-brand-primary text-brand-primary dark:border-brand-secondary dark:text-brand-secondary' : 'border-transparent text-brand-grey hover:text-brand-teal dark:text-zinc-500 dark:hover:text-zinc-300'}`}
                            >
                                {tab}
                                {tab === 'plan' && mindMap.length > 0 && <span className="w-1.5 h-1.5 rounded-full bg-brand-primary dark:bg-brand-secondary"></span>}
                                {tab === 'highlights' && savedHighlights.length > 0 && <span className="bg-brand-lightGrey dark:bg-zinc-800 text-brand-teal dark:text-zinc-300 text-[10px] px-1.5 rounded-full">{savedHighlights.length}</span>}
                                {tab === 'notes' && notes.length > 0 && <span className="bg-brand-lightGrey dark:bg-zinc-800 text-brand-teal dark:text-zinc-300 text-[10px] px-1.5 rounded-full">{notes.length}</span>}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            <div className="flex-1 overflow-hidden relative">
                {/* PLAN TAB */}
                {activeTab === 'plan' && (
                    (pdfData && mindMap.length === 0 && !isMindMapLoading) ? (
                        <div className="flex flex-col items-center justify-center h-full px-6 py-12 text-center bg-brand-surface dark:bg-zinc-950">
                            <div className="w-16 h-16 bg-gradient-to-br from-brand-primary/10 to-brand-secondary/10 dark:from-indigo-900/30 dark:to-violet-900/30 rounded-2xl flex items-center justify-center mb-6">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-brand-primary dark:text-brand-secondary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                                </svg>
                            </div>
                            <h3 className="text-lg font-semibold text-brand-teal dark:text-zinc-100 mb-2">Create a Learning Plan</h3>
                            <p className="text-sm text-brand-grey dark:text-zinc-500 max-w-sm mb-6">Tell me your goal and I'll build a structured plan from your document.</p>
                            <form onSubmit={(e) => { e.preventDefault(); if (planGoalInput.trim()) { actions.generateLearningPlan(planGoalInput.trim()); setPlanGoalInput(''); } }} className="w-full max-w-md">
                                <input
                                    type="text"
                                    value={planGoalInput}
                                    onChange={(e) => setPlanGoalInput(e.target.value)}
                                    placeholder="e.g. Learn the key concepts"
                                    maxLength={120}
                                    className="w-full bg-brand-bg dark:bg-zinc-900 text-brand-teal dark:text-zinc-200 placeholder-brand-grey border border-brand-lightGrey dark:border-zinc-700 rounded-xl py-3 px-5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary transition-all shadow-sm mb-3"
                                />
                                <button
                                    type="submit"
                                    disabled={!planGoalInput.trim()}
                                    className="w-full px-6 py-3 text-sm font-semibold text-white bg-gradient-to-r from-brand-primary to-brand-secondary hover:from-indigo-600 hover:to-violet-600 rounded-xl shadow-lg shadow-brand-primary/20 hover:shadow-brand-primary/40 transition-all transform hover:-translate-y-0.5 disabled:opacity-40 disabled:cursor-not-allowed"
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
                    <div className="h-full overflow-y-auto px-4 py-6 scroll-smooth bg-brand-surface dark:bg-zinc-950">
                        <div className="w-full space-y-6">
                            {savedHighlights.length === 0 ? <div className="text-center py-10 text-brand-grey dark:text-zinc-500 text-sm">No highlights yet.</div> :
                                savedHighlights.map((highlight, idx) => (
                                    <div key={idx} className="group relative bg-brand-bg dark:bg-zinc-900 border border-brand-lightGrey dark:border-zinc-800 rounded p-3 hover:border-brand-grey transition-all cursor-pointer" onClick={() => onReferenceClick?.(highlight.page, highlight.text)}>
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
                    <div className="h-full flex flex-col overflow-hidden bg-brand-surface dark:bg-zinc-900">
                        <div className="flex-1 overflow-y-auto px-4 py-6">
                            <div className="w-full space-y-4">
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
                        <div className="p-4 border-t border-brand-lightGrey dark:border-zinc-800 bg-brand-surface dark:bg-zinc-950">
                            <form onSubmit={handleAddNote} className="flex gap-2">
                                <textarea value={noteInput} onChange={(e) => setNoteInput(e.target.value)} placeholder="Add a note..." className="flex-1 bg-brand-bg dark:bg-zinc-900 text-brand-teal dark:text-zinc-200 border border-brand-lightGrey dark:border-zinc-700 rounded-lg px-4 py-3 text-sm focus:outline-none focus:ring-1 focus:ring-brand-grey resize-none h-16" />
                                <button type="submit" disabled={!noteInput.trim()} className="bg-brand-teal text-white dark:bg-zinc-800 dark:text-zinc-200 px-4 rounded-lg self-end disabled:opacity-30 hover:bg-brand-teal/90 h-16 transition-colors text-xs font-medium">Add</button>
                            </form>
                        </div>
                    </div>
                )}

                {/* SUMMARY TAB */}
                {activeTab === 'summary' && (
                    <div className="h-full overflow-y-auto px-4 py-6 scroll-smooth bg-brand-surface dark:bg-zinc-950">
                        <div className="w-full">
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

            {/* Action Buttons for Plan (if any nodes present) */}
            {activeTab === 'plan' && mindMap.length > 0 && (
                <div className="p-4 border-t border-brand-lightGrey dark:border-zinc-800 bg-brand-surface dark:bg-zinc-950">
                    <div className="grid grid-cols-2 gap-3">
                        <button onClick={handleExpand} className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-brand-lightGrey dark:border-zinc-700 bg-brand-bg dark:bg-zinc-900 text-brand-teal dark:text-zinc-300 text-xs font-semibold hover:bg-brand-lightGrey/50 transition-colors">
                            Expand Section
                        </button>
                        <button onClick={handleProceed} className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-brand-teal hover:bg-brand-teal/90 text-white dark:bg-zinc-200 dark:text-zinc-900 dark:hover:bg-white text-xs font-semibold transition-all">
                            Proceed Next
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};
