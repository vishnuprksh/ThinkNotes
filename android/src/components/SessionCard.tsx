import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image } from 'react-native';
import { Session } from '../../../shared';
import { colors, spacing, fontSize, borderRadius } from '../theme';

interface Props {
  session: Session;
  onPress: () => void;
  onDelete: () => void;
}

const SOURCE_ICONS: Record<string, string> = {
  pdf: '📄',
  url: '🌐',
  youtube: '▶️',
  note: '📝',
  brainstorm: '🧠',
  code: '💻',
  repo: '📦',
};

export default function SessionCard({ session, onPress, onDelete }: Props) {
  const sourceType = session.pdfData?.sourceType || 'note';
  const icon = SOURCE_ICONS[sourceType] || '📄';
  const pageCount = session.pdfData?.totalPages || 0;
  const messageCount = session.messages?.length || 0;
  const updatedAt = new Date(session.updatedAt);
  const timeAgo = getTimeAgo(updatedAt);

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      onLongPress={onDelete}
      activeOpacity={0.7}
    >
      <View style={styles.cardContent}>
        {session.thumbnailUrl ? (
          <Image
            source={{ uri: session.thumbnailUrl }}
            style={styles.thumbnail}
            resizeMode="cover"
          />
        ) : (
          <View style={styles.iconContainer}>
            <Text style={styles.icon}>{icon}</Text>
          </View>
        )}

        <View style={styles.info}>
          <Text style={styles.title} numberOfLines={2}>
            {session.title || 'Untitled Session'}
          </Text>
          <View style={styles.meta}>
            <Text style={styles.metaText}>
              {sourceType.toUpperCase()}
            </Text>
            {pageCount > 0 && (
              <Text style={styles.metaText}>• {pageCount} pages</Text>
            )}
            <Text style={styles.metaText}>• {messageCount} msgs</Text>
          </View>
          <Text style={styles.timeAgo}>{timeAgo}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

function getTimeAgo(date: Date): string {
  const now = Date.now();
  const diff = now - date.getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString();
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.sm,
    overflow: 'hidden',
  },
  cardContent: {
    flexDirection: 'row',
    padding: spacing.md,
    gap: spacing.md,
  },
  thumbnail: {
    width: 56,
    height: 72,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.surfaceLight,
  },
  iconContainer: {
    width: 56,
    height: 72,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  icon: {
    fontSize: 24,
  },
  info: {
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    fontSize: fontSize.md,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  meta: {
    flexDirection: 'row',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  metaText: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  timeAgo: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    marginTop: spacing.xs,
  },
});
