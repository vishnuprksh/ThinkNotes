import 'package:flutter/material.dart';
import '../models/app_models.dart';
import '../services/ai_service.dart';

class SessionProvider extends ChangeNotifier {
  final AIService _aiService = AIService();
  final ScraperService _scraperService = ScraperService();

  // Current session state
  String? _activeDocumentId;
  SourceType _activeSourceType = SourceType.note;
  List<ChatMessage> _messages = [];
  List<MindMapNode> _mindMap = [];
  bool _isAILoading = false;
  
  // Document/Asset tracking
  final Map<String, DocumentAsset> _loadedAssets = {};
  List<DocumentChunk> _currentChunks = [];

  // Getters
  String? get activeDocumentId => _activeDocumentId;
  SourceType get activeSourceType => _activeSourceType;
  List<ChatMessage> get messages => _messages;
  List<MindMapNode> get mindMap => _mindMap;
  bool get isAILoading => _isAILoading;
  Map<String, DocumentAsset> get loadedAssets => _loadedAssets;
  List<DocumentChunk> get currentChunks => _currentChunks;

  // Setters/Mutations
  void setActiveDocument(String? id, SourceType type) {
    _activeDocumentId = id;
    _activeSourceType = type;
    
    // Load chunks if document exists
    if (id != null && _loadedAssets.containsKey(id)) {
      _currentChunks = _loadedAssets[id]?.chunks ?? [];
    }
    
    notifyListeners();
  }

  void setSourceType(SourceType type) {
    _activeSourceType = type;
    notifyListeners();
  }
  
  // Add loaded asset to session
  void addLoadedAsset(DocumentAsset asset) {
    _loadedAssets[asset.id] = asset;
    notifyListeners();
  }

  // AI Chat interaction
  Future<void> sendChatMessage(String text) async {
    if (text.trim().isEmpty) return;

    final userMessage = ChatMessage(
      id: DateTime.now().millisecondsSinceEpoch.toString(),
      role: 'user',
      text: text,
    );

    _messages.add(userMessage);
    _isAILoading = true;
    notifyListeners();

    try {
      final aiMessageId = (DateTime.now().millisecondsSinceEpoch + 1).toString();
      String accumulatedResponse = "";

      // Add placeholder for AI
      final aiPlaceholder = ChatMessage(
        id: aiMessageId,
        role: 'model',
        text: '...',
        isThinking: true,
      );
      _messages.add(aiPlaceholder);
      notifyListeners();

      // Simple streaming simulation for demo purposes
      await for (final token in _aiService.streamAIResponse(text, _messages.sublist(0, _messages.length - 1))) {
        accumulatedResponse += token;
        
        // Update the last message (placeholder)
        final lastIdx = _messages.indexWhere((m) => m.id == aiMessageId);
        if (lastIdx != -1) {
          _messages[lastIdx] = ChatMessage(
            id: aiMessageId,
            role: 'model',
            text: accumulatedResponse,
            isThinking: false,
          );
          notifyListeners();
        }
      }
    } catch (e) {
      debugPrint('Error sending AI message: $e');
    } finally {
      _isAILoading = false;
      notifyListeners();
    }
  }

  // Clear session
  void clearSession() {
    _activeDocumentId = null;
    _activeSourceType = SourceType.note;
    _messages = [];
    _mindMap = [];
    _loadedAssets.clear();
    _currentChunks = [];
    notifyListeners();
  }
}

