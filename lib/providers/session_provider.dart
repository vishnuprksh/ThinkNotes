import 'package:flutter/material.dart';
import 'package:file_picker/file_picker.dart';
import '../types.dart' hide User;
import '../services/document_service.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';

class SessionProvider extends ChangeNotifier {
  final User? user;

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

  SessionProvider({this.user});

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
        
        isImporting = false;
        statusMessage = null;
        notifyListeners();
      }
    } catch (e) {
      print("Error importing file: $e");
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
      userId: user?.uid ?? "local",
      createdAt: DateTime.now().millisecondsSinceEpoch,
      emoji: emoji,
      description: description,
      backgroundImage: backgroundImage,
    );
    sessionGroups.add(group);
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
    isMindMapLoading = true;
    notifyListeners();
    await Future.delayed(const Duration(seconds: 2));
    isMindMapLoading = false;
    notifyListeners();
  }

  Future<void> recreateSummary() async {
    isSummaryLoading = true;
    notifyListeners();
    await Future.delayed(const Duration(seconds: 2));
    isSummaryLoading = false;
    notifyListeners();
  }
}
