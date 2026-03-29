import 'dart:convert';
import 'dart:typed_data';
import 'package:flutter/foundation.dart';
import 'package:firebase_storage/firebase_storage.dart';
import '../types.dart';

class StorageService {
  final FirebaseStorage _storage = FirebaseStorage.instance;

  Future<String> uploadExtractedPages(String userId, String sessionId, List<PDFPageData> pages) async {
    try {
      final ref = _storage.ref().child('users/$userId/sessions/$sessionId/extracted_text.json');
      final jsonString = jsonEncode(pages.map((e) => e.toMap()).toList());
      await ref.putString(jsonString, format: PutStringFormat.raw, metadata: SettableMetadata(contentType: 'application/json'));
      return await ref.getDownloadURL();
    } catch (e) {
      print("Error uploading extracted text: $e");
      rethrow;
    }
  }

  Future<List<PDFPageData>> getExtractedPages(String url) async {
    // In Flutter, we can use the Reference if we have the path, but the React code uses the URL.
    // However, if we have the URL, we can use a simple http get or Firebase's getData.
    // For simplicity, let's assume we can fetch it via HTTP or use the storage ref if we can derive it.
    try {
      debugPrint("StorageService: Fetching extracted pages from $url");
      final ref = _storage.refFromURL(url);
      final data = await ref.getData();
      if (data == null) return [];
      final List<dynamic> jsonList = jsonDecode(utf8.decode(data));
      final pages = jsonList.map((e) => PDFPageData.fromMap(e)).toList();
      debugPrint("StorageService: Fetched ${pages.length} pages");
      return pages;
    } catch (e) {
      debugPrint("Error fetching extracted pages: $e");
      return [];
    }
  }

  Future<String> uploadMindMap(String userId, String sessionId, List<MindMapNode> mindMap) async {
    try {
      final ref = _storage.ref().child('users/$userId/sessions/$sessionId/mind_map.json');
      final jsonString = jsonEncode(mindMap.map((e) => e.toMap()).toList());
      await ref.putString(jsonString, format: PutStringFormat.raw, metadata: SettableMetadata(contentType: 'application/json'));
      return await ref.getDownloadURL();
    } catch (e) {
      print("Error uploading mind map: $e");
      rethrow;
    }
  }

  Future<List<MindMapNode>> getMindMap(String url) async {
    try {
      final ref = _storage.refFromURL(url);
      final data = await ref.getData();
      if (data == null) return [];
      final List<dynamic> jsonList = jsonDecode(utf8.decode(data));
      return jsonList.map((e) => MindMapNode.fromMap(e)).toList();
    } catch (e) {
      print("Error fetching mind map: $e");
      return [];
    }
  }

  Future<Uint8List?> getBlob(String path) async {
    try {
      debugPrint("StorageService: Fetching blob at $path");
      final ref = _storage.ref().child(path);
      final data = await ref.getData();
      return data;
    } catch (e) {
      debugPrint("Error fetching blob at $path: $e");
      return null;
    }
  }

  Future<String> uploadSessionPDF(String userId, String sessionId, Uint8List fileData) async {
    try {
      final ref = _storage.ref().child('users/$userId/sessions/$sessionId/document.pdf');
      await ref.putData(fileData, SettableMetadata(contentType: 'application/pdf'));
      return await ref.getDownloadURL();
    } catch (e) {
      print("Error uploading PDF: $e");
      rethrow;
    }
  }

  Future<String> uploadSessionThumbnail(String userId, String sessionId, Uint8List thumbnailData) async {
    try {
      final ref = _storage.ref().child('users/$userId/sessions/$sessionId/thumbnail.jpg');
      await ref.putData(thumbnailData, SettableMetadata(contentType: 'image/jpeg'));
      return await ref.getDownloadURL();
    } catch (e) {
      print("Error uploading thumbnail: $e");
      rethrow;
    }
  }

  Future<String> uploadSessionImage(String userId, String sessionId, Uint8List imageData, String imageId) async {
    try {
      final ref = _storage.ref().child('users/$userId/sessions/$sessionId/images/$imageId.png');
      await ref.putData(imageData, SettableMetadata(contentType: 'image/png'));
      return await ref.getDownloadURL();
    } catch (e) {
      print("Error uploading session image: $e");
      rethrow;
    }
  }

  Future<void> deleteSessionFiles(String userId, String sessionId) async {
    try {
      await _storage.ref().child('users/$userId/sessions/$sessionId/document.pdf').delete();
    } catch (_) {}
    try {
      await _storage.ref().child('users/$userId/sessions/$sessionId/thumbnail.jpg').delete();
    } catch (_) {}
  }
}
