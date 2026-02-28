import React, { useState, useEffect } from 'react';
import { SessionGroup } from '../types';

interface GroupSettingsModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (data: { name: string; isPrivate: boolean; description: string; emoji: string; backgroundImage: string }) => Promise<void>;
    initialData?: SessionGroup | null;
}

export const GroupSettingsModal: React.FC<GroupSettingsModalProps> = ({ isOpen, onClose, onSave, initialData }) => {
    const [name, setName] = useState('');
    const [isPrivate, setIsPrivate] = useState(false);
    const [description, setDescription] = useState('');
    const [emoji, setEmoji] = useState('📁');
    const [backgroundImage, setBackgroundImage] = useState('');
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setName(initialData?.name || '');
            setIsPrivate(initialData?.isPrivate || false);
            setDescription(initialData?.description || '');
            setEmoji(initialData?.emoji || '📁');
            setBackgroundImage(initialData?.backgroundImage || '');
            setIsSaving(false);
        }
    }, [isOpen, initialData]);

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name.trim()) return;
        setIsSaving(true);
        try {
            await onSave({ name, isPrivate, description, emoji, backgroundImage });
            onClose();
        } catch (error) {
            console.error("Failed to save group settings", error);
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-brand-surface rounded-xl shadow-xl w-full max-w-md overflow-hidden border border-brand-lightGrey">
                <form onSubmit={handleSubmit} className="flex flex-col">
                    <div className="p-5 border-b border-brand-lightGrey">
                        <h2 className="text-lg font-bold text-brand-teal">
                            {initialData ? 'Edit Group' : 'Create New Group'}
                        </h2>
                    </div>

                    <div className="p-5 space-y-4">
                        <div>
                            <label className="block text-xs font-semibold text-brand-grey mb-1">Group Emoji</label>
                            <input
                                type="text"
                                maxLength={2}
                                value={emoji}
                                onChange={e => setEmoji(e.target.value)}
                                className="w-16 px-3 py-2 rounded border border-brand-lightGrey bg-brand-bg text-center text-xl focus:ring-1 focus:ring-brand-teal outline-none"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-brand-grey mb-1">Group Name</label>
                            <input
                                autoFocus
                                type="text"
                                required
                                value={name}
                                onChange={e => setName(e.target.value)}
                                placeholder="E.g., Project Alpha"
                                className="w-full px-3 py-2 rounded border border-brand-lightGrey bg-brand-bg text-sm focus:ring-1 focus:ring-brand-teal outline-none text-brand-teal"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-brand-grey mb-1">Description (Provides context for AI Summaries)</label>
                            <textarea
                                value={description}
                                onChange={e => setDescription(e.target.value)}
                                placeholder="Describe the goal or context of this group..."
                                className="w-full px-3 py-2 rounded border border-brand-lightGrey bg-brand-bg text-sm focus:ring-1 focus:ring-brand-teal outline-none text-brand-teal h-24 resize-none"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-brand-grey mb-1">Background Image URL (Optional)</label>
                            <input
                                type="url"
                                value={backgroundImage}
                                onChange={e => setBackgroundImage(e.target.value)}
                                placeholder="https://example.com/image.jpg"
                                className="w-full px-3 py-2 rounded border border-brand-lightGrey bg-brand-bg text-sm focus:ring-1 focus:ring-brand-teal outline-none text-brand-teal"
                            />
                        </div>

                        <div className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                id="private-group-toggle"
                                checked={isPrivate}
                                onChange={e => setIsPrivate(e.target.checked)}
                                className="rounded text-brand-teal focus:ring-0"
                            />
                            <label htmlFor="private-group-toggle" className="text-sm text-brand-grey cursor-pointer">
                                Keep this group private
                            </label>
                        </div>
                    </div>

                    <div className="p-4 border-t border-brand-lightGrey bg-brand-bg/50 flex justify-end gap-3">
                        <button
                            type="button"
                            onClick={onClose}
                            className="text-sm font-medium text-brand-grey hover:text-brand-teal px-4 py-2 transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={!name.trim() || isSaving}
                            className="text-sm font-medium bg-brand-teal text-white px-5 py-2 rounded-lg hover:bg-brand-teal/90 disabled:opacity-50 transition-all shadow-sm"
                        >
                            {isSaving ? 'Saving...' : 'Save Group'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
