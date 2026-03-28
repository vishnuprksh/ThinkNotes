
import { PDFDocumentData, RepoFile } from '../types';
import hljs from 'highlight.js';
import { APP_CONFIG } from '../config';

export const detectLanguage = (code: string, fileName?: string): string => {
    // Try to guess by extension first
    if (fileName) {
        const ext = fileName.split('.').pop()?.toLowerCase();
        if (ext === 'ts' || ext === 'tsx') return 'typescript';
        if (ext === 'js' || ext === 'jsx') return 'javascript';
        if (ext === 'py') return 'python';
        if (ext === 'html') return 'html';
        if (ext === 'css') return 'css';
        if (ext === 'json') return 'json';
        if (ext === 'rs') return 'rust';
        if (ext === 'go') return 'go';
        if (ext === 'java') return 'java';
        if (ext === 'cpp' || ext === 'c') return 'cpp';
        if (ext === 'md') return 'markdown';
        if (ext === 'sh') return 'bash';
        if (ext === 'yaml' || ext === 'yml') return 'yaml';
        if (ext === 'sql') return 'sql';
    }
    
    // Fallback to auto-detection
    const result = hljs.highlightAuto(code);
    return result.language || 'plaintext';
};

export const createCodeSessionData = (code: string): PDFDocumentData => {
    const language = detectLanguage(code);
    
    return {
        sourceType: 'code',
        fileName: `Snippet (${language})`,
        totalPages: 1,
        codeLanguage: language,
        pages: [{ pageNumber: 1, text: code }],
        fileData: null,
        documents: []
    };
};

export const ingestRepoFromUrl = async (url: string): Promise<PDFDocumentData> => {
    let owner = '';
    let repo = '';
    
    // 1. Robust URL parsing
    try {
        const u = new URL(url);
        if (u.hostname !== 'github.com' && u.hostname !== 'www.github.com') {
             throw new Error("Only github.com URLs are supported currently.");
        }

        // Remove leading slash and split
        const parts = u.pathname.replace(/^\//, '').split('/').filter(p => p.trim() !== '');
        
        if (parts.length >= 2) {
            owner = parts[0];
            // Remove .git extension if present
            repo = parts[1].replace(/\.git$/, '');
        }
    } catch (e) {
        throw new Error(e instanceof Error ? e.message : "Invalid GitHub URL format.");
    }

    if (!owner || !repo) throw new Error("Could not detect owner and repo from URL.");

    // 2. Fetch Repo Info to get default branch
    const repoInfoResp = await fetch(`https://api.github.com/repos/${owner}/${repo}`);
    if (!repoInfoResp.ok) {
        if (repoInfoResp.status === 403) throw new Error("GitHub API Rate Limit Exceeded. Please try again later.");
        if (repoInfoResp.status === 404) throw new Error(`Repository not found or is private: ${owner}/${repo}`);
        throw new Error(`GitHub API Error: ${repoInfoResp.statusText}`);
    }
    const repoInfo = await repoInfoResp.json();
    const branch = repoInfo.default_branch || 'main';

    // 3. Fetch Recursive Tree
    const treeResp = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`);
    if (!treeResp.ok) throw new Error("Failed to fetch repository file list.");
    const treeData = await treeResp.json();

    if (treeData.truncated) console.warn("Repository is large; file list truncated.");

    const allItems = treeData.tree || [];
    
    // 4. Filter for text/code files
    const ALLOWED_EXTS = ['js', 'jsx', 'ts', 'tsx', 'py', 'rb', 'java', 'go', 'rs', 'c', 'cpp', 'h', 'hpp', 'md', 'txt', 'html', 'css', 'json', 'yaml', 'yml', 'sh', 'sql', 'toml', 'xml'];
    const IGNORED_DIRS = ['node_modules', 'dist', 'build', 'out', 'vendor', 'target', '.git', '.github', '.vscode', '.idea', 'coverage'];

    const targetFiles = allItems.filter((item: any) => {
        if (item.type !== 'blob') return false;
        
        const path = item.path;
        // Skip ignored directories
        if (IGNORED_DIRS.some(d => path.startsWith(d + '/') || path.includes('/' + d + '/'))) return false;
        
        const ext = path.split('.').pop()?.toLowerCase();
        return ext && ALLOWED_EXTS.includes(ext);
    }).slice(0, 30); // Hard limit to prevent browser memory issues

    if (targetFiles.length === 0) throw new Error("No supported text/code files found in this repository.");

    // 5. Fetch Content from Raw Domain (CORS friendly)
    const files: RepoFile[] = [];
    const promises = targetFiles.map(async (item: any) => {
        const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${item.path}`;
        try {
            const res = await fetch(rawUrl);
            if (res.ok) {
                const text = await res.text();
                // Basic binary check (null char)
                if (!text.includes('\0')) {
                    files.push({
                        path: item.path,
                        name: item.path.split('/').pop() || item.path,
                        content: text,
                        language: detectLanguage(text, item.path)
                    });
                }
            }
        } catch(e) {
            console.warn(`Failed to load ${item.path}`, e);
        }
    });

    await Promise.all(promises);

    if (files.length === 0) throw new Error("Could not load any file contents.");

    // Sort by path for cleaner UI
    files.sort((a, b) => a.path.localeCompare(b.path));

    // Default to README or first file
    let initialIndex = files.findIndex(f => f.name.toLowerCase() === 'readme.md');
    if (initialIndex === -1) initialIndex = 0;

    return {
        sourceType: 'repo',
        fileName: `${owner}/${repo}`,
        totalPages: 1,
        codeLanguage: files[initialIndex].language,
        pages: [{ pageNumber: 1, text: files[initialIndex].content }],
        files: files,
        activeFileIndex: initialIndex,
        fileData: null,
        documents: []
    };
};

export const processRepoUpload = async (fileList: FileList): Promise<PDFDocumentData> => {
    const files: RepoFile[] = [];
    let rootName = "Repository";

    // Sort files to have a cleaner structure (though typically handled by UI)
    const sortedFiles = Array.from(fileList).sort((a, b) => a.webkitRelativePath.localeCompare(b.webkitRelativePath));

    if (sortedFiles.length > 0) {
        const firstPath = sortedFiles[0].webkitRelativePath;
        rootName = firstPath.split('/')[0] || "Repository";
    }

    const IGNORED_DIRS = ['node_modules', '.git', 'dist', 'build', 'coverage', '.vscode', '.idea'];
    const IGNORED_EXT = ['.png', '.jpg', '.jpeg', '.gif', '.ico', '.pdf', '.zip', '.tar', '.gz', '.woff', '.woff2', '.ttf'];

    for (const file of sortedFiles) {
        const path = file.webkitRelativePath;
        
        // Skip ignored directories
        if (IGNORED_DIRS.some(dir => path.includes(`/${dir}/`) || path.startsWith(`${dir}/`))) {
            continue;
        }

        // Skip binary/ignored extensions
        const lowerName = file.name.toLowerCase();
        if (IGNORED_EXT.some(ext => lowerName.endsWith(ext))) {
            continue;
        }

        try {
            const text = await file.text();
            // Basic check to avoid binary files that slipped through extension check
            // (Files with null bytes are typically binary)
            if (text.indexOf('\0') !== -1) continue;

            if (text.trim().length > 0) {
                files.push({
                    path: path,
                    name: file.name,
                    content: text,
                    language: detectLanguage(text, file.name)
                });
            }
        } catch (e) {
            console.warn(`Failed to read file ${path}`, e);
        }
    }

    if (files.length === 0) {
        throw new Error("No readable text files found in this directory.");
    }

    // Default to the first file (Readme if possible)
    let initialIndex = files.findIndex(f => f.name.toLowerCase() === 'readme.md');
    if (initialIndex === -1) initialIndex = 0;

    const initialFile = files[initialIndex];

    return {
        sourceType: 'repo',
        fileName: rootName,
        totalPages: 1, // Conceptually 1 page per file, but we only show active file
        codeLanguage: initialFile.language,
        pages: [{ pageNumber: 1, text: initialFile.content }],
        files: files,
        activeFileIndex: initialIndex,
        fileData: null,
        documents: []
    };
};
