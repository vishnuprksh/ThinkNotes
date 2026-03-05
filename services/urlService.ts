
import { PDFDocumentData, PDFPageData, PDFOutlineItem } from '../types';

import { APP_CONFIG } from '../config';

/**
 * Parses raw HTML into a clean Markdown format for the AI to process.
 */
const parseHtmlToMarkdown = (html: string): string => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');

    // 1. Remove clutter typically found on web pages
    const junkSelectors = [
        'script', 'style', 'noscript', 'iframe', 'svg',
        'header', 'footer', 'nav', 'aside', 'form',
        '.ad', '.ads', '.advertisement', '#cookie-banner',
        '[role="alert"]', '[role="banner"]', '[role="dialog"]'
    ];
    junkSelectors.forEach(sel => {
        doc.querySelectorAll(sel).forEach(el => el.remove());
    });

    // 2. Recursive function to traverse the DOM and build a Markdown string
    const walk = (node: Node): string => {
        if (node.nodeType === Node.TEXT_NODE) {
            const text = node.textContent || '';
            return text.replace(/\s+/g, ' '); // Collapse multiple spaces/newlines
        }

        if (node.nodeType !== Node.ELEMENT_NODE) return '';

        const el = node as HTMLElement;
        const tagName = el.tagName.toLowerCase();

        // Skip hidden elements
        if (el.style.display === 'none' || el.style.visibility === 'hidden') return '';

        let content = '';
        el.childNodes.forEach(child => {
            content += walk(child);
        });

        // Map HTML elements to Markdown equivalents
        switch (tagName) {
            case 'h1': return `\n# ${content.trim()}\n\n`;
            case 'h2': return `\n## ${content.trim()}\n\n`;
            case 'h3': return `\n### ${content.trim()}\n\n`;
            case 'h4': case 'h5': case 'h6': return `\n#### ${content.trim()}\n\n`;
            case 'p': return `${content.trim()}\n\n`;
            case 'div': case 'section': case 'article':
                return content.trim() ? `${content.trim()}\n\n` : '';
            case 'br': return '\n';
            case 'hr': return '\n---\n';
            case 'ul': case 'ol': return `\n${content}\n`;
            case 'li': return `- ${content.trim()}\n`;
            case 'strong': case 'b': return ` **${content.trim()}** `;
            case 'em': case 'i': return ` *${content.trim()}* `;
            case 'a':
                const href = el.getAttribute('href');
                return href ? ` [${content.trim()}](${href}) ` : content;
            case 'code': return ` \`${content.trim()}\` `;
            case 'pre': return `\n\`\`\`\n${content.trim()}\n\`\`\`\n`;
            case 'blockquote': return `\n> ${content.trim()}\n\n`;
            case 'tr': return `| ${content} |\n`;
            case 'td': case 'th': return `${content.trim()} |`;
            case 'table': return `\n${content}\n`;
            default: return content;
        }
    };

    const root = doc.querySelector('main') || doc.querySelector('article') || doc.body;
    return walk(root).trim();
};

const extractOutlineFromMarkdown = (pages: PDFPageData[]): PDFOutlineItem[] => {
    const outline: PDFOutlineItem[] = [];

    pages.forEach(page => {
        const lines = page.text.split('\n');
        lines.forEach(line => {
            const match = line.match(/^(#{1,3})\s+(.+)/);
            if (match) {
                const title = match[2].trim();
                outline.push({
                    title: title,
                    pageNumber: page.pageNumber,
                    items: []
                });
            }
        });
    });

    return outline;
};

export const scrapeUrl = async (url: string): Promise<PDFDocumentData> => {
    try {
        const serviceUrl = APP_CONFIG.SCRAPER_SERVICE_URL;
        if (!serviceUrl) {
            throw new Error("Scraper service URL configuration is missing.");
        }

        const fetchUrl = new URL(serviceUrl);
        fetchUrl.searchParams.set('url', url);

        const response = await fetch(fetchUrl.toString(), {
            method: 'GET',
            mode: 'cors',
        });

        if (!response.ok) {
            const errText = await response.text().catch(() => '');
            throw new Error(`Scraper service error (${response.status}): ${errText}`);
        }

        const contentType = response.headers.get('content-type');
        let markdownText = "";
        let pageTitle = "";

        if (contentType && contentType.includes('application/json')) {
            const data = await response.json();
            markdownText = data.markdown || data.content || data.text || "";
            pageTitle = data.title || "";
        } else {
            const htmlText = await response.text();
            markdownText = parseHtmlToMarkdown(htmlText);
            const titleMatch = htmlText.match(/<title>(.*?)<\/title>/i);
            pageTitle = titleMatch ? titleMatch[1] : "";
        }

        if (!markdownText || markdownText.length < 50) {
            throw new Error('Retrieved content is too sparse to process.');
        }

        const charsPerPage = 3500;
        const totalLength = markdownText.length;
        const totalPages = Math.max(1, Math.ceil(totalLength / charsPerPage));
        const pages: PDFPageData[] = [];

        for (let i = 0; i < totalPages; i++) {
            const start = i * charsPerPage;
            const end = Math.min(start + charsPerPage, totalLength);
            pages.push({
                pageNumber: i + 1,
                text: markdownText.substring(start, end)
            });
        }

        const outline = extractOutlineFromMarkdown(pages);

        return {
            sourceType: 'url',
            url: url,
            fileName: pageTitle || new URL(url).hostname,
            totalPages: totalPages,
            pages: pages,
            fileData: null,
            outline: outline.length > 0 ? outline : undefined,
            documents: []
        };

    } catch (error) {
        console.error("Scrape URL failed:", error);
        throw new Error(`Failed to capture website: ${error instanceof Error ? error.message : "Network error"}`);
    }
};

export const scrapeYoutubeVideo = async (url: string): Promise<PDFDocumentData> => {
    try {
        const serviceUrl = APP_CONFIG.SCRAPER_SERVICE_URL;
        if (!serviceUrl) {
            throw new Error("Scraper service URL configuration is missing.");
        }

        const fetchUrl = new URL(serviceUrl);
        fetchUrl.searchParams.set('url', url);
        fetchUrl.searchParams.set('type', 'youtube');

        const response = await fetch(fetchUrl.toString(), {
            method: 'GET',
            mode: 'cors',
        });

        if (!response.ok) {
            const errText = await response.text().catch(() => '');
            if (response.status === 404) {
                throw new Error("No transcript found for this video.");
            }
            throw new Error(`YouTube service error (${response.status}): ${errText}`);
        }

        const data = await response.json();
        const markdownText = data.markdown || "";
        const pageTitle = data.title || "YouTube Transcript";

        if (!markdownText || markdownText.length < 50) {
            throw new Error('Retrieved transcript is too sparse/empty.');
        }

        const charsPerPage = 3500;
        const totalLength = markdownText.length;
        const totalPages = Math.max(1, Math.ceil(totalLength / charsPerPage));
        const pages: PDFPageData[] = [];

        for (let i = 0; i < totalPages; i++) {
            const start = i * charsPerPage;
            const end = Math.min(start + charsPerPage, totalLength);
            pages.push({
                pageNumber: i + 1,
                text: markdownText.substring(start, end)
            });
        }

        let videoId = '';
        try {
            const urlObj = new URL(url);
            if (urlObj.hostname.includes('youtube.com')) {
                videoId = urlObj.searchParams.get('v') || '';
            } else if (urlObj.hostname.includes('youtu.be')) {
                videoId = urlObj.pathname.slice(1);
            }
        } catch(e) {}
        
        const thumbnailUrl = videoId ? `https://img.youtube.com/vi/${videoId}/mqdefault.jpg` : undefined;

        return {
            sourceType: 'youtube',
            url: url,
            fileName: pageTitle,
            totalPages: totalPages,
            pages: pages,
            fileData: null,
            documents: [],
            thumbnailUrl: thumbnailUrl
        };

    } catch (error) {
        console.error("YouTube transcription failed:", error);
        throw new Error(`YouTube transcription failed: ${error instanceof Error ? error.message : "Unknown error"}`);
    }
};
