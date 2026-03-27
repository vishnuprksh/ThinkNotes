
import React, { useState } from 'react';
import { useSessionContext } from '../contexts/SessionContext';
import { ActionType, MessageRole, MindMapNode } from '../types';
import { MindMapViewer } from './MindMapViewer';
import { downloadSummaryAsDocxWithImages } from '../services/pdfService';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';

interface ExtrasPanelProps {
    onReferenceClick?: (page: number, snippet?: string) => void;
}

const MarkdownComponents = {
    h1: ({ node, ...props }: any) => <h1 {...props} className="text-lg font-bold text-brand-teal mt-4 mb-2 pb-1 border-b border-brand-lightGrey" />,
    h2: ({ node, ...props }: any) => <h2 {...props} className="text-base font-semibold text-brand-teal mt-3 mb-1" />,
    h3: ({ node, ...props }: any) => <h3 {...props} className="text-sm font-semibold text-brand-teal mt-2 mb-1" />,
    p: ({ node, ...props }: any) => <p {...props} className="leading-relaxed mb-3 text-brand-teal text-sm" />,
    ul: ({ node, ...props }: any) => <ul {...props} className="list-disc pl-5 mb-3 space-y-1 text-brand-teal text-sm" />,
    ol: ({ node, ...props }: any) => <ol {...props} className="list-decimal pl-5 mb-3 space-y-1 text-brand-teal text-sm" />,
    blockquote: ({ node, ...props }: any) => <blockquote {...props} className="border-l-4 border-brand-grey pl-3 py-1 my-3 text-brand-grey italic text-sm" />,
    code: ({ node, ...props }: any) => {
        // @ts-ignore
        const inline = props.inline || !String(props.children).includes('\n');
        return inline
            ? <code {...props} className="bg-brand-lightGrey text-brand-primary px-1.5 py-0.5 rounded text-xs font-mono border border-brand-lightGrey" />
            : <div className="block my-3"><code {...props} className="block bg-brand-surface p-3 rounded-xl font-mono text-xs overflow-x-auto border border-brand-lightGrey shadow-inner" /></div>;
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
    table: ({ node, ...props }: any) => <div className="overflow-x-auto my-4 rounded border border-brand-lightGrey"><table {...props} className="min-w-full divide-y divide-brand-lightGrey dark:divide-zinc-800" /></div>,
    th: ({ node, ...props }: any) => <th {...props} className="px-2 py-1.5 text-left text-xs font-bold text-brand-grey uppercase bg-brand-bg" />,
    td: ({ node, ...props }: any) => <td {...props} className="px-2 py-1.5 text-sm text-brand-teal border-t border-brand-lightGrey" />,
    img: ({ node, ...props }: any) => (
        <div className="my-6 group relative overflow-hidden rounded-2xl border border-brand-lightGrey/50 shadow-lg hover:shadow-xl transition-all duration-300">
            <img 
                {...props} 
                className="w-full h-auto object-cover max-h-[400px] transform group-hover:scale-[1.02] transition-transform duration-500" 
                loading="lazy"
            />
            {props.alt && (
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 via-black/40 to-transparent p-4 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                    <p className="text-white text-xs font-medium truncate">{props.alt}</p>
                </div>
            )}
        </div>
    ),
};

export const ExtrasPanel: React.FC<ExtrasPanelProps> = ({ onReferenceClick }) => {
    const { state, actions } = useSessionContext();
    const {
        savedHighlights, notes, sessionImages, summary, isSummaryLoading,
        viewMode, mindMap, isMindMapLoading, pdfData, sessionGoal
    } = state;

    const [activeTab, setActiveTab] = useState<'plan' | 'highlights' | 'notes' | 'images' | 'summary'>('plan');
    const [noteInput, setNoteInput] = useState('');
    const [planGoalInput, setPlanGoalInput] = useState('');

    // Trigger summary generation when entering summary tab if it doesn't exist
    React.useEffect(() => {
        if (activeTab === 'summary' && !summary && !isSummaryLoading && pdfData && pdfData.sourceType !== 'brainstorm') {
            const hasContent = savedHighlights.length > 0 || notes.length > 0 || (pdfData.sourceType === 'note' && (state.editorContent?.length || 0) > 50);
            if (hasContent && actions.recreateSummary) {
                actions.recreateSummary();
            }
        }
    }, [activeTab, summary, isSummaryLoading, pdfData, savedHighlights, notes, state.editorContent, actions]);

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

    const handleProceed = () => {
        if (!mindMap) return;

        // Helper to find node and its parent recursively
        const findNodeInTree = (nodes: MindMapNode[], targetId: string, parent: MindMapNode | null = null): { node: MindMapNode, parent: MindMapNode | null } | null => {
            for (const node of nodes) {
                if (node.id === targetId) return { node, parent };
                if (node.children) {
                    const result = findNodeInTree(node.children, targetId, node);
                    if (result) return result;
                }
            }
            return null;
        };

        // Helper to find the current in-progress node anywhere in the tree
        const findInProgressNode = (nodes: MindMapNode[]): MindMapNode | null => {
            for (const node of nodes) {
                if (node.isInProgress) return node;
                if (node.children) {
                    const found = findInProgressNode(node.children);
                    if (found) return found;
                }
            }
            return null;
        };

        const currentNode = findInProgressNode(mindMap);

        if (!currentNode) {
            // No in-progress node, start with first node
            if (mindMap.length > 0) {
                actions.handleExecuteMindMapNode(mindMap[0]);
            }
            return;
        }

        const treeInfo = findNodeInTree(mindMap, currentNode.id);
        if (!treeInfo) return;

        const { parent: parentNode } = treeInfo;

        // 1. If current node has children, proceed to first uncompleted child
        if (currentNode.children && currentNode.children.length > 0) {
            const nextChild = currentNode.children.find(c => !c.isGenerated);
            if (nextChild) {
                // Mark current as completed
                const updatedMindMap = actions.updateMindMapNode(currentNode.id, { isGenerated: true });
                actions.handleExecuteMindMapNode(nextChild, updatedMindMap);
                return;
            }
        }

        // 2. No children or all children completed. 
        // Mark current as completed and find next sibling or move up to parent's sibling
        let currentLevelNodes: MindMapNode[] = parentNode ? parentNode.children! : mindMap;
        let currentIndex = currentLevelNodes.findIndex(n => n.id === currentNode.id);

        let updatedMindMap = actions.updateMindMapNode(currentNode.id, { isGenerated: true });

        if (currentIndex < currentLevelNodes.length - 1) {
            // Next sibling exists
            const nextSibling = currentLevelNodes[currentIndex + 1];
            actions.handleExecuteMindMapNode(nextSibling, updatedMindMap);
        } else if (parentNode) {
            // No more siblings, but we are in a child array. 
            // Mark parent as completed and find parent's next sibling
            updatedMindMap = actions.updateMindMapNode(parentNode.id, { isGenerated: true }, updatedMindMap);
            
            const rootIndexOfParent = mindMap.findIndex(n => n.id === parentNode.id);
            if (rootIndexOfParent !== -1 && rootIndexOfParent < mindMap.length - 1) {
                const nextParentSibling = mindMap[rootIndexOfParent + 1];
                actions.handleExecuteMindMapNode(nextParentSibling, updatedMindMap);
            } else {
                // All done
                actions.setMindMap(updatedMindMap);
                actions.sendMessage("give a concise summary of the whole material", updatedMindMap);
            }
        } else {
            // No more root level nodes
            actions.setMindMap(updatedMindMap);
            actions.sendMessage("give a concise summary of the whole material", updatedMindMap);
        }
    };


    return (
        <div className="flex flex-col h-full bg-transparent relative">
            {/* Tabs */}
            <div className="px-4 pt-3 pb-0 bg-brand-surface z-10 sticky top-0 rounded-tr-xl">
                <div className="w-full flex items-center justify-between">
                    <div className="flex gap-4 text-xs font-semibold overflow-x-auto no-scrollbar">
                        {['plan', 'highlights', 'notes', 'images', 'summary']
                            .filter(tab => !(viewMode === 'brainstorm' && tab === 'plan'))
                            .map((tab) => (
                                <button
                                    key={tab}
                                    onClick={() => setActiveTab(tab as any)}
                                    className={`pb-3 border-b-2 transition-all whitespace-nowrap capitalize flex items-center gap-2 ${activeTab === tab ? 'border-brand-primary text-brand-primary drop-shadow-[0_0_8px_rgba(129,140,248,0.8)]' : 'border-transparent text-brand-grey hover:text-white'}`}
                                >
                                    {tab}
                                    {tab === 'plan' && mindMap.length > 0 && <span className="w-1.5 h-1.5 rounded-full bg-brand-primary"></span>}
                                    {tab === 'highlights' && savedHighlights.length > 0 && <span className="bg-brand-lightGrey text-brand-teal text-xs px-1.5 rounded-full">{savedHighlights.length}</span>}
                                    {tab === 'notes' && notes.length > 0 && <span className="bg-brand-lightGrey text-brand-teal text-xs px-1.5 rounded-full">{notes.length}</span>}
                                    {tab === 'images' && sessionImages && sessionImages.length > 0 && <span className="bg-brand-lightGrey text-brand-teal text-xs px-1.5 rounded-full">{sessionImages.length}</span>}
                                </button>
                            ))}
                    </div>
                    <div className="flex items-center gap-3 pr-2 border-b-2 border-transparent pb-3">
                        {activeTab === 'plan' && mindMap.length > 0 && (
                            <button
                                onClick={() => {
                                    if (window.confirm("Are you sure you want to regenerate the plan? All progress on the current plan will be lost.")) {
                                        actions.createLearningPlan();
                                    }
                                }}
                                disabled={isMindMapLoading}
                                className="p-1.5 text-brand-grey hover:text-brand-primary transition-colors disabled:opacity-30"
                                title="Regenerate Plan"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" className={`h-4 w-4 ${isMindMapLoading ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                </svg>
                            </button>
                        )}
                    </div>
                </div>
            </div>

            <div className="flex-1 overflow-hidden relative">
                {/* PLAN TAB */}
                {activeTab === 'plan' && (
                    (pdfData && mindMap.length === 0 && !isMindMapLoading) ? (
                        <div className="flex flex-col items-center justify-center h-full px-6 py-12 text-center bg-transparent">
                            <div className="relative w-24 h-24 mb-8">
                                <div className="absolute inset-0 bg-brand-primary/10 rounded-full blur-2xl animate-pulse-glow"></div>
                                <div className="relative w-full h-full bg-brand-bg border border-brand-lightGrey rounded-3xl flex items-center justify-center text-brand-teal shadow-sm overflow-hidden">
                                    <div className="absolute inset-0 bg-gradient-to-br from-brand-primary/10 to-brand-secondary/10 opacity-60"></div>
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-brand-primary relative z-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                                    </svg>
                                </div>
                            </div>
                            <h3 className="text-xl font-bold text-brand-teal mb-2 tracking-tight drop-shadow-sm">Create a Learning Plan</h3>
                            <p className="text-sm text-brand-grey max-w-sm mb-8">Click below to automatically build a structured plan from your document.</p>
                            <button
                                onClick={() => actions.createLearningPlan()}
                                className="w-full max-w-md px-6 py-3.5 text-sm font-bold tracking-wide text-white bg-brand-primary hover:bg-brand-primary/90 rounded-full shadow-sm transition-all transform hover:-translate-y-0.5 disabled:opacity-40 disabled:cursor-not-allowed border border-brand-lightGrey relative z-10"
                            >
                                Generate Plan
                            </button>
                        </div>
                    ) : (
                        <MindMapViewer
                            nodes={mindMap}
                            onNodeClick={(node) => { actions.handleSelectMindMapNode(node); }}
                            onNodeDoubleClick={(node) => { actions.explainCurrentNode(node); }}
                            onToggleStatus={actions.handleToggleMindMapNodeStatus}
                            isLoading={isMindMapLoading}
                        />
                    )
                )}

                {/* HIGHLIGHTS TAB */}
                {activeTab === 'highlights' && (
                    <div className="h-full overflow-y-auto px-4 py-6 scroll-smooth bg-transparent">
                        <div className="w-full space-y-6">
                            {savedHighlights.length === 0 ? <div className="text-center py-10 text-brand-grey text-sm">No highlights yet.</div> :
                                [...savedHighlights].sort((a,b) => a.page - b.page).map((highlight, idx) => (
                                    <div key={idx} className="group relative bg-brand-surface/80 backdrop-blur-sm border border-brand-lightGrey rounded-xl p-4 hover:border-brand-primary/40 focus-within:border-brand-primary/40 transition-all cursor-pointer shadow-inner">
                                        <div className="flex justify-between items-start gap-4">
                                            <p className="text-brand-teal text-sm leading-relaxed border-l-2 border-brand-accent pl-3">"{highlight.text}"</p>
                                            <span className="text-xs text-brand-grey font-mono bg-brand-lightGrey/50 px-2 py-1 rounded">P.{highlight.page}</span>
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
                                    <div key={note.id} className="group bg-brand-surface/80 backdrop-blur-sm border border-brand-lightGrey rounded-xl p-4 hover:border-brand-lightGrey transition-all shadow-inner">
                                        <div className="flex justify-between items-start gap-4">
                                            <div className="flex-1"><p className="text-sm text-brand-teal whitespace-pre-wrap leading-relaxed">{note.text}</p></div>
                                            <button onClick={() => actions.setNotes(prev => prev.filter(n => n.id !== note.id))} className="text-brand-grey hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity bg-brand-lightGrey/50 hover:bg-brand-lightGrey rounded-md w-6 h-6 flex items-center justify-center -mt-1 -mr-1">×</button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                        <div className="p-4 border-t border-brand-lightGrey bg-brand-surface/80 backdrop-blur-xl">
                            <form onSubmit={handleAddNote} className="flex gap-2">
                                <textarea value={noteInput} onChange={(e) => setNoteInput(e.target.value)} placeholder="Add a note..." className="flex-1 bg-brand-bg text-brand-teal border border-brand-lightGrey dark:border-brand-lightGrey rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-1 focus:ring-brand-primary focus:border-brand-primary resize-none h-16 shadow-inner" />
                                <button type="submit" disabled={!noteInput.trim()} className="bg-brand-primary text-white px-5 rounded-xl self-end disabled:opacity-30 hover:bg-brand-primary/90 h-16 transition-colors text-xs font-bold tracking-wider shadow-[0_0_12px_rgba(129,140,248,0.3)]">ADD</button>
                            </form>
                        </div>
                    </div>
                )}

                {/* IMAGES TAB */}
                {activeTab === 'images' && (
                    <div className="h-full overflow-y-auto px-4 py-6 scroll-smooth bg-transparent">
                        <div className="grid grid-cols-1 gap-6">
                            {(sessionImages && sessionImages.length > 0) ? (
                                sessionImages.map((image) => (
                                    <div key={image.id} className="group relative bg-brand-surface/80 backdrop-blur-sm border border-brand-lightGrey rounded-2xl p-4 hover:border-brand-primary/40 transition-all shadow-inner overflow-hidden">
                                        <div className="aspect-video w-full rounded-xl overflow-hidden border border-brand-lightGrey bg-brand-bg relative mb-4 shadow-sm group-hover:shadow-md transition-shadow">
                                            <img 
                                                src={image.imageUrl} 
                                                alt={image.description || "Session screenshot"} 
                                                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                                            />
                                            {image.pageNumber && (
                                                <div className="absolute top-3 right-3 bg-black/60 backdrop-blur-md text-white text-[10px] font-bold px-2 py-1 rounded-full border border-white/10 shadow-sm">
                                                    PAGE {image.pageNumber}
                                                </div>
                                            )}
                                            <button 
                                                onClick={() => actions.setSessionImages(prev => prev.filter(img => img.id !== image.id))}
                                                className="absolute top-3 left-3 bg-red-500/90 hover:bg-red-600 text-white w-6 h-6 flex items-center justify-center rounded-full text-xs opacity-0 group-hover:opacity-100 transition-all shadow-lg transform -translate-x-2 group-hover:translate-x-0"
                                            >
                                                ×
                                            </button>
                                        </div>
                                        <div className="px-1">
                                            <p className="text-brand-teal text-sm leading-relaxed font-medium">
                                                {image.description || <span className="text-brand-grey italic italic-sm">No description provided</span>}
                                            </p>
                                            <div className="mt-3 pt-3 border-t border-brand-lightGrey/50 flex justify-between items-center">
                                                <span className="text-[10px] text-brand-grey font-mono uppercase tracking-widest">
                                                    {new Date(image.timestamp).toLocaleDateString()} {new Date(image.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                </span>
                                                {image.pageNumber && (
                                                    <button 
                                                        onClick={() => onReferenceClick?.(image.pageNumber!)}
                                                        className="text-[10px] font-bold text-brand-primary hover:text-brand-secondary transition-colors uppercase tracking-wider flex items-center gap-1"
                                                    >
                                                        Go to Source
                                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                                                            <path fillRule="evenodd" d="M12.293 5.293a1 1 0 011.414 0l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-2.293-2.293a1 1 0 010-1.414z" clipRule="evenodd" />
                                                        </svg>
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <div className="flex flex-col items-center justify-center py-20 text-center px-6">
                                    <div className="w-16 h-16 bg-brand-lightGrey/30 rounded-full flex items-center justify-center text-brand-grey mb-4 border border-brand-lightGrey/50 shadow-inner">
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                        </svg>
                                    </div>
                                    <span className="text-sm font-bold text-brand-teal mb-1">No captured images</span>
                                    <p className="text-xs text-brand-grey max-w-[200px] leading-relaxed">Use the camera tool in the viewer to save diagrams and screenshots.</p>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* SUMMARY TAB */}
                {activeTab === 'summary' && (
                    <div className="h-full overflow-y-auto px-4 py-6 scroll-smooth bg-transparent">
                        <div className="w-full">
                            <div className="bg-brand-surface border border-brand-lightGrey rounded-3xl p-6 shadow-sm relative overflow-hidden">
                                <div className="absolute top-0 inset-x-0 h-1 bg-brand-primary opacity-50"></div>
                                <div className="flex items-center justify-between mb-6 pb-4 border-b border-brand-lightGrey">
                                    <div className="flex items-center gap-2 no-print">
                                        <h2 className="text-sm font-bold text-brand-teal uppercase tracking-wider drop-shadow-sm">Summary</h2>
                                        {isSummaryLoading && <span className="text-xs text-brand-primary animate-pulse blur-[0.5px]">Updating...</span>}
                                    </div>
                                    <div className="flex items-center gap-2 no-print">
                                        <button
                                            onClick={() => downloadSummaryAsDocxWithImages(summary || "", sessionImages)}
                                            disabled={!summary || isSummaryLoading}
                                            className="p-2 rounded-lg bg-brand-lightGrey/50 hover:bg-brand-primary/20 text-brand-grey hover:text-brand-primary transition-all disabled:opacity-30 disabled:pointer-events-none"
                                            title="Export to Word"
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                            </svg>
                                        </button>
                                        <button
                                            onClick={() => window.print()}
                                            disabled={!summary || isSummaryLoading}
                                            className="p-2 rounded-lg bg-brand-lightGrey/50 hover:bg-brand-primary/20 text-brand-grey hover:text-brand-primary transition-all disabled:opacity-30 disabled:pointer-events-none"
                                            title="Export to PDF"
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                            </svg>
                                        </button>
                                        <button
                                            onClick={() => actions.recreateSummary ? actions.recreateSummary() : {}}
                                            disabled={isSummaryLoading}
                                            className="p-2 rounded-lg bg-brand-lightGrey/50 hover:bg-brand-primary/20 text-brand-grey hover:text-brand-primary transition-all disabled:opacity-30 disabled:pointer-events-none"
                                            title="Recreate Summary"
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" className={`h-4 w-4 ${isSummaryLoading ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                            </svg>
                                        </button>
                                    </div>
                                </div>
                                <div className="prose prose-sm max-w-none text-brand-teal font-medium print-summary-container">
                                    {summary ? (
                                        <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]} components={MarkdownComponents}>
                                            {summary}
                                        </ReactMarkdown>
                                    ) : (
                                        <div className="flex flex-col items-center justify-center py-10 text-center">
                                            {isSummaryLoading ? (
                                                <>
                                                    <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin mb-4"></div>
                                                    <p className="text-brand-grey italic">Summarizing session...</p>
                                                </>
                                            ) : (
                                                <p className="text-brand-grey italic">
                                                    {savedHighlights.length === 0 && notes.length === 0 ? "Add highlights or notes to generate a summary." : "Summary not yet generated."}
                                                </p>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Action Buttons for Plan (if any nodes present) */}
            {activeTab === 'plan' && mindMap.length > 0 && (
                <div className="p-4 border-t border-brand-lightGrey bg-brand-surface z-20 sticky bottom-0">
                    <div className="flex gap-3 items-center w-full">
                        <button 
                            onClick={() => actions.explainCurrentNode(mindMap.find(n => n.isInProgress) || mindMap[0])} 
                            className="flex-1 flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-brand-primary text-white text-xs font-bold tracking-wider hover:bg-brand-primary/90 transition-all shadow-sm border border-brand-lightGrey hover:-translate-y-0.5 transform"
                        >
                            Explain
                        </button>

                        <button 
                            onClick={() => actions.goToNextNode()} 
                            className="flex-1 flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-brand-secondary text-brand-primary dark:text-brand-surface text-xs font-bold tracking-wider hover:bg-brand-secondary/90 transition-all shadow-sm border border-brand-lightGrey hover:-translate-y-0.5 transform"
                        >
                            Next
                        </button>
                        
                        {/* Expand button and warning */}
                        {(() => {
                            const inProgressNode = mindMap.find(n => n.isInProgress);
                            const shouldShow = inProgressNode && (!inProgressNode.children || inProgressNode.children.length === 0);
                            
                            if (!shouldShow) return null;

                            const isSmallSection = (inProgressNode.pageEnd || inProgressNode.pageNumber) <= inProgressNode.pageNumber;

                            return (
                                <div className="flex flex-col gap-2 flex-1">
                                    <button
                                        onClick={() => actions.expandCurrentNode()}
                                        disabled={isMindMapLoading || isSmallSection}
                                        className="flex-1 flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-brand-teal hover:bg-brand-teal/90 text-brand-surface dark:text-brand-bg text-xs font-bold tracking-wider disabled:opacity-40 disabled:cursor-not-allowed border border-brand-lightGrey hover:-translate-y-0.5 transform whitespace-nowrap"
                                        title={isSmallSection ? "small sections can not be subdivided" : "Break this section into sub-sections for detailed reading"}
                                    >
                                        Expand
                                    </button>
                                    {isSmallSection && (
                                        <span className="text-[10px] text-orange-500 font-medium text-center uppercase tracking-tighter">
                                            small sections can not be subdivided
                                        </span>
                                    )}
                                </div>
                            );
                        })()}
                    </div>
                </div>
            )}
        </div>
    );
};

