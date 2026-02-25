const { onRequest } = require("firebase-functions/v2/https");
const cors = require('cors')({ origin: true });
const AdmZip = require("adm-zip");
const { GoogleGenAI } = require("@google/genai");

/**
 * Universal Content Scraper & Ingestor
 * Handles:
 * 1. Web Scraping (Default): Fetches HTML/JSON from a URL.
 * 2. Repo Ingestion (type='repo'): Downloads and extracts GitHub archives.
 */
exports.scrapeUrl = onRequest(
  {
    memory: "1GiB",
    timeoutSeconds: 60,
    region: "us-central1",
    maxInstances: 10,
  },
  (request, response) => {
    cors(request, response, async () => {
      const url = request.query.url || request.body.url;
      const type = request.query.type || request.body.type;

      if (!url) {
        response.status(400).send("Missing 'url' parameter.");
        return;
      }

      // --- REPO INGESTION MODE ---
      if (type === 'repo') {
        if (!url.includes("github.com")) {
          response.status(400).send("Invalid or missing GitHub URL.");
          return;
        }

        try {
          // Construct archive URL (assuming main/master HEAD)
          // e.g. https://github.com/user/repo -> https://github.com/user/repo/archive/HEAD.zip
          const cleanUrl = url.replace(/\/$/, "");
          const zipUrl = `${cleanUrl}/archive/HEAD.zip`;

          const zipResp = await fetch(zipUrl, {
            headers: {
              'User-Agent': 'ThinkNotes-App/1.0' // GitHub requires a User-Agent
            }
          });

          if (!zipResp.ok) {
            throw new Error(`Failed to download repo: ${zipResp.statusText}`);
          }

          const arrayBuffer = await zipResp.arrayBuffer();
          const buffer = Buffer.from(arrayBuffer);
          const zip = new AdmZip(buffer);
          const zipEntries = zip.getEntries();

          const files = [];
          const IGNORED_DIRS = ['node_modules', '.git', 'dist', 'build', 'coverage', '.vscode', '.idea', '__pycache__'];
          const IGNORED_EXT = ['.png', '.jpg', '.jpeg', '.gif', '.ico', '.pdf', '.zip', '.tar', '.gz', '.woff', '.woff2', '.ttf', '.eot', '.mp4', '.mp3', '.exe', '.dll', '.so', '.dylib', '.class', '.pyc'];

          for (const entry of zipEntries) {
            if (entry.isDirectory) continue;

            // Normalize path (strip root folder often added by github zip)
            const parts = entry.entryName.split('/');
            parts.shift(); // Remove root folder
            const path = parts.join('/');

            if (!path) continue;

            // Skip ignored directories
            if (IGNORED_DIRS.some(dir => path.includes(`/${dir}/`) || path.startsWith(`${dir}/`))) {
              continue;
            }

            // Skip binary extensions
            const lowerName = entry.name.toLowerCase();
            if (IGNORED_EXT.some(ext => lowerName.endsWith(ext))) {
              continue;
            }

            // Skip large files (> 500KB) to prevent payload issues
            if (entry.header.size > 500 * 1024) continue;

            const content = entry.getData().toString("utf8");

            // Basic binary check (null bytes)
            if (content.indexOf('\0') !== -1) continue;

            files.push({
              path: path,
              name: entry.name,
              content: content
            });

            // Cap at 50 files to respect limits
            if (files.length >= 50) break;
          }

          response.status(200).json({
            repo: cleanUrl.split('/').pop(),
            files: files
          });

        } catch (error) {
          console.error("Repo Ingest Error:", error);
          response.status(500).send(`Failed to ingest repo: ${error.message}`);
        }
        return;
      }

      // --- YOUTUBE TRANSCRIPT MODE ---
      if (type === 'youtube') {
        try {
          const { YoutubeTranscript } = await import('youtube-transcript');

          const videoId = url.match(/(?:v=|\/)([\w-]{11})(?:\?|&|\/|$)/)?.[1];
          if (!videoId) {
            response.status(400).send("Invalid YouTube URL.");
            return;
          }

          const transcript = await YoutubeTranscript.fetchTranscript(videoId);

          if (!transcript || transcript.length === 0) {
            response.status(404).send("No transcript found for this video.");
            return;
          }

          // Convert transcript segments to a single string
          const transcriptText = transcript.map(t => t.text).join(' ');

          // Try to get video title via simple fetch as youtube-transcript doesn't provide it
          let title = "YouTube Video";
          try {
            const pageResp = await fetch(url);
            const html = await pageResp.text();
            const titleMatch = html.match(/<title>(.*?)<\/title>/);
            if (titleMatch && titleMatch[1]) {
              title = titleMatch[1].replace(" - YouTube", "");
            }
          } catch (e) {
            console.warn("Failed to fetch video title:", e);
          }

          response.status(200).json({
            title: title,
            markdown: transcriptText
          });

        } catch (error) {
          console.error("YouTube Error:", error);
          response.status(500).send(`Failed to get transcript: ${error.message}`);
        }
        return;
      }

      // --- DEFAULT WEB SCRAPING MODE ---
      try {
        const targetResponse = await fetch(url, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
          }
        });

        if (!targetResponse.ok) {
          response.status(targetResponse.status).send(`Target server returned ${targetResponse.status}`);
          return;
        }

        const html = await targetResponse.text();
        response.status(200).send(html);

      } catch (error) {
        console.error("Scraping Error:", error);
        response.status(500).send(`Failed to scrape URL: ${error.message}`);
      }
    });
  }
);

exports.generateMindMap = onRequest(
  {
    memory: "1GiB",
    timeoutSeconds: 60,
    region: "us-central1",
    maxInstances: 10,
  },
  (request, response) => {
    cors(request, response, async () => {
      const { pages, sourceType, goal } = request.body;

      if (!pages) {
        response.status(400).send("Missing pages");
        return;
      }

      try {
        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
        // Sample roughly 20 pages or chunks evenly distributed
        const step = Math.ceil(pages.length / 20);
        const contextPages = pages.filter((_, i) => i % step === 0);
        const context = contextPages.map(p => `Page ${p.pageNumber}: ${p.text}`).join('\n').substring(0, 30000);

        const prompt = `Generate a structured learning plan (mind map) for the following content. The goal is: "${goal || 'Understand the content'}"

Content:
${context}

Return a JSON array of mind map nodes with this structure:
[
  {
    "id": "unique_id",
    "title": "Node Title",
    "description": "Brief description",
    "pageNumber": 1,
    "children": [],
    "status": "locked"
  }
]

Make it hierarchical with main topics as top-level nodes, and subtopics as children. Include page numbers where relevant.`;

        const result = await ai.models.generateContent({
          model: "gemini-1.5-flash",
          contents: prompt,
          config: {
            responseMimeType: "application/json"
          }
        });

        const nodes = JSON.parse(result.response.text());
        response.status(200).send(nodes);
      } catch (error) {
        console.error("Generate mind map error:", error);
        response.status(500).send("Failed to generate mind map");
      }
    });
  }
);