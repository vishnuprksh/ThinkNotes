import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import '../types.dart';

class AIService {
  final String _aiServiceUrl = "https://us-central1-gen-lang-client-0163057543.cloudfunctions.net/aiCall";
  final String _aiStreamServiceUrl = "https://us-central1-gen-lang-client-0163057543.cloudfunctions.net/aiCallStream";

  // Standard AI Call (POST)
  Future<Map<String, dynamic>> generateAIResponse(String prompt, List<ChatMessage> history) async {
    try {
      debugPrint("AIService: Calling generateAIResponse");
      final response = await http.post(
        Uri.parse(_aiServiceUrl),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({
          'prompt': prompt,
          'history': history.map((m) => m.toJson()).toList(),
        }),
      );

      debugPrint("AIService: generateAIResponse status ${response.statusCode}");
      if (response.statusCode == 200) {
        return jsonDecode(response.body);
      } else {
        debugPrint("AIService: Error body: ${response.body}");
        throw Exception('Failed to generate AI response: ${response.statusCode}');
      }
    } catch (e) {
      debugPrint("AIService: Exception in generateAIResponse: $e");
      rethrow;
    }
  }

  // Streaming AI Call (Server-Sent Events)
  Stream<String> streamAIResponse(String prompt, List<ChatMessage> history) async* {
    final client = http.Client();
    final request = http.Request('POST', Uri.parse(_aiStreamServiceUrl));
    request.headers['Content-Type'] = 'application/json';
    request.body = jsonEncode({
      'prompt': prompt,
      'history': history.map((m) => m.toJson()).toList(),
    });

    final response = await client.send(request);

    if (response.statusCode == 200) {
      await for (final chunk in response.stream.transform(utf8.decoder)) {
        // Here you would parse SSE format "data: { ... }"
        // Simplified for HelloWorld scope
        yield chunk;
      }
    } else {
      throw Exception('Failed to start AI stream: ${response.statusCode}');
    }
  }
}

class ScraperService {
  final String _scraperUrl = "https://us-central1-gen-lang-client-0163057543.cloudfunctions.net/scrapeUrl";

  Future<String> scrapeWebsite(String url) async {
    try {
      final response = await http.post(
        Uri.parse(_scraperUrl),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({'url': url}),
      );

      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        return data['text'] ?? '';
      } else {
        throw Exception('Failed to scrape URL: ${response.statusCode}');
      }
    } catch (e) {
      rethrow;
    }
  }
}
