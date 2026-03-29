import 'dart:math';
import 'package:flutter/material.dart';
import 'package:file_picker/file_picker.dart';
import 'package:provider/provider.dart';
import '../providers/session_provider.dart';
import '../services/auth_service.dart';
import '../services/document_service.dart';
import 'package:lucide_icons/lucide_icons.dart';
import '../widgets/workspace_renderer.dart';
import '../widgets/chat_interface.dart';
import '../widgets/extras_panel.dart';
import '../widgets/vault_page.dart';
import '../theme.dart';
import '../types.dart';

import '../widgets/processing_overlay.dart';

class MainScreen extends StatefulWidget {
  const MainScreen({super.key});

  @override
  State<MainScreen> createState() => _MainScreenState();
}

class _MainScreenState extends State<MainScreen> {
  double leftPanelWidth = 400;
  double rightPanelWidth = 300;
  bool isSidebarOpen = false; // Mobile sidebar

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final width = MediaQuery.of(context).size.width;
    leftPanelWidth = max(200, width * 0.40);
    rightPanelWidth = max(200, width * 0.20);
  }

  void _showStartSessionMenu(BuildContext context) {
    // Show a bottom sheet or a popup menu for starting session
    // This replicates the dropdown under START A SESSION button.
    showMenu(
      context: context,
      position: const RelativeRect.fromLTRB(100, 60, 20, 0),
      color: Theme.of(context).colorScheme.surface,
      items: <PopupMenuEntry<String>>[
        PopupMenuItem<String>(
          value: 'note',
          child: Row(
            children: [
              Icon(LucideIcons.edit3, size: 18, color: Theme.of(context).colorScheme.onSurfaceVariant),
              const SizedBox(width: 12),
              const Text("Note"),
            ],
          ),
        ),
        PopupMenuItem<String>(
          value: 'pdf',
          child: Row(
            children: [
              Icon(LucideIcons.fileText, size: 18, color: Theme.of(context).colorScheme.onSurfaceVariant),
              const SizedBox(width: 12),
              const Text("PDF Document"),
            ],
          ),
        ),
        PopupMenuItem<String>(
          value: 'url',
          child: Row(
            children: [
              Icon(LucideIcons.link, size: 18, color: Theme.of(context).colorScheme.onSurfaceVariant),
              const SizedBox(width: 12),
              const Text("Web Page"),
            ],
          ),
        ),
        PopupMenuItem<String>(
          value: 'youtube',
          child: Row(
            children: [
              Icon(LucideIcons.playCircle, size: 18, color: Theme.of(context).colorScheme.error),
              const SizedBox(width: 12),
              const Text("YouTube Video"),
            ],
          ),
        ),
        const PopupMenuDivider(),
        PopupMenuItem<String>(
          value: 'brainstorm',
          child: Row(
            children: [
              Icon(LucideIcons.zap, size: 18, color: Theme.of(context).colorScheme.primary),
              const SizedBox(width: 12),
              Text("Brainstorm", style: TextStyle(color: Theme.of(context).colorScheme.primary, fontWeight: FontWeight.bold)),
            ],
          ),
        )
      ],
    ).then((value) {
      if (!mounted) return;
      if (value != null) {
        if (!context.mounted) return;
        final provider = context.read<SessionProvider>();
        if (value == 'brainstorm') {
          provider.enterBrainstormMode('general');
        } else if (value == 'pdf') {
          provider.importFile([], 'general'); // Will trigger the file picker in provider
        }
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final session = context.watch<SessionProvider>();
    final isMobile = MediaQuery.of(context).size.width < 768;
    
    // Header
    final header = Container(
      height: 64,
      padding: const EdgeInsets.symmetric(horizontal: 16),
      color: context.appColors.zinc900,
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          InkWell(
            onTap: () {
              session.clearSession();
            },
            child: Row(
              children: [
                Container(
                  width: 32,
                  height: 32,
                  decoration: BoxDecoration(
                    color: Theme.of(context).colorScheme.primary.withValues(alpha: 0.2),
                    shape: BoxShape.circle,
                  ),
                  child: const Icon(LucideIcons.bookOpen, size: 20),
                ),
                const SizedBox(width: 12),
                Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text("ThinkNotes", style: TextStyle(fontWeight: FontWeight.w900, fontSize: 18, letterSpacing: -0.5, color: Theme.of(context).colorScheme.onSurface)),
                    Text(
                      session.viewMode == 'brainstorm' ? 'Brainstorming' : (session.sessionTitle.isNotEmpty ? session.sessionTitle : 'Intelligent Workspace'),
                      style: TextStyle(fontSize: 11, fontWeight: FontWeight.w500, color: Theme.of(context).colorScheme.onSurfaceVariant),
                    ),
                  ],
                ),
              ],
            ),
          ),
          Row(
            children: [
              if (!isMobile)
                ElevatedButton.icon(
                  onPressed: () => _showStartSessionMenu(context),
                  icon: const Icon(LucideIcons.plus, size: 16),
                  label: const Text("START A SESSION"),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: Theme.of(context).colorScheme.primary,
                    foregroundColor: Colors.white,
                    elevation: 0,
                    padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(100)),
                  ),
                ),
              const SizedBox(width: 16),
              IconButton(
                icon: const Icon(LucideIcons.settings, size: 20),
                onPressed: () {
                  showDialog(
                    context: context,
                    builder: (context) => AlertDialog(
                      title: const Text("Settings"),
                      content: const Text("Are you sure you want to sign out?"),
                      actions: [
                        TextButton(
                          onPressed: () => Navigator.pop(context),
                          child: const Text("Cancel"),
                        ),
                        TextButton(
                          onPressed: () {
                            Navigator.pop(context);
                            Provider.of<AuthService>(context, listen: false).logout();
                          },
                          child: const Text("Sign Out", style: TextStyle(color: Colors.red)),
                        ),
                      ],
                    ),
                  );
                },
              ),
              if (isMobile)
                IconButton(
                  icon: const Icon(Icons.menu),
                  onPressed: () {
                    setState(() {
                      isSidebarOpen = !isSidebarOpen;
                    });
                  },
                 ),
            ],
          )
        ],
      ),
    );

    // Main Content logic
    Widget mainContent;
    if (session.pdfData == null && session.viewMode != 'brainstorm') {
      mainContent = VaultPage(
        onSelectSession: (s) {
          session.restoreSession(s);
        },
      ); // Vault Page
    } else if (isMobile) {
      if (!isSidebarOpen) {
        mainContent = const WorkspaceRenderer();
      } else {
        mainContent = Column(
          children: [
            const Expanded(child: ChatInterface()),
            GestureDetector(
              onTap: () => setState(() => isSidebarOpen = false),
              child: Container(
                width: double.infinity,
                padding: const EdgeInsets.all(12),
                color: context.appColors.zinc900,
                child: const Text("Close Assistant", textAlign: TextAlign.center, style: TextStyle(fontWeight: FontWeight.bold)),
              ),
            ),
          ],
        );
      }
    } else {
      final isPdfSession = session.pdfData?.sourceType == SourceType.pdf;
      final isBrainstorm = session.viewMode == 'brainstorm';
      final showExtras = isPdfSession || isBrainstorm;

      mainContent = Padding(
        padding: const EdgeInsets.all(8.0),
        child: Row(
          children: [
            Container(
              width: leftPanelWidth,
              decoration: BoxDecoration(
                color: context.appColors.zinc900,
                borderRadius: BorderRadius.circular(24),
                border: Border.all(color: context.appColors.border.withValues(alpha: 0.1)),
              ),
              child: const WorkspaceRenderer(),
            ),
            GestureDetector(
              onPanUpdate: (details) {
                setState(() {
                  leftPanelWidth = max(200, min(MediaQuery.of(context).size.width * 0.7, leftPanelWidth + details.delta.dx));
                });
              },
              child: Container(
                width: 12,
                color: Colors.transparent,
                child: Center(
                  child: Container(width: 4, height: 40, decoration: BoxDecoration(color: Theme.of(context).dividerColor.withValues(alpha: 0.3), borderRadius: BorderRadius.circular(2))),
                ),
              ),
            ),
            Expanded(
              child: Container(
                decoration: BoxDecoration(
                  color: context.appColors.zinc900,
                  borderRadius: BorderRadius.circular(24),
                  border: Border.all(color: context.appColors.border.withValues(alpha: 0.1)),
                ),
                child: const ChatInterface(),
              ),
            ),
            if (showExtras) ...[
              GestureDetector(
                onPanUpdate: (details) {
                  setState(() {
                    rightPanelWidth = max(200, min(MediaQuery.of(context).size.width * 0.4, rightPanelWidth - details.delta.dx));
                  });
                },
                child: Container(
                  width: 12,
                  color: Colors.transparent,
                  child: Center(
                    child: Container(width: 4, height: 40, decoration: BoxDecoration(color: Theme.of(context).dividerColor.withValues(alpha: 0.3), borderRadius: BorderRadius.circular(2))),
                  ),
                ),
              ),
              Container(
                width: rightPanelWidth,
                decoration: BoxDecoration(
                  color: context.appColors.zinc900,
                  borderRadius: BorderRadius.circular(24),
                  border: Border.all(color: context.appColors.border.withValues(alpha: 0.1)),
                ),
                child: const ExtrasPanel(),
              ),
            ],
          ],
        ),
      );
    }

    return Scaffold(
      backgroundColor: Theme.of(context).colorScheme.surface,
      body: Stack(
        children: [
          Column(
            children: [
              header,
              Expanded(child: mainContent),
            ],
          ),
          const ProcessingOverlay(),
        ],
      ),
    );
  }
}
