import React from 'react';
import { SessionGroup } from '../types';

interface GroupSelectionModalProps {
    isOpen: boolean;
    onClose: () => void;
    groups: SessionGroup[];
    onConfirm: (groupId: string | 'all_shared' | 'NEW_GROUP') => void;
    title?: string;
    description?: string;
    showBrainstormOption?: boolean;
}

export const GroupSelectionModal: React.FC<GroupSelectionModalProps> = ({
    isOpen,
    onClose,
    groups,
    onConfirm,
    title = "Start Brainstorming",
    description = "Select the scope of knowledge to synthesize.",
    showBrainstormOption = true
}) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-brand-surface rounded-xl shadow-xl w-full max-w-md overflow-hidden border border-brand-lightGrey">
                <div className="p-5 border-b border-brand-lightGrey">
                    <h2 className="text-lg font-bold text-brand-teal">{title}</h2>
                    <p className="text-sm text-brand-grey mt-1">{description}</p>
                </div>

                <div className="p-4 space-y-2">
                    {/* Option 1: All Shared */}
                    {showBrainstormOption && (
                        <>
                            <button
                                onClick={() => onConfirm('all_shared')}
                                className="w-full flex items-start p-3 rounded-lg border border-brand-lightGrey hover:bg-brand-bg transition-colors text-left"
                            >
                                <div className="p-2 bg-indigo-100/30 rounded-lg mr-4 text-indigo-600 dark:text-indigo-400">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                                    </svg>
                                </div>
                                <div>
                                    <h3 className="font-semibold text-brand-teal">All Shared Knowledge</h3>
                                    <p className="text-xs text-brand-grey mt-0.5">Includes General and all public groups.</p>
                                </div>
                            </button>

                            <div className="relative py-2">
                                <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-brand-lightGrey"></span></div>
                                <div className="relative flex justify-center text-xs uppercase"><span className="bg-brand-surface px-2 text-brand-grey">Or Select a Group</span></div>
                            </div>
                        </>
                    )}

                    <div className="max-h-60 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                        {/* General Group */}
                        <button
                            onClick={() => onConfirm('general')}
                            className="w-full flex items-center p-3 rounded-lg border border-brand-lightGrey hover:bg-brand-bg transition-colors text-left"
                        >
                            <span className="w-2 h-2 rounded-full bg-gray-400 mr-3"></span>
                            <span className="text-sm font-medium text-brand-teal">General</span>
                        </button>

                        {groups.map(group => (
                            <button
                                key={group.id}
                                onClick={() => onConfirm(group.id)}
                                className="w-full flex items-center justify-between p-3 rounded-lg border border-brand-lightGrey hover:bg-brand-bg transition-colors text-left"
                            >
                                <div className="flex items-center">
                                    <span className={`w-2 h-2 rounded-full mr-3 ${group.isPrivate ? 'bg-orange-400' : 'bg-green-400'}`}></span>
                                    <span className="text-sm font-medium text-brand-teal">{group.name}</span>
                                </div>
                                {group.isPrivate && <span className="text-[10px] uppercase bg-brand-lightGrey px-1.5 rounded text-brand-grey">Private</span>}
                            </button>
                        ))}
                    </div>

                    <div className="relative py-2">
                        <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-brand-lightGrey"></span></div>
                    </div>

                    <button
                        onClick={() => onConfirm('NEW_GROUP')}
                        className="w-full flex items-center justify-center p-3 rounded-lg border border-brand-teal text-brand-teal hover:bg-brand-teal hover:text-white transition-colors text-sm font-semibold"
                    >
                        + Create New Group
                    </button>
                </div>

                <div className="p-4 border-t border-brand-lightGrey bg-brand-bg/50 flex justify-end">
                    <button onClick={onClose} className="text-sm font-medium text-brand-grey hover:text-brand-teal px-4 py-2">Cancel</button>
                </div>
            </div>
        </div>
    );
};