import 'dart:typed_data';
import 'package:cloud_firestore/cloud_firestore.dart';

class PDFPageData {
  final int pageNumber;
  final String text;
  final String? sourceId;

  PDFPageData({required this.pageNumber, required this.text, this.sourceId});

  Map<String, dynamic> toMap() => {
    'pageNumber': pageNumber,
    'text': text,
    'sourceId': sourceId,
  };

  factory PDFPageData.fromMap(Map<String, dynamic> map) => PDFPageData(
    pageNumber: map['pageNumber'] ?? 0,
    text: map['text'] ?? '',
    sourceId: map['sourceId'],
  );
}

class PDFOutlineItem {
  final String title;
  final int? pageNumber;
  final List<PDFOutlineItem> items;

  PDFOutlineItem({required this.title, this.pageNumber, this.items = const []});

  Map<String, dynamic> toMap() => {
    'title': title,
    'pageNumber': pageNumber,
    'items': items.map((e) => e.toMap()).toList(),
  };

  factory PDFOutlineItem.fromMap(Map<String, dynamic> map) => PDFOutlineItem(
    title: map['title'] ?? '',
    pageNumber: map['pageNumber'],
    items: (map['items'] as List?)?.map((e) => PDFOutlineItem.fromMap(e)).toList() ?? [],
  );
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

  Map<String, dynamic> toMap() => {
    'id': id,
    'pageStart': pageStart,
    'pageEnd': pageEnd,
    'text': text,
    'sourceId': sourceId,
  };

  factory DocumentChunk.fromMap(Map<String, dynamic> map) => DocumentChunk(
    id: map['id'] ?? '',
    pageStart: map['pageStart'] ?? 0,
    pageEnd: map['pageEnd'] ?? 0,
    text: map['text'] ?? '',
    sourceId: map['sourceId'] ?? '',
  );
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

  Map<String, dynamic> toMap() => {
    'chunkId': chunkId,
    'pageStart': pageStart,
    'pageEnd': pageEnd,
    'sourceId': sourceId,
  };

  factory ChunkMapEntry.fromMap(Map<String, dynamic> map) => ChunkMapEntry(
    chunkId: map['chunkId'] ?? '',
    pageStart: map['pageStart'] ?? 0,
    pageEnd: map['pageEnd'] ?? 0,
    sourceId: map['sourceId'] ?? '',
  );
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

  Map<String, dynamic> toMap() => {
    'title': title,
    'author': author,
    'subject': subject,
    'keywords': keywords,
    'totalPages': totalPages,
    'outline': outline.map((e) => e.toMap()).toList(),
    'chunkMap': chunkMap.map((e) => e.toMap()).toList(),
    'sourceType': sourceType,
    'documents': documents,
  };

  factory DocumentMetadata.fromMap(Map<String, dynamic> map) => DocumentMetadata(
    title: map['title'] ?? '',
    author: map['author'],
    subject: map['subject'],
    keywords: map['keywords'],
    totalPages: map['totalPages'] ?? 0,
    outline: (map['outline'] as List?)?.map((e) => PDFOutlineItem.fromMap(e)).toList() ?? [],
    chunkMap: (map['chunkMap'] as List?)?.map((e) => ChunkMapEntry.fromMap(e)).toList() ?? [],
    sourceType: map['sourceType'],
    documents: (map['documents'] as List?)?.cast<Map<String, dynamic>>(),
  );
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

  Map<String, dynamic> toMap() => {
    'path': path,
    'name': name,
    'content': content,
    'language': language,
  };

  factory RepoFile.fromMap(Map<String, dynamic> map) => RepoFile(
    path: map['path'] ?? '',
    name: map['name'] ?? '',
    content: map['content'] ?? '',
    language: map['language'] ?? '',
  );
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

  Map<String, dynamic> toMap() => {
    'id': id,
    'name': name,
    'type': type.name,
    'content': content,
    'url': url,
    'pageCount': pageCount,
    'language': language,
    'isIndexed': isIndexed,
    'isProcessing': isProcessing,
    'outline': outline?.map((e) => e.toMap()).toList(),
    'thumbnailUrl': thumbnailUrl,
    'documentMetadata': documentMetadata?.toMap(),
    // Exclude fileData, pages, chunks, thumbnailData (too large for Firestore)
  };

  factory DocumentAsset.fromMap(Map<String, dynamic> map) => DocumentAsset(
    id: map['id'] ?? '',
    name: map['name'] ?? '',
    type: SourceType.values.firstWhere((e) => e.name == map['type'], orElse: () => SourceType.pdf),
    content: map['content'],
    url: map['url'],
    pageCount: map['pageCount'],
    language: map['language'],
    isIndexed: map['isIndexed'],
    isProcessing: map['isProcessing'],
    outline: (map['outline'] as List?)?.map((e) => PDFOutlineItem.fromMap(e)).toList(),
    thumbnailUrl: map['thumbnailUrl'],
    documentMetadata: map['documentMetadata'] != null ? DocumentMetadata.fromMap(map['documentMetadata']) : null,
  );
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

  Map<String, dynamic> toMap() => {
    'sourceType': sourceType?.name,
    'url': url,
    'fileName': fileName,
    'totalPages': totalPages,
    'storagePath': storagePath,
    'extractedTextStoragePath': extractedTextStoragePath,
    'codeLanguage': codeLanguage,
    'files': files?.map((e) => e.toMap()).toList(),
    'activeFileIndex': activeFileIndex,
    'outline': outline?.map((e) => e.toMap()).toList(),
    'documents': documents.map((e) => e.toMap()).toList(),
    'activeDocumentId': activeDocumentId,
    'sessionGoal': sessionGoal,
    'metadata': metadata?.toMap(),
    'thumbnailUrl': thumbnailUrl,
    'startPage': startPage,
    'endPage': endPage,
    // Exclude fileData, pages, chunks, thumbnailData
  };

  factory PDFDocumentData.fromMap(Map<String, dynamic> map) => PDFDocumentData(
    sourceType: map['sourceType'] != null ? SourceType.values.firstWhere((e) => e.name == map['sourceType']) : null,
    url: map['url'],
    fileName: map['fileName'] ?? '',
    totalPages: map['totalPages'] ?? 0,
    pages: [], // Will be loaded from storage
    storagePath: map['storagePath'],
    extractedTextStoragePath: map['extractedTextStoragePath'],
    codeLanguage: map['codeLanguage'],
    files: (map['files'] as List?)?.map((e) => RepoFile.fromMap(e)).toList(),
    activeFileIndex: map['activeFileIndex'],
    outline: (map['outline'] as List?)?.map((e) => PDFOutlineItem.fromMap(e)).toList(),
    documents: (map['documents'] as List?)?.map((e) => DocumentAsset.fromMap(e)).toList() ?? [],
    activeDocumentId: map['activeDocumentId'],
    sessionGoal: map['sessionGoal'],
    metadata: map['metadata'] != null ? DocumentMetadata.fromMap(map['metadata']) : null,
    thumbnailUrl: map['thumbnailUrl'],
    startPage: map['startPage'],
    endPage: map['endPage'],
  );
}

enum MessageRole { user, model, system }

class ChatMessage {
  final String id;
  final MessageRole role;
  final String text;
  final bool? isThinking;
  final DateTime? timestamp;

  ChatMessage({
    required this.id,
    required this.role,
    required this.text,
    this.isThinking,
    this.timestamp,
  });

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'role': role.name,
      'text': text,
      if (isThinking != null) 'isThinking': isThinking,
      if (timestamp != null) 'timestamp': timestamp!.toIso8601String(),
    };
  }

  Map<String, dynamic> toMap() => toJson();

  factory ChatMessage.fromJson(Map<String, dynamic> json) => ChatMessage(
    id: json['id'] ?? '',
    role: MessageRole.values.firstWhere((e) => e.name == json['role'], orElse: () => MessageRole.user),
    text: json['text'] ?? '',
    isThinking: json['isThinking'],
    timestamp: json['timestamp'] != null ? DateTime.parse(json['timestamp']) : null,
  );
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

  Map<String, dynamic> toMap() => {
    'id': id,
    'email': email,
    'name': name,
  };

  factory User.fromMap(Map<String, dynamic> map) => User(
    id: map['id'] ?? '',
    email: map['email'] ?? '',
    name: map['name'] ?? '',
  );
}

class SessionNote {
  final String id;
  final String text;
  final int createdAt;

  SessionNote({required this.id, required this.text, required this.createdAt});

  Map<String, dynamic> toMap() => {
    'id': id,
    'text': text,
    'createdAt': createdAt,
  };

  factory SessionNote.fromMap(Map<String, dynamic> map) {
    dynamic createdAt = map['createdAt'];
    int timestamp = 0;
    if (createdAt is int) {
      timestamp = createdAt;
    } else if (createdAt is num) {
      timestamp = createdAt.toInt();
    } else if (createdAt is Timestamp) {
      timestamp = createdAt.millisecondsSinceEpoch;
    } else if (createdAt is String) {
      timestamp = DateTime.tryParse(createdAt)?.millisecondsSinceEpoch ?? 0;
    }

    return SessionNote(
      id: map['id'] ?? '',
      text: map['text'] ?? '',
      createdAt: timestamp,
    );
  }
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

  Map<String, dynamic> toMap() => {
    'id': id,
    'imageUrl': imageUrl,
    'description': description,
    'pageNumber': pageNumber,
    'timestamp': timestamp,
  };

  factory SessionImage.fromMap(Map<String, dynamic> map) {
    dynamic timestamp = map['timestamp'];
    int ts = 0;
    if (timestamp is int) {
      ts = timestamp;
    } else if (timestamp is Timestamp) {
      ts = timestamp.millisecondsSinceEpoch;
    }

    return SessionImage(
      id: map['id'] ?? '',
      imageUrl: map['imageUrl'] ?? '',
      description: map['description'] ?? '',
      pageNumber: map['pageNumber'],
      timestamp: ts,
    );
  }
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
  final bool isCompleted;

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
    this.isCompleted = false,
  });

  Map<String, dynamic> toMap() => {
    'id': id,
    'numberLabel': numberLabel,
    'depth': depth,
    'title': title,
    'description': description,
    'pageNumber': pageNumber,
    'pageEnd': pageEnd,
    'children': children.map((e) => e.toMap()).toList(),
    'isGenerated': isGenerated,
    'isInProgress': isInProgress,
    'isCompleted': isCompleted,
  };

  factory MindMapNode.fromMap(Map<String, dynamic> map) => MindMapNode(
    id: map['id'] ?? '',
    numberLabel: map['numberLabel'],
    depth: map['depth'],
    title: map['title'] ?? '',
    description: map['description'] ?? '',
    pageNumber: map['pageNumber'] ?? 1,
    pageEnd: map['pageEnd'],
    children: (map['children'] as List?)?.map((e) => MindMapNode.fromMap(e)).toList() ?? [],
    isGenerated: map['isGenerated'] ?? false,
    isInProgress: map['isInProgress'] ?? false,
    isCompleted: map['isCompleted'] ?? false,
  );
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

  Map<String, dynamic> toMap() => {
    'id': id,
    'name': name,
    'isPrivate': isPrivate,
    'userId': userId,
    'createdAt': createdAt,
    'emoji': emoji,
    'backgroundImage': backgroundImage,
    'description': description,
  };

  factory SessionGroup.fromMap(Map<String, dynamic> map, {String? id}) {
    dynamic createdAt = map['createdAt'];
    int ts = 0;
    if (createdAt is int) {
      ts = createdAt;
    } else if (createdAt is Timestamp) {
      ts = createdAt.millisecondsSinceEpoch;
    }

    return SessionGroup(
      id: id ?? map['id'] ?? '',
      name: map['name'] ?? '',
      isPrivate: map['isPrivate'] ?? false,
      userId: map['userId'] ?? '',
      createdAt: ts,
      emoji: map['emoji'],
      backgroundImage: map['backgroundImage'],
      description: map['description'],
    );
  }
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

  Map<String, dynamic> toMap() => {
    'id': id,
    'userId': userId,
    'groupId': groupId ?? 'general',
    'title': title,
    'updatedAt': updatedAt,
    'pdfData': pdfData.toMap(),
    'messages': messages.map((e) => e.toJson()).toList(),
    'highlights': highlights,
    'notes': notes.map((e) => e.toMap()).toList(),
    'images': images?.map((e) => e.toMap()).toList(),
    'summary': summary,
    'editorContent': editorContent,
    'mindMapUrl': mindMapUrl,
    'status': status?.name,
    'sessionGoal': sessionGoal,
    'thumbnailUrl': thumbnailUrl,
    // mindMap is usually stored in Storage or optionally here
    if (mindMap != null) 'mindMap': mindMap!.map((e) => e.toMap()).toList(),
  };

  factory Session.fromMap(Map<String, dynamic> map, {String? id}) {
    dynamic updatedAt = map['updatedAt'];
    int ts = 0;
    if (updatedAt is int) {
      ts = updatedAt;
    } else if (updatedAt is num) {
      ts = updatedAt.toInt();
    } else if (updatedAt is Timestamp) {
      ts = updatedAt.millisecondsSinceEpoch;
    } else if (updatedAt is String) {
      ts = DateTime.tryParse(updatedAt)?.millisecondsSinceEpoch ?? 0;
    }

    return Session(
      id: id ?? map['id'] ?? '',
      userId: map['userId'] ?? '',
      groupId: map['groupId'] ?? 'general',
      title: map['title'] ?? '',
      updatedAt: ts,
      pdfData: PDFDocumentData.fromMap(map['pdfData'] ?? {}),
      messages: (map['messages'] as List?)?.map((e) => ChatMessage.fromJson(e)).toList() ?? [],
      highlights: (map['highlights'] as List?)?.cast<Map<String, dynamic>>() ?? [],
      notes: (map['notes'] as List?)?.map((e) => SessionNote.fromMap(e)).toList() ?? [],
      images: (map['images'] as List?)?.map((e) => SessionImage.fromMap(e)).toList(),
      summary: map['summary'] ?? '',
      editorContent: map['editorContent'],
      mindMap: map['mindMap'] is List 
          ? (map['mindMap'] as List).map((e) => MindMapNode.fromMap(e)).toList()
          : null,
      mindMapUrl: map['mindMapUrl'],
      status: map['status'] != null ? SessionStatus.values.firstWhere((e) => e.name == map['status']) : null,
      sessionGoal: map['sessionGoal'],
      thumbnailUrl: map['thumbnailUrl'],
    );
  }
}
