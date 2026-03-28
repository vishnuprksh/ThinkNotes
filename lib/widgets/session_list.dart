import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/session_provider.dart';
import '../types.dart';

class SessionList extends StatefulWidget {
  final String userId;
  final bool isOpen;
  final VoidCallback onClose;
  final Function(Session) onSelectSession;

  const SessionList({
    super.key,
    required this.userId,
    required this.isOpen,
    required this.onClose,
    required this.onSelectSession,
  });

  @override
  State<SessionList> createState() => _SessionListState();
}

class _SessionListState extends State<SessionList> with SingleTickerProviderStateMixin {
  late AnimationController _animationController;
  late Animation<Offset> _slideAnimation;

  bool creatingGroup = false;
  String newGroupName = '';
  bool isPrivate = false;
  Map<String, bool> collapsedGroups = {};

  @override
  void initState() {
    super.initState();
    _animationController = AnimationController(
        vsync: this, duration: const Duration(milliseconds: 300));
    _slideAnimation = Tween<Offset>(begin: const Offset(1, 0), end: Offset.zero)
        .animate(CurvedAnimation(parent: _animationController, curve: Curves.easeOut));

    if (widget.isOpen) {
      _animationController.forward();
    }
  }

  @override
  void didUpdateWidget(SessionList oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.isOpen && !oldWidget.isOpen) {
      _animationController.forward();
    } else if (!widget.isOpen && oldWidget.isOpen) {
      _animationController.reverse();
    }
  }

  @override
  void dispose() {
    _animationController.dispose();
    super.dispose();
  }

  void toggleGroupCollapse(String groupId) {
    setState(() {
      collapsedGroups[groupId] = !(collapsedGroups[groupId] ?? false);
    });
  }

  void _showMoveDialog(Session session) {
    final provider = context.read<SessionProvider>();
    showDialog(
      context: context,
      builder: (ctx) {
        return AlertDialog(
          title: const Text("Move to Group", style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold)),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              ListTile(
                title: const Text("General", style: TextStyle(fontSize: 14)),
                onTap: () {
                  provider.moveSessionToGroup(session.id, 'general');
                  Navigator.pop(ctx);
                },
              ),
              ...provider.sessionGroups.map((g) => ListTile(
                    title: Text(g.name, style: const TextStyle(fontSize: 14)),
                    onTap: () {
                      provider.moveSessionToGroup(session.id, g.id);
                      Navigator.pop(ctx);
                    },
                  )),
            ],
          ),
        );
      },
    );
  }

  void _deleteSession(Session session) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Delete Session'),
        content: Text('Delete "${session.title.isEmpty ? 'Untitled' : session.title}"? This cannot be undone.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          TextButton(
            onPressed: () {
              context.read<SessionProvider>().deleteSession(session.id);
              Navigator.pop(ctx);
            },
            child: const Text('Delete', style: TextStyle(color: Colors.red)),
          ),
        ],
      ),
    );
  }

  void _deleteGroup(String groupId) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Delete Group'),
        content: const Text('Delete this group? Sessions inside will be moved to General.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          TextButton(
            onPressed: () {
              context.read<SessionProvider>().deleteGroup(groupId);
              Navigator.pop(ctx);
            },
            child: const Text('Delete', style: TextStyle(color: Colors.red)),
          ),
        ],
      ),
    );
  }

  Widget _buildGroupSection(
      String id, String name, bool isPriv, List<Session> sessions, bool isGeneral) {
    final isCollapsed = collapsedGroups[id] ?? false;
    final theme = Theme.of(context);
    final iconColor = isPriv ? Colors.orange : Colors.green;

    return Column(
      children: [
        InkWell(
          onTap: () => toggleGroupCollapse(id),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 8),
            child: Row(
              children: [
                Icon(
                  isCollapsed ? Icons.arrow_right : Icons.arrow_drop_down,
                  size: 16,
                  color: theme.colorScheme.onSurfaceVariant,
                ),
                const SizedBox(width: 4),
                Text(
                  name.toUpperCase(),
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.bold,
                    color: theme.colorScheme.onSurfaceVariant,
                    letterSpacing: 1.0,
                  ),
                ),
                const SizedBox(width: 4),
                Text(
                  "(\${sessions.length})",
                  style: TextStyle(
                    fontSize: 10,
                    color: theme.colorScheme.onSurfaceVariant.withValues(alpha: 0.5),
                  ),
                ),
                const Spacer(),
                if (!isGeneral) ...[
                  IconButton(
                    icon: Icon(isPriv ? Icons.visibility_off : Icons.visibility,
                        size: 14, color: iconColor),
                    onPressed: () {},
                    visualDensity: VisualDensity.compact,
                    padding: EdgeInsets.zero,
                    constraints: const BoxConstraints(),
                  ),
                  const SizedBox(width: 8),
                  IconButton(
                    icon: Icon(Icons.delete, size: 14, color: theme.colorScheme.error),
                    onPressed: () => _deleteGroup(id),
                    visualDensity: VisualDensity.compact,
                    padding: EdgeInsets.zero,
                    constraints: const BoxConstraints(),
                  ),
                ],
              ],
            ),
          ),
        ),
        if (!isCollapsed)
          Padding(
            padding: const EdgeInsets.only(left: 12),
            child: Container(
              decoration: BoxDecoration(
                border: Border(left: BorderSide(color: theme.dividerColor, width: 2)),
              ),
              padding: const EdgeInsets.only(left: 6),
              child: sessions.isEmpty
                  ? Padding(
                      padding: const EdgeInsets.symmetric(vertical: 4, horizontal: 8),
                      child: Text("Empty",
                          style: TextStyle(
                              fontSize: 12,
                              fontStyle: FontStyle.italic,
                              color: theme.colorScheme.onSurfaceVariant)),
                    )
                  : Column(
                      children: sessions.map((session) {
                        return Container(
                          margin: const EdgeInsets.only(bottom: 8),
                          decoration: BoxDecoration(
                            color: theme.colorScheme.surface,
                            borderRadius: BorderRadius.circular(8),
                            border: Border.all(color: theme.dividerColor),
                          ),
                          child: InkWell(
                            onTap: () => widget.onSelectSession(session),
                            onLongPress: () => _showMoveDialog(session),
                            borderRadius: BorderRadius.circular(8),
                            child: Padding(
                              padding: const EdgeInsets.all(12),
                              child: Row(
                                children: [
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          session.title.isEmpty ? 'Untitled' : session.title,
                                          style: TextStyle(
                                              fontSize: 14,
                                              fontWeight: FontWeight.w500,
                                              color: theme.colorScheme.onSurface),
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                        ),
                                        const SizedBox(height: 4),
                                        Text(
                                          DateTime.fromMillisecondsSinceEpoch(session.updatedAt)
                                              .toLocal()
                                              .toString()
                                              .split(' ')[0],
                                          style: TextStyle(
                                              fontSize: 10,
                                              color: theme.colorScheme.onSurfaceVariant),
                                        ),
                                      ],
                                    ),
                                  ),
                                  IconButton(
                                    icon: Icon(Icons.delete,
                                        size: 14, color: theme.colorScheme.onSurfaceVariant),
                                    onPressed: () => _deleteSession(session),
                                    visualDensity: VisualDensity.compact,
                                  ),
                                ],
                              ),
                            ),
                          ),
                        );
                      }).toList(),
                    ),
            ),
          ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    if (!widget.isOpen && _animationController.isDismissed) return const SizedBox.shrink();

    final sessionProvider = context.watch<SessionProvider>();
    final allSessions = sessionProvider.allSessions;
    final groups = sessionProvider.sessionGroups;

    final Map<String, List<Session>> groupedSessions = {'general': []};
    for (var g in groups) {
      groupedSessions[g.id] = [];
    }
    for (var s in allSessions) {
      final gid = s.groupId ?? 'general';
      if (groupedSessions.containsKey(gid)) {
        groupedSessions[gid]!.add(s);
      } else {
        groupedSessions['general']!.add(s);
      }
    }

    final theme = Theme.of(context);

    return Stack(
      children: [
        // Backdrop
        GestureDetector(
          onTap: widget.onClose,
          child: AnimatedBuilder(
            animation: _animationController,
            builder: (context, child) {
              return Container(
                color: Colors.black.withValues(alpha: 0.2 * _animationController.value),
              );
            },
          ),
        ),
        // Drawer
        Align(
          alignment: Alignment.centerRight,
          child: SlideTransition(
            position: _slideAnimation,
            child: Container(
              width: 320,
              decoration: BoxDecoration(
                color: theme.colorScheme.surface,
                border: Border(left: BorderSide(color: theme.dividerColor)),
                boxShadow: [
                  BoxShadow(color: Colors.black.withValues(alpha: 0.2), blurRadius: 24, offset: const Offset(-8, 0))
                ],
              ),
              child: Column(
                children: [
                  // Header
                  Container(
                    padding: const EdgeInsets.all(20),
                    color: theme.colorScheme.surface.withValues(alpha: 0.5),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text("Saved Sessions",
                            style: TextStyle(
                                fontSize: 18,
                                fontWeight: FontWeight.bold,
                                color: theme.colorScheme.onSurface)),
                        Row(
                          children: [
                            IconButton(
                              icon: const Icon(Icons.create_new_folder),
                              onPressed: () => setState(() => creatingGroup = true),
                              color: theme.colorScheme.onSurfaceVariant,
                            ),
                            IconButton(
                              icon: const Icon(Icons.close),
                              onPressed: widget.onClose,
                              color: theme.colorScheme.onSurfaceVariant,
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),

                  // Create group form
                  if (creatingGroup)
                    Container(
                      padding: const EdgeInsets.all(16),
                      color: theme.colorScheme.surface,
                      child: Column(
                        children: [
                          TextField(
                            autofocus: true,
                            decoration: InputDecoration(
                              hintText: "Group Name",
                              isDense: true,
                              contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                              border: OutlineInputBorder(borderRadius: BorderRadius.circular(4)),
                            ),
                            onChanged: (v) => newGroupName = v,
                          ),
                          const SizedBox(height: 12),
                          Row(
                            children: [
                              Checkbox(
                                value: isPrivate,
                                onChanged: (v) => setState(() => isPrivate = v ?? false),
                              ),
                              const Text("Keep Private", style: TextStyle(fontSize: 12)),
                            ],
                          ),
                          Row(
                            mainAxisAlignment: MainAxisAlignment.end,
                            children: [
                              TextButton(
                                onPressed: () => setState(() => creatingGroup = false),
                                child: const Text("Cancel"),
                              ),
                              ElevatedButton(
                                onPressed: () {
                                  if (newGroupName.trim().isNotEmpty) {
                                    sessionProvider.handleCreateGroup(
                                        newGroupName.trim(), isPrivate, null, null, null);
                                    setState(() {
                                      creatingGroup = false;
                                      newGroupName = '';
                                      isPrivate = false;
                                    });
                                  }
                                },
                                child: const Text("Create"),
                              ),
                            ],
                          )
                        ],
                      ),
                    ),

                  // List
                  Expanded(
                    child: ListView(
                      padding: const EdgeInsets.all(16),
                      children: [
                        _buildGroupSection('general', 'General', false, groupedSessions['general']!, true),
                        ...groups.map((g) =>
                            _buildGroupSection(g.id, g.name, g.isPrivate, groupedSessions[g.id]!, false))
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }
}
