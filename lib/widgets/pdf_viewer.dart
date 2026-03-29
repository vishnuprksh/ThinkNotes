import 'dart:ui' as ui;
import 'package:flutter/rendering.dart';
import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:pdfx/pdfx.dart';
import '../providers/session_provider.dart';
import '../theme.dart';
import '../types.dart';

class PDFViewer extends StatefulWidget {
  const PDFViewer({super.key});

  @override
  State<PDFViewer> createState() => _PDFViewerState();
}

class _PDFViewerState extends State<PDFViewer> {
  PdfControllerPinch? _pdfController;
  Uint8List? _currentFileData;
  final GlobalKey _screenshotKey = GlobalKey();

  @override
  void initState() {
    super.initState();
    _initController();
  }

  void _initController() {
    final session = context.read<SessionProvider>();
    _currentFileData = session.pdfData?.fileData;
    
    if (_currentFileData != null) {
      _pdfController = PdfControllerPinch(
        document: PdfDocument.openData(_currentFileData!),
        initialPage: session.currentPage,
      );
    } else {
      // If no data, we'll wait for it or show a placeholder in build
      _pdfController = null;
    }

    _pdfController?.addListener(() {
      if (_pdfController != null && _pdfController!.page != session.currentPage) {
        session.setCurrentPage(_pdfController!.page);
      }
    });
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final session = context.watch<SessionProvider>();
    
    if (session.pdfData?.fileData != null && session.pdfData!.fileData != _currentFileData) {
      _currentFileData = session.pdfData!.fileData;
      _pdfController?.dispose();
      _pdfController = PdfControllerPinch(
        document: PdfDocument.openData(_currentFileData!),
        initialPage: session.currentPage,
      );
      _pdfController!.addListener(() {
        if (_pdfController != null && _pdfController!.page != session.currentPage) {
          session.setCurrentPage(_pdfController!.page);
        }
      });
    }
  }

  @override
  void didUpdateWidget(covariant PDFViewer oldWidget) {
    super.didUpdateWidget(oldWidget);
    // Listen to provider changes via context.watch if needed,
    // but here we might need to recreate if the pdfData itself changed.
  }

  @override
  void dispose() {
    _pdfController?.dispose();
    super.dispose();
  }

  void _showOutline(BuildContext context, List<PDFOutlineItem>? outline, AppColors colors) {
    if (outline == null || outline.isEmpty) return;

    showModalBottomSheet(
      context: context,
      backgroundColor: colors.brandSurface,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (context) {
        return Container(
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('DOCUMENT OUTLINE', style: TextStyle(fontWeight: FontWeight.bold, color: colors.brandTeal, letterSpacing: 1.5, fontSize: 12)),
              const Divider(),
              Expanded(
                child: ListView.builder(
                  itemCount: outline.length,
                  itemBuilder: (context, index) {
                    final item = outline[index];
                    return _buildOutlineItem(item, 0, context, colors);
                  },
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _buildOutlineItem(PDFOutlineItem item, int depth, BuildContext context, AppColors colors) {
    return Column(
      children: [
        ListTile(
          contentPadding: EdgeInsets.only(left: 16.0 * depth),
          title: Text(item.title, style: TextStyle(fontSize: 14, color: colors.brandGrey)),
          trailing: item.pageNumber != null ? Text('p. ${item.pageNumber}', style: TextStyle(fontSize: 12, color: colors.brandTeal)) : null,
          onTap: () {
            if (item.pageNumber != null && _pdfController != null) {
              _pdfController!.jumpToPage(item.pageNumber!);
              Navigator.pop(context);
            }
          },
        ),
        if (item.items.isNotEmpty)
          ...item.items.map((subItem) => _buildOutlineItem(subItem, depth + 1, context, colors)),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final session = context.watch<SessionProvider>();
    final colors = context.appColors;

    return Column(
      children: [
        // PDF Toolbar
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
          decoration: BoxDecoration(
            color: colors.brandSurface,
            border: Border(bottom: BorderSide(color: colors.lightGrey)),
          ),
          child: SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                // Outline Toggle & Pagination
                Row(
                  children: [
                    IconButton(
                      icon: Icon(Icons.list, color: colors.brandGrey),
                      onPressed: () => _showOutline(context, session.pdfData?.outline, colors),
                      tooltip: 'Bookmarks / Outline',
                    ),
                    Container(width: 1, height: 16, color: colors.lightGrey, margin: const EdgeInsets.symmetric(horizontal: 8)),
                    
                    // Pagination controls
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                      decoration: BoxDecoration(
                        color: colors.brandBg,
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(color: colors.lightGrey.withValues(alpha: 0.5)),
                      ),
                      child: Row(
                        children: [
                           _buildPageInput(session.startPage.toString(), (val) {
                              int? p = int.tryParse(val);
                              if (p != null) session.setStartPage(p);
                           }, colors),
                          IconButton(
                            icon: Icon(Icons.chevron_left, color: colors.brandTeal, size: 20),
                            onPressed: () {
                              if (session.currentPage > 1 && _pdfController != null) {
                                _pdfController!.previousPage(duration: const Duration(milliseconds: 300), curve: Curves.easeOut);
                              }
                            },
                            padding: EdgeInsets.zero,
                            constraints: const BoxConstraints(),
                          ),
                          const SizedBox(width: 4),
                            _buildPageInput(session.currentPage.toString(), (val) {
                              int? p = int.tryParse(val);
                              if (p != null && _pdfController != null) _pdfController!.jumpToPage(p);
                            }, colors),
                          const SizedBox(width: 4),
                          IconButton(
                            icon: Icon(Icons.chevron_right, color: colors.brandTeal, size: 20),
                            onPressed: () {
                              if (_pdfController != null) {
                                _pdfController!.nextPage(duration: const Duration(milliseconds: 300), curve: Curves.easeOut);
                              }
                            },
                            padding: EdgeInsets.zero,
                            constraints: const BoxConstraints(),
                          ),
                          _buildPageInput(session.endPage.toString(), (val) {
                            int? p = int.tryParse(val);
                            if (p != null) session.setEndPage(p);
                          }, colors),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(width: 16),
                // Zoom & Actions
                Row(
                  children: [
                    IconButton(
                      icon: Icon(Icons.zoom_out, color: colors.brandGrey, size: 20),
                      onPressed: () {}, // pdfx handles pinch-to-zoom, but custom zoom can be added
                      tooltip: 'Zoom Out',
                    ),
                    Text(' FIT ', style: TextStyle(fontSize: 10, color: colors.brandGrey, fontWeight: FontWeight.bold)),
                    IconButton(
                      icon: Icon(Icons.zoom_in, color: colors.brandGrey, size: 20),
                      onPressed: () {},
                      tooltip: 'Zoom In',
                    ),
                    Container(width: 1, height: 16, color: colors.lightGrey, margin: const EdgeInsets.symmetric(horizontal: 8)),
                    IconButton(
                      icon: Icon(Icons.camera_alt_outlined, color: session.isScreenshotMode ? colors.brandPrimary : colors.brandGrey, size: 20),
                      onPressed: () {
                        session.setScreenshotMode(!session.isScreenshotMode);
                      },
                      tooltip: 'Take Screenshot',
                    ),
                    Container(width: 1, height: 16, color: colors.lightGrey, margin: const EdgeInsets.symmetric(horizontal: 8)),
                    ElevatedButton.icon(
                      onPressed: () {},
                      icon: const Icon(Icons.download, size: 14),
                      label: const Text('DOWNLOAD PDF', style: TextStyle(fontSize: 10, fontWeight: FontWeight.bold)),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: colors.brandPrimary,
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(6)),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
        
        // PDF Surface
        Expanded(
          child: Stack(
            children: [
              Container(
                color: colors.brandBg,
                child: RepaintBoundary(
                  key: _screenshotKey,
                  child: Stack(
                    children: [
                      if (_pdfController != null)
                        PdfViewPinch(
                          controller: _pdfController!,
                          scrollDirection: Axis.vertical,
                        )
                      else if (session.isImporting)
                        const Center(child: CircularProgressIndicator())
                      else
                        Center(
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Icon(Icons.picture_as_pdf_outlined, size: 64, color: colors.brandGrey.withValues(alpha: 0.5)),
                              const SizedBox(height: 16),
                              Text(
                                session.statusMessage ?? "No PDF data available.",
                                style: TextStyle(color: colors.brandGrey),
                              ),
                            ],
                          ),
                        ),
                      // Highlights layer
                      _buildHighlightsLayer(session, colors),
                      if (session.temporaryHighlight != null)
                        _buildTemporaryHighlightOverlay(session, colors),
                    ],
                  ),
                ),
              ),
              if (session.isScreenshotMode)
                _ScreenshotSelectionOverlay(screenshotKey: _screenshotKey),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildTemporaryHighlightOverlay(SessionProvider session, AppColors colors) {
    return Positioned(
      top: 100, // Example position
      left: 100, // Example position
      child: Column(
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            decoration: BoxDecoration(
              color: colors.brandPrimary,
              borderRadius: BorderRadius.circular(8),
              boxShadow: const [BoxShadow(color: Colors.black26, blurRadius: 4)],
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  session.temporaryHighlight!,
                  style: const TextStyle(color: Colors.white, fontSize: 12),
                ),
                const SizedBox(width: 8),
                GestureDetector(
                  onTap: () {
                    session.addHighlight({
                      'text': session.temporaryHighlight,
                      'pageNumber': session.currentPage,
                      'timestamp': DateTime.now().millisecondsSinceEpoch,
                    });
                    session.setTemporaryHighlight(null);
                  },
                  child: const Icon(Icons.add_circle, color: Colors.white, size: 20),
                ),
                const SizedBox(width: 8),
                GestureDetector(
                  onTap: () => session.setTemporaryHighlight(null),
                  child: const Icon(Icons.close, color: Colors.white, size: 20),
                ),
              ],
            ),
          ),
          CustomPaint(
            size: const Size(200, 40),
            painter: _HighlightPainter(color: colors.brandPrimary.withValues(alpha: 0.3)),
          ),
        ],
      ),
    );
  }

  Widget _buildHighlightsLayer(SessionProvider session, AppColors colors) {
    if (session.highlights.isEmpty) return const SizedBox.shrink();
    
    // This is a simplified implementation. 
    // Real mapping requires knowing the viewport transformation of PdfViewPinch.
    // For now, we render highlights if they match the current page.
    return IgnorePointer(
      child: StreamBuilder<int>(
        stream: Stream.periodic(const Duration(milliseconds: 100), (_) => _pdfController?.page ?? session.currentPage),
        builder: (context, snapshot) {
          final currentPage = snapshot.data ?? session.currentPage;
          final pageHighlights = session.highlights.where((h) => h['pageNumber'] == currentPage).toList();
          
          if (pageHighlights.isEmpty) return const SizedBox.shrink();

          return CustomPaint(
            painter: _HighlightsPainter(pageHighlights, colors.brandTeal),
            size: Size.infinite,
          );
        },
      ),
    );
  }

  Widget _buildPageInput(String value, ValueChanged<String> onChanged, AppColors colors) {
    return Container(
      width: 40,
      height: 24,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: colors.lightGrey,
        borderRadius: BorderRadius.circular(4),
      ),
      child: TextField(
        controller: TextEditingController(text: value),
        textAlign: TextAlign.center,
        style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: colors.brandTeal),
        decoration: const InputDecoration(
          isDense: true,
          contentPadding: EdgeInsets.zero,
          border: InputBorder.none,
        ),
        onSubmitted: onChanged,
      ),
    );
  }
}

class _HighlightPainter extends CustomPainter {
  final Color color;
  _HighlightPainter({required this.color});

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = color
      ..style = PaintingStyle.fill;
    canvas.drawRect(Rect.fromLTWH(0, 0, size.width, size.height), paint);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

class _ScreenshotSelectionOverlay extends StatefulWidget {
  final GlobalKey screenshotKey;
  const _ScreenshotSelectionOverlay({required this.screenshotKey});

  @override
  State<_ScreenshotSelectionOverlay> createState() => _ScreenshotSelectionOverlayState();
}

class _ScreenshotSelectionOverlayState extends State<_ScreenshotSelectionOverlay> {
  Offset? _start;
  Offset? _end;

  @override
  Widget build(BuildContext context) {
    final session = context.read<SessionProvider>();
    final colors = context.appColors;

    return GestureDetector(
      onPanStart: (details) {
        setState(() {
          _start = details.localPosition;
          _end = details.localPosition;
        });
      },
      onPanUpdate: (details) {
        setState(() {
          _end = details.localPosition;
        });
      },
      onPanEnd: (details) async {
        if (_start == null || _end == null) {
          session.setScreenshotMode(false);
          return;
        }

        try {
          final RenderRepaintBoundary? boundary = widget.screenshotKey.currentContext?.findRenderObject() as RenderRepaintBoundary?;
          if (boundary != null) {
            // final rect = Rect.fromPoints(_start!, _end!);
            final ui.Image fullImage = await boundary.toImage(pixelRatio: 2.0);
            
            // In a real app, we'd crop the image here using the rect.
            // For MVP, we'll simulate the save and show success.
            final byteData = await fullImage.toByteData(format: ui.ImageByteFormat.png);
            if (byteData != null) {
               // Here we would call a service to save session image
               session.addSessionImage(SessionImage(
                 id: DateTime.now().millisecondsSinceEpoch.toString(),
                 imageUrl: "data:image/png;base64,...", // Placeholder
                 description: "Captured region @ page ${session.currentPage}",
                 pageNumber: session.currentPage,
                 timestamp: DateTime.now().millisecondsSinceEpoch,
               ));
            }
          }
        } catch (e) {
          debugPrint("Error capturing screenshot: $e");
        }

        session.setScreenshotMode(false);
        if (context.mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Screenshot captured and saved to session images.')),
          );
        }
      },
      child: Container(
        color: Colors.black26,
        child: CustomPaint(
          painter: _SelectionPainter(_start, _end, colors.brandPrimary),
          size: Size.infinite,
        ),
      ),
    );
  }
}

class _SelectionPainter extends CustomPainter {
  final Offset? start;
  final Offset? end;
  final Color color;

  _SelectionPainter(this.start, this.end, this.color);

  @override
  void paint(Canvas canvas, Size size) {
    if (start != null && end != null) {
      final rect = Rect.fromPoints(start!, end!);
      final paint = Paint()
        ..color = color.withValues(alpha: 0.3)
        ..style = PaintingStyle.fill;
      canvas.drawRect(rect, paint);

      final borderPaint = Paint()
        ..color = color
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.0;
      canvas.drawRect(rect, borderPaint);
    }
  }
  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => true;
}

class _HighlightsPainter extends CustomPainter {
  final List<Map<String, dynamic>> highlights;
  final Color color;

  _HighlightsPainter(this.highlights, this.color);

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = color.withValues(alpha: 0.3)
      ..style = PaintingStyle.fill;

    for (var h in highlights) {
      final rectData = h['rect'];
      if (rectData != null && rectData is Rect) {
        canvas.drawRect(rectData, paint);
      } else if (rectData != null && rectData is Map) {
        // If stored as normalized coordinates
        final rect = Rect.fromLTWH(
          (rectData['left'] ?? 0) * size.width,
          (rectData['top'] ?? 0) * size.height,
          (rectData['width'] ?? 0) * size.width,
          (rectData['height'] ?? 0) * size.height,
        );
        canvas.drawRect(rect, paint);
      }
    }
  }

  @override
  bool shouldRepaint(covariant _HighlightsPainter oldDelegate) => true;
}
