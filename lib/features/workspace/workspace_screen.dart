import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../providers/session_provider.dart';
import '../../models/app_models.dart';
import '../pdf/pdf_viewer_screen.dart';
import '../web/url_scraper_screen.dart';

class WorkspaceScreen extends StatefulWidget {
  const WorkspaceScreen({super.key});

  @override
  State<WorkspaceScreen> createState() => _WorkspaceScreenState();
}

class _WorkspaceScreenState extends State<WorkspaceScreen> {
  final TextEditingController _chatController = TextEditingController();

  Future<void> _handleSendMessage() async {
    final session = Provider.of<SessionProvider>(context, listen: false);
    final text = _chatController.text;
    if (text.trim().isNotEmpty) {
      _chatController.clear();
      await session.sendChatMessage(text);
    }
  }

  @override
  Widget build(BuildContext context) {
    final session = Provider.of<SessionProvider>(context);

    return Scaffold(
      appBar: AppBar(
        title: const Text('ThinkNotes Workspace'),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: () => session.clearSession(),
          ),
        ],
      ),
      body: Row(
        children: [
          // Left Sidebar (Modes)
          SizedBox(
            width: 80,
            child: NavigationRail(
              selectedIndex: SourceType.values.indexOf(session.activeSourceType),
              onDestinationSelected: (index) {
                session.setSourceType(SourceType.values[index]);
              },
              labelType: NavigationRailLabelType.all,
              destinations: const [
                NavigationRailDestination(
                  icon: Icon(Icons.picture_as_pdf),
                  label: Text('PDF'),
                ),
                NavigationRailDestination(
                  icon: Icon(Icons.link),
                  label: Text('Web'),
                ),
                NavigationRailDestination(
                  icon: Icon(Icons.movie),
                  label: Text('Video'),
                ),
                NavigationRailDestination(
                  icon: Icon(Icons.note_alt),
                  label: Text('Note'),
                ),
                NavigationRailDestination(
                  icon: Icon(Icons.lightbulb),
                  label: Text('Board'),
                ),
                NavigationRailDestination(
                  icon: Icon(Icons.code),
                  label: Text('Code'),
                ),
                NavigationRailDestination(
                  icon: Icon(Icons.folder_shared),
                  label: Text('Repo'),
                ),
              ],
            ),
          ),
          
          const VerticalDivider(thickness: 1, width: 1),

          // Main Center View
          Expanded(
            flex: 3,
            child: _buildCenterContent(session.activeSourceType),
          ),

          const VerticalDivider(thickness: 1, width: 1),

          // Right Chat Panel
          Expanded(
            flex: 1,
            child: _buildChatPanel(session),
          ),
        ],
      ),
    );
  }

  Widget _buildCenterContent(SourceType type) {
    switch (type) {
      case SourceType.pdf:
        return const PDFViewerScreen();
      case SourceType.url:
      case SourceType.youtube:
        return const URLScraperScreen();
      case SourceType.note:
        return _buildNoteEditorPlaceholder();
      case SourceType.brainstorm:
        return const Center(child: Text('Brainstorm Board / Mind Map Placeholder (Phase 3)'));
      default:
        return Center(child: Text('View: ${type.name.toUpperCase()}'));
    }
  }

  Widget _buildNoteEditorPlaceholder() {
    return Padding(
      padding: const EdgeInsets.all(32.0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: const [
          Text('Edit Note', style: TextStyle(fontSize: 24, fontWeight: FontWeight.bold)),
          SizedBox(height: 16),
          Expanded(
            child: TextField(
              maxLines: null,
              expands: true,
              decoration: InputDecoration(
                hintText: 'Start writing...',
                border: InputBorder.none,
              ),
              style: TextStyle(fontSize: 18),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildChatPanel(SessionProvider session) {
    return Column(
      children: [
        const Padding(
          padding: EdgeInsets.all(16.0),
          child: Text('AI Thinking Buddy', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 18)),
        ),
        const Divider(),
        Expanded(
          child: ListView.builder(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            itemCount: session.messages.length,
            itemBuilder: (context, index) {
              final msg = session.messages[index];
              final isUser = msg.role == 'user';
              return Align(
                alignment: isUser ? Alignment.centerRight : Alignment.centerLeft,
                child: Container(
                  margin: const EdgeInsets.symmetric(vertical: 8),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: isUser ? Colors.blue[100] : Colors.grey[200],
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(msg.text),
                ),
              );
            },
          ),
        ),
        if (session.isAILoading) const LinearProgressIndicator(),
        Padding(
          padding: const EdgeInsets.all(8.0),
          child: Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _chatController,
                  decoration: const InputDecoration(
                    hintText: 'Ask your document...',
                    border: OutlineInputBorder(),
                  ),
                  onSubmitted: (_) => _handleSendMessage(),
                ),
              ),
              IconButton(
                icon: const Icon(Icons.send),
                onPressed: _handleSendMessage,
              ),
            ],
          ),
        ),
      ],
    );
  }
}
