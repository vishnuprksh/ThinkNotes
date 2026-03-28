import React, { useState, useEffect } from 'react';
import { SessionGroup } from '../types';

const DEFAULT_BACKGROUNDS = [
    { label: "Purple Fluid", url: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=800&auto=format&fit=crop" },
    { label: "Gradient Abstract", url: "https://images.unsplash.com/photo-1557683316-973673baf926?q=80&w=800&auto=format&fit=crop" },
    { label: "Neon Curves", url: "https://images.unsplash.com/photo-1563089145-599997674d42?q=80&w=800&auto=format&fit=crop" },
    { label: "Abstract Shapes", url: "https://images.unsplash.com/photo-1550684848-fac1c5b4e853?q=80&w=800&auto=format&fit=crop" },
    { label: "3D Cubes", url: "https://images.unsplash.com/photo-1604871000636-074fa5117945?q=80&w=800&auto=format&fit=crop" },
    { label: "Dark Geometric", url: "https://images.unsplash.com/photo-1518640467707-6811f4a6ab73?q=80&w=800&auto=format&fit=crop" },
    { label: "Abstract Colors", url: "https://images.unsplash.com/photo-1620641788421-7a1c342ea42e?q=80&w=800&auto=format&fit=crop" },
    { label: "Light Fluid", url: "https://images.unsplash.com/photo-1507608616759-54f48f0af0ee?q=80&w=800&auto=format&fit=crop" }
];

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
                            <label className="block text-xs font-semibold text-brand-grey mb-1">Background Theme (Optional)</label>
                            <div className="grid grid-cols-5 gap-2">
                                <button
                                    type="button"
                                    onClick={() => setBackgroundImage('')}
                                    title="No Background"
                                    className={`relative aspect-video rounded-md overflow-hidden bg-brand-lightGrey/20 border-2 hover:border-brand-teal transition-all flex items-center justify-center ${
                                        !backgroundImage ? 'border-brand-teal ring-2 ring-brand-teal/30' : 'border-transparent'
                                    }`}
                                >
                                    <span className="text-brand-grey text-xs">None</span>
                                </button>
                                {DEFAULT_BACKGROUNDS.map((bg) => {
                                    const isSelected = backgroundImage === bg.url;
                                    return (
                                        <button
                                            key={bg.url}
                                            type="button"
                                            onClick={() => setBackgroundImage(bg.url)}
                                            title={bg.label}
                                            className={`relative aspect-video rounded-md overflow-hidden bg-cover bg-center border-2 hover:border-brand-teal transition-all ${
                                                isSelected ? 'border-brand-teal ring-2 ring-brand-teal/30' : 'border-transparent'
                                            }`}
                                            style={{ backgroundImage: `url(${bg.url})` }}
                                        >
                                            {isSelected && (
                                                <div className="absolute inset-0 bg-brand-teal/20" />
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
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
