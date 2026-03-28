import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/session_provider.dart';
import 'brainstorm_board.dart';
import 'pdf_viewer.dart';
import 'html_viewer.dart';
import 'note_editor.dart';
import '../theme.dart';
import '../types.dart';

class WorkspaceRenderer extends StatelessWidget {
  const WorkspaceRenderer({super.key});

  @override
  Widget build(BuildContext context) {
    final session = context.watch<SessionProvider>();
    final colors = context.appColors;

    if (session.viewMode == 'brainstorm') {
      return const BrainstormBoard();
    }

    if (session.pdfData == null || session.pdfData!.sourceType == null) {
      return Container(); // Handled by MainScreen empty state
    }

    switch (session.pdfData!.sourceType) {
      case SourceType.note:
        return Container(
          color: colors.brandBg,
          child: Column(
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                decoration: BoxDecoration(
                  color: colors.brandSurface,
                  border: Border(bottom: BorderSide(color: colors.lightGrey)),
                  boxShadow: const [
                    BoxShadow(
                      color: Colors.black12,
                      blurRadius: 2,
                      offset: Offset(0, 1),
                    )
                  ],
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Row(
                      children: [
                        Text(
                          'NOTE PREVIEW',
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.bold,
                            color: colors.brandTeal,
                            letterSpacing: 1.5,
                          ),
                        ),
                      ],
                    ),
                    ElevatedButton.icon(
                      onPressed: () => context.read<SessionProvider>().setEditingNote(true),
                      icon: const Icon(Icons.edit, size: 14),
                      label: const Text('EDIT NOTE', style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold)),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: colors.brandPrimary,
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                        elevation: 0,
                      ),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: NoteEditor(
                  content: session.editorContent,
                  title: session.sessionTitle,
                  readOnly: true,
                ),
              ),
            ],
          ),
        );

      case SourceType.pdf:
        return const PDFViewer();

      case SourceType.url:
      case SourceType.youtube:
        return const HTMLViewer();

      default:
        return Container(
          color: colors.brandBg,
          child: Center(
            child: Text(
              'Unknown Source Type: ${session.pdfData?.sourceType}',
              style: TextStyle(color: colors.brandGrey),
            ),
          ),
        );
    }
  }
}
