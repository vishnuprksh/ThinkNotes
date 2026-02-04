import React from 'react';
import { Icons } from './EditorIcons';

export const EditorToolbar = ({ onAction, onImageUpload }: { onAction: (cmd: string, val?: string) => void, onImageUpload: () => void }) => {
    return (
        <div className="sticky top-0 z-10 w-full flex items-center gap-1 px-6 md:px-12 py-3 bg-brand-bg/95 dark:bg-zinc-950/95 backdrop-blur-sm border-b border-brand-lightGrey dark:border-zinc-800 mb-6 transition-all">
            <button onClick={() => onAction('formatBlock', 'H1')} className="p-1.5 hover:bg-brand-lightGrey dark:hover:bg-zinc-800 rounded transition-colors text-brand-teal dark:text-zinc-300" title="Heading 1"><Icons.H1/></button>
            <button onClick={() => onAction('formatBlock', 'H2')} className="p-1.5 hover:bg-brand-lightGrey dark:hover:bg-zinc-800 rounded transition-colors text-brand-teal dark:text-zinc-300" title="Heading 2"><Icons.H2/></button>
            <button onClick={() => onAction('formatBlock', 'P')} className="p-1.5 hover:bg-brand-lightGrey dark:hover:bg-zinc-800 rounded transition-colors text-brand-teal dark:text-zinc-300" title="Normal Text"><Icons.Text/></button>
            
            <div className="w-px h-4 bg-brand-lightGrey dark:bg-zinc-800 mx-1"></div>
            
            <button onClick={() => onAction('bold')} className="p-1.5 hover:bg-brand-lightGrey dark:hover:bg-zinc-800 rounded transition-colors text-brand-teal dark:text-zinc-300" title="Bold"><Icons.Bold/></button>
            <button onClick={() => onAction('italic')} className="p-1.5 hover:bg-brand-lightGrey dark:hover:bg-zinc-800 rounded transition-colors text-brand-teal dark:text-zinc-300" title="Italic"><Icons.Italic/></button>
            <button onClick={() => onAction('underline')} className="p-1.5 hover:bg-brand-lightGrey dark:hover:bg-zinc-800 rounded transition-colors text-brand-teal dark:text-zinc-300" title="Underline"><Icons.Underline/></button>
            
            <div className="w-px h-4 bg-brand-lightGrey dark:bg-zinc-800 mx-1"></div>
            
            <button onClick={() => onAction('insertUnorderedList')} className="p-1.5 hover:bg-brand-lightGrey dark:hover:bg-zinc-800 rounded transition-colors text-brand-teal dark:text-zinc-300" title="Bullet List"><Icons.List/></button>
            <button onClick={() => onAction('insertOrderedList')} className="p-1.5 hover:bg-brand-lightGrey dark:hover:bg-zinc-800 rounded transition-colors text-brand-teal dark:text-zinc-300" title="Numbered List"><Icons.Number/></button>
            <button onClick={() => onAction('formatBlock', 'BLOCKQUOTE')} className="p-1.5 hover:bg-brand-lightGrey dark:hover:bg-zinc-800 rounded transition-colors text-brand-teal dark:text-zinc-300" title="Quote"><Icons.Quote/></button>
            <button onClick={() => onAction('formatBlock', 'PRE')} className="p-1.5 hover:bg-brand-lightGrey dark:hover:bg-zinc-800 rounded transition-colors text-brand-teal dark:text-zinc-300" title="Code Block"><Icons.Code/></button>
            
            <div className="w-px h-4 bg-brand-lightGrey dark:bg-zinc-800 mx-1"></div>
            
            <button onClick={onImageUpload} className="p-1.5 hover:bg-brand-lightGrey dark:hover:bg-zinc-800 rounded transition-colors text-brand-teal dark:text-zinc-300" title="Insert Image"><Icons.Image/></button>
        </div>
    );
};
