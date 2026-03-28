import 'dart:typed_data';

class PDFPageData {
  final int pageNumber;
  final String text;
  final String? sourceId;

  PDFPageData({required this.pageNumber, required this.text, this.sourceId});
}

class PDFOutlineItem {
  final String title;
  final int? pageNumber;
  final List<PDFOutlineItem> items;

  PDFOutlineItem({required this.title, this.pageNumber, this.items = const []});
}

class DocumentChunk {
  final String id;
  final int pageStart;
  final int pageEnd;
  final String text;
  final String sourceId;

  DocumentChunk({
    required this.id,
    required this.pageStart,
    required this.pageEnd,
    required this.text,
    required this.sourceId,
  });
}

class ChunkMapEntry {
  final String chunkId;
  final int pageStart;
  final int pageEnd;
  final String sourceId;

  ChunkMapEntry({
    required this.chunkId,
    required this.pageStart,
    required this.pageEnd,
    required this.sourceId,
  });
}

class DocumentMetadata {
  final String title;
  final String? author;
  final String? subject;
  final String? keywords;
  final int totalPages;
  final List<PDFOutlineItem> outline;
  final List<ChunkMapEntry> chunkMap;
  final String? sourceType;
  final List<Map<String, dynamic>>? documents;

  DocumentMetadata({
    required this.title,
    this.author,
    this.subject,
    this.keywords,
    required this.totalPages,
    required this.outline,
    required this.chunkMap,
    this.sourceType,
    this.documents,
  });
}

class RepoFile {
  final String path;
  final String name;
  final String content;
  final String language;

  RepoFile({
    required this.path,
    required this.name,
    required this.content,
    required this.language,
  });
}

enum SourceType { pdf, url, youtube, note, brainstorm, code, repo }

class DocumentAsset {
  final String id;
  final String name;
  final SourceType type;
  final String? content;
  final String? url;
  final Uint8List? fileData;
  final List<PDFPageData>? pages;
  final int? pageCount;
  final String? language;
  final bool? isIndexed;
  final bool? isProcessing;
  final List<PDFOutlineItem>? outline;
  final List<DocumentChunk>? chunks;
  final String? thumbnailData;
  final String? thumbnailUrl;
  final DocumentMetadata? documentMetadata;

  DocumentAsset({
    required this.id,
    required this.name,
    required this.type,
    this.content,
    this.url,
    this.fileData,
    this.pages,
    this.pageCount,
    this.language,
    this.isIndexed,
    this.isProcessing,
    this.outline,
    this.chunks,
    this.thumbnailData,
    this.thumbnailUrl,
    this.documentMetadata,
  });
}

class TextChunk {
  final int index;
  final String text;
  final int pageStart;
  final int pageEnd;
  final int totalChunks;

  TextChunk({
    required this.index,
    required this.text,
    required this.pageStart,
    required this.pageEnd,
    required this.totalChunks,
  });
}

class PDFDocumentData {
  final SourceType? sourceType;
  final String? url;
  final String fileName;
  final int totalPages;
  final List<PDFPageData> pages;
  final Uint8List? fileData;
  final String? storagePath;
  final String? extractedTextStoragePath;
  final String? codeLanguage;
  final List<RepoFile>? files;
  final int? activeFileIndex;
  final List<PDFOutlineItem>? outline;
  final List<DocumentAsset> documents;
  final String? activeDocumentId;
  final String? sessionGoal;
  final List<DocumentChunk>? chunks;
  final DocumentMetadata? metadata;
  final String? thumbnailData;
  final String? thumbnailUrl;
  final int? startPage;
  final int? endPage;

  PDFDocumentData({
    this.sourceType,
    this.url,
    required this.fileName,
    required this.totalPages,
    required this.pages,
    this.fileData,
    this.storagePath,
    this.extractedTextStoragePath,
    this.codeLanguage,
    this.files,
    this.activeFileIndex,
    this.outline,
    required this.documents,
    this.activeDocumentId,
    this.sessionGoal,
    this.chunks,
    this.metadata,
    this.thumbnailData,
    this.thumbnailUrl,
    this.startPage,
    this.endPage,
  });
}

enum MessageRole { user, model, system }

class ChatMessage {
  final String id;
  final MessageRole role;
  final String text;
  final bool? isThinking;

  ChatMessage({
    required this.id,
    required this.role,
    required this.text,
    this.isThinking,
  });

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'role': role.name,
      'text': text,
      if (isThinking != null) 'isThinking': isThinking,
    };
  }
}

class GeminiConfig {
  final double? temperature;
  final int? topK;
  final double? topP;

  GeminiConfig({this.temperature, this.topK, this.topP});
}

class User {
  final String id;
  final String email;
  final String name;

  User({required this.id, required this.email, required this.name});
}

class SessionNote {
  final String id;
  final String text;
  final int createdAt;

  SessionNote({required this.id, required this.text, required this.createdAt});
}

class SessionImage {
  final String id;
  final String imageUrl;
  final String description;
  final int? pageNumber;
  final int timestamp;

  SessionImage({
    required this.id,
    required this.imageUrl,
    required this.description,
    this.pageNumber,
    required this.timestamp,
  });
}

class MindMapNode {
  final String id;
  final String? numberLabel;
  final int? depth;
  final String title;
  final String description;
  final int pageNumber;
  final int? pageEnd;
  final List<MindMapNode> children;
  final bool isGenerated;
  final bool isInProgress;

  MindMapNode({
    required this.id,
    this.numberLabel,
    this.depth,
    required this.title,
    required this.description,
    required this.pageNumber,
    this.pageEnd,
    required this.children,
    required this.isGenerated,
    required this.isInProgress,
  });
}

class SessionGroup {
  final String id;
  final String name;
  final bool isPrivate;
  final String userId;
  final int createdAt;
  final String? emoji;
  final String? backgroundImage;
  final String? description;

  SessionGroup({
    required this.id,
    required this.name,
    required this.isPrivate,
    required this.userId,
    required this.createdAt,
    this.emoji,
    this.backgroundImage,
    this.description,
  });
}

enum SessionStatus { uploading, idle, analyzing, ready }

class Session {
  final String id;
  final String userId;
  final String? groupId;
  final String title;
  final int updatedAt;
  final PDFDocumentData pdfData;
  final List<ChatMessage> messages;
  final List<Map<String, dynamic>> highlights;
  final List<SessionNote> notes;
  final List<SessionImage>? images;
  final String summary;
  final String? editorContent;
  final List<MindMapNode>? mindMap;
  final String? mindMapUrl;
  final SessionStatus? status;
  final String? sessionGoal;
  final String? thumbnailUrl;

  Session({
    required this.id,
    required this.userId,
    this.groupId,
    required this.title,
    required this.updatedAt,
    required this.pdfData,
    required this.messages,
    required this.highlights,
    required this.notes,
    this.images,
    required this.summary,
    this.editorContent,
    this.mindMap,
    this.mindMapUrl,
    this.status,
    this.sessionGoal,
    this.thumbnailUrl,
  });
}
