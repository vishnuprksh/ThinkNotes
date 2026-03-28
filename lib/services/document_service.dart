import 'dart:typed_data';
import 'dart:io';
import '../models/app_models.dart';

class DocumentService {
  /// Split text into ~5000 token chunks for AI processing
  /// Approximate: 1 token ≈ 4 characters (simplified calculation)
  static const int TOKEN_LIMIT = 5000;
  static const int CHAR_PER_TOKEN = 4;
  static const int CHUNK_SIZE = TOKEN_LIMIT * CHAR_PER_TOKEN; // ~20,000 chars

  /// Process PDF pages and create chunks
  static List<DocumentChunk> createChunks(
    List<PDFPageData> pages,
    String sourceId,
  ) {
    final chunks = <DocumentChunk>[];
    String accumulatedText = '';
    int chunkIdx = 0;
    int pageStart = 0;
    int pageEnd = 0;

    for (final page in pages) {
      accumulatedText += '--- Page ${page.pageNumber} ---\n${page.text}\n\n';
      
      if (pageStart == 0) pageStart = page.pageNumber;
      pageEnd = page.pageNumber;

      // If accumulated text exceeds chunk size, create a chunk
      if (accumulatedText.length >= CHUNK_SIZE) {
        final chunk = DocumentChunk(
          id: '$sourceId-chunk-${chunkIdx++}',
          pageStart: pageStart,
          pageEnd: pageEnd,
          text: accumulatedText.substring(0, CHUNK_SIZE),
          sourceId: sourceId,
        );
        chunks.add(chunk);

        // Carry over the remainder to next chunk
        accumulatedText = accumulatedText.substring(CHUNK_SIZE);
        pageStart = pageEnd + 1;
      }
    }

    // Add final chunk if there's remaining text
    if (accumulatedText.isNotEmpty) {
      final chunk = DocumentChunk(
        id: '$sourceId-chunk-${chunkIdx}',
        pageStart: pageStart,
        pageEnd: pageEnd,
        text: accumulatedText,
        sourceId: sourceId,
      );
      chunks.add(chunk);
    }

    return chunks;
  }

  /// Extract text from raw PDF data (simplified - actual implementation would use PDF parsing)
  static List<PDFPageData> extractPDFPages(Uint8List pdfData) {
    // NOTE: This is a placeholder. In production, you would use:
    // - `pdfx` package's PdfDocument to extract actual text
    // - Or integrate with a Cloud Function that handles PDF text extraction
    // For now, we return empty pages that will be populated by the cloud function
    return [];
  }

  /// Create document metadata from pages
  static DocumentMetadata createMetadata(
    String title,
    List<PDFPageData> pages,
    String sourceType,
  ) {
    return DocumentMetadata(
      title: title,
      author: null,
      subject: null,
      keywords: null,
      totalPages: pages.length,
      outline: [],
      chunkMap: [],
      sourceType: sourceType,
    );
  }
}

class PDFService {
  /// Load PDF from file and extract pages
  static Future<List<PDFPageData>> loadPDFDocument(File file) async {
    try {
      final bytes = await file.readAsBytes();
      // This would be handled by a cloud function or pdfx package
      // Placeholder for demonstration
      return [];
    } catch (e) {
      rethrow;
    }
  }

  /// Upload PDF to Firebase Storage and trigger backend processing
  static Future<String> uploadPDFToStorage(Uint8List pdfData, String fileName) async {
    // Placeholder - this would integrate with Firebase Storage
    // In production: Use firebase_storage package
    return 'gs://gen-lang-client-0163057543.firebasestorage.app/$fileName';
  }
}
