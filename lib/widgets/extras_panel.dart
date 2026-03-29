import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/session_provider.dart';
import '../theme.dart';

class ExtrasPanel extends StatefulWidget {
  final Function(int, String?)? onReferenceClick;

  const ExtrasPanel({super.key, this.onReferenceClick});

  @override
  State<ExtrasPanel> createState() => _ExtrasPanelState();
}

class _ExtrasPanelState extends State<ExtrasPanel> {
  String _activeTab = 'plan';
  final TextEditingController _noteController = TextEditingController();

  final List<String> _tabs = ['plan', 'highlights', 'notes', 'images', 'summary'];

  @override
  void dispose() {
    _noteController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final session = context.watch<SessionProvider>();
    final theme = Theme.of(context);
    
    List<String> visibleTabs = _tabs.where((tab) {
      if (session.viewMode == 'brainstorm' && tab == 'plan') return false;
      return true;
    }).toList();

    if (!visibleTabs.contains(_activeTab)) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) setState(() => _activeTab = 'summary');
      });
    }

    return Container(
      color: Colors.transparent,
      child: Column(
        children: [
          _buildTabBar(visibleTabs, session, theme),
          Expanded(
            child: _buildTabContent(session, theme),
          ),
          if (_activeTab == 'plan' && session.mindMap.isNotEmpty)
            _buildPlanActions(session, theme),
        ],
      ),
    );
  }

  Widget _buildTabBar(List<String> tabs, SessionProvider session, ThemeData theme) {
    return Container(
      padding: const EdgeInsets.only(left: 16, right: 16, top: 12),
      decoration: BoxDecoration(
        color: context.appColors.zinc900,
        borderRadius: const BorderRadius.only(topRight: Radius.circular(12)),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Expanded(
            child: SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: tabs.map((tab) => _buildTabButton(tab, session, theme)).toList(),
              ),
            ),
          ),
          if (_activeTab == 'plan' && session.mindMap.isNotEmpty)
            IconButton(
              icon: session.isMindMapLoading
                  ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2))
                  : const Icon(Icons.refresh, size: 16),
              onPressed: session.isMindMapLoading ? null : () {
                session.createLearningPlan();
              },
              tooltip: 'Regenerate Plan',
              color: theme.disabledColor,
            ),
        ],
      ),
    );
  }

  Widget _buildTabButton(String tab, SessionProvider session, ThemeData theme) {
    final isActive = _activeTab == tab;
    final primaryColor = theme.colorScheme.primary;
    final unselectedColor = theme.disabledColor;

    int badgeCount = 0;
    if (tab == 'highlights') badgeCount = session.highlights.length;
    if (tab == 'notes') badgeCount = session.notes.length;
    if (tab == 'images') badgeCount = session.sessionImages.length;

    return GestureDetector(
      onTap: () => setState(() => _activeTab = tab),
      child: Container(
        margin: const EdgeInsets.only(right: 16),
        padding: const EdgeInsets.only(bottom: 12),
        decoration: BoxDecoration(
          border: Border(
            bottom: BorderSide(
              color: isActive ? primaryColor : Colors.transparent,
              width: 2,
            ),
          ),
        ),
        child: Row(
          children: [
            Text(
              tab.toUpperCase(),
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w600,
                color: isActive ? primaryColor : unselectedColor,
              ),
            ),
            if (tab == 'plan' && session.mindMap.isNotEmpty) ...[
              const SizedBox(width: 8),
              Container(width: 6, height: 6, decoration: BoxDecoration(color: primaryColor, shape: BoxShape.circle)),
            ],
            if (badgeCount > 0) ...[
              const SizedBox(width: 6),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                decoration: BoxDecoration(
                  color: theme.dividerColor.withValues(alpha: 0.1),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Text(
                  badgeCount.toString(),
                  style: TextStyle(fontSize: 10, color: theme.textTheme.bodyMedium?.color, fontWeight: FontWeight.bold),
                ),
              ),
            ]
          ],
        ),
      ),
    );
  }

  Widget _buildTabContent(SessionProvider session, ThemeData theme) {
    switch (_activeTab) {
      case 'plan': return _buildPlanTab(session, theme);
      case 'highlights': return _buildHighlightsTab(session, theme);
      case 'notes': return _buildNotesTab(session, theme);
      case 'images': return _buildImagesTab(session, theme);
      case 'summary': return _buildSummaryTab(session, theme);
      default: return const SizedBox.shrink();
    }
  }

  Widget _buildPlanTab(SessionProvider session, ThemeData theme) {
    if (session.pdfData != null && session.mindMap.isEmpty && !session.isMindMapLoading) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24.0),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(Icons.auto_awesome, size: 48, color: theme.colorScheme.primary),
              const SizedBox(height: 16),
              const Text('Create a Learning Plan', style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold)),
              const SizedBox(height: 8),
              Text('Click below to automatically build a structured plan from your document.', 
                textAlign: TextAlign.center,
                style: TextStyle(color: theme.disabledColor, fontSize: 14),
              ),
              const SizedBox(height: 32),
              ElevatedButton(
                onPressed: () => session.createLearningPlan(),
                style: ElevatedButton.styleFrom(
                  backgroundColor: theme.colorScheme.primary,
                  foregroundColor: Colors.white,
                  minimumSize: const Size(double.infinity, 50),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(25)),
                  elevation: 2,
                ),
                child: const Text('Generate Plan', style: TextStyle(fontWeight: FontWeight.bold, letterSpacing: 1)),
              ),
            ],
          ),
        ),
      );
    }
    
    if (session.isMindMapLoading) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(32.0),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              CircularProgressIndicator(
                value: session.mindMapProgress > 0 ? session.mindMapProgress : null,
                strokeWidth: 3,
                backgroundColor: theme.colorScheme.primary.withOpacity(0.1),
              ),
              const SizedBox(height: 24),
              Text(
                session.mindMapLoadingStatus,
                style: const TextStyle(fontWeight: FontWeight.w600),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 12),
              LinearProgressIndicator(
                value: session.mindMapProgress > 0 ? session.mindMapProgress : null,
                borderRadius: BorderRadius.circular(4),
                minHeight: 4,
              ),
            ],
          ),
        ),
      );
    }

    return ListView.builder(
      padding: const EdgeInsets.all(16),
      itemCount: session.mindMap.length,
      itemBuilder: (context, index) {
        final node = session.mindMap[index];
        final isActive = node.isInProgress;
        
        return GestureDetector(
          onTap: () {
            session.sendMessage("Explain the section: ${node.title} from the document");
          },
          child: Container(
            margin: const EdgeInsets.only(bottom: 16),
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: isActive 
                  ? theme.colorScheme.primary.withValues(alpha: 0.1) 
                  : context.appColors.zinc800,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(
                color: isActive 
                    ? theme.colorScheme.primary 
                    : theme.dividerColor.withValues(alpha: 0.1),
                width: isActive ? 2 : 1,
              ),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withValues(alpha: 0.02),
                  blurRadius: 10,
                  offset: const Offset(0, 4),
                )
              ]
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(
                      width: 32,
                      height: 32,
                      decoration: BoxDecoration(
                        color: isActive 
                            ? theme.colorScheme.primary 
                            : theme.dividerColor.withValues(alpha: 0.1),
                        shape: BoxShape.circle,
                      ),
                      child: Center(
                        child: Text(
                          node.numberLabel ?? '${index + 1}',
                          style: TextStyle(
                            color: isActive ? Colors.white : theme.disabledColor,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            node.title,
                            style: const TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            node.description,
                            style: TextStyle(
                              fontSize: 14,
                              color: theme.textTheme.bodyMedium?.color?.withValues(alpha: 0.8) ?? theme.disabledColor,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Row(
                  mainAxisAlignment: MainAxisAlignment.end,
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                      decoration: BoxDecoration(
                        color: theme.dividerColor.withValues(alpha: 0.05),
                        borderRadius: BorderRadius.circular(6),
                      ),
                      child: Text(
                        'Pages ${node.pageNumber} - ${node.pageEnd ?? node.pageNumber}',
                        style: TextStyle(
                          fontSize: 12,
                          color: theme.disabledColor,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        );
      },
    );
  }
  Widget _buildHighlightsTab(SessionProvider session, ThemeData theme) {
    if (session.highlights.isEmpty) {
      return Center(child: Text('No highlights yet.', style: TextStyle(color: theme.disabledColor, fontSize: 14)));
    }
    return ListView.builder(
      padding: const EdgeInsets.all(16),
      itemCount: session.highlights.length,
      itemBuilder: (context, index) {
        final highlight = session.highlights[index];
        return Container(
          margin: const EdgeInsets.only(bottom: 16),
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: context.appColors.zinc800.withValues(alpha: 0.8),
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: theme.dividerColor.withValues(alpha: 0.1)),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.02),
                blurRadius: 10,
                offset: const Offset(0, 4),
              )
            ]
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Container(
                  padding: const EdgeInsets.only(left: 12),
                  decoration: BoxDecoration(
                    border: Border(left: BorderSide(color: theme.colorScheme.secondary, width: 3)),
                  ),
                  child: Text('"${highlight['text']}"', style: const TextStyle(fontSize: 14, height: 1.5)),
                ),
              ),
              if (highlight['page'] != null) ...[
                const SizedBox(width: 12),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  decoration: BoxDecoration(
                    color: theme.dividerColor.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: Text('P.${highlight['page']}', style: TextStyle(fontSize: 11, fontFamily: 'monospace', color: theme.disabledColor, fontWeight: FontWeight.bold)),
                ),
              ]
            ],
          ),
        );
      },
    );
  }

  Widget _buildNotesTab(SessionProvider session, ThemeData theme) {
    return Column(
      children: [
        Expanded(
          child: session.notes.isEmpty 
            ? Center(child: Text('No notes yet.', style: TextStyle(color: theme.disabledColor, fontSize: 14)))
            : ListView.builder(
            padding: const EdgeInsets.all(16),
            itemCount: session.notes.length,
            itemBuilder: (context, index) {
              final note = session.notes[index];
              return Container(
                margin: const EdgeInsets.only(bottom: 16),
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: context.appColors.zinc800.withValues(alpha: 0.8),
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: theme.dividerColor.withValues(alpha: 0.1)),
                  boxShadow: [
                    BoxShadow(
                      color: Colors.black.withValues(alpha: 0.02),
                      blurRadius: 10,
                      offset: const Offset(0, 4),
                    )
                  ]
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(child: Text(note.text, style: const TextStyle(fontSize: 14, height: 1.5))),
                    IconButton(
                      icon: Icon(Icons.close, size: 18, color: theme.disabledColor),
                      padding: EdgeInsets.zero,
                      constraints: const BoxConstraints(),
                      onPressed: () {
                        session.deleteNote(note.id);
                      },
                    ),
                  ],
                ),
              );
            },
          ),
        ),
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            border: Border(top: BorderSide(color: theme.dividerColor.withValues(alpha: 0.1))),
            color: context.appColors.zinc900.withValues(alpha: 0.9),
          ),
          child: Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _noteController,
                  decoration: InputDecoration(
                    hintText: 'Add a note...',
                    hintStyle: TextStyle(color: theme.disabledColor),
                    filled: true,
                    fillColor: context.appColors.zinc800,
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(16),
                      borderSide: BorderSide(color: theme.dividerColor.withValues(alpha: 0.1)),
                    ),
                    enabledBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(16),
                      borderSide: BorderSide(color: theme.dividerColor.withValues(alpha: 0.1)),
                    ),
                    focusedBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(16),
                      borderSide: BorderSide(color: theme.colorScheme.primary),
                    ),
                    contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                  ),
                  maxLines: 2,
                  minLines: 1,
                  style: const TextStyle(fontSize: 14),
                ),
              ),
              const SizedBox(width: 8),
              ElevatedButton(
                onPressed: () {
                  if (_noteController.text.trim().isNotEmpty) {
                    session.addNote(_noteController.text.trim());
                    _noteController.clear();
                  }
                },
                style: ElevatedButton.styleFrom(
                  backgroundColor: theme.colorScheme.primary,
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                  padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 14),
                  elevation: 2,
                ),
                child: const Text('ADD', style: TextStyle(fontWeight: FontWeight.bold, letterSpacing: 1, fontSize: 12)),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildImagesTab(SessionProvider session, ThemeData theme) {
    if (session.sessionImages.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(32.0),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: theme.dividerColor.withValues(alpha: 0.05),
                  shape: BoxShape.circle,
                  border: Border.all(color: theme.dividerColor.withValues(alpha: 0.1)),
                ),
                child: Icon(Icons.image_outlined, size: 32, color: theme.disabledColor),
              ),
              const SizedBox(height: 16),
              const Text('No captured images', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
              const SizedBox(height: 8),
              Text('Use the camera tool in the viewer to save diagrams and screenshots.',
                textAlign: TextAlign.center,
                style: TextStyle(color: theme.disabledColor, fontSize: 13, height: 1.5),
              ),
            ],
          ),
        ),
      );
    }
    return ListView.builder(
      padding: const EdgeInsets.all(16),
      itemCount: session.sessionImages.length,
      itemBuilder: (context, index) {
        final image = session.sessionImages[index];
        return Container(
          margin: const EdgeInsets.only(bottom: 24),
          decoration: BoxDecoration(
            color: context.appColors.zinc800.withValues(alpha: 0.8),
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: theme.dividerColor.withValues(alpha: 0.1)),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.03),
                blurRadius: 12,
                offset: const Offset(0, 4),
              )
            ]
          ),
          clipBehavior: Clip.antiAlias,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                height: 200,
                width: double.infinity,
                decoration: BoxDecoration(
                  color: context.appColors.zinc800,
                ),
                child: Center(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(Icons.image, color: theme.disabledColor.withValues(alpha: 0.5), size: 48),
                      const SizedBox(height: 8),
                      Text('Image ${image.id}', style: TextStyle(color: theme.disabledColor, fontSize: 12)),
                    ],
                  ),
                ), // TODO: Replace with Image.network/file
              ),
              Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(image.description,
                      style: TextStyle(
                        fontSize: 14, 
                        fontWeight: FontWeight.w500,
                        fontStyle: FontStyle.normal,
                        color: theme.textTheme.bodyLarge?.color,
                      ),
                    ),
                    const SizedBox(height: 12),
                    Divider(color: theme.dividerColor.withValues(alpha: 0.1)),
                    const SizedBox(height: 4),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text('TIME', style: TextStyle(fontSize: 10, color: theme.disabledColor, letterSpacing: 1, fontWeight: FontWeight.bold)),
                        if (image.pageNumber != null)
                          GestureDetector(
                            onTap: () => widget.onReferenceClick?.call(image.pageNumber!, null),
                            child: Row(
                              children: [
                                Text('GO TO SOURCE', style: TextStyle(fontSize: 10, color: theme.colorScheme.primary, letterSpacing: 1, fontWeight: FontWeight.bold)),
                                const SizedBox(width: 4),
                                Icon(Icons.arrow_forward_ios, size: 10, color: theme.colorScheme.primary),
                              ],
                            ),
                          ),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _buildSummaryTab(SessionProvider session, ThemeData theme) {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Container(
        padding: const EdgeInsets.all(24),
        decoration: BoxDecoration(
          color: context.appColors.zinc800,
          borderRadius: BorderRadius.circular(24),
          border: Border.all(color: theme.dividerColor.withValues(alpha: 0.1)),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.02),
              blurRadius: 10,
              offset: const Offset(0, 4),
            )
          ]
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Row(
                  children: [
                    Text('SUMMARY', style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold, letterSpacing: 1.5, color: theme.colorScheme.primary)),
                    if (session.isSummaryLoading) ...[
                      const SizedBox(width: 12),
                      const SizedBox(
                        width: 12, height: 12, 
                        child: CircularProgressIndicator(strokeWidth: 2)
                      ),
                      const SizedBox(width: 6),
                      Text('Updating...', style: TextStyle(fontSize: 11, color: theme.colorScheme.primary)),
                    ],
                  ],
                ),
                Row(
                  children: [
                    _buildIconBtn(Icons.download, 'Export to Word', () {}, theme),
                    _buildIconBtn(Icons.print, 'Export to PDF', () {}, theme),
                    _buildIconBtn(Icons.refresh, 'Recreate Summary', session.isSummaryLoading ? null : () => session.recreateSummary(), theme),
                  ],
                )
              ],
            ),
            const SizedBox(height: 16),
            Divider(color: theme.dividerColor.withValues(alpha: 0.1)),
            const SizedBox(height: 24),
            Text(session.summary, style: const TextStyle(fontSize: 14, height: 1.6)),
          ],
        ),
      ),
    );
  }

  Widget _buildIconBtn(IconData icon, String tooltip, VoidCallback? onPressed, ThemeData theme) {
    return Container(
      margin: const EdgeInsets.only(left: 8),
      decoration: BoxDecoration(
        color: theme.dividerColor.withValues(alpha: 0.05),
        borderRadius: BorderRadius.circular(8),
      ),
      child: IconButton(
        icon: Icon(icon, size: 16, color: onPressed == null ? theme.disabledColor : theme.iconTheme.color),
        onPressed: onPressed,
        tooltip: tooltip,
        constraints: const BoxConstraints(minWidth: 32, minHeight: 32),
        padding: EdgeInsets.zero,
      ),
    );
  }

  Widget _buildPlanActions(SessionProvider session, ThemeData theme) {
    if (session.activeNodeId == null) return const SizedBox.shrink();
    
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: context.appColors.zinc900,
        border: Border(top: BorderSide(color: theme.dividerColor.withOpacity(0.1))),
      ),
      child: Row(
        children: [
          Expanded(
            child: ElevatedButton.icon(
              icon: session.isTeacherThinking 
                  ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                  : Icon(session.teacherStage == 'check' ? Icons.fact_check : Icons.psychology, size: 18),
              onPressed: session.isTeacherThinking ? null : () {
                session.setNextTeacherStage();
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: theme.colorScheme.primary,
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
                padding: const EdgeInsets.symmetric(vertical: 16),
                elevation: 2,
              ),
              label: Text(
                session.isTeacherThinking 
                    ? 'Thinking...' 
                    : (session.teacherStage == 'check' ? 'Verify Knowledge' : 'Next Step: \${session.teacherStage}'), 
                style: const TextStyle(fontWeight: FontWeight.bold, letterSpacing: 1)
              ),
            ),
          ),
        ],
      ),
    );
  }
}
