import React from 'react';
import { SessionGroup } from '../types';

interface GroupSelectionModalProps {
    isOpen: boolean;
    onClose: () => void;
    groups: SessionGroup[];
    onConfirm: (groupId: string | 'all_shared') => void;
}

export const GroupSelectionModal: React.FC<GroupSelectionModalProps> = ({ 
    isOpen, 
    onClose, 
    groups, 
    onConfirm 
}) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-brand-surface dark:bg-zinc-900 rounded-xl shadow-xl w-full max-w-md overflow-hidden border border-brand-lightGrey dark:border-zinc-800">
                <div className="p-5 border-b border-brand-lightGrey dark:border-zinc-800">
                    <h2 className="text-lg font-bold text-brand-teal dark:text-white">Start Brainstorming</h2>
                    <p className="text-sm text-brand-grey dark:text-zinc-500 mt-1">Select the scope of knowledge to synthesize.</p>
                </div>
                
                <div className="p-4 space-y-2">
                    {/* Option 1: All Shared */}
                    <button
                        onClick={() => onConfirm('all_shared')}
                        className="w-full flex items-start p-3 rounded-lg border border-brand-lightGrey dark:border-zinc-700 hover:bg-brand-bg dark:hover:bg-zinc-800 transition-colors text-left"
                    >
                        <div className="p-2 bg-indigo-100 dark:bg-indigo-900/30 rounded-lg mr-4 text-indigo-600 dark:text-indigo-400">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                            </svg>
                        </div>
                        <div>
                            <h3 className="font-semibold text-brand-teal dark:text-zinc-200">All Shared Knowledge</h3>
                            <p className="text-xs text-brand-grey dark:text-zinc-500 mt-0.5">Includes General and all public groups.</p>
                        </div>
                    </button>

                    <div className="relative py-2">
                        <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-brand-lightGrey dark:border-zinc-800"></span></div>
                        <div className="relative flex justify-center text-xs uppercase"><span className="bg-brand-surface dark:bg-zinc-900 px-2 text-brand-grey dark:text-zinc-500">Or Select a Group</span></div>
                    </div>

                    <div className="max-h-60 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                         {/* General Group */}
                         <button
                            onClick={() => onConfirm('general')}
                            className="w-full flex items-center p-3 rounded-lg border border-brand-lightGrey dark:border-zinc-700 hover:bg-brand-bg dark:hover:bg-zinc-800 transition-colors text-left"
                        >
                             <span className="w-2 h-2 rounded-full bg-gray-400 mr-3"></span>
                             <span className="text-sm font-medium text-brand-teal dark:text-zinc-300">General</span>
                        </button>

                        {groups.map(group => (
                            <button
                                key={group.id}
                                onClick={() => onConfirm(group.id)}
                                className="w-full flex items-center justify-between p-3 rounded-lg border border-brand-lightGrey dark:border-zinc-700 hover:bg-brand-bg dark:hover:bg-zinc-800 transition-colors text-left"
                            >
                                <div className="flex items-center">
                                    <span className={`w-2 h-2 rounded-full mr-3 ${group.isPrivate ? 'bg-orange-400' : 'bg-green-400'}`}></span>
                                    <span className="text-sm font-medium text-brand-teal dark:text-zinc-300">{group.name}</span>
                                </div>
                                {group.isPrivate && <span className="text-[10px] uppercase bg-brand-lightGrey dark:bg-zinc-800 px-1.5 rounded text-brand-grey">Private</span>}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="p-4 border-t border-brand-lightGrey dark:border-zinc-800 bg-brand-bg/50 dark:bg-zinc-950/50 flex justify-end">
                    <button onClick={onClose} className="text-sm font-medium text-brand-grey hover:text-brand-teal dark:text-zinc-500 dark:hover:text-zinc-300 px-4 py-2">Cancel</button>
                </div>
            </div>
        </div>
    );
};