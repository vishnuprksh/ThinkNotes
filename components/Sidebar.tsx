import React from 'react';
import { ChatInterface } from './ChatInterface';

interface SidebarProps {
    width: number;
    isMobile: boolean;
    isOpen: boolean;
    isRight: boolean;
    onClose: () => void;
    onNewChat: () => void;
    onReferenceClick: (page: number, snippet?: string) => void;
    onSourceClick: (title: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ 
    width, isMobile, isOpen, isRight, onClose, 
    onNewChat, onReferenceClick, onSourceClick 
}) => {
    return (
        <div 
            style={{ width: isMobile ? '100%' : width }}
            className={`flex-shrink-0 bg-brand-bg dark:bg-zinc-950 ${isRight ? 'border-l' : 'border-r'} border-brand-lightGrey dark:border-zinc-800 flex flex-col fixed md:static ${isRight ? 'right-0' : 'left-0'} bottom-0 top-12 md:top-0 z-20 transition-transform duration-300 transform ${isOpen ? 'translate-x-0 md:transform-none' : (isRight ? 'translate-x-full' : '-translate-x-full') + ' md:hidden'}`}
        >
            <div className="md:hidden px-4 py-2 border-b border-brand-lightGrey dark:border-zinc-800 flex items-center bg-brand-surface dark:bg-zinc-900">
                <button onClick={onClose} className="text-brand-grey dark:text-zinc-400 flex items-center gap-1 text-sm">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                    Close Chat
                </button>
            </div>

            <ChatInterface 
                onNewChat={onNewChat}
                onReferenceClick={onReferenceClick}
                onSourceClick={onSourceClick}
            />
        </div>
    );
};
