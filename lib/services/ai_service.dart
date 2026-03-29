import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:cloud_functions/cloud_functions.dart';
import 'package:http/http.dart' as http;
import '../types.dart';

class AIService {
  final FirebaseFunctions _functions = FirebaseFunctions.instance;

  Future<Map<String, dynamic>> callAI(String action, Map<String, dynamic> params) async {
    try {
      debugPrint("AIService: callAI action=$action");
      
      final String _aiServiceUrl = "https://us-central1-gen-lang-client-0163057543.cloudfunctions.net/aiCall";
      
      final response = await http.post(
        Uri.parse(_aiServiceUrl),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({
          'action': action,
          'params': params,
        }),
      );

      if (response.statusCode != 200) {
        throw Exception("AI service error (${response.statusCode}): ${response.body}");
      }

      final dynamic decoded = jsonDecode(response.body);
      if (decoded is Map<String, dynamic>) {
        return decoded;
      } else if (decoded is List) {
        return {'nodes': List<Map<String, dynamic>>.from(decoded)};
      } else {
        return {'data': decoded};
      }
    } catch (e) {
      debugPrint("AIService: Exception in callAI: \$e");
      rethrow;
    }
  }

  // Standard AI Call (POST)
  Future<Map<String, dynamic>> generateAIResponse(String prompt, List<ChatMessage> history, {List<PDFPageData> pages = const [], List<MindMapNode> currentMindMap = const []}) async {
    return callAI('chat', {
      'messages': history.map((m) => ({'role': m.role.name, 'text': m.text})).toList(),
      'allPages': pages.map((p) => p.toMap()).toList(),
      'currentMindMap': currentMindMap.map((m) => m.toMap()).toList(),
      'sourceType': 'pdf',
      'sessionGoal': '',
      'simplifyMode': false,
      'isKeywordSearch': true
    });
  }

  // General streaming AI Call
  Stream<String> streamAIGeneralResponse({required String action, required Map<String, dynamic> params}) async* {
    // Note: Cloud Functions for Firebase doesn't natively support easy streaming over HttpsCallable yet.
    // For now, we continue using raw HTTP for the streaming endpoint.
    final String _aiStreamServiceUrl = "https://us-central1-gen-lang-client-0163057543.cloudfunctions.net/aiCallStream";
    
    final client = http.Client();
    final request = http.Request('POST', Uri.parse(_aiStreamServiceUrl));
    request.headers['Content-Type'] = 'application/json';
    request.body = jsonEncode({
      'action': action,
      'params': params,
    });

    final response = await client.send(request);

    if (response.statusCode == 200) {
      String buffer = "";
      await for (final chunk in response.stream.transform(utf8.decoder)) {
        buffer += chunk;
        final lines = buffer.split('\n');
        buffer = lines.removeLast();
        
        for (final line in lines) {
          if (line.trim().isEmpty) continue;
          try {
            final event = jsonDecode(line);
            if (event['type'] == 'chunk') {
              yield event['delta']?.toString() ?? "";
            } else if (event['type'] == 'error') {
              throw Exception(event['message']);
            }
          } catch (e) {
            // Ignore incomplete JSON
          }
        }
      }
    } else {
      throw Exception('Failed to start AI stream: \${response.statusCode}');
    }
  }

  // Streaming AI Call (Server-Sent Events) - Specialized for Chat
  Stream<String> streamAIResponse(String prompt, List<ChatMessage> history, {List<PDFPageData> pages = const [], List<MindMapNode> currentMindMap = const []}) async* {
    yield* streamAIGeneralResponse(
      action: 'generateResponse',
      params: {
        'messages': history.map((m) => ({'role': m.role.name, 'text': m.text})).toList(),
        'allPages': pages.map((p) => p.toMap()).toList(),
        'currentMindMap': currentMindMap.map((m) => m.toMap()).toList(),
        'sourceType': 'pdf',
        'sessionGoal': '',
        'simplifyMode': false,
        'isKeywordSearch': true
      }
    );
  }
}
