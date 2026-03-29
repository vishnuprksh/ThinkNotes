import 'package:flutter/material.dart';
import 'package:file_picker/file_picker.dart';
import 'dart:convert';
import '../types.dart';
import '../services/document_service.dart';
import '../services/ai_service.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart' as auth;
import '../services/storage_service.dart';

class SessionProvider extends ChangeNotifier {
  User? user;
  final StorageService _storageService = StorageService();
  final FirebaseFirestore _firestore = FirebaseFirestore.instance;

  String? currentSessionId;
  PDFDocumentData? pdfData;
  List<ChatMessage> messages = [];
  List<Map<String, dynamic>> highlights = [];
  List<SessionNote> notes = [];
  List<SessionImage> sessionImages = [];
  String summary = "";
  String sessionTitle = "";
  String currentGroupId = "general";
  String editorContent = "";
  List<MindMapNode> mindMap = [];
  SessionStatus sessionStatus = SessionStatus.idle;
  String sessionGoal = "";

  int currentPage = 1;
  int startPage = 1;
  int endPage = 1;
  bool isScreenshotMode = false;
  String? temporaryHighlight; // Store highlight for PDF viewer overlay
  String viewMode = 'single'; // 'single' | 'brainstorm'
  bool isLoading = false;
  bool isSaving = false;
  double? progress;
  String? statusMessage;
  bool isImporting = false;
  bool isSummaryLoading = false;
  bool isMindMapLoading = false;
  String mindMapLoadingStatus = '';
  double mindMapProgress = 0.0;
  String? activeNodeId;
  String teacherStage = 'intuition'; // intuition, simple, example, check
  bool isTeacherThinking = false;
  List<Session> allSessions = [];
  List<SessionGroup> sessionGroups = [];
  String? brainstormFocusedId;
  bool isEditingNote = false;

  SessionProvider({this.user}) {
    if (user != null) {
      _fetchData();
    }
  }

  void updateUser(User? newUser) {
    if (user?.id != newUser?.id) {
      user = newUser;
      if (user != null) {
        _fetchData();
      } else {
        allSessions = [];
        sessionGroups = [];
        notifyListeners();
      }
    }
  }

  Future<void> _fetchData() async {
    isLoading = true;
    notifyListeners();
    await Future.wait([
      fetchGroups(),
      fetchSessions(),
    ]);
    isLoading = false;
    notifyListeners();
  }

  Future<void> fetchGroups() async {
    if (user == null) return;
    try {
      final snapshot = await _firestore
          .collection('users')
          .doc(user!.id)
          .collection('groups')
          .orderBy('createdAt', descending: false)
          .get();
      
      // print("[SessionProvider] fetchGroups: user.id=${user!.id}, found ${snapshot.docs.length} groups");
      
      sessionGroups = snapshot.docs.map((doc) => SessionGroup.fromMap(doc.data(), id: doc.id)).toList();
      notifyListeners();
    } catch (e) {
      debugPrint("Error fetching groups: $e");
    }
  }

  Future<void> fetchSessions() async {
    if (user == null) return;
    try {
      final snapshot = await _firestore
          .collection('users')
          .doc(user!.id)
          .collection('sessions')
          .get();
          
      // print("[SessionProvider] fetchSessions: user.id=${user!.id}, found ${snapshot.docs.length} sessions");
      
      allSessions = snapshot.docs.map((doc) => Session.fromMap(doc.data(), id: doc.id)).toList();
      
      // Sort manually to handle mixed timestamp/millisecond types from React
      allSessions.sort((a, b) => b.updatedAt.compareTo(a.updatedAt));
      
      notifyListeners();
    } catch (e) {
      debugPrint("Error fetching sessions: $e");
    }
  }

  Future<void> saveGroup(SessionGroup group) async {
    if (user == null) return;
    try {
      await _firestore
          .collection('users')
          .doc(user!.id)
          .collection('groups')
          .doc(group.id)
          .set(group.toMap());
    } catch (e) {
      print("Error saving group: $e");
    }
  }

  Future<void> setNextTeacherStage() async {
    if (activeNodeId == null) return;
    
    final node = _findNode(mindMap, activeNodeId!);
    if (node == null) return;

    String nextStage;
    switch (teacherStage) {
      case 'intuition': nextStage = 'simple'; break;
      case 'simple': nextStage = 'example'; break;
      case 'example': nextStage = 'check'; break;
      case 'check': 
        // Move to next node if finished check?
        return;
      default: nextStage = 'intuition';
    }

    teacherStage = nextStage;
    notifyListeners();
    await generateTeacherResponse(node);
  }

  Future<void> _streamToMessages(Stream<String> stream) async {
    final modelMsgId = "msg_\${DateTime.now().millisecondsSinceEpoch}";
    final modelMessage = ChatMessage(
      id: modelMsgId,
      role: MessageRole.model,
      text: "",
      timestamp: DateTime.now(),
    );
    messages.add(modelMessage);
    notifyListeners();

    String fullResponse = "";
    try {
      await for (final chunk in stream) {
        fullResponse += chunk;
        final index = messages.indexWhere((m) => m.id == modelMsgId);
        if (index != -1) {
          messages[index] = ChatMessage(
            id: modelMsgId,
            role: MessageRole.model,
            text: fullResponse,
            timestamp: DateTime.now(),
          );
          notifyListeners();
        }
      }
    } catch (e) {
      debugPrint("Error in AI stream: $e");
    }
  }

  Future<void> generateTeacherResponse(MindMapNode node) async {
    isTeacherThinking = true;
    notifyListeners();

    try {
      final aiService = AIService();
      final promptKey = 'TEACHER_\${teacherStage.toUpperCase()}';
      
      final List<PDFPageData> relevantPages = pdfData?.pages.where((p) => 
        p.pageNumber >= node.pageNumber && 
        p.pageNumber <= (node.pageEnd ?? node.pageNumber)
      ).toList() ?? [];

      final stream = aiService.streamAIGeneralResponse(
        action: 'generateResponse',
        params: {
          'promptType': promptKey,
          'nodeTitle': node.title,
          'nodeDescription': node.description,
          'pages': relevantPages.map((p) => p.toMap()).toList(),
          'history': messages.map((m) => m.toMap()).toList(),
        },
      );
      
      await _streamToMessages(stream);
    } catch (e) {
      debugPrint("Error in teacher response: $e");
    } finally {
      isTeacherThinking = false;
      notifyListeners();
    }
  }

  MindMapNode? _findNode(List<MindMapNode> nodes, String id) {
    for (var node in nodes) {
      if (node.id == id) return node;
      final found = _findNode(node.children, id);
      if (found != null) return found;
    }
    return null;
  }

  Future<void> setActiveNode(String nodeId) async {
    activeNodeId = nodeId;
    teacherStage = 'intuition';
    notifyListeners();
    
    final node = _findNode(mindMap, nodeId);
    if (node != null) {
      await generateTeacherResponse(node);
    }
  }

  Future<void> saveSession(Session session) async {
    if (user == null) return;
    try {
      isSaving = true;
      notifyListeners();

      // If there is new local PDF data, upload it
      String? pdfUrl;
      String? extTextUrl;
      String? thumbUrl;

      if (session.pdfData.fileData != null) {
        pdfUrl = await _storageService.uploadSessionPDF(user!.id, session.id, session.pdfData.fileData!);
        // Upload extracted pages
        extTextUrl = await _storageService.uploadExtractedPages(user!.id, session.id, session.pdfData.pages);
      }

      // Handle MindMap upload if needed
      String? mindMapUrl;
      if (session.mindMap != null && session.mindMap!.isNotEmpty) {
        mindMapUrl = await _storageService.uploadMindMap(user!.id, session.id, session.mindMap!);
      }

      final sessionToSave = Session(
        id: session.id,
        userId: session.userId,
        groupId: session.groupId,
        title: session.title,
        updatedAt: DateTime.now().millisecondsSinceEpoch,
        pdfData: PDFDocumentData(
          fileName: session.pdfData.fileName,
          totalPages: session.pdfData.totalPages,
          pages: [], // Don't store in Firestore
          documents: session.pdfData.documents.map((d) => DocumentAsset(
            id: d.id,
            name: d.name,
            type: d.type,
            thumbnailUrl: d.thumbnailUrl,
            pageCount: d.pageCount,
            isIndexed: d.isIndexed,
            outline: d.outline,
            language: d.language,
          )).toList(),
          extractedTextStoragePath: extTextUrl ?? session.pdfData.extractedTextStoragePath,
          storagePath: pdfUrl ?? session.pdfData.storagePath,
          thumbnailUrl: thumbUrl ?? session.pdfData.thumbnailUrl,
          outline: session.pdfData.outline,
          metadata: session.pdfData.metadata,
        ),
        messages: session.messages,
        highlights: session.highlights,
        notes: session.notes,
        summary: session.summary,
        mindMapUrl: mindMapUrl ?? session.mindMapUrl,
        editorContent: session.editorContent,
        sessionGoal: session.sessionGoal,
        status: session.status,
      );

      await _firestore
          .collection('users')
          .doc(user!.id)
          .collection('sessions')
          .doc(session.id)
          .set(sessionToSave.toMap(), SetOptions(merge: true));
      
      isSaving = false;
      notifyListeners();
    } catch (e) {
      print("Error saving session: $e");
      isSaving = false;
      notifyListeners();
    }
  }

  void setSessionTitle(String title) {
    sessionTitle = title;
    notifyListeners();
  }

  void setEditorContent(String content) {
    editorContent = content;
    notifyListeners();
  }

  void setCurrentPage(int page) {
    currentPage = page;
    notifyListeners();
  }

  void setStartPage(int page) {
    startPage = page;
    notifyListeners();
  }

  void setEndPage(int page) {
    endPage = page;
    notifyListeners();
  }

  void setScreenshotMode(bool mode) {
    isScreenshotMode = mode;
    notifyListeners();
  }

  void setEditingNote(bool editing) {
    isEditingNote = editing;
    notifyListeners();
  }

  void setTemporaryHighlight(String? highlight) {
    temporaryHighlight = highlight;
    notifyListeners();
  }

  void addHighlight(Map<String, dynamic> highlight) {
    highlights.add(highlight);
    notifyListeners();
  }

  void clearSession() {
    currentSessionId = null;
    pdfData = null;
    messages = [];
    highlights = [];
    notes = [];
    sessionImages = [];
    summary = "";
    mindMap = [];
    sessionTitle = "";
    editorContent = "";
    viewMode = 'single';
    currentGroupId = 'general';
    notifyListeners();
  }

  void setBrainstormFocusedId(String id) {
    brainstormFocusedId = id;
    notifyListeners();
  }

  Future<void> importUrl(String input, String serviceMode, String groupId) async {
    isImporting = true;
    notifyListeners();
    // Stub
    await Future.delayed(const Duration(seconds: 2));
    isImporting = false;
    notifyListeners();
  }

  Future<void> importFile(List<dynamic> files, String groupId) async {
    try {
      final result = await FilePicker.platform.pickFiles(
        type: FileType.custom,
        allowedExtensions: ['pdf'],
        withData: true,
      );

      if (result != null && result.files.single.bytes != null) {
        isImporting = true;
        statusMessage = "Processing PDF...";
        notifyListeners();

        final file = result.files.single;
        final pdfBytes = file.bytes!;
        
        // Extract text and chunks
        final pages = await DocumentService.extractPDFPages(pdfBytes);
        final outline = await PDFService.getOutline(pdfBytes);
        final chunks = DocumentService.chunkPagesByCharacters(pages);
        
        // Create session metadata
        pdfData = PDFDocumentData(
          fileName: file.name,
          totalPages: pages.length,
          pages: pages,
          fileData: pdfBytes,
          sourceType: SourceType.pdf,
          documents: [],
          outline: outline,
          chunks: chunks,
        );
        
        sessionTitle = file.name.replaceAll(".pdf", "");
        currentGroupId = groupId;
        currentSessionId = "session_${DateTime.now().millisecondsSinceEpoch}";
        messages = [
          ChatMessage(
            id: "msg_welcome",
            role: MessageRole.model,
            text: "I've loaded '${file.name}'. How can I help you with this document?",
          )
        ];
        
        currentPage = 1;
        startPage = 1;
        endPage = pages.length;
        
        final session = Session(
          id: currentSessionId!,
          userId: user?.id ?? "local",
          groupId: currentGroupId,
          title: sessionTitle,
          updatedAt: DateTime.now().millisecondsSinceEpoch,
          pdfData: pdfData!,
          messages: messages,
          highlights: highlights,
          notes: notes,
          summary: summary,
          status: SessionStatus.ready,
        );
        allSessions.insert(0, session);
        saveSession(session);
        
        isImporting = false;
        statusMessage = null;
        notifyListeners();
      }
    } catch (e) {
      debugPrint("Error importing file: $e");
      isImporting = false;
      statusMessage = "Error: $e";
      notifyListeners();
    }
  }

  Future<void> restoreSession(Session sessionData) async {
    isImporting = true;
    notifyListeners();
    
    currentSessionId = sessionData.id;
    currentGroupId = sessionData.groupId ?? 'general';
    sessionTitle = sessionData.title;
    pdfData = sessionData.pdfData;
    messages = sessionData.messages;
    highlights = sessionData.highlights;
    notes = sessionData.notes;
    sessionImages = sessionData.images ?? [];
    summary = sessionData.summary;
    editorContent = sessionData.editorContent ?? "";
    mindMap = sessionData.mindMap ?? [];
    sessionGoal = sessionData.sessionGoal ?? "";
    
    // Restore PDF specific page state if available
    currentPage = sessionData.pdfData.startPage ?? 1;
    startPage = sessionData.pdfData.startPage ?? 1;
    endPage = sessionData.pdfData.endPage ?? sessionData.pdfData.totalPages;

    // Fetch PDF bytes if it is from Firebase Storage
    if (pdfData?.storagePath != null && pdfData?.fileData == null) {
      try {
        final storage = StorageService();
        final bytes = await storage.getBlob(pdfData!.storagePath!);
        if (bytes != null) {
          // Extract pages and outline since they aren't stored in Firestore
          final pages = await DocumentService.extractPDFPages(bytes);
          final outline = await PDFService.getOutline(bytes);
          final chunks = DocumentService.chunkPagesByCharacters(pages);

          pdfData = PDFDocumentData(
            sourceType: pdfData!.sourceType,
            url: pdfData!.url,
            fileName: pdfData!.fileName,
            totalPages: pages.length,
            pages: pages,
            fileData: bytes, // Successfully fetched bytes
            storagePath: pdfData!.storagePath,
            extractedTextStoragePath: pdfData!.extractedTextStoragePath,
            codeLanguage: pdfData!.codeLanguage,
            files: pdfData!.files,
            activeFileIndex: pdfData!.activeFileIndex,
            outline: outline,
            documents: pdfData!.documents,
            activeDocumentId: pdfData!.activeDocumentId,
            sessionGoal: pdfData!.sessionGoal,
            chunks: chunks,
            metadata: pdfData!.metadata,
            thumbnailData: pdfData!.thumbnailData,
            thumbnailUrl: pdfData!.thumbnailUrl,
            startPage: pdfData!.startPage,
            endPage: pdfData!.endPage,
          );
        }
      } catch (e) {
        debugPrint("Error fetching PDF bytes during restore: $e");
      }
    }
    
    isImporting = false;
    notifyListeners();
  }

  void enterBrainstormMode(String groupId) {
    viewMode = 'brainstorm';
    currentGroupId = groupId;
    notifyListeners();
  }

  Future<SessionGroup?> handleCreateGroup(
      String name, bool isPrivate, String? emoji, String? description, String? backgroundImage) async {
    final group = SessionGroup(
      id: "grp_${DateTime.now().millisecondsSinceEpoch}",
      name: name,
      isPrivate: isPrivate,
      userId: user?.id ?? "local",
      createdAt: DateTime.now().millisecondsSinceEpoch,
      emoji: emoji,
      description: description,
      backgroundImage: backgroundImage,
    );
    sessionGroups.add(group);
    saveGroup(group);
    notifyListeners();
    return group;
  }

  void createNote(String groupId) {
    clearSession();
    currentGroupId = groupId;
    isEditingNote = true;
    notifyListeners();
  }

  void startNewChat() {
    messages = [];
    notifyListeners();
  }

  Future<void> sendMessage(String text) async {
    if (text.isEmpty) return;

    final userMessage = ChatMessage(
      id: "msg_${DateTime.now().millisecondsSinceEpoch}",
      role: MessageRole.user,
      text: text,
    );
    messages.add(userMessage);
    notifyListeners();

    final modelMsgId = "msg_${DateTime.now().millisecondsSinceEpoch}_res";
    final modelMessage = ChatMessage(
      id: modelMsgId,
      role: MessageRole.model,
      text: "",
    );
    messages.add(modelMessage);
    notifyListeners();

    try {
      final aiService = AIService();
      final stream = aiService.streamAIResponse(
        text, 
        messages.sublist(0, messages.length - 1), // Exclude the empty model message
        pages: pdfData?.pages ?? [],
        currentMindMap: mindMap,
      );

      String fullResponse = "";
      await for (final chunk in stream) {
        fullResponse += chunk;
        final index = messages.indexWhere((m) => m.id == modelMsgId);
        if (index != -1) {
          messages[index] = ChatMessage(
            id: modelMsgId,
            role: MessageRole.model,
            text: fullResponse,
          );
          notifyListeners();
        }
      }
    } catch (e) {
      debugPrint("Error in sendMessage: $e");
      final index = messages.indexWhere((m) => m.id == modelMsgId);
      if (index != -1) {
        messages[index] = ChatMessage(
          id: modelMsgId,
          role: MessageRole.model,
          text: "Error: $e",
        );
      } else {
        messages.add(ChatMessage(
          id: "msg_err_${DateTime.now().millisecondsSinceEpoch}",
          role: MessageRole.model,
          text: "Error: $e",
        ));
      }
      notifyListeners();
    }
  }

  void setHighlights(List<Map<String, dynamic>> highlightsList) {
    highlights = highlightsList;
    notifyListeners();
  }

  void addSessionImage(SessionImage image) {
    sessionImages.add(image);
    notifyListeners();
  }

  void addNote(String text) {
    notes.add(SessionNote(
      id: "note_${DateTime.now().millisecondsSinceEpoch}",
      text: text,
      createdAt: DateTime.now().millisecondsSinceEpoch,
    ));
    notifyListeners();
  }

  void deleteNote(String id) {
    notes.removeWhere((note) => note.id == id);
    notifyListeners();
  }

  Future<void> createLearningPlan() async {
    if (pdfData == null || (pdfData!.pages.isEmpty && pdfData!.sourceType == SourceType.pdf)) {
      debugPrint("SessionProvider: No PDF data or pages available for learning plan.");
      return;
    }

    isMindMapLoading = true;
    mindMapLoadingStatus = 'Initializing...';
    mindMapProgress = 0.05;
    notifyListeners();

    try {
      debugPrint("SessionProvider: Creating learning plan (Multi-step Synthesis)");
      final aiService = AIService();
      
      // 1. Group pages into chunks (approx 10 pages per chunk like React version)
      const int chunkSize = 10;
      final List<List<PDFPageData>> pageChunks = [];
      for (var i = 0; i < pdfData!.pages.length; i += chunkSize) {
        pageChunks.add(
          pdfData!.pages.sublist(i, i + chunkSize > pdfData!.pages.length ? pdfData!.pages.length : i + chunkSize)
        );
      }

      final List<Map<String, dynamic>> rawInsights = [];
      
      // 2. Extract insights from each chunk
      for (int i = 0; i < pageChunks.length; i++) {
        final chunk = pageChunks[i];
        final startPage = chunk.first.pageNumber;
        final endPage = chunk.last.pageNumber;
        
        mindMapLoadingStatus = 'Analyzing pages $startPage - $endPage...';
        mindMapProgress = 0.05 + (0.6 * (i / pageChunks.length));
        notifyListeners();

        final response = await aiService.callAI('generateMindMap', {
          'pages': chunk.map((p) => p.toMap()).toList(),
          'sourceType': pdfData!.sourceType?.name ?? 'pdf',
          'goal': sessionGoal,
        });

        if (response['nodes'] != null && response['nodes'] is List) {
          rawInsights.addAll(List<Map<String, dynamic>>.from(response['nodes']));
        }
      }

      // 3. Final synthesis
      mindMapLoadingStatus = 'Synthesizing final plan...';
      mindMapProgress = 0.8;
      notifyListeners();

      final synthesisResponse = await aiService.callAI('generateMindMap', {
        'insights': rawInsights,
        'goal': sessionGoal,
        'isSynthesis': true,
      });

      final List<dynamic> rawNodes = synthesisResponse['nodes'] ?? (synthesisResponse is List ? synthesisResponse : []);
      
      mindMap = rawNodes.map((n) => MindMapNode.fromMap(n)).toList();
      
      mindMapLoadingStatus = 'Completed';
      mindMapProgress = 1.0;
      debugPrint("SessionProvider: Mind map updated with ${mindMap.length} nodes");

    } catch (e) {
      debugPrint("Error generating learning plan: $e");
      mindMapLoadingStatus = 'Error: $e';
    } finally {
      isMindMapLoading = false;
      notifyListeners();
    }
  }

  Future<void> deleteSession(String sessionId) async {
    if (user == null) return;
    try {
      await _firestore
          .collection('users')
          .doc(user!.id)
          .collection('sessions')
          .doc(sessionId)
          .delete();
      // Best-effort delete of storage files
      try {
        await _storageService.deleteSessionFiles(user!.id, sessionId);
      } catch (_) {}
      allSessions.removeWhere((s) => s.id == sessionId);
      if (currentSessionId == sessionId) {
        clearSession();
      } else {
        notifyListeners();
      }
    } catch (e) {
      print("Error deleting session: $e");
    }
  }

  Future<void> deleteGroup(String groupId) async {
    if (user == null) return;
    try {
      await _firestore
          .collection('users')
          .doc(user!.id)
          .collection('groups')
          .doc(groupId)
          .delete();
      sessionGroups.removeWhere((g) => g.id == groupId);
      // Move sessions in this group to general
      final batch = _firestore.batch();
      for (int i = 0; i < allSessions.length; i++) {
        if (allSessions[i].groupId == groupId) {
          final ref = _firestore
              .collection('users')
              .doc(user!.id)
              .collection('sessions')
              .doc(allSessions[i].id);
          batch.update(ref, {'groupId': 'general'});
          allSessions[i] = Session(
            id: allSessions[i].id,
            userId: allSessions[i].userId,
            groupId: 'general',
            title: allSessions[i].title,
            updatedAt: allSessions[i].updatedAt,
            pdfData: allSessions[i].pdfData,
            messages: allSessions[i].messages,
            highlights: allSessions[i].highlights,
            notes: allSessions[i].notes,
            images: allSessions[i].images,
            summary: allSessions[i].summary,
            editorContent: allSessions[i].editorContent,
            mindMap: allSessions[i].mindMap,
            mindMapUrl: allSessions[i].mindMapUrl,
            status: allSessions[i].status,
            sessionGoal: allSessions[i].sessionGoal,
            thumbnailUrl: allSessions[i].thumbnailUrl,
          );
        }
      }
      await batch.commit();
      notifyListeners();
    } catch (e) {
      print("Error deleting group: $e");
    }
  }

  Future<void> moveSessionToGroup(String sessionId, String? newGroupId) async {
    if (user == null) return;
    final targetGroupId = newGroupId ?? 'general';
    try {
      await _firestore
          .collection('users')
          .doc(user!.id)
          .collection('sessions')
          .doc(sessionId)
          .update({'groupId': targetGroupId});
      final idx = allSessions.indexWhere((s) => s.id == sessionId);
      if (idx != -1) {
        allSessions[idx] = Session(
          id: allSessions[idx].id,
          userId: allSessions[idx].userId,
          groupId: targetGroupId,
          title: allSessions[idx].title,
          updatedAt: allSessions[idx].updatedAt,
          pdfData: allSessions[idx].pdfData,
          messages: allSessions[idx].messages,
          highlights: allSessions[idx].highlights,
          notes: allSessions[idx].notes,
          images: allSessions[idx].images,
          summary: allSessions[idx].summary,
          editorContent: allSessions[idx].editorContent,
          mindMap: allSessions[idx].mindMap,
          mindMapUrl: allSessions[idx].mindMapUrl,
          status: allSessions[idx].status,
          sessionGoal: allSessions[idx].sessionGoal,
          thumbnailUrl: allSessions[idx].thumbnailUrl,
        );
      }
      if (currentSessionId == sessionId) {
        currentGroupId = targetGroupId;
      }
      notifyListeners();
    } catch (e) {
      print("Error moving session: $e");
    }
  }

  Future<void> toggleGroupPrivacy(String groupId) async {
    if (user == null) return;
    final idx = sessionGroups.indexWhere((g) => g.id == groupId);
    if (idx != -1) {
      final updatedGroup = SessionGroup(
        id: sessionGroups[idx].id,
        name: sessionGroups[idx].name,
        isPrivate: !sessionGroups[idx].isPrivate,
        userId: sessionGroups[idx].userId,
        createdAt: sessionGroups[idx].createdAt,
        emoji: sessionGroups[idx].emoji,
        description: sessionGroups[idx].description,
        backgroundImage: sessionGroups[idx].backgroundImage,
      );
      sessionGroups[idx] = updatedGroup;
      await saveGroup(updatedGroup);
      notifyListeners();
    }
  }

  Future<void> updateGroup(
    String groupId, {
    String? name,
    bool? isPrivate,
    String? emoji,
    String? description,
    String? backgroundImage,
  }) async {
    if (user == null) return;
    final idx = sessionGroups.indexWhere((g) => g.id == groupId);
    if (idx != -1) {
      final updatedGroup = SessionGroup(
        id: sessionGroups[idx].id,
        name: name ?? sessionGroups[idx].name,
        isPrivate: isPrivate ?? sessionGroups[idx].isPrivate,
        userId: sessionGroups[idx].userId,
        createdAt: sessionGroups[idx].createdAt,
        emoji: emoji ?? sessionGroups[idx].emoji,
        description: description ?? sessionGroups[idx].description,
        backgroundImage: backgroundImage ?? sessionGroups[idx].backgroundImage,
      );
      sessionGroups[idx] = updatedGroup;
      await saveGroup(updatedGroup);
      notifyListeners();
    }
  }

  Future<void> recreateSummary() async {
    isSummaryLoading = true;
    notifyListeners();
    await Future.delayed(const Duration(seconds: 2));
    isSummaryLoading = false;
    notifyListeners();
  }
}
