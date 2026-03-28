import 'package:flutter/material.dart';
import '../theme.dart';

class NoteEditor extends StatefulWidget {
  final String content;
  final ValueChanged<String>? onChange;
  final String title;
  final ValueChanged<String>? onTitleChange;
  final bool readOnly;
  final VoidCallback? onDone;

  const NoteEditor({
    super.key,
    required this.content,
    this.onChange,
    required this.title,
    this.onTitleChange,
    this.readOnly = false,
    this.onDone,
  });

  @override
  State<NoteEditor> createState() => _NoteEditorState();
}

class _NoteEditorState extends State<NoteEditor> {
  late TextEditingController _titleController;
  late TextEditingController _contentController;

  @override
  void initState() {
    super.initState();
    _titleController = TextEditingController(text: widget.title);
    _contentController = TextEditingController(text: widget.content);
  }

  @override
  void didUpdateWidget(covariant NoteEditor oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.title != widget.title && _titleController.text != widget.title) {
      _titleController.text = widget.title;
    }
    if (oldWidget.content != widget.content && _contentController.text != widget.content) {
      _contentController.text = widget.content;
    }
  }

  @override
  void dispose() {
    _titleController.dispose();
    _contentController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.appColors;
    return Container(
      color: colors.brandBg,
      child: Column(
        children: [
          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 16.0),
              child: Center(
                child: Container(
                  constraints: const BoxConstraints(maxWidth: 800),
                  decoration: BoxDecoration(
                    color: colors.brandSurface,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: colors.lightGrey),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withValues(alpha: 0.05),
                        blurRadius: 10,
                        offset: const Offset(0, 4),
                      )
                    ],
                  ),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 48.0, vertical: 48.0),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: TextField(
                                controller: _titleController,
                                readOnly: widget.readOnly,
                                style: TextStyle(
                                  fontSize: 36,
                                  fontWeight: FontWeight.bold,
                                  color: colors.brandTeal,
                                ),
                                decoration: const InputDecoration(
                                  hintText: 'Untitled',
                                  hintStyle: TextStyle(color: Colors.grey),
                                  border: InputBorder.none,
                                ),
                                onChanged: widget.onTitleChange,
                              ),
                            ),
                            if (widget.onDone != null && !widget.readOnly)
                              ElevatedButton(
                                onPressed: widget.onDone,
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: colors.brandTeal,
                                  foregroundColor: Colors.white,
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(8),
                                  ),
                                  padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
                                ),
                                child: const Text('Done', style: TextStyle(fontWeight: FontWeight.bold)),
                              ),
                          ],
                        ),
                        const SizedBox(height: 16),
                        TextField(
                          controller: _contentController,
                          readOnly: widget.readOnly,
                          maxLines: null,
                          minLines: 20,
                          style: TextStyle(
                            fontSize: 16,
                            color: colors.brandTeal,
                            height: 1.6,
                          ),
                          decoration: InputDecoration(
                            hintText: widget.readOnly ? '' : "Type '/' for commands or markdown (#, -)...",
                            hintStyle: const TextStyle(color: Colors.grey),
                            border: InputBorder.none,
                          ),
                          onChanged: widget.onChange,
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
