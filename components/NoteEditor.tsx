import React, { useRef, useEffect, useState } from 'react';
import { SlashMenu } from './editor/SlashMenu';
import { BubbleMenu } from './editor/BubbleMenu';
import { EditorToolbar } from './editor/EditorToolbar';

interface NoteEditorProps {
    content: string;
    onChange: (content: string) => void;
    title: string;
    onTitleChange: (title: string) => void;
    activeHighlight?: string;
    savedHighlights: Array<{ page: number, text: string }>;
    onToggleHighlight: (text: string, page: number) => void;
}

export const NoteEditor: React.FC<NoteEditorProps> = ({
    content,
    onChange,
    title,
    onTitleChange,
    activeHighlight,
    onToggleHighlight
}) => {
    const editorRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [slashMenu, setSlashMenu] = useState<{ x: number, y: number, filter: string } | null>(null);
    const [bubbleMenu, setBubbleMenu] = useState<{ x: number, y: number } | null>(null);
    const [lastSelectionRange, setLastSelectionRange] = useState<Range | null>(null);

    useEffect(() => {
        if (editorRef.current && content && !editorRef.current.innerHTML) {
            editorRef.current.innerHTML = content;
        }
    }, []);

    const handleInput = (e: React.FormEvent<HTMLDivElement>) => {
        if (!editorRef.current) return;

        const selection = window.getSelection();
        if (!selection || selection.rangeCount === 0) {
            onChange(editorRef.current.innerHTML);
            return;
        }

        const range = selection.getRangeAt(0);
        const node = selection.anchorNode;

        if (node && node.nodeType === Node.TEXT_NODE && node.textContent) {
            const text = node.textContent;

            const blockRules = [
                { pattern: /^#\s$/, command: 'formatBlock', value: 'H1' },
                { pattern: /^##\s$/, command: 'formatBlock', value: 'H2' },
                { pattern: /^###\s$/, command: 'formatBlock', value: 'H3' },
                { pattern: /^>\s$/, command: 'formatBlock', value: 'BLOCKQUOTE' },
                { pattern: /^-\s$/, command: 'insertUnorderedList', value: null },
                { pattern: /^\*\s$/, command: 'insertUnorderedList', value: null },
                { pattern: /^1\.\s$/, command: 'insertOrderedList', value: null },
                { pattern: /^```\s$/, command: 'formatBlock', value: 'PRE' },
            ];

            for (const rule of blockRules) {
                if (text.match(rule.pattern)) {
                    const rangeToDelete = document.createRange();
                    rangeToDelete.selectNodeContents(node);
                    selection.removeAllRanges();
                    selection.addRange(rangeToDelete);
                    document.execCommand('delete');

                    if (rule.command === 'formatBlock') {
                        document.execCommand(rule.command, false, rule.value as string);
                    } else {
                        document.execCommand(rule.command, false);
                    }

                    onChange(editorRef.current.innerHTML);
                    return;
                }
            }

            const inlineRules = [
                { pattern: /\*\*([^*]+)\*\*$/, tag: 'b' },
                { pattern: /\*([^*]+)\*$/, tag: 'i' },
                { pattern: /`([^`]+)`$/, tag: 'code' },
                { pattern: /__([^_]+)__$/, tag: 'u' },
                { pattern: /~~([^~]+)~~$/, tag: 'strike' }
            ];

            const caretOffset = range.endOffset;
            const textBeforeCaret = text.substring(0, caretOffset);

            for (const rule of inlineRules) {
                const match = textBeforeCaret.match(rule.pattern);
                if (match) {
                    const fullMatch = match[0];
                    const content = match[1];
                    const matchIndex = match.index!;

                    const startRange = document.createRange();
                    startRange.setStart(node, matchIndex);
                    startRange.setEnd(node, matchIndex + fullMatch.length);

                    selection.removeAllRanges();
                    selection.addRange(startRange);

                    let replacementHtml = `<${rule.tag}>${content}</${rule.tag}>`;
                    if (rule.tag === 'code') {
                        replacementHtml = `<code class="bg-gray-200 dark:bg-zinc-800 rounded px-1 font-mono text-sm text-red-500">${content}</code>\u00A0`;
                    }

                    document.execCommand('insertHTML', false, replacementHtml);
                    selection.collapseToEnd();
                    onChange(editorRef.current.innerHTML);
                    return;
                }
            }

            if (text.match(/^---\s$/)) {
                const rangeToDelete = document.createRange();
                rangeToDelete.selectNodeContents(node);
                selection.removeAllRanges();
                selection.addRange(rangeToDelete);
                document.execCommand('delete');
                document.execCommand('insertHorizontalRule');
                document.execCommand('insertParagraph');
                onChange(editorRef.current.innerHTML);
                return;
            }
        }

        if (node && node.nodeType === Node.TEXT_NODE) {
            const text = node.textContent || '';
            const match = text.match(/\/(\w*)$/);

            if (match) {
                const rect = range.getBoundingClientRect();
                let x = rect.left;
                let y = rect.bottom;
                if (rect.width === 0 && rect.height === 0) {
                    const parentRect = node.parentElement?.getBoundingClientRect();
                    if (parentRect) {
                        x = parentRect.left;
                        y = parentRect.bottom;
                    }
                }

                setSlashMenu({
                    x: x,
                    y: y,
                    filter: match[1]
                });
                setLastSelectionRange(range.cloneRange());
            } else {
                setSlashMenu(null);
            }
        }

        onChange(editorRef.current.innerHTML);
    };

    const handleMouseUp = () => {
        const selection = window.getSelection();
        if (!selection || selection.isCollapsed) {
            setBubbleMenu(null);
            return;
        }

        if (!editorRef.current?.contains(selection.anchorNode)) return;

        const range = selection.getRangeAt(0);
        const rect = range.getBoundingClientRect();

        setBubbleMenu({
            x: rect.left + (rect.width / 2),
            y: rect.top
        });
        setLastSelectionRange(range);
    };

    const exec = (command: string, value?: string) => {
        document.execCommand(command, false, value);
        editorRef.current?.focus();
        if (editorRef.current) onChange(editorRef.current.innerHTML);
    };

    const handleSlashAction = (id: string) => {
        if (lastSelectionRange) {
            const selection = window.getSelection();
            selection?.removeAllRanges();
            selection?.addRange(lastSelectionRange);

            const textNode = lastSelectionRange.startContainer;
            if (textNode.nodeType === Node.TEXT_NODE && textNode.textContent) {
                const slashIndex = textNode.textContent.lastIndexOf('/');
                if (slashIndex !== -1) {
                    const rangeToDelete = document.createRange();
                    rangeToDelete.setStart(textNode, slashIndex);
                    rangeToDelete.setEnd(textNode, textNode.textContent.length);
                    rangeToDelete.deleteContents();
                }
            }
        }

        switch (id) {
            case 'h1': exec('formatBlock', 'H1'); break;
            case 'h2': exec('formatBlock', 'H2'); break;
            case 'h3': exec('formatBlock', 'H3'); break;
            case 'p': exec('formatBlock', 'P'); break;
            case 'ul': exec('insertUnorderedList'); break;
            case 'ol': exec('insertOrderedList'); break;
            case 'quote': exec('formatBlock', 'BLOCKQUOTE'); break;
            case 'code': exec('formatBlock', 'PRE'); break;
            case 'hr': exec('insertHorizontalRule'); break;
            case 'image': fileInputRef.current?.click(); break;
        }

        setSlashMenu(null);
    };

    const handleBubbleAction = (cmd: string) => {
        if (cmd === 'highlight') {
            document.execCommand('hiliteColor', false, '#f0caa4');
            const selection = window.getSelection();
            if (selection) onToggleHighlight(selection.toString(), 1);
        } else {
            exec(cmd);
        }
        setBubbleMenu(null);
    };

    const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (ev) => {
                if (ev.target?.result) {
                    const imgHtml = `<img src="${ev.target.result}" class="max-w-full rounded-lg my-4 shadow-sm" />`;
                    exec('insertHTML', imgHtml);
                }
            };
            reader.readAsDataURL(file);
        }
    };

    useEffect(() => {
        if (activeHighlight && editorRef.current) {
            // Placeholder for scrolling logic
        }
    }, [activeHighlight]);

    return (
        <div className="flex-1 flex flex-col h-full bg-brand-bg dark:bg-zinc-950 overflow-hidden relative cursor-text" onClick={() => editorRef.current?.focus()}>
            <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleImageUpload} />

            <div className="flex-1 overflow-y-auto overflow-x-hidden scroll-smooth relative px-4 md:px-0">
                <div className="max-w-3xl mx-auto min-h-screen bg-brand-surface dark:bg-zinc-900 shadow-md my-4 md:my-8 rounded-xl border border-brand-lightGrey dark:border-zinc-800 pb-32">
                    <div className="px-6 md:px-12 pt-12 pb-6">
                        <input
                            type="text"
                            value={title}
                            onChange={(e) => onTitleChange(e.target.value)}
                            placeholder="Untitled"
                            className="w-full text-4xl font-bold text-brand-teal dark:text-zinc-100 bg-transparent border-none focus:outline-none placeholder-gray-300 dark:placeholder-zinc-700"
                        />
                    </div>

                    <EditorToolbar
                        onAction={exec}
                        onImageUpload={() => fileInputRef.current?.click()}
                    />

                    <div
                        ref={editorRef}
                        contentEditable
                        onInput={handleInput}
                        onMouseUp={handleMouseUp}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') { }
                        }}
                        className="
                        px-6 md:px-12 outline-none text-base text-brand-teal dark:text-zinc-300 leading-relaxed min-h-[50vh]
                        empty:before:content-[attr(data-placeholder)] empty:before:text-gray-400 dark:empty:before:text-zinc-600
                        [&_h1]:text-4xl [&_h1]:font-bold [&_h1]:mt-8 [&_h1]:mb-4 [&_h1]:text-brand-teal [&_h1]:dark:text-white [&_h1]:tracking-tight
                        [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:mt-6 [&_h2]:mb-3 [&_h2]:text-brand-teal [&_h2]:dark:text-zinc-100 [&_h2]:tracking-tight
                        [&_h3]:text-xl [&_h3]:font-medium [&_h3]:mt-4 [&_h3]:mb-2 [&_h3]:text-brand-teal [&_h3]:dark:text-zinc-200
                        [&_p]:mb-4 [&_p]:text-brand-teal [&_p]:dark:text-zinc-300 [&_p]:leading-7
                        [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:mb-4 [&_ul]:space-y-1
                        [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:mb-4 [&_ol]:space-y-1
                        [&_blockquote]:border-l-4 [&_blockquote]:border-brand-primary/50 [&_blockquote]:dark:border-brand-secondary/50 [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-gray-600 [&_blockquote]:dark:text-zinc-400 [&_blockquote]:my-4 [&_blockquote]:bg-brand-bg [&_blockquote]:dark:bg-zinc-950 [&_blockquote]:py-1 [&_blockquote]:pr-2
                        [&_pre]:bg-brand-teal/5 [&_pre]:dark:bg-zinc-950 [&_pre]:p-4 [&_pre]:rounded-lg [&_pre]:font-mono [&_pre]:text-sm [&_pre]:my-6 [&_pre]:overflow-x-auto [&_pre]:border [&_pre]:border-brand-lightGrey [&_pre]:dark:border-zinc-800
                    "
                        data-placeholder="Type '/' for commands or markdown (#, -)..."
                    />
                </div>
            </div>

            {slashMenu && (
                <SlashMenu
                    position={slashMenu}
                    onSelect={handleSlashAction}
                    onClose={() => setSlashMenu(null)}
                    filterText={slashMenu.filter}
                />
            )}

            {bubbleMenu && (
                <BubbleMenu
                    position={bubbleMenu}
                    onAction={handleBubbleAction}
                />
            )}
        </div>
    );
};
