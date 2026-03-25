
import React from 'react';
import { MindMapNode } from '../types';

interface MindMapViewerProps {
    nodes: MindMapNode[];
    onNodeClick: (node: MindMapNode) => void;
    onNodeDoubleClick?: (node: MindMapNode) => void;
    onToggleStatus?: (node: MindMapNode) => void;
    onExpand?: (node: MindMapNode) => void;
    isLoading?: boolean;
}

const NodeItem: React.FC<{
    node: MindMapNode,
    onNodeClick: (node: MindMapNode) => void,
    onNodeDoubleClick?: (node: MindMapNode) => void,
    onToggleStatus?: (node: MindMapNode) => void,
    onExpand?: (node: MindMapNode) => void
}> = ({ node, onNodeClick, onNodeDoubleClick, onToggleStatus, onExpand }) => {

    // Status color mapping
    const getStatusColor = (node: MindMapNode) => {
        if (node.selected) {
            return 'border-brand-teal bg-brand-lightGrey/40 dark:bg-brand-grey/30 shadow-md';
        }
        switch (node.status) {
            case 'completed': return 'border-green-500 bg-green-50 dark:bg-green-900/20';
            case 'in-progress': return 'border-blue-500 bg-blue-50 dark:bg-blue-900/20';
            case 'unlocked': return 'border-brand-teal bg-white';
            default: return 'border-brand-lightGrey bg-brand-bg opacity-70 hover:opacity-100';
        }
    };

    const isLocked = node.status === 'locked';
    const depth = node.depth || 1;
    const hasChildren = node.children && node.children.length > 0;

    return (
        <div 
            className="relative"
            style={{ 
                marginLeft: depth > 1 ? `${(depth - 1) * 1.5}rem` : 0,
            }}
        >
            <div
                className={`
                    mb-4 p-4 rounded-lg border-l-4 shadow-sm transition-all cursor-pointer hover:shadow-md
                    ${getStatusColor(node)}
                    ${depth > 1 ? 'border-opacity-50 scale-[0.98] -mt-2' : ''}
                `}
                onClick={() => onNodeClick(node)}
                onDoubleClick={() => onNodeDoubleClick?.(node)}
            >
                <div className="flex justify-between items-start">
                    <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                            {node.numberLabel && (
                                <span className="text-[10px] font-mono bg-brand-teal/10 text-brand-teal px-1.5 py-0.5 rounded border border-brand-teal/20">
                                    {node.numberLabel}
                                </span>
                            )}
                            {onToggleStatus && (
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onToggleStatus(node);
                                    }}
                                    className={`
                                        w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all
                                        ${node.status === 'completed' 
                                            ? 'bg-green-500 border-green-500 text-white' 
                                            : 'bg-white/10 border-brand-lightGrey/50 text-transparent hover:border-brand-primary group-hover:border-brand-primary'
                                        }
                                    `}
                                    title={node.status === 'completed' ? "Mark as incomplete" : "Mark as completed"}
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                    </svg>
                                </button>
                            )}
                            <h3 className="font-bold text-sm text-brand-teal">
                                {node.title}
                            </h3>
                            {node.status === 'in-progress' && (
                                <span className="relative flex h-2 w-2">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-brand-grey line-clamp-2">
                            {node.description}
                        </p>
                    </div>

                    <div className="flex flex-col items-end gap-2 ml-2">
                        <span className="text-[10px] font-mono bg-brand-surface px-1.5 py-0.5 rounded border border-brand-lightGrey text-brand-grey">
                            {node.pageEnd && node.pageEnd > node.pageNumber
                                ? `P.${node.pageNumber}–${node.pageEnd}`
                                : `P.${node.pageNumber}`}
                        </span>
                        {hasChildren && (
                            <span className="text-[10px] text-brand-teal bg-brand-teal/10 px-1.5 py-0.5 rounded border border-brand-teal/20">
                                {node.children!.length} sub-sections
                            </span>
                        )}
                        {!hasChildren && onExpand && node.status === 'in-progress' && (
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onNodeClick(node);
                                    onExpand(node);
                                }}
                                className="mt-1 text-[10px] font-bold text-brand-primary hover:text-brand-secondary transition-colors uppercase tracking-wider flex items-center gap-1 bg-brand-primary/10 px-2 py-1 rounded-md border border-brand-primary/20 animate-pulse hover:animate-none"
                                title="Expand current session"
                            >
                                Expand
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
                                </svg>
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* Render children recursively */}
            {hasChildren && (
                <div className="space-y-2 mt-2">
                    {node.children!.map(child => (
                        <NodeItem
                            key={child.id}
                            node={child}
                            onNodeClick={onNodeClick}
                            onNodeDoubleClick={onNodeDoubleClick}
                            onToggleStatus={onToggleStatus}
                            onExpand={onExpand}
                        />
                    ))}
                </div>
            )}
        </div>
    );
};

export const MindMapViewer: React.FC<MindMapViewerProps> = ({
    nodes,
    onNodeClick,
    onNodeDoubleClick,
    onToggleStatus,
    onExpand,
    isLoading
}) => {

    if (!nodes || nodes.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center h-full p-8 text-center text-brand-grey">
                {isLoading ? (
                    <div className="flex flex-col items-center gap-3">
                        <div className="w-6 h-6 border-2 border-brand-teal border-t-transparent rounded-full animate-spin"></div>
                        <p className="text-sm">Building Learning Plan...</p>
                    </div>
                ) : (
                    <>
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 mb-4 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                        </svg>
                        <p className="text-sm">Start Teaching to generate a Plan.</p>
                    </>
                )}
            </div>
        );
    }

    return (
        <div className="h-full overflow-y-auto px-4 py-6 scroll-smooth bg-brand-surface">
            <div className="max-w-xl mx-auto pb-10">
                <div className="mb-6 flex items-center justify-between">
                    <h2 className="text-sm font-bold text-brand-teal uppercase tracking-wider">
                        Learning Plan
                    </h2>
                    {isLoading && (
                        <span className="text-xs text-brand-grey animate-pulse">Updating...</span>
                    )}
                </div>

                <div className="space-y-2">
                    {nodes.map(node => (
                        <NodeItem
                            key={node.id}
                            node={node}
                            onNodeClick={onNodeClick}
                            onNodeDoubleClick={onNodeDoubleClick}
                            onToggleStatus={onToggleStatus}
                            onExpand={onExpand}
                        />
                    ))}
                </div>
            </div>
        </div>
    );
};
