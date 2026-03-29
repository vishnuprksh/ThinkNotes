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
  String viewMode = 'single'; // 'single' | 'brainstorm'
  bool isLoading = false;
  bool isSaving = false;
  double? progress;
  String? statusMessage;
  bool isImporting = false;
  bool isSummaryLoading = false;
  bool isMindMapLoading = false;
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
          pdfData = PDFDocumentData(
            sourceType: pdfData!.sourceType,
            url: pdfData!.url,
            fileName: pdfData!.fileName,
            totalPages: pdfData!.totalPages,
            pages: pdfData!.pages,
            fileData: bytes, // Successfully fetched bytes
            storagePath: pdfData!.storagePath,
            extractedTextStoragePath: pdfData!.extractedTextStoragePath,
            codeLanguage: pdfData!.codeLanguage,
            files: pdfData!.files,
            activeFileIndex: pdfData!.activeFileIndex,
            outline: pdfData!.outline,
            documents: pdfData!.documents,
            activeDocumentId: pdfData!.activeDocumentId,
            sessionGoal: pdfData!.sessionGoal,
            chunks: pdfData!.chunks,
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

    try {
      final aiService = AIService();
      final response = await aiService.generateAIResponse(text, messages);

      final modelText = response['text']?.toString() ?? 'Sorry, I couldn\'t generate a response.';
      final modelMessage = ChatMessage(
        id: "msg_${DateTime.now().millisecondsSinceEpoch}_res",
        role: MessageRole.model,
        text: modelText,
      );
      messages.add(modelMessage);
    } catch (e) {
      debugPrint("Error in sendMessage: $e");
      messages.add(ChatMessage(
        id: "msg_err_${DateTime.now().millisecondsSinceEpoch}",
        role: MessageRole.model,
        text: "Error: $e",
      ));
    }
    notifyListeners();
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
    notifyListeners();

    try {
      debugPrint("SessionProvider: Creating learning plan");
      final aiService = AIService();
      
      // Build context from pages if we have them, otherwise just use filename
      String contentContext = "Document Title: ${pdfData!.fileName}\n";
      if (pdfData!.pages.isNotEmpty) {
        contentContext += pdfData!.pages
          .map((p) => "--- Page ${p.pageNumber} ---\n${p.text}")
          .join('\n\n');
      } else {
        contentContext += "No extracted text available.";
      }

      final promptText = '''
Create a comprehensive sequential reading plan that covers the SELECTED RANGE of the document from start to finish, with no gaps.
Include 3–12 sections in document order. Every page in the selected range must be covered by exactly one section.
Return a JSON object with a 'nodes' array.
Each node: { "id": "...", "title": "...", "description": "...", "pageNumber": 1, "pageEnd": 2 }.
- pageNumber: the starting page of the section (relative to the original document).
- pageEnd: the ending page of the section (inclusive). Must be >= pageNumber.
- Sections must be contiguous: each section's pageEnd + 1 must equal the next section's pageNumber.
- Together, all nodes must span exactly the range provided in the content context — no gaps, no overlaps.

OUTPUT STRICTLY VALID JSON. DO NOT WRAP IN MARKDOWN BACKTICKS OR ```json.

CONTENT CONTEXT:
${contentContext.length > 50000 ? contentContext.substring(0, 50000) : contentContext}
''';

      final response = await aiService.generateAIResponse(promptText, []);
      final responseText = response['text']?.toString() ?? '{}';
      debugPrint("SessionProvider: Received AI response for learning plan");
      
      // Extract JSON from responseText
      String jsonStr = responseText.trim();
      if (jsonStr.startsWith('```json')) {
        jsonStr = jsonStr.substring(7);
      } else if (jsonStr.startsWith('```')) {
        jsonStr = jsonStr.substring(3);
      }
      if (jsonStr.endsWith('```')) {
        jsonStr = jsonStr.substring(0, jsonStr.length - 3);
      }
      
      final parsed = jsonDecode(jsonStr.trim());
      final List<dynamic> rawNodes = parsed['nodes'] ?? (parsed is List ? parsed : []);
      
      mindMap = rawNodes.map((n) => MindMapNode(
        id: n['id']?.toString() ?? DateTime.now().millisecondsSinceEpoch.toString(),
        title: n['title']?.toString() ?? 'Section',
        description: n['description']?.toString() ?? '',
        pageNumber: (n['pageNumber'] as num?)?.toInt() ?? 1,
        pageEnd: (n['pageEnd'] as num?)?.toInt(),
        children: [],
        isGenerated: false,
        isInProgress: false,
      )).toList();
      debugPrint("SessionProvider: Mind map updated with ${mindMap.length} nodes");

    } catch (e) {
      debugPrint("Error generating learning plan: $e");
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
