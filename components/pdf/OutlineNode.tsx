import React from 'react';
import { PDFOutlineItem } from '../../types';

interface OutlineNodeProps {
    item: PDFOutlineItem;
    onJump: (page: number) => void;
}

export const OutlineNode: React.FC<OutlineNodeProps> = ({ item, onJump }) => {
    return (
        <div className="text-sm">
            <button 
                onClick={() => item.pageNumber && onJump(item.pageNumber)}
                className={`w-full text-left py-1.5 px-2 hover:bg-brand-lightGrey dark:hover:bg-zinc-800 rounded transition-colors text-brand-teal dark:text-zinc-300 ${!item.pageNumber ? 'cursor-default font-semibold' : ''}`}
                disabled={!item.pageNumber}
            >
                {item.title}
            </button>
            {item.items && item.items.length > 0 && (
                <div className="ml-4 border-l border-brand-lightGrey dark:border-zinc-800">
                    {item.items.map((sub, i) => (
                        <OutlineNode key={i} item={sub} onJump={onJump} />
                    ))}
                </div>
            )}
        </div>
    );
};
