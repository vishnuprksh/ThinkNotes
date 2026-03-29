import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:flutter_markdown/flutter_markdown.dart';
import 'package:flutter_markdown_latex/flutter_markdown_latex.dart';
import '../providers/session_provider.dart';
import '../theme.dart';
import '../types.dart';
import 'package:markdown/markdown.dart' as md;

class ChatInterface extends StatefulWidget {
  const ChatInterface({super.key});

  @override
  State<ChatInterface> createState() => _ChatInterfaceState();
}

class _ChatInterfaceState extends State<ChatInterface> {
  final TextEditingController _inputController = TextEditingController();
  final ScrollController _scrollController = ScrollController();

  void _scrollToBottom() {
    if (_scrollController.hasClients) {
      _scrollController.animateTo(
        _scrollController.position.maxScrollExtent,
        duration: const Duration(milliseconds: 300),
        curve: Curves.easeOut,
      );
    }
  }

  void _handleSubmit() {
    final text = _inputController.text.trim();
    if (text.isNotEmpty) {
      final sessionProvider = context.read<SessionProvider>();
      sessionProvider.sendMessage(text);
      _inputController.clear();
      Future.delayed(const Duration(milliseconds: 100), _scrollToBottom);
    }
  }

  @override
  Widget build(BuildContext context) {
    final session = context.watch<SessionProvider>();

    return Container(
      color: Colors.transparent,
      child: Column(
        children: [
          // Header
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            decoration: BoxDecoration(
              color: context.appColors.brandSurface,
              borderRadius: BorderRadius.only(topLeft: Radius.circular(12)),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Icon(Icons.school, size: 16, color: context.appColors.brandPrimary),
                        SizedBox(width: 8),
                        Text(
                          'TEACHER MODE',
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.bold,
                            color: context.appColors.brandTeal,
                            letterSpacing: 1.5,
                          ),
                        ),
                      ],
                    ),
                    if (session.pdfData?.sourceType == SourceType.note)
                      Padding(
                        padding: const EdgeInsets.only(top: 4.0),
                        child: Text(
                          'NOTE MODE',
                          style: TextStyle(
                            fontSize: 10,
                            fontWeight: FontWeight.bold,
                            color: context.appColors.brandPrimary,
                            letterSpacing: -0.5,
                          ),
                        ),
                      ),
                  ],
                ),
                IconButton(
                  icon: Icon(Icons.delete_outline, color: context.appColors.brandGrey),
                  onPressed: session.startNewChat,
                  tooltip: 'Clear Chat',
                ),
              ],
            ),
          ),

          // Chat Area
          Expanded(
            child: ListView.builder(
              controller: _scrollController,
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 24),
              itemCount: session.messages.isEmpty ? 1 : session.messages.length,
              itemBuilder: (context, index) {
                if (session.messages.isEmpty) {
                  return _buildOnboardingState(session);
                }
                final msg = session.messages[index];
                return _buildMessageBubble(msg);
              },
            ),
          ),

          // Input Area
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: context.appColors.brandSurface.withValues(alpha: 0.8),
              border: Border(top: BorderSide(color: context.appColors.lightGrey)),
            ),
            child: Row(
              children: [
                Expanded(
                  child: Container(
                    decoration: BoxDecoration(
                      color: context.appColors.brandSurface,
                      borderRadius: BorderRadius.circular(24),
                      border: Border.all(color: context.appColors.lightGrey),
                    ),
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    child: TextField(
                      controller: _inputController,
                      decoration: InputDecoration(
                        hintText: 'Ask me anything about your sources...',
                        hintStyle: TextStyle(color: context.appColors.brandGrey, fontSize: 14),
                        border: InputBorder.none,
                      ),
                      style: const TextStyle(color: Colors.white, fontSize: 14),
                      onSubmitted: (_) => _handleSubmit(),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                CircleAvatar(
                  backgroundColor: context.appColors.brandPrimary,
                  child: IconButton(
                    icon: const Icon(Icons.send, color: Colors.white, size: 20),
                    onPressed: _handleSubmit,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildOnboardingState(SessionProvider session) {
    return Column(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        const SizedBox(height: 48),
        Container(
          width: 80,
          height: 80,
          decoration: BoxDecoration(
            color: context.appColors.brandSurface,
            shape: BoxShape.circle,
            border: Border.all(color: context.appColors.lightGrey),
            boxShadow: [
              BoxShadow(
                color: context.appColors.brandPrimary.withValues(alpha: 0.2),
                blurRadius: 20,
                spreadRadius: 5,
              )
            ],
          ),
          child: Center(
            child: Icon(Icons.auto_awesome, size: 40, color: context.appColors.brandPrimary),
          ),
        ),
        const SizedBox(height: 24),
        Text(
          'How can I help you today?',
          style: TextStyle(
            fontSize: 24,
            fontWeight: FontWeight.bold,
            color: context.appColors.brandTeal,
          ),
        ),
        const SizedBox(height: 16),
        Container(
          margin: const EdgeInsets.symmetric(horizontal: 32),
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: context.appColors.brandSurface.withValues(alpha: 0.5),
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: context.appColors.lightGrey),
          ),
          child: session.pdfData == null
              ? Column(
                  children: [
                    Text(
                      'I\'m ready to research, but I need some sources first.',
                      style: TextStyle(color: context.appColors.brandTeal, fontWeight: FontWeight.bold),
                      textAlign: TextAlign.center,
                    ),
                    SizedBox(height: 8),
                    Text(
                      'Upload a PDF, paste a link, or import a repo to get started.',
                      style: TextStyle(color: context.appColors.brandGrey, fontSize: 12),
                      textAlign: TextAlign.center,
                    ),
                  ],
                )
              : Text(
                  'Sources loaded successfully. Ask me anything.',
                  style: TextStyle(color: context.appColors.brandTeal, fontWeight: FontWeight.bold),
                  textAlign: TextAlign.center,
                ),
        ),
      ],
    );
  }

  Widget _buildMessageBubble(ChatMessage msg) {
    final isUser = msg.role == MessageRole.user;
    final session = context.read<SessionProvider>();
    
    return Padding(
      padding: const EdgeInsets.only(bottom: 24),
      child: Column(
        crossAxisAlignment: isUser ? CrossAxisAlignment.end : CrossAxisAlignment.start,
        children: [
          Text(
            isUser ? 'YOU' : 'ASSISTANT',
            style: TextStyle(
              fontSize: 10,
              fontWeight: FontWeight.bold,
              color: isUser ? context.appColors.brandGrey : context.appColors.brandPrimary,
              letterSpacing: 1.5,
            ),
          ),
          const SizedBox(height: 4),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: isUser ? context.appColors.brandSurface : context.appColors.brandBg,
              borderRadius: BorderRadius.circular(16).copyWith(
                topRight: isUser ? const Radius.circular(4) : const Radius.circular(16),
                topLeft: isUser ? const Radius.circular(16) : const Radius.circular(4),
              ),
              border: Border.all(color: context.appColors.lightGrey.withValues(alpha: 0.5)),
            ),
            child: MarkdownBody(
              data: msg.text,
              selectable: true,
              builders: {
                'latex': LatexElementBuilder(
                  textStyle: TextStyle(
                    color: context.appColors.brandTeal,
                  ),
                ),
              },
              onTapLink: (text, href, title) {
                if (href != null && href.startsWith('ref:')) {
                  final pageStr = href.replaceFirst('ref:', '');
                  final page = int.tryParse(pageStr);
                  if (page != null) {
                    session.setCurrentPage(page);
                    session.setTemporaryHighlight("Reference to page $page");
                  }
                }
              },
              extensionSet: md.ExtensionSet(
                [
                  ...md.ExtensionSet.gitHubFlavored.blockSyntaxes,
                  LatexBlockSyntax(),
                ],
                [
                  ...md.ExtensionSet.gitHubFlavored.inlineSyntaxes,
                  LatexInlineSyntax(),
                  md.InlineHtmlSyntax(),
                  md.LinkSyntax(),
                  // Custom syntax for [[ref:page]]
                ],
              ),
              styleSheet: MarkdownStyleSheet(
                p: TextStyle(
                  color: context.appColors.brandTeal,
                  fontSize: 15,
                  height: 1.5,
                ),
                code: TextStyle(
                  backgroundColor: context.appColors.lightGrey.withValues(alpha: 0.3),
                  fontFamily: 'monospace',
                ),
                tableBody: TextStyle(color: context.appColors.brandTeal),
                tableHead: TextStyle(
                  color: context.appColors.brandPrimary,
                  fontWeight: FontWeight.bold,
                ),
                tableBorder: TableBorder.all(color: context.appColors.lightGrey),
                a: TextStyle(color: context.appColors.brandPrimary),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
