import React, { useEffect, useState } from 'react';
import { Icons } from './EditorIcons';

interface SlashMenuProps {
    position: { x: number, y: number } | null;
    onSelect: (command: string) => void;
    onClose: () => void;
    filterText: string;
}

const SLASH_COMMANDS = [
    { id: 'h1', label: 'Heading 1', icon: Icons.H1, desc: 'Big section heading' },
    { id: 'h2', label: 'Heading 2', icon: Icons.H2, desc: 'Medium section heading' },
    { id: 'h3', label: 'Heading 3', icon: Icons.H3, desc: 'Small section heading' },
    { id: 'p', label: 'Text', icon: Icons.Text, desc: 'Start writing with plain text' },
    { id: 'ul', label: 'Bullet List', icon: Icons.List, desc: 'Create a simple bulleted list' },
    { id: 'ol', label: 'Numbered List', icon: Icons.Number, desc: 'Create a list with numbering' },
    { id: 'quote', label: 'Quote', icon: Icons.Quote, desc: 'Capture a quote' },
    { id: 'code', label: 'Code', icon: Icons.Code, desc: 'Capture a code snippet' },
    { id: 'image', label: 'Image', icon: Icons.Image, desc: 'Upload an image' },
    { id: 'hr', label: 'Divider', icon: Icons.Divider, desc: 'Visually divide blocks' },
];

export const SlashMenu: React.FC<SlashMenuProps> = ({ position, onSelect, onClose, filterText }) => {
    const [selectedIndex, setSelectedIndex] = useState(0);
    const filteredCommands = SLASH_COMMANDS.filter(cmd => 
        cmd.label.toLowerCase().includes(filterText.toLowerCase())
    );

    useEffect(() => {
        setSelectedIndex(0);
    }, [filterText]);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIndex(prev => (prev + 1) % filteredCommands.length);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIndex(prev => (prev - 1 + filteredCommands.length) % filteredCommands.length);
            } else if (e.key === 'Enter') {
                e.preventDefault();
                if (filteredCommands[selectedIndex]) {
                    onSelect(filteredCommands[selectedIndex].id);
                }
            } else if (e.key === 'Escape') {
                onClose();
            }
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [filteredCommands, selectedIndex, onSelect, onClose]);

    if (!position || filteredCommands.length === 0) return null;

    return (
        <div 
            className="fixed z-50 w-72 bg-white rounded-lg shadow-xl border border-gray-200 overflow-hidden animate-in fade-in zoom-in-95 duration-100"
            style={{ top: position.y + 24, left: position.x }}
        >
            <div className="text-[10px] font-semibold text-gray-500 uppercase px-3 py-2 bg-gray-50/50">
                Basic blocks
            </div>
            <div className="max-h-64 overflow-y-auto py-1">
                {filteredCommands.map((cmd, idx) => (
                    <button
                        key={cmd.id}
                        onClick={() => onSelect(cmd.id)}
                        className={`w-full text-left px-3 py-2 flex items-center gap-3 transition-colors ${idx === selectedIndex ? 'bg-brand-bg' : 'hover:bg-gray-50'}`}
                    >
                        <div className="w-10 h-10 border border-gray-200 rounded bg-white flex items-center justify-center shrink-0 text-gray-600">
                            <cmd.icon />
                        </div>
                        <div>
                            <div className="text-sm font-medium text-gray-800 dark:text-gray-200">{cmd.label}</div>
                            <div className="text-xs text-gray-500 dark:text-gray-500 truncate">{cmd.desc}</div>
                        </div>
                    </button>
                ))}
            </div>
        </div>
    );
};
