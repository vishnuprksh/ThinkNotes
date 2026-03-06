import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { SessionGroup } from '../../../shared';
import { colors, spacing, fontSize, borderRadius } from '../theme';

interface Props {
  groups: SessionGroup[];
  activeGroupId: string;
  onSelect: (groupId: string) => void;
}

export default function GroupTabs({ groups, activeGroupId, onSelect }: Props) {
  const allTabs = [
    { id: 'general', name: 'General', emoji: '📁' },
    ...groups.map((g) => ({ id: g.id, name: g.name, emoji: g.emoji || '📂' })),
  ];

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.container}
    >
      {allTabs.map((tab) => (
        <TouchableOpacity
          key={tab.id}
          style={[
            styles.tab,
            activeGroupId === tab.id && styles.tabActive,
          ]}
          onPress={() => onSelect(tab.id)}
          activeOpacity={0.7}
        >
          <Text style={styles.emoji}>{tab.emoji}</Text>
          <Text
            style={[
              styles.tabText,
              activeGroupId === tab.id && styles.tabTextActive,
            ]}
            numberOfLines={1}
          >
            {tab.name}
          </Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    gap: spacing.xs,
  },
  tabActive: {
    backgroundColor: colors.primary,
  },
  emoji: {
    fontSize: 14,
  },
  tabText: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    maxWidth: 100,
  },
  tabTextActive: {
    color: colors.white,
    fontWeight: '600',
  },
});
