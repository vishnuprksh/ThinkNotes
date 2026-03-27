import React, { useRef, useEffect, useState, useCallback } from 'react';
import { useSessionContext } from '../../contexts/SessionContext';
import { generateImageDescription } from '../../services/geminiService';

interface HighlightRect {
  style: React.CSSProperties;
  isStart: boolean;
  type: 'active' | 'saved';
  text: string;
  buttonLabel: string;
}

interface PDFPageProps {
    pageNumber: number;
    pdfDocument: any;
    scale: number;
    activeHighlight?: string;
    savedHighlights: string[];
    onToggleHighlight: (text: string, page: number) => void;
    registerPageRef: (pageNum: number, el: HTMLDivElement | null) => void;
    onVisible: (pageNum: number) => void;
}

// Utility to multiply matrices for transform calculations if pdfjsLib.Util is missing
const multiplyTransform = (m1: number[], m2: number[]) => {
    return [
        m1[0] * m2[0] + m1[2] * m2[1],
        m1[1] * m2[0] + m1[3] * m2[1],
        m1[0] * m2[2] + m1[2] * m2[3],
        m1[1] * m2[2] + m1[3] * m2[3],
        m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
        m1[1] * m2[4] + m1[3] * m2[5] + m1[5]
    ];
};

export const PDFPage = React.memo(({ 
    pageNumber, 
    pdfDocument, 
    scale, 
    activeHighlight, 
    savedHighlights, 
    onToggleHighlight,
    registerPageRef,
    onVisible
}: PDFPageProps) => {
    const { state, actions } = useSessionContext();
    const { isScreenshotMode } = state;
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const textLayerRef = useRef<HTMLDivElement>(null);
    const [highlights, setHighlights] = useState<HighlightRect[]>([]);
    const [isVisible, setIsVisible] = useState(false);
    const [isRendered, setIsRendered] = useState(false);
    const [selectionMenu, setSelectionMenu] = useState<{x: number, y: number, text: string} | null>(null);
    const [contextMenu, setContextMenu] = useState<{ x: number, y: number } | null>(null);

    // Screenshot state
    const [isDrawing, setIsDrawing] = useState(false);
    const [screenshotDescription, setScreenshotDescription] = useState('');
    const [isGeneratingDescription, setIsGeneratingDescription] = useState(false);
    const [showDescriptionModal, setShowDescriptionModal] = useState(false);
    const [capturedImageData, setCapturedImageData] = useState<string | null>(null);
    const [startPos, setStartPos] = useState({ x: 0, y: 0 });
    const [currentPos, setCurrentPos] = useState({ x: 0, y: 0 });
    const screenshotCanvasRef = useRef<HTMLCanvasElement>(null);

    const renderTaskRef = useRef<any>(null);
    const lastRenderedTextLayer = useRef<{ scale: number; content: any } | null>(null);

    useEffect(() => {
        registerPageRef(pageNumber, containerRef.current);
    }, [pageNumber, registerPageRef]);

    useEffect(() => {
        if (isScreenshotMode && screenshotCanvasRef.current && containerRef.current) {
            const canvas = screenshotCanvasRef.current;
            const container = containerRef.current;
            canvas.width = container.clientWidth;
            canvas.height = container.clientHeight;
        }
    }, [isScreenshotMode, scale]);

    const handleScreenshotMouseDown = (e: React.MouseEvent) => {
        if (!isScreenshotMode || !containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        setStartPos({ x, y });
        setCurrentPos({ x, y });
        setIsDrawing(true);
    };

    const handleScreenshotMouseMove = (e: React.MouseEvent) => {
        if (!isDrawing || !containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        setCurrentPos({ x, y });

        const canvas = screenshotCanvasRef.current;
        if (canvas) {
            const ctx = canvas.getContext('2d');
            if (ctx) {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                ctx.setLineDash([5, 5]);
                ctx.strokeStyle = '#818cf8';
                ctx.lineWidth = 2;
                ctx.strokeRect(startPos.x, startPos.y, x - startPos.x, y - startPos.y);
                ctx.fillStyle = 'rgba(129, 140, 248, 0.1)';
                ctx.fillRect(startPos.x, startPos.y, x - startPos.x, y - startPos.y);
            }
        }
    };

    const handleScreenshotMouseUp = () => {
        if (!isDrawing || !canvasRef.current || !containerRef.current) return;
        setIsDrawing(false);

        const x = Math.min(startPos.x, currentPos.x);
        const y = Math.min(startPos.y, currentPos.y);
        const width = Math.abs(currentPos.x - startPos.x);
        const height = Math.abs(currentPos.y - startPos.y);

        if (width < 10 || height < 10) {
            const canvas = screenshotCanvasRef.current;
            if (canvas) {
                const ctx = canvas.getContext('2d');
                if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
            }
            return;
        }

        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = width;
        tempCanvas.height = height;
        const tempCtx = tempCanvas.getContext('2d');

        if (tempCtx && canvasRef.current) {
            // Draw from the PDF canvas
            // The canvas might be at a different resolution than clientWidth/Height due to devicePixelRatio
            const ratio = canvasRef.current.width / containerRef.current.clientWidth;
            tempCtx.drawImage(
                canvasRef.current,
                x * ratio, y * ratio, width * ratio, height * ratio,
                0, 0, width, height
            );
            const imageData = tempCanvas.toDataURL('image/png');
            setCapturedImageData(imageData);
            setShowDescriptionModal(true);

            // Automatically generate description
            setIsGeneratingDescription(true);
            generateImageDescription(imageData)
                .then(desc => {
                    if (desc) setScreenshotDescription(desc);
                })
                .finally(() => setIsGeneratingDescription(false));
        }
    };

    const saveScreenshot = async () => {
        if (capturedImageData) {
            await actions.handleAddSessionImage(capturedImageData, screenshotDescription, pageNumber);
            setShowDescriptionModal(false);
            setCapturedImageData(null);
            setScreenshotDescription('');
            actions.setIsScreenshotMode(false);
            
            const canvas = screenshotCanvasRef.current;
            if (canvas) {
                const ctx = canvas.getContext('2d');
                if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
            }
        }
    };

    const cancelScreenshot = () => {
        setShowDescriptionModal(false);
        setCapturedImageData(null);
        setScreenshotDescription('');
        const canvas = screenshotCanvasRef.current;
        if (canvas) {
            const ctx = canvas.getContext('2d');
            if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
    };

    useEffect(() => {
        const loadObserver = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setIsVisible(true);
                    loadObserver.disconnect(); 
                }
            },
            { rootMargin: '100% 0px' } 
        );
        if (containerRef.current) loadObserver.observe(containerRef.current);

        const activeObserver = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    onVisible(pageNumber);
                }
            },
            { rootMargin: '-40% 0px -40% 0px' }
        );
        if (containerRef.current) activeObserver.observe(containerRef.current);

        return () => {
            loadObserver.disconnect();
            activeObserver.disconnect();
        };
    }, [pageNumber, onVisible]);

    const handleContextMenu = (e: React.MouseEvent) => {
        // Only if not in screenshot mode
        if (isScreenshotMode) return;
        
        e.preventDefault();
        const rect = containerRef.current?.getBoundingClientRect();
        if (rect) {
            setContextMenu({
                x: e.clientX - rect.left,
                y: e.clientY - rect.top
            });
            setSelectionMenu(null);
        }
    };

    const handleSetStartPage = (e: React.MouseEvent) => {
        e.stopPropagation();
        actions.setStartPage(Math.min(state.endPage, pageNumber));
        setContextMenu(null);
    };

    const handleSetEndPage = (e: React.MouseEvent) => {
        e.stopPropagation();
        actions.setEndPage(Math.max(state.startPage, pageNumber));
        setContextMenu(null);
    };

    useEffect(() => {
        const handleClickOutside = () => {
            setContextMenu(null);
        };
        window.addEventListener('click', handleClickOutside);
        return () => window.removeEventListener('click', handleClickOutside);
    }, []);

    const handleMouseUp = useCallback(() => {
        const selection = window.getSelection();
        if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
            setSelectionMenu(null);
            return;
        }

        const text = selection.toString().trim();
        if (!text) {
            setSelectionMenu(null);
            return;
        }

        if (containerRef.current && containerRef.current.contains(selection.anchorNode)) {
            const range = selection.getRangeAt(0);
            const rect = range.getBoundingClientRect();
            const containerRect = containerRef.current.getBoundingClientRect();
            
            setSelectionMenu({
                x: rect.left - containerRect.left + (rect.width / 2),
                y: rect.top - containerRect.top,
                text: text
            });
        }
    }, []);

    const handleManualHighlight = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (selectionMenu) {
            onToggleHighlight(selectionMenu.text, pageNumber);
            setSelectionMenu(null);
            window.getSelection()?.removeAllRanges();
        }
    };

    const handleCopyText = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (selectionMenu) {
            navigator.clipboard.writeText(selectionMenu.text)
                .then(() => {
                    setSelectionMenu(null);
                    window.getSelection()?.removeAllRanges();
                })
                .catch(err => {
                    console.error('Failed to copy text: ', err);
                });
        }
    };

    useEffect(() => {
        if (!isVisible || !pdfDocument || !canvasRef.current) return;
        
        let active = true;

        const render = async () => {
             if (!active) return;

             try {
                 if (renderTaskRef.current) {
                     renderTaskRef.current.cancel();
                     renderTaskRef.current = null;
                 }

                 const page = await pdfDocument.getPage(pageNumber);
                 if (!active) return;

                 const viewport = page.getViewport({ scale });
                 const canvas = canvasRef.current;
                 if (!canvas) return;

                 const isCanvasValid = canvas.width === viewport.width && isRendered;

                 if (!isCanvasValid) {
                     canvas.height = viewport.height;
                     canvas.width = viewport.width;
                     const context = canvas.getContext('2d', { alpha: false });
                     
                     const task = page.render({ canvasContext: context, viewport });
                     renderTaskRef.current = task;

                     await task.promise;
                     
                     if (active) {
                         setIsRendered(true);
                         renderTaskRef.current = null;
                     }
                 }

                 if (!active) return;

                 if (textLayerRef.current && (!lastRenderedTextLayer.current || lastRenderedTextLayer.current.scale !== scale)) {
                     const textContent = await page.getTextContent();
                     if (!active) return;

                     textLayerRef.current.innerHTML = '';
                     textLayerRef.current.style.width = `${viewport.width}px`;
                     textLayerRef.current.style.height = `${viewport.height}px`;
                     textLayerRef.current.style.setProperty('--scale-factor', `${scale}`);

                     const textDivsFragment = document.createDocumentFragment();
                     
                     textContent.items.forEach((item: any) => {
                         let tx;
                         if (window.pdfjsLib.Util) {
                             tx = window.pdfjsLib.Util.transform(viewport.transform, item.transform);
                         } else {
                             tx = multiplyTransform(viewport.transform, item.transform);
                         }

                         const fontHeight = Math.sqrt((tx[2] * tx[2]) + (tx[3] * tx[3]));
                         const span = document.createElement('span');
                         span.textContent = item.str;
                         span.style.left = `${tx[4]}px`;
                         span.style.top = `${tx[5] - fontHeight}px`;
                         span.style.fontSize = `${fontHeight}px`;
                         span.style.fontFamily = 'inherit'; 
                         span.style.position = 'absolute';
                         span.style.transform = `scaleX(${tx[0] / fontHeight})`;
                         span.style.transformOrigin = '0% 0%';
                         span.style.whiteSpace = 'pre';
                         span.style.cursor = 'text';
                         span.style.color = 'transparent';
                         span.style.lineHeight = '1';
                         
                         textDivsFragment.appendChild(span);
                     });
                     
                     textLayerRef.current.appendChild(textDivsFragment);
                     lastRenderedTextLayer.current = { scale, content: textContent };
                 }

                 const textContent = lastRenderedTextLayer.current?.content;
                 if (!textContent) return;

                 const newHighlights: HighlightRect[] = [];
                 const items = textContent.items;
                 
                 const textsToProcess = new Set<string>();
                 if (activeHighlight) textsToProcess.add(activeHighlight);
                 savedHighlights.forEach(t => textsToProcess.add(t));
                 
                 const normalize = (str: string) => str
                    .replace(/ﬁ/g, 'fi').replace(/ﬂ/g, 'fl').replace(/ﬀ/g, 'ff')
                    .replace(/ﬃ/g, 'ffi').replace(/ﬄ/g, 'ffl').replace(/ﬅ/g, 'st')
                    .replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"')
                    .toLowerCase().replace(/[\s\p{P}]+/gu, '');

                 const computeRects = (targetText: string) => {
                    const searchStr = normalize(targetText);
                    if (searchStr.length === 0) return;
                    
                    const isSaved = savedHighlights.includes(targetText);
                    const type = isSaved ? 'saved' : 'active';
                    const buttonLabel = isSaved ? '−' : '+';
                    
                    let fullString = "";
                    const charToItemMap: number[] = [];
                    items.forEach((item: any, itemIdx: number) => {
                        const s = normalize(item.str);
                        for(let i=0; i<s.length; i++) {
                            fullString += s[i];
                            charToItemMap.push(itemIdx);
                        }
                    });

                    // Try exact match first, then progressively shorter leading substrings (fuzzy fallback)
                    let matchIndex = fullString.indexOf(searchStr);
                    let matchLen = searchStr.length;
                    if (matchIndex === -1 && searchStr.length > 15) {
                        let truncated = searchStr.substring(0, Math.floor(searchStr.length * 0.8));
                        while (matchIndex === -1 && truncated.length >= 15) {
                            matchIndex = fullString.indexOf(truncated);
                            if (matchIndex !== -1) { matchLen = truncated.length; break; }
                            truncated = truncated.substring(0, Math.floor(truncated.length * 0.75));
                        }
                    }

                    if (matchIndex !== -1) {
                        const startItemIdx = charToItemMap[matchIndex];
                        const endItemIdx = charToItemMap[matchIndex + matchLen - 1];
                        for(let i = startItemIdx; i <= endItemIdx; i++) {
                            const item = items[i];
                            const tx = item.transform;
                            const x = tx[4]; const y = tx[5];
                            const w = item.width; const h = item.height || Math.abs(tx[3]); 
                            const pdfRect = [x, y, x + w, y + h];
                            const viewRect = viewport.convertToViewportRectangle(pdfRect);
                            
                            const minX = Math.min(viewRect[0], viewRect[2]);
                            const minY = Math.min(viewRect[1], viewRect[3]);
                            const width = Math.abs(viewRect[2] - viewRect[0]);
                            const height = Math.abs(viewRect[3] - viewRect[1]);

                            const isActive = targetText === activeHighlight;
                            
                            // Use CSS variables for colors to support dark mode themes
                            const isDark = document.documentElement.classList.contains('dark');
                            const bgColor = isDark ? 'rgba(125, 76, 219, 0.35)' : 'rgba(59, 130, 246, 0.2)';
                            const shadow = isDark ? '0 0 10px rgba(125, 76, 219, 0.6)' : '0 0 12px rgba(59, 130, 246, 0.7)';
                            
                            newHighlights.push({
                                style: {
                                    left: minX, top: minY, width, height,
                                    position: 'absolute', backgroundColor: bgColor,
                                    mixBlendMode: 'multiply', pointerEvents: 'none',
                                    zIndex: isActive ? 10 : 5,
                                    boxShadow: shadow,
                                    borderBottom: '2px solid rgba(20, 184, 166, 0.8)', // brand-teal
                                    borderRadius: '2px',
                                    transition: 'all 0.3s ease',
                                    animation: isActive ? 'pulse-highlight 2s infinite' : 'none'
                                },
                                isStart: i === startItemIdx,
                                type, text: targetText, buttonLabel
                            });
                        }
                    }
                 };
                 textsToProcess.forEach(t => computeRects(t));
                 setHighlights(newHighlights);

             } catch (error: any) {
                 if (error?.name !== 'RenderingCancelledException') {
                     console.error("Page render error:", error);
                 }
             }
        };

        render();

        return () => { 
            active = false;
            if (renderTaskRef.current) {
                renderTaskRef.current.cancel();
                renderTaskRef.current = null;
            }
        }

    }, [isVisible, pdfDocument, scale, pageNumber, activeHighlight, savedHighlights]);

    return (
        <div 
            ref={containerRef} 
            className="relative mb-6 shadow-sm border border-brand-lightGrey bg-brand-surface mx-auto group"
            style={{ 
                minHeight: '400px', 
                maxWidth: 'fit-content'
            }}
            onMouseUp={handleMouseUp}
            onContextMenu={handleContextMenu}
        >
            <canvas ref={canvasRef} className="block pointer-events-none" />
            
            {/* Context Menu for Start/End Page */}
            {contextMenu && (
                <div 
                    className="absolute z-50 bg-brand-surface border border-brand-lightGrey shadow-xl rounded-lg py-1 w-48 animate-in fade-in zoom-in-95 duration-100"
                    style={{ left: contextMenu.x, top: contextMenu.y }}
                    onClick={(e) => e.stopPropagation()}
                >
                    <button 
                        onClick={handleSetStartPage}
                        className="w-full text-left px-4 py-2 text-xs font-semibold text-brand-teal hover:bg-brand-lightGrey transition-colors flex items-center gap-2"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
                        </svg>
                        Set as Start Page
                    </button>
                    <button 
                        onClick={handleSetEndPage}
                        className="w-full text-left px-4 py-2 text-xs font-semibold text-brand-teal hover:bg-brand-lightGrey transition-colors flex items-center gap-2"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
                        </svg>
                        Set as End Page
                    </button>
                    <div className="h-px bg-brand-lightGrey my-1"></div>
                    <div className="px-4 py-1.5 text-[10px] text-brand-grey italic">
                        Page {pageNumber}
                    </div>
                </div>
            )}

            {/* Selection Menu */}
            {isScreenshotMode && (
                <canvas 
                    ref={screenshotCanvasRef} 
                    className="absolute inset-0 z-30 cursor-crosshair"
                    onMouseDown={handleScreenshotMouseDown}
                    onMouseMove={handleScreenshotMouseMove}
                    onMouseUp={handleScreenshotMouseUp}
                />
            )}

            {/* Description Modal */}
            {showDescriptionModal && capturedImageData && (
                <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                    <div className="bg-brand-surface rounded-2xl shadow-2xl border border-brand-lightGrey w-full max-w-lg overflow-hidden flex flex-col transform animate-in zoom-in-95 duration-200">
                        <div className="p-4 border-b border-brand-lightGrey flex justify-between items-center bg-brand-bg/50">
                            <h3 className="font-bold text-brand-teal">Save Screenshot</h3>
                            <button onClick={cancelScreenshot} className="text-brand-grey hover:text-brand-coral transition-colors">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                                </svg>
                            </button>
                        </div>
                        <div className="p-6 space-y-4 flex-1">
                            <div className="aspect-video w-full rounded-lg border border-brand-lightGrey bg-brand-bg relative overflow-hidden flex items-center justify-center shadow-inner">
                                <img src={capturedImageData} alt="Captured" className="max-w-full max-h-full object-contain" />
                            </div>
                            <div className="space-y-2">
                                <div className="flex justify-between items-center">
                                    <label className="text-xs font-bold uppercase tracking-wider text-brand-grey">Description</label>
                                    {isGeneratingDescription && (
                                        <span className="text-[10px] text-brand-primary animate-pulse flex items-center gap-1 font-medium">
                                            <svg className="animate-spin h-2 w-2" viewBox="0 0 24 24">
                                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                            </svg>
                                            AI generating...
                                        </span>
                                    )}
                                </div>
                                <textarea 
                                    className="w-full h-24 p-4 text-sm bg-brand-bg border border-brand-lightGrey rounded-xl focus:ring-2 focus:ring-brand-primary outline-none resize-none text-brand-teal placeholder:text-brand-grey/50 transition-all shadow-inner"
                                    placeholder={isGeneratingDescription ? "AI is analyzing the image..." : "Briefly describe what this screenshot shows..."}
                                    value={screenshotDescription}
                                    onChange={(e) => setScreenshotDescription(e.target.value)}
                                    autoFocus
                                />
                            </div>
                        </div>
                        <div className="p-4 bg-brand-bg/80 border-t border-brand-lightGrey flex gap-3 justify-end">
                            <button 
                                onClick={cancelScreenshot}
                                className="px-5 py-2 text-sm font-semibold text-brand-grey hover:text-brand-teal hover:bg-brand-lightGrey rounded-lg transition-all"
                            >
                                Cancel
                            </button>
                            <button 
                                onClick={saveScreenshot}
                                className="px-6 py-2 text-sm font-bold text-white bg-brand-primary hover:bg-brand-primary/90 rounded-lg shadow-sm transition-all transform hover:scale-[1.02] active:scale-[0.98]"
                            >
                                Save to Images
                            </button>
                        </div>
                    </div>
                </div>
            )}
            
            <div 
                ref={textLayerRef} 
                className={`absolute inset-0 z-0 pdf-text-layer selection:bg-brand-selection print:hidden ${isScreenshotMode ? 'pointer-events-none' : 'pointer-events-auto'}`}
            />
            
            <div className={`absolute inset-0 pointer-events-none ${isScreenshotMode ? 'z-0' : 'z-10'}`}>
                {highlights.map((h, i) => (
                    <div 
                        key={i} 
                        style={h.style}
                        data-highlight-text={h.type === 'active' ? encodeURIComponent(h.text) : undefined}
                        className={h.type === 'active' ? 'active-highlight-box' : ''}
                    >
                        {h.isStart && (
                            <button 
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onToggleHighlight(h.text, pageNumber);
                                }}
                                className={`absolute -top-3 -left-3 flex h-5 w-5 items-center justify-center rounded-full border text-xs font-bold shadow-sm cursor-pointer pointer-events-auto transition-transform hover:scale-110 ${
                                    h.buttonLabel === '−'
                                        ? 'bg-brand-coral border-brand-coral text-white'
                                        : 'bg-brand-primary border-brand-primary dark:border-white/20 text-white'
                                }`}
                                title={h.buttonLabel === '−' ? 'Remove Highlight' : 'Save Highlight'}
                            >
                                {h.buttonLabel}
                            </button>
                        )}
                    </div>
                ))}
            </div>

            {selectionMenu && (
                <div 
                    className="absolute z-50 transform -translate-x-1/2 -translate-y-full animate-in zoom-in-95 fade-in duration-100"
                    style={{ left: selectionMenu.x, top: selectionMenu.y - 12 }}
                >
                    <div className="flex flex-col items-center">
                        <div className="flex bg-brand-teal rounded-lg shadow-xl border border-white/20 overflow-hidden">
                            <button
                                onClick={handleCopyText}
                                className="text-white text-[11px] font-bold px-3 py-1.5 hover:bg-white/10 transition-all flex items-center gap-1.5 border-r border-white/10 whitespace-nowrap active:scale-95"
                                title="Copy Text"
                            >
                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
                                </svg>
                                COPY
                            </button>
                            <button
                                onClick={handleManualHighlight}
                                className="text-white text-[11px] font-bold px-3 py-1.5 hover:bg-white/10 transition-all flex items-center gap-1.5 whitespace-nowrap active:scale-95"
                                title="Highlight Selection"
                            >
                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                                </svg>
                                HIGHLIGHT
                            </button>
                        </div>
                        <div className="w-2.5 h-2.5 bg-brand-teal rotate-45 -mt-1.5 shadow-sm border-r border-b border-white/10"></div>
                    </div>
                </div>
            )}

            {!isRendered && isVisible && (
                <div className="absolute inset-0 flex items-center justify-center text-brand-grey bg-brand-bg animate-pulse z-20">
                    <span>Loading Page {pageNumber}...</span>
                </div>
            )}
        </div>
    );
});
