import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../providers/session_provider.dart';
import '../../models/app_models.dart';
import '../../services/document_service.dart';
import '../../services/ai_service.dart';

class URLScraperScreen extends StatefulWidget {
  const URLScraperScreen({super.key});

  @override
  State<URLScraperScreen> createState() => _URLScraperScreenState();
}

class _URLScraperScreenState extends State<URLScraperScreen> {
  final TextEditingController _urlController = TextEditingController();
  final ScraperService _scraperService = ScraperService();
  
  String? _scrapedContent;
  bool _isLoading = false;
  String? _loadedUrl;

  Future<void> _scrapeURL() async {
    final url = _urlController.text.trim();
    if (url.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please enter a URL')),
      );
      return;
    }

    setState(() => _isLoading = true);

    try {
      final content = await _scraperService.scrapeWebsite(url);
      
      if (mounted) {
        setState(() {
          _scrapedContent = content;
          _loadedUrl = url;
          _isLoading = false;
        });

        // Create mock PDFPageData entries from scraped content
        final pages = _splitIntoPages(content, url);
        final chunks = DocumentService.createChunks(pages, 'url-$url');

        // Update session
        if (context.mounted) {
          final session = Provider.of<SessionProvider>(context, listen: false);
          
          final asset = DocumentAsset(
            id: 'url-$url',
            name: url,
            type: SourceType.url,
            content: content,
            url: url,
            chunks: chunks,
            pages: pages,
          );
          
          session.addLoadedAsset(asset);
          session.setActiveDocument('url-$url', SourceType.url);
        }

        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Successfully scraped: $url')),
        );
      }
    } catch (e) {
      if (mounted) {
        setState(() => _isLoading = false);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error scraping URL: $e')),
        );
      }
    }
  }

  List<PDFPageData> _splitIntoPages(String content, String url) {
    const pageSize = 5000;
    final pages = <PDFPageData>[];
    
    for (int i = 0; i < content.length; i += pageSize) {
      final endIdx = (i + pageSize < content.length) ? i + pageSize : content.length;
      pages.add(PDFPageData(
        pageNumber: pages.length + 1,
        text: content.substring(i, endIdx),
        sourceId: 'url-$url',
      ));
    }
    
    return pages.isEmpty ? [PDFPageData(pageNumber: 1, text: content, sourceId: 'url-$url')] : pages;
  }

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.all(16.0),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'URL/Web Scraper',
                  style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 16),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _urlController,
                        decoration: InputDecoration(
                          hintText: 'Enter URL (e.g., https://example.com)',
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(8),
                          ),
                        ),
                        onSubmitted: (_) => _isLoading ? null : _scrapeURL(),
                      ),
                    ),
                    const SizedBox(width: 8),
                    ElevatedButton.icon(
                      onPressed: _isLoading ? null : _scrapeURL,
                      icon: const Icon(Icons.language),
                      label: const Text('Scrape'),
                    ),
                  ],
                ),
                if (_isLoading)
                  Padding(
                    padding: const EdgeInsets.only(top: 16.0),
                    child: Column(
                      children: const [
                        LinearProgressIndicator(),
                        SizedBox(height: 8),
                        Text('Extracting content from URL...'),
                      ],
                    ),
                  ),
              ],
            ),
          ),
          if (_scrapedContent != null) ...[
            const Divider(),
            Padding(
              padding: const EdgeInsets.all(16.0),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Extracted Content',
                    style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                  ),
                  const SizedBox(height: 8),
                  if (_loadedUrl != null)
                    Text(
                      'From: $_loadedUrl',
                      style: TextStyle(fontSize: 12, color: Colors.grey[600]),
                      overflow: TextOverflow.ellipsis,
                    ),
                  const SizedBox(height: 16),
                  Container(
                    decoration: BoxDecoration(
                      border: Border.all(color: Colors.grey),
                      borderRadius: BorderRadius.circular(8),
                    ),
                    constraints: const BoxConstraints(minHeight: 400),
                    child: SingleChildScrollView(
                      child: Padding(
                        padding: const EdgeInsets.all(16.0),
                        child: Text(
                          _scrapedContent!,
                          style: const TextStyle(fontSize: 14, height: 1.6),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ] else if (!_isLoading)
            Padding(
              padding: const EdgeInsets.all(32.0),
              child: Center(
                child: Column(
                  children: const [
                    Icon(Icons.language, size: 64, color: Colors.grey),
                    SizedBox(height: 16),
                    Text(
                      'Enter a URL to scrape and extract content',
                      style: TextStyle(fontSize: 16, color: Colors.grey),
                      textAlign: TextAlign.center,
                    ),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }

  @override
  void dispose() {
    _urlController.dispose();
    super.dispose();
  }
}
