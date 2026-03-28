
import { PDFPageData, PDFDocumentData, PDFOutlineItem, DocumentAsset, DocumentMetadata, TextChunk } from '../types';
import { PDFDocument, rgb } from 'pdf-lib';

declare global {
  interface Window {
    pdfjsLib: any;
  }
}

// Helper to recursively process outline nodes sequentially
const processOutlineNodes = async (pdfDoc: any, items: any[]): Promise<PDFOutlineItem[]> => {
  if (!items || items.length === 0) return [];

  const result: PDFOutlineItem[] = [];

  for (const item of items) {
    let pageNumber: number | undefined;

    if (item.dest) {
      try {
        let dest = item.dest;
        if (typeof dest === 'string') {
          dest = await pdfDoc.getDestination(dest);
        }
        if (Array.isArray(dest) && dest.length > 0) {
          const destRef = dest[0];
          if (typeof destRef === 'object' && destRef !== null) {
            const pageIndex = await pdfDoc.getPageIndex(destRef);
            if (typeof pageIndex === 'number' && pageIndex >= 0) {
              pageNumber = pageIndex + 1;
            }
          } else if (Number.isInteger(destRef)) {
            pageNumber = destRef + 1;
          }
        }
      } catch (e) {
        console.debug("Failed to resolve outline item destination:", item.title, e);
      }
    }

    const children = item.items && item.items.length > 0
      ? await processOutlineNodes(pdfDoc, item.items)
      : [];

    result.push({
      title: item.title,
      pageNumber,
      items: children
    });
  }

  return result;
};

export const createDocumentAssetFromPDF = async (file: File): Promise<DocumentAsset> => {
  const arrayBuffer = await file.arrayBuffer();
  try {
    // We do a "light" read first just to get page count, but full text extraction is part of the asset now
    // To support "Start Session" flow, we might extract immediately or delay.
    // For now, let's extract immediately as per original design, but return DocumentAsset structure.

    const bufferForExtraction = arrayBuffer.slice(0);
    const loadingTask = window.pdfjsLib.getDocument({ data: new Uint8Array(bufferForExtraction) });
    const pdf = await loadingTask.promise;
    const numPages = pdf.numPages;

    let thumbnailData: string | undefined;
    try {
      const firstPage = await pdf.getPage(1);
      const viewport = firstPage.getViewport({ scale: 1.0 });
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        await firstPage.render({ canvasContext: ctx, viewport }).promise;
        thumbnailData = canvas.toDataURL('image/jpeg', 0.8);
      }
    } catch (e) {
      console.warn("Could not generate thumbnail", e);
    }

    const outlineNodes = await pdf.getOutline();
    const outline = await processOutlineNodes(pdf, outlineNodes);

    const pages: PDFPageData[] = [];
    const chunkSize = 5; // Conservative chunking

    for (let i = 1; i <= numPages; i += chunkSize) {
      const chunkPromises = [];
      for (let j = 0; j < chunkSize && (i + j) <= numPages; j++) {
        const pageNum = i + j;
        chunkPromises.push(
          pdf.getPage(pageNum).then(async (page: any) => {
            const textContent = await page.getTextContent();
            const text = textContent.items.map((item: any) => item.str).join('\n');
            return { pageNumber: pageNum, text, sourceId: file.name };
          })
        );
      }
      const chunkResults = await Promise.all(chunkPromises);
      pages.push(...chunkResults);
    }

    pages.sort((a, b) => a.pageNumber - b.pageNumber);

    // Extract raw PDF metadata (title, author, etc.) if available
    let pdfInfo: Record<string, string> = {};
    try {
      const metaResult = await pdf.getMetadata();
      pdfInfo = (metaResult?.info as Record<string, string>) || {};
    } catch (_e) { /* metadata not available */ }

    const documentMetadata: DocumentMetadata = {
      title: pdfInfo['Title'] || file.name.replace(/\.pdf$/i, ''),
      author: pdfInfo['Author'] || undefined,
      subject: pdfInfo['Subject'] || undefined,
      keywords: pdfInfo['Keywords'] || undefined,
      totalPages: numPages,
      outline,
      chunkMap: [],
      sourceType: 'pdf',
    };

    if (pdf.destroy) pdf.destroy();

    return {
      id: Date.now().toString() + Math.random().toString(),
      name: file.name,
      type: 'pdf',
      pageCount: numPages,
      pages,
      fileData: arrayBuffer,
      isIndexed: true,
      outline,
      chunks: [],
      documentMetadata,
      thumbnailData,
    };

  } catch (error) {
    console.error("Error parsing PDF:", error);
    throw new Error("Failed to parse PDF file.");
  }
}

export const extractTextFromPDF = async (file: File): Promise<PDFDocumentData> => {
  const asset = await createDocumentAssetFromPDF(file);

  return {
    sourceType: 'pdf',
    fileName: asset.name,
    totalPages: asset.pageCount || 0,
    pages: asset.pages || [],
    fileData: asset.fileData || null,
    documents: [asset],
    activeDocumentId: asset.id,
    outline: asset.outline,
    thumbnailData: asset.thumbnailData,
  };
}

/**
 * Divides an array of PDF pages into text chunks of at most maxChars characters each.
 * Pages are never split mid-page; boundaries fall at page edges.
 * Each chunk tracks the page range it covers so the AI can reference source pages.
 */
export const chunkPagesByCharacters = (pages: PDFPageData[], maxChars = 50_000): TextChunk[] => {
  const chunks: Omit<TextChunk, 'totalChunks'>[] = [];
  let currentText = '';
  let currentPageStart = pages[0]?.pageNumber ?? 1;
  let currentPageEnd = currentPageStart;

  for (const page of pages) {
    const pageText = page.text || '';
    const labeledPageText = `--- Page ${page.pageNumber} ---\n${pageText}`;
    
    if (currentText.length > 0 && currentText.length + labeledPageText.length > maxChars) {
      chunks.push({ index: chunks.length, text: currentText, pageStart: currentPageStart, pageEnd: currentPageEnd });
      currentText = labeledPageText;
      currentPageStart = page.pageNumber;
      currentPageEnd = page.pageNumber;
    } else {
      currentText += (currentText.length > 0 ? '\n\n' : '') + labeledPageText;
      currentPageEnd = page.pageNumber;
    }
  }

  if (currentText.length > 0) {
    chunks.push({ index: chunks.length, text: currentText, pageStart: currentPageStart, pageEnd: currentPageEnd });
  }

  const totalChunks = chunks.length;
  return chunks.map(c => ({ ...c, totalChunks }));
}

export const downloadOriginalPDF = async (fileData: ArrayBuffer, fileName?: string, startPage?: number, endPage?: number): Promise<void> => {
  if (!fileData) return;

  let finalData: ArrayBuffer | Uint8Array = fileData;

  // Trim PDF if range is provided and not the full document
  if (startPage !== undefined && endPage !== undefined) {
    try {
      const pdfLibDoc = await PDFDocument.load(fileData);
      const totalPages = pdfLibDoc.getPageCount();

      // Only trim if the range is smaller than the full document
      if (startPage > 1 || endPage < totalPages) {
        const trimmedDoc = await PDFDocument.create();
        
        // pdf-lib uses 0-based indices for pages
        const pagesToCopy = Array.from(
          { length: endPage - startPage + 1 }, 
          (_, i) => startPage - 1 + i
        ).filter(idx => idx >= 0 && idx < totalPages);

        if (pagesToCopy.length > 0) {
          const copiedPages = await trimmedDoc.copyPages(pdfLibDoc, pagesToCopy);
          copiedPages.forEach(page => trimmedDoc.addPage(page));
          finalData = await trimmedDoc.save();
        }
      }
    } catch (err) {
      console.error("Error trimming PDF for download:", err);
      // Fallback to original data if trimming fails
    }
  }

  const blob = new Blob([finalData as any], { type: 'application/pdf' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = fileName || 'document.pdf';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
};

export const downloadHighlightedPDF = async (
  fileData: ArrayBuffer,
  highlights: Array<{ page: number, text: string }>,
  startPage?: number,
  endPage?: number
): Promise<void> => {
  if (!fileData || highlights.length === 0) return;

  try {
    const pdfJsTask = window.pdfjsLib.getDocument({ data: new Uint8Array(fileData.slice(0)) });
    const pdfJsDoc = await pdfJsTask.promise;

    const pdfLibDoc = await PDFDocument.load(fileData);
    const totalOriginalPages = pdfLibDoc.getPageCount();

    const normalize = (str: string) => str.toLowerCase().replace(/[\s\p{P}]+/gu, '');

    const highlightsByPage: Record<number, string[]> = {};
    highlights.forEach(h => {
      if (!highlightsByPage[h.page]) highlightsByPage[h.page] = [];
      highlightsByPage[h.page].push(h.text);
    });

    for (const pageNumStr of Object.keys(highlightsByPage)) {
      const pageNum = parseInt(pageNumStr);
      if (pageNum < 1 || pageNum > totalOriginalPages) continue;

      const pageHighlights = highlightsByPage[pageNum];

      const pdfJsPage = await pdfJsDoc.getPage(pageNum);
      const textContent = await pdfJsPage.getTextContent();
      const items = textContent.items;

      let fullString = "";
      const charToItemMap: number[] = [];

      items.forEach((item: any, itemIdx: number) => {
        const s = normalize(item.str);
        for (let i = 0; i < s.length; i++) {
          fullString += s[i];
          charToItemMap.push(itemIdx);
        }
      });

      if (pageNum - 1 >= pages.length) continue;
      const pdfLibPage = pages[pageNum - 1];

      for (const targetText of pageHighlights) {
        const searchStr = normalize(targetText);
        if (searchStr.length === 0) continue;

        const matchIndex = fullString.indexOf(searchStr);

        if (matchIndex !== -1) {
          const startItemIdx = charToItemMap[matchIndex];
          const endItemIdx = charToItemMap[matchIndex + searchStr.length - 1];

          for (let i = startItemIdx; i <= endItemIdx; i++) {
            const item = items[i];
            const tx = item.transform;
            const x = tx[4];
            const y = tx[5];
            const w = item.width;
            const h = item.height || Math.abs(tx[3]);

            pdfLibPage.drawRectangle({
              x,
              y,
              width: w,
              height: h,
              color: rgb(1, 1, 0),
              opacity: 0.4,
            });
          }
        }
      }
    }

    // Trim PDF if range is provided and not the full document
    let finalDoc = pdfLibDoc;
    if (startPage !== undefined && endPage !== undefined) {
      if (startPage > 1 || endPage < totalOriginalPages) {
        const trimmedDoc = await PDFDocument.create();
        const pagesToCopy = Array.from(
          { length: endPage - startPage + 1 }, 
          (_, i) => startPage - 1 + i
        ).filter(idx => idx >= 0 && idx < totalOriginalPages);

        if (pagesToCopy.length > 0) {
          const copiedPages = await trimmedDoc.copyPages(pdfLibDoc, pagesToCopy);
          copiedPages.forEach(page => trimmedDoc.addPage(page));
          finalDoc = trimmedDoc;
        }
      }
    }

    const pdfBytes = await finalDoc.save();
    const blob = new Blob([pdfBytes as any], { type: 'application/pdf' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'highlighted_research_paper.pdf';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(link.href);

  } catch (err) {
    console.error("Error generating highlighted PDF:", err);
    alert("Failed to generate highlighted PDF. See console for details.");
  }
};

/**
 * Exports a markdown summary to a .docx (Microsoft Word) file.
 * Uses the 'docx' library to create a professional document structure.
 */
export const downloadSummaryAsDocx = async (markdown: string, fileName?: string): Promise<void> => {
    try {
        const { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } = await import('docx');

        // Simple markdown parser for headers and paragraphs
        const lines = markdown.split('\n');
        const children: any[] = [
            new Paragraph({
                text: "Session Summary",
                heading: HeadingLevel.TITLE,
                alignment: AlignmentType.CENTER,
                spacing: { after: 400 }
            })
        ];

        let currentParagraphText = "";

        lines.forEach((line) => {
            const trimmed = line.trim();
            if (trimmed.startsWith('# ')) {
                children.push(new Paragraph({ text: trimmed.substring(2), heading: HeadingLevel.HEADING_1, spacing: { before: 240, after: 120 } }));
            } else if (trimmed.startsWith('## ')) {
                children.push(new Paragraph({ text: trimmed.substring(3), heading: HeadingLevel.HEADING_2, spacing: { before: 200, after: 100 } }));
            } else if (trimmed.startsWith('### ')) {
                children.push(new Paragraph({ text: trimmed.substring(4), heading: HeadingLevel.HEADING_3, spacing: { before: 160, after: 80 } }));
            } else if (trimmed === "") {
                if (currentParagraphText) {
                    children.push(new Paragraph({ children: [new TextRun(currentParagraphText)], spacing: { after: 120 } }));
                    currentParagraphText = "";
                }
            } else {
                // Handle bullet points briefly
                if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
                   children.push(new Paragraph({ 
                       text: trimmed.substring(2), 
                       bullet: { level: 0 },
                       spacing: { after: 100 }
                   }));
                } else {
                    currentParagraphText += (currentParagraphText ? " " : "") + trimmed;
                }
            }
        });

        // Add last paragraph if exists
        if (currentParagraphText) {
            children.push(new Paragraph({ children: [new TextRun(currentParagraphText)], spacing: { after: 120 } }));
        }

        const doc = new Document({
            sections: [{
                properties: {},
                children: children
            }],
        });

        const blob = await Packer.toBlob(doc);
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = (fileName || 'summary') + '.docx';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(link.href);
    } catch (err) {
        console.error("Error generating DOCX:", err);
        alert("Failed to generate Word document. See console for details.");
    }
};

/**
 * Fetches an image from a URL and converts it to a base64 or ArrayBuffer for docx embedding.
 */
const fetchImageAsBuffer = async (url: string): Promise<ArrayBuffer | null> => {
    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error("Failed to fetch image");
        return await response.arrayBuffer();
    } catch (err) {
        console.error("Error fetching image for DOCX:", err);
        return null;
    }
};

/**
 * Enhanced DOCX export that handles markdown rendering and images.
 */
export const downloadSummaryAsDocxWithImages = async (
    markdown: string, 
    sessionImages: any[],
    fileName?: string
): Promise<void> => {
    try {
        const { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, ImageRun } = await import('docx');

        const children: any[] = [
            new Paragraph({
                text: "Session Summary",
                heading: HeadingLevel.TITLE,
                alignment: AlignmentType.CENTER,
                spacing: { after: 400 }
            })
        ];

        // 1. Process images and replace placeholders
        // Markdown summary typically has placeholders like [IMG_1], [IMG_2]...
        const lines = markdown.split('\n');
        
        for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;

            // Handle Headers
            if (trimmed.startsWith('# ')) {
                children.push(new Paragraph({ text: trimmed.substring(2), heading: HeadingLevel.HEADING_1, spacing: { before: 240, after: 120 } }));
                continue;
            } 
            if (trimmed.startsWith('## ')) {
                children.push(new Paragraph({ text: trimmed.substring(3), heading: HeadingLevel.HEADING_2, spacing: { before: 200, after: 100 } }));
                continue;
            }
            if (trimmed.startsWith('### ')) {
                children.push(new Paragraph({ text: trimmed.substring(4), heading: HeadingLevel.HEADING_3, spacing: { before: 160, after: 80 } }));
                continue;
            }

            // Handle Image Placeholders: ![description]([IMG_1])
            const imgMatch = trimmed.match(/!\[(.*?)\]\(\[IMG_(\d+)\]\)/);
            if (imgMatch) {
                const imgIndex = parseInt(imgMatch[2]) - 1;
                const description = imgMatch[1];
                const image = sessionImages[imgIndex];

                if (image && image.imageUrl) {
                    const buffer = await fetchImageAsBuffer(image.imageUrl);
                    if (buffer) {
                        children.push(new Paragraph({
                            children: [
                                new ImageRun({
                                    data: buffer,
                                    transformation: { width: 500, height: 300 }, // Standard size, docx will scale
                                }),
                            ],
                            alignment: AlignmentType.CENTER,
                            spacing: { before: 200, after: 100 }
                        }));
                        if (description) {
                            children.push(new Paragraph({
                                text: `Figure: ${description}`,
                                italic: true,
                                alignment: AlignmentType.CENTER,
                                spacing: { after: 200 }
                            }));
                        }
                    }
                }
                continue;
            }

            // Handle Bullet Points
            if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
                children.push(new Paragraph({ 
                    text: trimmed.substring(2), 
                    bullet: { level: 0 },
                    spacing: { after: 100 }
                }));
                continue;
            }

            // Standard Paragraph
            children.push(new Paragraph({ 
                children: [new TextRun(trimmed)],
                spacing: { after: 120 }
            }));
        }

        const doc = new Document({
            sections: [{
                properties: {},
                children: children
            }],
        });

        const blob = await Packer.toBlob(doc);
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = (fileName || 'summary') + '.docx';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(link.href);
    } catch (err) {
        console.error("Error generating DOCX with images:", err);
        alert("Failed to generate Word document. See console for details.");
    }
};
