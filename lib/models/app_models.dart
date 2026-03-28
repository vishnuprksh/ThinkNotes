enum SourceType {
  pdf,
  url,
  youtube,
  note,
  brainstorm,
  code,
  repo
}

class PDFPageData {
  final int pageNumber;
  final String text;
  final String? sourceId;

  PDFPageData({
    required this.pageNumber,
    required this.text,
    this.sourceId,
  });

  factory PDFPageData.fromJson(Map<String, dynamic> json) => PDFPageData(
    pageNumber: json['pageNumber'],
    text: json['text'],
    sourceId: json['sourceId'],
  );

  Map<String, dynamic> toJson() => {
    'pageNumber': pageNumber,
    'text': text,
    'sourceId': sourceId,
  };
}

class PDFOutlineItem {
  final String title;
  final int? pageNumber;
  final List<PDFOutlineItem> items;

  PDFOutlineItem({
    required this.title,
    this.pageNumber,
    required this.items,
  });

  factory PDFOutlineItem.fromJson(Map<String, dynamic> json) => PDFOutlineItem(
    title: json['title'],
    pageNumber: json['pageNumber'],
    items: (json['items'] as List?)
            ?.map((e) => PDFOutlineItem.fromJson(e))
            .toList() ??
        [],
  );

  Map<String, dynamic> toJson() => {
    'title': title,
    'pageNumber': pageNumber,
    'items': items.map((e) => e.toJson()).toList(),
  };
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

  factory DocumentChunk.fromJson(Map<String, dynamic> json) => DocumentChunk(
    id: json['id'],
    pageStart: json['pageStart'],
    pageEnd: json['pageEnd'],
    text: json['text'],
    sourceId: json['sourceId'],
  );

  Map<String, dynamic> toJson() => {
    'id': id,
    'pageStart': pageStart,
    'pageEnd': pageEnd,
    'text': text,
    'sourceId': sourceId,
  };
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

  factory ChunkMapEntry.fromJson(Map<String, dynamic> json) => ChunkMapEntry(
    chunkId: json['chunkId'],
    pageStart: json['pageStart'],
    pageEnd: json['pageEnd'],
    sourceId: json['sourceId'],
  );

  Map<String, dynamic> toJson() => {
    'chunkId': chunkId,
    'pageStart': pageStart,
    'pageEnd': pageEnd,
    'sourceId': sourceId,
  };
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

  DocumentMetadata({
    required this.title,
    this.author,
    this.subject,
    this.keywords,
    required this.totalPages,
    required this.outline,
    required this.chunkMap,
    this.sourceType,
  });

  factory DocumentMetadata.fromJson(Map<String, dynamic> json) => DocumentMetadata(
    title: json['title'],
    author: json['author'],
    subject: json['subject'],
    keywords: json['keywords'],
    totalPages: json['totalPages'],
    outline: (json['outline'] as List?)
            ?.map((e) => PDFOutlineItem.fromJson(e))
            .toList() ??
        [],
    chunkMap: (json['chunkMap'] as List?)
            ?.map((e) => ChunkMapEntry.fromJson(e))
            .toList() ??
        [],
    sourceType: json['sourceType'],
  );
}

class ChatMessage {
  final String id;
  final String role;
  final String text;
  final bool isThinking;

  ChatMessage({
    required this.id,
    required this.role,
    required this.text,
    this.isThinking = false,
  });

  factory ChatMessage.fromJson(Map<String, dynamic> json) => ChatMessage(
    id: json['id'],
    role: json['role'],
    text: json['text'],
    isThinking: json['isThinking'] ?? false,
  );

  Map<String, dynamic> toJson() => {
    'id': id,
    'role': role,
    'text': text,
    'isThinking': isThinking,
  };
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
    this.isGenerated = false,
    this.isInProgress = false,
  });

  factory MindMapNode.fromJson(Map<String, dynamic> json) => MindMapNode(
    id: json['id'],
    numberLabel: json['numberLabel'],
    depth: json['depth'],
    title: json['title'],
    description: json['description'],
    pageNumber: json['pageNumber'],
    pageEnd: json['pageEnd'],
    children: (json['children'] as List?)
            ?.map((e) => MindMapNode.fromJson(e))
            .toList() ??
        [],
    isGenerated: json['isGenerated'] ?? false,
    isInProgress: json['isInProgress'] ?? false,
  );

  Map<String, dynamic> toJson() => {
    'id': id,
    'numberLabel': numberLabel,
    'depth': depth,
    'title': title,
    'description': description,
    'pageNumber': pageNumber,
    'pageEnd': pageEnd,
    'children': children.map((e) => e.toJson()).toList(),
    'isGenerated': isGenerated,
    'isInProgress': isInProgress,
  };
}

class DocumentAsset {
  final String id;
  final String name;
  final SourceType type;
  final String? content;
  final String? url;
  final List<PDFPageData>? pages;
  final int? pageCount;
  final String? language;
  final bool? isIndexed;
  final bool? isProcessing;
  final List<PDFOutlineItem>? outline;
  final List<DocumentChunk>? chunks;
  final String? thumbnailData;
  final String? thumbnailUrl;

  DocumentAsset({
    required this.id,
    required this.name,
    required this.type,
    this.content,
    this.url,
    this.pages,
    this.pageCount,
    this.language,
    this.isIndexed,
    this.isProcessing,
    this.outline,
    this.chunks,
    this.thumbnailData,
    this.thumbnailUrl,
  });

  factory DocumentAsset.fromJson(Map<String, dynamic> json) => DocumentAsset(
    id: json['id'],
    name: json['name'],
    type: SourceType.values.firstWhere((e) => e.name == json['type']),
    content: json['content'],
    url: json['url'],
    pages: (json['pages'] as List?)
        ?.map((e) => PDFPageData.fromJson(e))
        .toList(),
    pageCount: json['pageCount'],
    language: json['language'],
    isIndexed: json['isIndexed'],
    isProcessing: json['isProcessing'],
    outline: (json['outline'] as List?)
        ?.map((e) => PDFOutlineItem.fromJson(e))
        .toList(),
    chunks: (json['chunks'] as List?)
        ?.map((e) => DocumentChunk.fromJson(e))
        .toList(),
    thumbnailData: json['thumbnailData'],
    thumbnailUrl: json['thumbnailUrl'],
  );

  Map<String, dynamic> toJson() => {
    'id': id,
    'name': name,
    'type': type.name,
    'content': content,
    'url': url,
    'pages': pages?.map((e) => e.toJson()).toList(),
    'pageCount': pageCount,
    'language': language,
    'isIndexed': isIndexed,
    'isProcessing': isProcessing,
    'outline': outline?.map((e) => e.toJson()).toList(),
    'chunks': chunks?.map((e) => e.toJson()).toList(),
    'thumbnailData': thumbnailData,
    'thumbnailUrl': thumbnailUrl,
  };
}
