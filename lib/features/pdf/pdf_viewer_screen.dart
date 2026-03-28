import 'package:flutter/material.dart';
import 'package:file_picker/file_picker.dart';
import 'package:provider/provider.dart';
import '../../providers/session_provider.dart';
import '../../models/app_models.dart';
import '../../services/document_service.dart';

class PDFViewerScreen extends StatefulWidget {
  const PDFViewerScreen({super.key});

  @override
  State<PDFViewerScreen> createState() => _PDFViewerScreenState();
}

class _PDFViewerScreenState extends State<PDFViewerScreen> {
  String? _selectedFileName;
  bool _isLoading = false;
  List<String> _pageTexts = [];
  int _currentPage = 1;

  Future<void> _pickAndLoadPDF() async {
    final result = await FilePicker.platform.pickFiles(
      type: FileType.custom,
      allowedExtensions: ['pdf'],
    );

    if (result != null && result.files.isNotEmpty) {
      final file = result.files.first;
      setState(() {
        _selectedFileName = file.name;
        _isLoading = true;
      });

      try {
        // Simulate PDF loading
        // In production, would use pdfx to extract actual text from PDF
        final mockPages = List.generate(
          5,
          (i) => '''Page ${i + 1}
          
This is a mock PDF page. In production, text would be extracted from the actual PDF using the pdfx package.

Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.

Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.

Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.

Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.''',
        );

        // Create DocumentChunks for AI
        final pages = mockPages
            .asMap()
            .entries
            .map((e) => PDFPageData(
                  pageNumber: e.key + 1,
                  text: e.value,
                  sourceId: 'pdf-${file.name}',
                ))
            .toList();

        final chunks = DocumentService.createChunks(pages, 'pdf-${file.name}');

        if (mounted) {
          setState(() {
            _pageTexts = mockPages;
            _currentPage = 1;
            _isLoading = false;
          });

          // Update session with loaded document
          if (context.mounted) {
            final session = Provider.of<SessionProvider>(context, listen: false);
            session.setActiveDocument('pdf-${file.name}', SourceType.pdf);
          }

          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text('Loaded: ${file.name} (${mockPages.length} pages)')),
          );
        }
      } catch (e) {
        if (mounted) {
          setState(() => _isLoading = false);
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text('Error loading PDF: $e')),
          );
        }
      }
    }
  }

  void _nextPage() {
    if (_currentPage < _pageTexts.length) {
      setState(() => _currentPage++);
    }
  }

  void _previousPage() {
    if (_currentPage > 1) {
      setState(() => _currentPage--);
    }
  }

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.all(16.0),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    ElevatedButton.icon(
                      onPressed: _isLoading ? null : _pickAndLoadPDF,
                      icon: const Icon(Icons.upload_file),
                      label: const Text('Upload PDF'),
                    ),
                    const SizedBox(width: 16),
                    if (_selectedFileName != null) ...[
                      Expanded(
                        child: Text(
                          'Loaded: $_selectedFileName',
                          style: const TextStyle(fontWeight: FontWeight.w500),
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                    ],
                  ],
                ),
                if (_isLoading)
                  Padding(
                    padding: const EdgeInsets.only(top: 16.0),
                    child: Column(
                      children: const [
                        LinearProgressIndicator(),
                        SizedBox(height: 8),
                        Text('Processing PDF...'),
                      ],
                    ),
                  ),
              ],
            ),
          ),
          if (_pageTexts.isNotEmpty) ...[
            const Divider(),
            Padding(
              padding: const EdgeInsets.all(16.0),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Page $_currentPage of ${_pageTexts.length}',
                    style: const TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 16),
                  Container(
                    decoration: BoxDecoration(
                      border: Border.all(color: Colors.grey),
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: SingleChildScrollView(
                      child: Padding(
                        padding: const EdgeInsets.all(16.0),
                        child: Text(
                          _pageTexts[_currentPage - 1],
                          style: const TextStyle(fontSize: 14, height: 1.6),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      ElevatedButton.icon(
                        onPressed: _currentPage > 1 ? _previousPage : null,
                        icon: const Icon(Icons.arrow_left),
                        label: const Text('Previous'),
                      ),
                      const SizedBox(width: 16),
                      ElevatedButton.icon(
                        onPressed: _currentPage < _pageTexts.length ? _nextPage : null,
                        icon: const Icon(Icons.arrow_right),
                        label: const Text('Next'),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ] else if (!_isLoading)
            Padding(
              padding: const EdgeInsets.all(32.0),
              child: Center(
                child: Column(
                  children: const [
                    Icon(Icons.picture_as_pdf, size: 64, color: Colors.grey),
                    SizedBox(height: 16),
                    Text(
                      'Upload a PDF to get started',
                      style: TextStyle(fontSize: 18, color: Colors.grey),
                    ),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }
}
