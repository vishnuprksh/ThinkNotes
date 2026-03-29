import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:lucide_icons/lucide_icons.dart';
import '../providers/session_provider.dart';
import '../theme.dart';
import '../types.dart';

class VaultPage extends StatefulWidget {
  final Function(Session) onSelectSession;

  const VaultPage({super.key, required this.onSelectSession});

  @override
  State<VaultPage> createState() => _VaultPageState();
}

class _VaultPageState extends State<VaultPage> {
  final Map<String, bool> _collapsedGroups = {};

  void _toggleGroupCollapse(String groupId) {
    setState(() {
      _collapsedGroups[groupId] = !(_collapsedGroups[groupId] ?? false);
    });
  }

  @override
  Widget build(BuildContext context) {
    final sessionProvider = context.watch<SessionProvider>();
    final colors = context.appColors;
    final theme = Theme.of(context);

    // Grouping sessions
    final Map<String, List<Session>> groupedSessions = {'general': []};
    for (var g in sessionProvider.sessionGroups) {
      groupedSessions[g.id] = [];
    }

    final List<Session> allSessions = sessionProvider.allSessions;

    for (var s in allSessions) {
      final String gid = s.groupId ?? 'general';
      if (groupedSessions.containsKey(gid)) {
        groupedSessions[gid]!.add(s);
      } else {
        // Log mismatch for debugging
        print("[VaultPage] Session ${s.id} has unknown groupId: $gid. Fallback to general.");
        groupedSessions['general']!.add(s);
      }
    }

    if (allSessions.isEmpty) {
      return const EmptyVault();
    }

    return Container(
      color: colors.brandBg,
      child: LayoutBuilder(
        builder: (context, constraints) {
          double horizontalPadding = constraints.maxWidth > 1200 ? 64 : (constraints.maxWidth > 768 ? 48 : 24);
          
          final List<Widget> sections = [];
          
          // Only add general if it has sessions or there are no other groups
          if (groupedSessions['general']!.isNotEmpty || sessionProvider.sessionGroups.isEmpty) {
            sections.add(
              _buildGroupSection(
                'general',
                'General',
                false,
                null,
                groupedSessions['general']!,
                context,
              ),
            );
          }
          
          for (var g in sessionProvider.sessionGroups) {
            sections.add(
              _buildGroupSection(
                g.id,
                g.name,
                g.isPrivate,
                g,
                groupedSessions[g.id] ?? [],
                context,
              ),
            );
          }

          return ListView(
            padding: EdgeInsets.symmetric(horizontal: horizontalPadding, vertical: 64),
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    'Stored Knowledge',
                    style: theme.textTheme.headlineMedium?.copyWith(
                      fontWeight: FontWeight.w800,
                      color: theme.colorScheme.onSurface,
                      letterSpacing: -0.5,
                    ),
                  ),
                  ElevatedButton.icon(
                    onPressed: () => _showNewGroupDialog(context, sessionProvider),
                    icon: const Icon(LucideIcons.plus, size: 18),
                    label: const Text('New Group'),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: colors.brandSurface,
                      foregroundColor: colors.brandPrimary,
                      elevation: 0,
                      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
                      side: BorderSide(color: colors.border.withValues(alpha: 0.5)),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 48),
              ...sections,
            ],
          );
        },
      ),
    );
  }

  Widget _buildGroupSection(
    String id,
    String name,
    bool isPrivate,
    SessionGroup? group,
    List<Session> sessions,
    BuildContext context,
  ) {
    final bool isCollapsed = _collapsedGroups[id] ?? false;
    final colors = context.appColors;
    final theme = Theme.of(context);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        GestureDetector(
          onTap: () => _toggleGroupCollapse(id),
          child: Container(
            margin: const EdgeInsets.only(bottom: 24),
            padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
            decoration: BoxDecoration(
              color: colors.brandSurface,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: colors.border.withValues(alpha: 0.5)),
              image: group?.backgroundImage != null
                  ? DecorationImage(
                      image: NetworkImage(group!.backgroundImage!),
                      fit: BoxFit.cover,
                      colorFilter: ColorFilter.mode(
                        Colors.black.withValues(alpha: 0.4),
                        BlendMode.darken,
                      ),
                    )
                  : null,
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Expanded(
                  child: Row(
                    children: [
                      Icon(
                        isCollapsed ? LucideIcons.chevronRight : LucideIcons.chevronDown,
                        color: group?.backgroundImage != null ? Colors.white : colors.textMuted,
                        size: 20,
                      ),
                      const SizedBox(width: 12),
                      if (group?.emoji != null) ...[
                        Text(group!.emoji!, style: const TextStyle(fontSize: 20)),
                        const SizedBox(width: 12),
                      ],
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Text(
                                name.toUpperCase(),
                                style: TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w800,
                                  letterSpacing: 1.2,
                                  color: group?.backgroundImage != null ? Colors.white : theme.colorScheme.onSurface,
                                ),
                              ),
                              const SizedBox(width: 12),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                                decoration: BoxDecoration(
                                  color: group?.backgroundImage != null
                                      ? Colors.white.withValues(alpha: 0.2)
                                      : colors.zinc800,
                                  borderRadius: BorderRadius.circular(12),
                                ),
                                child: Text(
                                  sessions.length.toString(),
                                  style: TextStyle(
                                    fontSize: 11,
                                    fontWeight: FontWeight.bold,
                                    color: group?.backgroundImage != null ? Colors.white : colors.textMuted,
                                  ),
                                ),
                              ),
                            ],
                          ),
                          if (group?.description != null && !isCollapsed) ...[
                            const SizedBox(height: 4),
                            Text(
                              group!.description!,
                              style: TextStyle(
                                fontSize: 12,
                                color: group?.backgroundImage != null
                                    ? Colors.white.withValues(alpha: 0.8)
                                    : colors.textMuted,
                              ),
                            ),
                          ],
                        ],
                      ),
                    ],
                  ),
                ),
                if (id != 'general')
                  Row(
                    children: [
                      _GroupActionIcon(
                        icon: LucideIcons.edit2,
                        onPressed: () => _showEditGroupDialog(context, group!),
                        isOverImage: group?.backgroundImage != null,
                      ),
                      _GroupActionIcon(
                        icon: isPrivate ? LucideIcons.lock : LucideIcons.globe,
                        color: isPrivate ? Colors.amber : const Color(0xFF10B981),
                        onPressed: () => context.read<SessionProvider>().toggleGroupPrivacy(id),
                        isOverImage: group?.backgroundImage != null,
                      ),
                      _GroupActionIcon(
                        icon: LucideIcons.trash2,
                        color: Colors.redAccent,
                        onPressed: () => _confirmDeleteGroup(id, name, context.read<SessionProvider>()),
                        isOverImage: group?.backgroundImage != null,
                      ),
                    ],
                  ),
              ],
            ),
          ),
        ),
        if (!isCollapsed)
          Padding(
            padding: const EdgeInsets.only(bottom: 48),
            child: sessions.isEmpty
                ? Container(
                    padding: const EdgeInsets.symmetric(vertical: 32),
                    width: double.infinity,
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: colors.border.withValues(alpha: 0.3), style: BorderStyle.none),
                    ),
                    child: Center(
                      child: Text(
                        'This group is empty.',
                        style: TextStyle(
                          color: colors.textMuted,
                          fontStyle: FontStyle.italic,
                        ),
                      ),
                    ),
                  )
                : LayoutBuilder(
                    builder: (context, constraints) {
                      int crossAxisCount = (constraints.maxWidth / 280).floor();
                      if (crossAxisCount < 1) crossAxisCount = 1;
                      return GridView.builder(
                        shrinkWrap: true,
                        physics: const NeverScrollableScrollPhysics(),
                        gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                          crossAxisCount: crossAxisCount,
                          crossAxisSpacing: 24,
                          mainAxisSpacing: 24,
                          childAspectRatio: 0.85,
                        ),
                        itemCount: sessions.length,
                        itemBuilder: (context, index) {
                          return SessionCard(
                            session: sessions[index],
                            onTap: () => widget.onSelectSession(sessions[index]),
                            onDelete: () => _confirmDeleteSession(context.read<SessionProvider>(), sessions[index]),
                            onMove: () => _showSessionMoveDialog(context.read<SessionProvider>(), sessions[index]),
                          );
                        },
                      );
                    },
                  ),
          ),
      ],
    );
  }

  void _showNewGroupDialog(BuildContext context, SessionProvider session) {
    _showGroupDialog(context, session, null);
  }

  void _showEditGroupDialog(BuildContext context, SessionGroup group) {
    _showGroupDialog(context, context.read<SessionProvider>(), group);
  }

  void _showGroupDialog(BuildContext context, SessionProvider session, SessionGroup? existingGroup) {
    final TextEditingController nameController = TextEditingController(text: existingGroup?.name);
    final TextEditingController descController = TextEditingController(text: existingGroup?.description);
    final TextEditingController emojiController = TextEditingController(text: existingGroup?.emoji);
    bool isPrivate = existingGroup?.isPrivate ?? false;

    showDialog(
      context: context,
      builder: (ctx) {
        return StatefulBuilder(
          builder: (context, setState) {
            final colors = context.appColors;
            return AlertDialog(
              backgroundColor: colors.brandSurface,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
              title: Text(existingGroup == null ? 'Create New Group' : 'Edit Group'),
              content: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    TextField(
                      controller: nameController,
                      decoration: const InputDecoration(labelText: 'Group Name', hintText: 'e.g. Research Papers'),
                    ),
                    const SizedBox(height: 16),
                    TextField(
                      controller: emojiController,
                      decoration: const InputDecoration(labelText: 'Emoji (optional)', hintText: '📚'),
                    ),
                    const SizedBox(height: 16),
                    TextField(
                      controller: descController,
                      decoration: const InputDecoration(labelText: 'Description (optional)'),
                    ),
                    const SizedBox(height: 16),
                    SwitchListTile(
                      title: const Text('Private Group'),
                      subtitle: const Text('Restricts access to specific members'),
                      value: isPrivate,
                      onChanged: (val) => setState(() => isPrivate = val),
                    ),
                  ],
                ),
              ),
              actions: [
                TextButton(
                  onPressed: () => Navigator.pop(ctx),
                  child: Text('Cancel', style: TextStyle(color: colors.textMuted)),
                ),
                ElevatedButton(
                  onPressed: () {
                    if (nameController.text.trim().isNotEmpty) {
                      if (existingGroup == null) {
                        session.handleCreateGroup(
                          nameController.text.trim(),
                          isPrivate,
                          emojiController.text.trim().isNotEmpty ? emojiController.text.trim() : null,
                          descController.text.trim().isNotEmpty ? descController.text.trim() : null,
                          null,
                        );
                      } else {
                        session.updateGroup(
                          existingGroup.id,
                          name: nameController.text.trim(),
                          isPrivate: isPrivate,
                          emoji: emojiController.text.trim().isNotEmpty ? emojiController.text.trim() : null,
                          description: descController.text.trim().isNotEmpty ? descController.text.trim() : null,
                        );
                      }
                      Navigator.pop(ctx);
                    }
                  },
                  child: Text(existingGroup == null ? 'Create' : 'Save Changes'),
                ),
              ],
            );
          }
        );
      },
    );
  }

  void _confirmDeleteGroup(String groupId, String groupName, SessionProvider session) {
    showDialog(
      context: context,
      builder: (ctx) {
        final colors = ctx.appColors;
        return AlertDialog(
          backgroundColor: colors.brandSurface,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
          title: const Text('Delete Group'),
          content: Text('Are you sure you want to delete "$groupName"? All sessions inside will be moved to General.'),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: Text('Cancel', style: TextStyle(color: colors.textMuted)),
            ),
            ElevatedButton(
              onPressed: () {
                session.deleteGroup(groupId);
                Navigator.pop(ctx);
              },
              style: ElevatedButton.styleFrom(backgroundColor: Colors.redAccent),
              child: const Text('Delete'),
            ),
          ],
        );
      },
    );
  }

  void _showSessionMoveDialog(SessionProvider session, Session s) {
    showDialog(
      context: context,
      builder: (ctx) {
        final colors = ctx.appColors;
        return AlertDialog(
          backgroundColor: colors.brandSurface,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
          title: const Text('Move to Group'),
          content: SizedBox(
            width: 300,
            child: ListView(
              shrinkWrap: true,
              children: [
                ListTile(
                  leading: const Icon(LucideIcons.folder),
                  title: const Text('General'),
                  onTap: () {
                    session.moveSessionToGroup(s.id, 'general');
                    Navigator.pop(ctx);
                  },
                ),
                ...session.sessionGroups.map((g) => ListTile(
                  leading: Text(g.emoji ?? '📁', style: const TextStyle(fontSize: 18)),
                  title: Text(g.name),
                  onTap: () {
                    session.moveSessionToGroup(s.id, g.id);
                    Navigator.pop(ctx);
                  },
                )),
              ],
            ),
          ),
        );
      },
    );
  }

  void _confirmDeleteSession(SessionProvider session, Session s) {
    showDialog(
      context: context,
      builder: (ctx) {
        final colors = ctx.appColors;
        return AlertDialog(
          backgroundColor: colors.brandSurface,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
          title: const Text('Delete Session'),
          content: Text('Delete "${s.title}"? This action cannot be undone.'),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: Text('Cancel', style: TextStyle(color: colors.textMuted)),
            ),
            ElevatedButton(
              onPressed: () {
                session.deleteSession(s.id);
                Navigator.pop(ctx);
              },
              style: ElevatedButton.styleFrom(backgroundColor: Colors.redAccent),
              child: const Text('Delete'),
            ),
          ],
        );
      },
    );
  }
}

class _GroupActionIcon extends StatelessWidget {
  final IconData icon;
  final Color? color;
  final VoidCallback onPressed;
  final bool isOverImage;

  const _GroupActionIcon({
    required this.icon,
    this.color,
    required this.onPressed,
    required this.isOverImage,
  });

  @override
  Widget build(BuildContext context) {
    final colors = context.appColors;
    return IconButton(
      icon: Icon(icon, size: 18),
      color: color ?? (isOverImage ? Colors.white : colors.textMuted),
      onPressed: onPressed,
      visualDensity: VisualDensity.compact,
      padding: EdgeInsets.zero,
      constraints: const BoxConstraints(minWidth: 32, minHeight: 32),
    );
  }
}

class SessionCard extends StatefulWidget {
  final Session session;
  final VoidCallback onTap;
  final VoidCallback onDelete;
  final VoidCallback onMove;

  const SessionCard({
    super.key,
    required this.session,
    required this.onTap,
    required this.onDelete,
    required this.onMove,
  });

  @override
  State<SessionCard> createState() => _SessionCardState();
}

class _SessionCardState extends State<SessionCard> {
  bool _isHovering = false;

  @override
  Widget build(BuildContext context) {
    final colors = context.appColors;
    final theme = Theme.of(context);

    String formattedDate = "Unknown Date";
    String formattedTime = "";
    if (widget.session.updatedAt > 0) {
      final date = DateTime.fromMillisecondsSinceEpoch(widget.session.updatedAt);
      formattedDate = "${date.month}/${date.day}/${date.year}";
      formattedTime = "${date.hour.toString().padLeft(2, '0')}:${date.minute.toString().padLeft(2, '0')}";
    }

    final mindMap = widget.session.mindMap;
    final isFinished = mindMap != null && mindMap.isNotEmpty && !mindMap.any((n) => n.isInProgress);
    final progress = mindMap == null || mindMap.isEmpty ? 0.0 : (mindMap.where((n) => !n.isInProgress).length / mindMap.length);

    return MouseRegion(
      onEnter: (_) => setState(() => _isHovering = true),
      onExit: (_) => setState(() => _isHovering = false),
      child: GestureDetector(
        onTap: widget.onTap,
        child: Container(
          decoration: BoxDecoration(
            color: colors.brandSurface,
            borderRadius: BorderRadius.circular(20),
            border: Border.all(
              color: _isHovering ? colors.brandPrimary.withValues(alpha: 0.3) : colors.border.withValues(alpha: 0.5),
            ),
            boxShadow: [
              if (_isHovering)
                BoxShadow(
                  color: colors.brandPrimary.withValues(alpha: 0.05),
                  blurRadius: 20,
                  offset: const Offset(0, 10),
                ),
            ],
          ),
          clipBehavior: Clip.antiAlias,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Stack(
                children: [
                  SourcePreview(
                    session: widget.session,
                    isFinished: isFinished,
                  ),
                  if (_isHovering)
                    Positioned(
                      top: 8,
                      right: 8,
                      child: Row(
                        children: [
                          _IconButton(
                            icon: LucideIcons.move,
                            onPressed: widget.onMove,
                          ),
                          const SizedBox(width: 4),
                          _IconButton(
                            icon: LucideIcons.trash2,
                            color: Colors.redAccent,
                            onPressed: widget.onDelete,
                          ),
                        ],
                      ),
                    ),
                ],
              ),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.all(20),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        widget.session.title.isEmpty ? 'Untitled Session' : widget.session.title,
                        style: const TextStyle(
                          fontWeight: FontWeight.w700,
                          fontSize: 14,
                          height: 1.4,
                        ),
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                      ),
                      const Spacer(),
                      if (mindMap != null && mindMap.isNotEmpty) ...[
                        ClipRRect(
                          borderRadius: BorderRadius.circular(2),
                          child: LinearProgressIndicator(
                            value: progress,
                            backgroundColor: colors.zinc800,
                            valueColor: AlwaysStoppedAnimation<Color>(
                              isFinished ? const Color(0xFF10B981) : colors.brandPrimary,
                            ),
                            minHeight: 4,
                          ),
                        ),
                        const SizedBox(height: 12),
                      ],
                      Row(
                        children: [
                          Icon(
                            _getSourceIcon(widget.session.pdfData.sourceType),
                            size: 14,
                            color: colors.textMuted,
                          ),
                          const SizedBox(width: 8),
                          Text(
                            '$formattedDate • $formattedTime',
                            style: TextStyle(
                              fontSize: 11,
                              color: colors.textMuted,
                              fontWeight: FontWeight.w500,
                            ),
                          ),
                          const Spacer(),
                          if (widget.session.highlights.isNotEmpty)
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                              decoration: BoxDecoration(
                                color: colors.brandPrimary.withValues(alpha: 0.1),
                                borderRadius: BorderRadius.circular(6),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(LucideIcons.highlighter, size: 10, color: colors.brandPrimary),
                                  const SizedBox(width: 4),
                                  Text(
                                    '${widget.session.highlights.length}',
                                    style: TextStyle(
                                      fontSize: 10,
                                      color: colors.brandPrimary,
                                      fontWeight: FontWeight.w800,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  IconData _getSourceIcon(SourceType? type) {
    switch (type) {
      case SourceType.pdf:
        return LucideIcons.fileText;
      case SourceType.youtube:
        return LucideIcons.play;
      case SourceType.url:
        return LucideIcons.link;
      case SourceType.note:
        return LucideIcons.edit3;
      case SourceType.brainstorm:
        return LucideIcons.zap;
      default:
        return LucideIcons.file;
    }
  }
}

class _IconButton extends StatelessWidget {
  final IconData icon;
  final Color? color;
  final VoidCallback onPressed;

  const _IconButton({required this.icon, this.color, required this.onPressed});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 32,
      height: 32,
      decoration: BoxDecoration(
        color: context.appColors.zinc800,
        borderRadius: BorderRadius.circular(8),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.2),
            blurRadius: 10,
          ),
        ],
      ),
      child: IconButton(
        icon: Icon(icon, size: 16),
        color: color ?? context.appColors.brandGrey,
        onPressed: onPressed,
        padding: EdgeInsets.zero,
      ),
    );
  }
}

class SourcePreview extends StatelessWidget {
  final Session session;
  final bool isFinished;

  const SourcePreview({
    super.key,
    required this.session,
    required this.isFinished,
  });

  @override
  Widget build(BuildContext context) {
    final type = session.pdfData.sourceType;
    Gradient gradient;
    IconData icon;
    Color iconColor;

    if (session.thumbnailUrl != null && session.thumbnailUrl!.isNotEmpty) {
      return Container(
        height: 140,
        decoration: BoxDecoration(
          image: DecorationImage(
            image: NetworkImage(session.thumbnailUrl!),
            fit: BoxFit.cover,
          ),
        ),
      );
    }

    if (isFinished) {
      gradient = const LinearGradient(
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
        colors: [Color(0xFF10B981), Color(0xFF059669)],
      );
      icon = LucideIcons.checkCircle2;
      iconColor = Colors.white;
    } else {
      switch (type) {
        case SourceType.pdf:
          gradient = LinearGradient(colors: [context.appColors.zinc800, context.appColors.zinc900]);
          icon = LucideIcons.fileText;
          iconColor = Colors.redAccent;
          break;
        case SourceType.youtube:
          gradient = LinearGradient(colors: [context.appColors.zinc800, context.appColors.zinc900]);
          icon = LucideIcons.playCircle;
          iconColor = Colors.orangeAccent;
          break;
        case SourceType.note:
          gradient = LinearGradient(colors: [context.appColors.zinc800, context.appColors.zinc900]);
          icon = LucideIcons.edit3;
          iconColor = const Color(0xFF10B981);
          break;
        case SourceType.brainstorm:
          gradient = LinearGradient(colors: [context.appColors.zinc800, context.appColors.zinc900]);
          icon = LucideIcons.zap;
          iconColor = Colors.purpleAccent;
          break;
        default:
          gradient = LinearGradient(colors: [context.appColors.zinc800, context.appColors.zinc900]);
          icon = LucideIcons.link;
          iconColor = Colors.lightBlueAccent;
      }
    }

    return Container(
      height: 140,
      width: double.infinity,
      decoration: BoxDecoration(
        gradient: gradient,
      ),
      child: Center(
        child: Icon(icon, size: 48, color: iconColor.withValues(alpha: 0.8)),
      ),
    );
  }
}

class EmptyVault extends StatelessWidget {
  const EmptyVault({super.key});

  @override
  Widget build(BuildContext context) {
    final colors = context.appColors;
    final theme = Theme.of(context);
    final session = context.read<SessionProvider>();

    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(
                color: colors.brandPrimary.withValues(alpha: 0.05),
                shape: BoxShape.circle,
              ),
              child: Icon(LucideIcons.archive, size: 80, color: colors.brandPrimary),
            ),
            const SizedBox(height: 48),
            Text(
              'Your Vault is Empty',
              style: theme.textTheme.headlineLarge?.copyWith(
                fontWeight: FontWeight.w900,
                color: theme.colorScheme.onSurface,
                letterSpacing: -1,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 16),
            ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 500),
              child: Text(
                'Start your research by adding a new source document, or jump into a brainstorming session to unlock your creativity.',
                style: TextStyle(
                  fontSize: 18,
                  color: colors.textMuted,
                  height: 1.6,
                ),
                textAlign: TextAlign.center,
              ),
            ),
            const SizedBox(height: 48),
            ElevatedButton.icon(
              onPressed: () => session.enterBrainstormMode('general'),
              icon: const Icon(LucideIcons.zap, size: 20),
              label: const Text('Do some Brainstorming'),
              style: ElevatedButton.styleFrom(
                backgroundColor: colors.brandPrimary,
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(horizontal: 40, vertical: 24),
                textStyle: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(40)),
                elevation: 10,
                shadowColor: colors.brandPrimary.withValues(alpha: 0.3),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
