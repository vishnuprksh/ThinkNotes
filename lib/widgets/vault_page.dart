import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/session_provider.dart';

class VaultPage extends StatefulWidget {
  final Function(dynamic) onSelectSession;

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
    final session = context.watch<SessionProvider>();
    final theme = Theme.of(context);

    // Grouping sessions
    final Map<String, List<dynamic>> groupedSessions = {'general': []};
    for (var g in session.sessionGroups) {
      groupedSessions[g.id] = [];
    }

    // Mock sessions for now since SessionProvider only has single session details mapped out
    // But let's assume sessionProvider will eventually hold `sessions` list
    final List<dynamic> allSessions = []; // session.sessions when implemented

    for (var s in allSessions) {
      final String gid = s.groupId ?? 'general';
      if (groupedSessions.containsKey(gid)) {
        groupedSessions[gid]!.add(s);
      } else {
        groupedSessions['general']!.add(s);
      }
    }

    if (allSessions.isEmpty) {
      return _buildEmptyState(theme, session);
    }

    return Container(
      color: theme.colorScheme.surface,
      child: ListView(
        padding: const EdgeInsets.all(32),
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text('Stored Knowledge', style: TextStyle(fontSize: 24, fontWeight: FontWeight.bold)),
              ElevatedButton.icon(
                onPressed: () {},
                icon: const Icon(Icons.add, size: 16),
                label: const Text('New Group'),
                style: ElevatedButton.styleFrom(
                  backgroundColor: theme.colorScheme.surface,
                  foregroundColor: theme.colorScheme.primary,
                  elevation: 0,
                  side: BorderSide(color: theme.dividerColor.withValues(alpha: 0.1)),
                ),
              ),
            ],
          ),
          const SizedBox(height: 32),
          _buildGroupSection('general', 'General', false, null, groupedSessions['general'] ?? [], theme),
          ...session.sessionGroups.map((g) {
            return _buildGroupSection(
              g.id,
              g.name,
              g.isPrivate,
              g,
              groupedSessions[g.id] ?? [],
              theme,
            );
          }),
        ],
      ),
    );
  }

  Widget _buildEmptyState(ThemeData theme, SessionProvider session) {
    return Container(
      color: theme.colorScheme.surface,
      child: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Text('Your Vault is Empty', style: TextStyle(fontSize: 32, fontWeight: FontWeight.bold)),
            const SizedBox(height: 16),
            Text(
              'Start your research by adding a new source document, or jump into a brainstorming session.',
              style: TextStyle(fontSize: 16, color: theme.disabledColor),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 32),
            ElevatedButton.icon(
              onPressed: () => session.enterBrainstormMode('general'),
              icon: const Icon(Icons.bolt),
              label: const Text('Do some Brainstorming', style: TextStyle(fontWeight: FontWeight.bold)),
              style: ElevatedButton.styleFrom(
                backgroundColor: theme.colorScheme.primary,
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(horizontal: 32, vertical: 20),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(32)),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildGroupSection(String id, String name, bool isPrivate, dynamic group, List<dynamic> sessions, ThemeData theme) {
    final bool isCollapsed = _collapsedGroups[id] ?? false;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          margin: const EdgeInsets.only(bottom: 24),
          padding: const EdgeInsets.all(24),
          decoration: BoxDecoration(
            color: theme.colorScheme.surface,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: theme.dividerColor.withValues(alpha: 0.1)),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              GestureDetector(
                onTap: () => _toggleGroupCollapse(id),
                child: Row(
                  children: [
                    Icon(isCollapsed ? Icons.arrow_right : Icons.arrow_drop_down, color: theme.disabledColor),
                    const SizedBox(width: 8),
                    if (group?.emoji != null) ...[
                      Text(group!.emoji!, style: const TextStyle(fontSize: 16)),
                      const SizedBox(width: 8),
                    ],
                    Text(name.toUpperCase(), style: const TextStyle(fontSize: 14, fontWeight: FontWeight.bold, letterSpacing: 1)),
                    const SizedBox(width: 8),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                      decoration: BoxDecoration(
                        color: theme.colorScheme.surface,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Text(sessions.length.toString(), style: TextStyle(fontSize: 10, color: theme.disabledColor)),
                    ),
                  ],
                ),
              ),
              if (id != 'general')
                Row(
                  children: [
                    IconButton(icon: const Icon(Icons.edit, size: 16), onPressed: () {}),
                    IconButton(
                      icon: Icon(isPrivate ? Icons.lock : Icons.public, size: 16),
                      color: isPrivate ? Colors.orange : Colors.green,
                      onPressed: () {},
                    ),
                    IconButton(icon: const Icon(Icons.delete, size: 16, color: Colors.redAccent), onPressed: () {}),
                  ],
                ),
            ],
          ),
        ),
        if (!isCollapsed)
          if (sessions.isEmpty)
            Padding(
              padding: const EdgeInsets.only(bottom: 32),
              child: Text('This group is empty.', style: TextStyle(color: theme.disabledColor, fontStyle: FontStyle.italic)),
            )
          else
            GridView.builder(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: 4,
                crossAxisSpacing: 16,
                mainAxisSpacing: 16,
                childAspectRatio: 0.8,
              ),
              itemCount: sessions.length,
              itemBuilder: (context, index) {
                final session = sessions[index];
                return GestureDetector(
                  onTap: () => widget.onSelectSession(session),
                  child: Container(
                    decoration: BoxDecoration(
                      color: theme.colorScheme.surface,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: theme.dividerColor.withValues(alpha: 0.1)),
                    ),
                    clipBehavior: Clip.antiAlias,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Container(
                          height: 120,
                          color: theme.colorScheme.primaryContainer.withValues(alpha: 0.5),
                          child: Center(
                            child: Icon(Icons.description, size: 48, color: theme.colorScheme.primary.withValues(alpha: 0.5)),
                          ),
                        ),
                        Padding(
                          padding: const EdgeInsets.all(16),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(session.title ?? 'Untitled Session', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14), maxLines: 2, overflow: TextOverflow.ellipsis),
                              const SizedBox(height: 16),
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Text('DATE', style: TextStyle(fontSize: 10, color: theme.disabledColor)),
                                  if ((session.highlights)?.isNotEmpty ?? false)
                                    Text('${session.highlights!.length} highlights', style: TextStyle(fontSize: 10, color: theme.colorScheme.primary)),
                                ],
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                );
              },
            ),
      ],
    );
  }
}
