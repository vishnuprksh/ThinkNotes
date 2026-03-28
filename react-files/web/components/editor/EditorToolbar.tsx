import React from 'react';
import { Icons } from './EditorIcons';

export const EditorToolbar = ({ onAction, onImageUpload }: { onAction: (cmd: string, val?: string) => void, onImageUpload: () => void }) => {
    return (
        <div className="sticky top-0 z-10 w-full flex items-center gap-1 px-6 md:px-12 py-3 bg-brand-bg/95 backdrop-blur-sm border-b border-brand-lightGrey mb-6 transition-all">
            <button onClick={() => onAction('formatBlock', 'H1')} className="p-1.5 hover:bg-brand-lightGrey rounded transition-colors text-brand-teal" title="Heading 1"><Icons.H1/></button>
            <button onClick={() => onAction('formatBlock', 'H2')} className="p-1.5 hover:bg-brand-lightGrey rounded transition-colors text-brand-teal" title="Heading 2"><Icons.H2/></button>
            <button onClick={() => onAction('formatBlock', 'P')} className="p-1.5 hover:bg-brand-lightGrey rounded transition-colors text-brand-teal" title="Normal Text"><Icons.Text/></button>
            
            <div className="w-px h-4 bg-brand-lightGrey mx-1"></div>
            
            <button onClick={() => onAction('bold')} className="p-1.5 hover:bg-brand-lightGrey rounded transition-colors text-brand-teal" title="Bold"><Icons.Bold/></button>
            <button onClick={() => onAction('italic')} className="p-1.5 hover:bg-brand-lightGrey rounded transition-colors text-brand-teal" title="Italic"><Icons.Italic/></button>
            <button onClick={() => onAction('underline')} className="p-1.5 hover:bg-brand-lightGrey rounded transition-colors text-brand-teal" title="Underline"><Icons.Underline/></button>
            
            <div className="w-px h-4 bg-brand-lightGrey mx-1"></div>
            
            <button onClick={() => onAction('insertUnorderedList')} className="p-1.5 hover:bg-brand-lightGrey rounded transition-colors text-brand-teal" title="Bullet List"><Icons.List/></button>
            <button onClick={() => onAction('insertOrderedList')} className="p-1.5 hover:bg-brand-lightGrey rounded transition-colors text-brand-teal" title="Numbered List"><Icons.Number/></button>
            <button onClick={() => onAction('formatBlock', 'BLOCKQUOTE')} className="p-1.5 hover:bg-brand-lightGrey rounded transition-colors text-brand-teal" title="Quote"><Icons.Quote/></button>
            <button onClick={() => onAction('formatBlock', 'PRE')} className="p-1.5 hover:bg-brand-lightGrey rounded transition-colors text-brand-teal" title="Code Block"><Icons.Code/></button>
            <button onClick={() => onAction('insertHorizontalRule')} className="p-1.5 hover:bg-brand-lightGrey rounded transition-colors text-brand-teal" title="Page Break"><Icons.Divider/></button>
            
            <div className="w-px h-4 bg-brand-lightGrey mx-1"></div>
            
            <button onClick={onImageUpload} className="p-1.5 hover:bg-brand-lightGrey rounded transition-colors text-brand-teal" title="Insert Image"><Icons.Image/></button>
        </div>
    );
};
