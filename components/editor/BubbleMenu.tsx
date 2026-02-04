import React from 'react';
import { Icons } from './EditorIcons';

export const BubbleMenu = ({ position, onAction }: { position: { x: number, y: number }, onAction: (cmd: string) => void }) => {
    return (
        <div 
            className="fixed z-50 flex items-center gap-1 p-1 bg-black/90 text-white rounded shadow-lg animate-in fade-in zoom-in-95 duration-200 transform -translate-x-1/2 -translate-y-full"
            style={{ left: position.x, top: position.y - 10 }}
        >
            <button onClick={() => onAction('bold')} className="p-1.5 hover:bg-white/20 rounded transition-colors"><Icons.Bold/></button>
            <button onClick={() => onAction('italic')} className="p-1.5 hover:bg-white/20 rounded transition-colors"><Icons.Italic/></button>
            <button onClick={() => onAction('underline')} className="p-1.5 hover:bg-white/20 rounded transition-colors"><Icons.Underline/></button>
            <div className="w-px h-4 bg-white/20 mx-1"></div>
            <button onClick={() => onAction('highlight')} className="p-1.5 hover:bg-brand-peach/50 text-brand-peach rounded transition-colors flex items-center gap-1">
                <Icons.Highlight/>
                <span className="text-xs font-bold">Save</span>
            </button>
        </div>
    );
};
