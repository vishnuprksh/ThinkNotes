import { useState } from 'react';
import { PDFDocumentData, User, SessionGroup } from '../types';
import { extractTextFromPDF, createDocumentAssetFromPDF } from '../services/pdfService';
import { scrapeUrl, scrapeYoutubeVideo } from '../services/urlService';
import { processRepoUpload, ingestRepoFromUrl, createCodeSessionData } from '../services/codeService';
import { groupService } from '../services/group';

interface UseImportLogicProps {
    user: User | null;
    onInitialize: (data: PDFDocumentData, targetGroupId?: string) => Promise<void>;
}

export const useImportLogic = ({ user, onInitialize }: UseImportLogicProps) => {
    const [isImporting, setIsImporting] = useState(false);

    const importFile = async (input: File | FileList) => {
        setIsImporting(true);
        try {
            const files = input instanceof FileList ? Array.from(input) : [input];
            if (files.length === 0) return;

            const mainFile = files[0];
            const data = await extractTextFromPDF(mainFile);
            
            if (files.length > 1) {
                const otherFiles = files.slice(1);
                const otherAssets = await Promise.all(otherFiles.map(f => createDocumentAssetFromPDF(f)));
                
                data.documents.push(...otherAssets);
                
                let currentCount = data.totalPages;
                otherAssets.forEach(asset => {
                    const assetPages = asset.pages || [];
                    const adjustedPages = assetPages.map(p => ({
                        ...p,
                        pageNumber: p.pageNumber + currentCount
                    }));
                    data.pages.push(...adjustedPages);
                    currentCount += (asset.pageCount || 0);
                });
                data.totalPages = currentCount;
            }

            data.sourceType = 'pdf';
            await onInitialize(data);
        } catch (e) {
            console.error("PDF Import Error:", e);
            alert("Failed to parse PDF.");
        } finally {
            setIsImporting(false);
        }
    };

    const importRepo = async (fileList: FileList) => {
        setIsImporting(true);
        try {
            const data = await processRepoUpload(fileList);
            let targetGroupId = 'general';
            if (user) {
                // Auto-create a private group for the repo
                try {
                    const group = await groupService.createGroup(user.id, data.fileName, true);
                    targetGroupId = group.id;
                } catch (e) {
                    console.error("Failed to create group for repo", e);
                }
            }
            await onInitialize(data, targetGroupId);
        } catch (error) {
            alert(`Import failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
        } finally {
            setIsImporting(false);
        }
    };

    const importUrl = async (input: string, mode: 'web' | 'youtube' | 'repo' | 'code') => {
        setIsImporting(true);
        try {
            let data: PDFDocumentData;
            if (mode === 'youtube') {
                data = await scrapeYoutubeVideo(input);
            } else if (mode === 'repo') {
                data = await ingestRepoFromUrl(input);
            } else if (mode === 'code') {
                data = createCodeSessionData(input);
            } else {
                data = await scrapeUrl(input);
            }
            
            let targetGroupId = 'general';
            if (mode === 'repo' && user) {
                try {
                    const group = await groupService.createGroup(user.id, data.fileName, true);
                    targetGroupId = group.id;
                } catch (e) { console.error(e); }
            }

            await onInitialize(data, targetGroupId);
        } catch (error) {
            alert(`Failed to process: ${error instanceof Error ? error.message : "Unknown error"}`);
        } finally {
            setIsImporting(false);
        }
    };

    const createNote = () => {
        const data: PDFDocumentData = {
            sourceType: 'note',
            fileName: 'Untitled Note',
            totalPages: 1,
            pages: [{ pageNumber: 1, text: '' }],
            fileData: null,
            documents: []
        };
        onInitialize(data);
    };

    return {
        isImporting,
        importFile,
        importRepo,
        importUrl,
        createNote
    };
};
