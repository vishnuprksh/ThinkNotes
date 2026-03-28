import 'dart:typed_data';
import 'dart:io';
import 'package:syncfusion_flutter_pdf/pdf.dart' as sf;
import '../types.dart';

class DocumentService {
  /// Split text into ~5000 token chunks for AI processing
  /// Approximate: 1 token ≈ 4 characters (simplified calculation)
  static const int tokenLimit = 5000;
  static const int charPerToken = 4;
  static const int chunkSize = tokenLimit * charPerToken; // ~20,000 chars

  /// Replicates React's chunkPagesByCharacters logic:
  /// Group pages into chunks of max 50,000 characters while respecting page boundaries.
  static List<DocumentChunk> chunkPagesByCharacters(List<PDFPageData> pages, {String sourceId = 'pdf'}) {
    const int maxChars = 50000;
    final chunks = <DocumentChunk>[];
    String currentChunkText = '';
    int startPage = 0;
    int chunkIdx = 0;

    for (int i = 0; i < pages.length; i++) {
      final page = pages[i];
      if (startPage == 0) startPage = page.pageNumber;

      if ((currentChunkText.length + page.text.length) > maxChars && currentChunkText.isNotEmpty) {
        // Push the current chunk
        chunks.add(DocumentChunk(
          id: '$sourceId-chunk-${chunkIdx++}',
          pageStart: startPage,
          pageEnd: pages[i - 1].pageNumber,
          text: currentChunkText,
          sourceId: sourceId,
        ));
        
        // Start a new chunk with the current page
        currentChunkText = page.text;
        startPage = page.pageNumber;
      } else {
        // Append to the current chunk
        if (currentChunkText.isNotEmpty) {
          currentChunkText += '\n\n';
        }
        currentChunkText += page.text;
      }
    }

    // Add final chunk if it exists
    if (currentChunkText.isNotEmpty) {
      chunks.add(DocumentChunk(
        id: '$sourceId-chunk-$chunkIdx',
        pageStart: startPage,
        pageEnd: pages.last.pageNumber,
        text: currentChunkText,
        sourceId: sourceId,
      ));
    }

    return chunks;
  }

  /// Create chunks (legacy/alternate method)
  static List<DocumentChunk> createChunks(List<PDFPageData> pages, String sourceId) {
     return chunkPagesByCharacters(pages, sourceId: sourceId);
  }

  /// Extract text from raw PDF data
  static Future<List<PDFPageData>> extractPDFPages(Uint8List pdfData) async {
    final sf.PdfDocument document = sf.PdfDocument(inputBytes: pdfData);
    final pages = <PDFPageData>[];
    
    final sf.PdfTextExtractor extractor = sf.PdfTextExtractor(document);
    
    for (int i = 0; i < document.pages.count; i++) {
      final text = extractor.extractText(startPageIndex: i, endPageIndex: i);
      pages.add(PDFPageData(
        pageNumber: i + 1,
        text: text,
      ));
    }
    
    document.dispose();
    return pages;
  }

  /// Create document metadata from pages
  static DocumentMetadata createMetadata(
    String title,
    List<PDFPageData> pages,
    String sourceType,
    List<PDFOutlineItem> outline,
  ) {
    return DocumentMetadata(
      title: title,
      author: null,
      subject: null,
      keywords: null,
      totalPages: pages.length,
      outline: outline,
      chunkMap: pages.map((p) => ChunkMapEntry(
        chunkId: 'p-${p.pageNumber}',
        pageStart: p.pageNumber,
        pageEnd: p.pageNumber,
        sourceId: p.sourceId ?? 'default',
      )).toList(),
      sourceType: sourceType,
    );
  }
}

class PDFService {
  /// Load PDF from file and extract pages
  static Future<List<PDFPageData>> loadPDFDocument(File file) async {
    try {
      final Uint8List bytes = await file.readAsBytes();
      return await DocumentService.extractPDFPages(bytes);
    } catch (e) {
      rethrow;
    }
  }

  /// Extract outlines from PDF
  static Future<List<PDFOutlineItem>> getOutline(Uint8List pdfData) async {
    final sf.PdfDocument document = sf.PdfDocument(inputBytes: pdfData);
    final sf.PdfBookmarkBase outline = document.bookmarks;
    
    final List<PDFOutlineItem> rootItems = [];
    for (int i = 0; i < outline.count; i++) {
      final bookmark = outline[i];
      
      int pageIndex = -1;
      if (bookmark.destination != null) {
        pageIndex = document.pages.indexOf(bookmark.destination!.page);
      }
      
      rootItems.add(PDFOutlineItem(
        title: bookmark.title,
        pageNumber: pageIndex != -1 ? pageIndex + 1 : 1,
        items: _recursiveMapBookmarks(bookmark, document),
      ));
    }

    document.dispose();
    return rootItems;
  }

  static List<PDFOutlineItem> _recursiveMapBookmarks(sf.PdfBookmark bookmark, sf.PdfDocument document) {
    final List<PDFOutlineItem> items = [];
    for (int i = 0; i < bookmark.count; i++) {
      final child = bookmark[i];
      int pageIndex = -1;
      if (child.destination != null) {
        pageIndex = document.pages.indexOf(child.destination!.page);
      }
      
      items.add(PDFOutlineItem(
        title: child.title,
        pageNumber: pageIndex != -1 ? pageIndex + 1 : 1,
        items: _recursiveMapBookmarks(child, document),
      ));
    }
    return items;
  }

  /// Upload PDF to Storage (Simulated for now, would use firebase_storage in production)
  static Future<String> uploadPDFToStorage(Uint8List pdfData, String userId, String sessionId) async {
    // In production:
    // final ref = FirebaseStorage.instance.ref().child('users/$userId/sessions/$sessionId/document.pdf');
    // await ref.putData(pdfData);
    // return await ref.getDownloadURL();
    
    return 'https://firebasestorage.googleapis.com/v0/b/gen-lang-client-0163057543.appspot.com/o/users%2F$userId%2Fsessions%2F$sessionId%2Fdocument.pdf?alt=media';
  }
}
