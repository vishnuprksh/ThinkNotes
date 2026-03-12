
import React from 'react';
import { MindMapNode } from '../types';

interface MindMapViewerProps {
    nodes: MindMapNode[];
    onNodeClick: (node: MindMapNode) => void;
    onToggleStatus?: (node: MindMapNode) => void;
    onExpandNode?: (node: MindMapNode) => void;
    isLoading?: boolean;
}

const NodeItem: React.FC<{
    node: MindMapNode,
    depth: number,
    onNodeClick: (node: MindMapNode) => void,
    onToggleStatus?: (node: MindMapNode) => void
}> = ({ node, depth, onNodeClick, onToggleStatus }) => {

    // Status color mapping
    const getStatusColor = (status: string) => {
        switch (status) {
            case 'completed': return 'border-green-500 bg-green-50 dark:bg-green-900/20';
            case 'in-progress': return 'border-blue-500 bg-blue-50 dark:bg-blue-900/20';
            case 'unlocked': return 'border-brand-teal bg-white';
            default: return 'border-brand-lightGrey bg-brand-bg opacity-70 hover:opacity-100';
        }
    };

    const isLocked = node.status === 'locked';

    return (
        <div className="relative">
            {/* Connection Line */}
            {depth > 0 && (
                <div
                    className="absolute border-l-2 border-brand-lightGrey"
                    style={{
                        left: '-20px',
                        top: '0',
                        bottom: '50%',
                        height: '100%'
                    }}
                />
            )}
            {depth > 0 && (
                <div
                    className="absolute border-t-2 border-brand-lightGrey"
                    style={{
                        left: '-20px',
                        top: '50%',
                        width: '20px'
                    }}
                />
            )}

            <div
                className={`
                    mb-4 p-4 rounded-lg border-l-4 shadow-sm transition-all cursor-pointer hover:shadow-md
                    ${getStatusColor(node.status)}
                `}
                style={{ marginLeft: depth > 0 ? '0' : '0' }}
                onClick={() => onNodeClick(node)}
            >
                <div className="flex justify-between items-start">
                    <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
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
                    </div>
                </div>
            </div>

            {/* Recursive Children */}
            {node.children && node.children.length > 0 && (
                <div className="ml-8 border-l-2 border-brand-lightGrey pl-4">
                    {node.children.map((child) => (
                        <NodeItem
                            key={child.id}
                            node={child}
                            depth={depth + 1}
                            onNodeClick={onNodeClick}
                            onToggleStatus={onToggleStatus}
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
    onToggleStatus,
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
                            depth={0}
                            onNodeClick={onNodeClick}
                            onToggleStatus={onToggleStatus}
                        />
                    ))}
                </div>
            </div>
        </div>
    );
};
