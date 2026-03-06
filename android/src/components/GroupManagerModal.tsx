import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { authService, groupService, SessionGroup } from '../../../shared';
import { colors, spacing, fontSize, borderRadius } from '../theme';

interface Props {
  visible: boolean;
  onClose: () => void;
  onGroupsChanged: () => void;
}

export default function GroupManagerModal({ visible, onClose, onGroupsChanged }: Props) {
  const [groups, setGroups] = useState<SessionGroup[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmoji, setNewEmoji] = useState('📂');
  const [newDescription, setNewDescription] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [loading, setLoading] = useState(false);

  const user = authService.getCurrentUser();

  useEffect(() => {
    if (visible && user) {
      loadGroups();
    }
  }, [visible]);

  const loadGroups = async () => {
    if (!user) return;
    const data = await groupService.getGroups(user.id);
    setGroups(data);
  };

  const handleCreate = async () => {
    if (!user || !newName.trim()) return;
    setLoading(true);
    try {
      await groupService.createGroup(
        user.id,
        newName.trim(),
        isPrivate,
        newEmoji,
        newDescription.trim() || undefined
      );
      setNewName('');
      setNewEmoji('📂');
      setNewDescription('');
      setIsPrivate(false);
      setShowCreate(false);
      await loadGroups();
      onGroupsChanged();
    } catch (e) {
      Alert.alert('Error', 'Failed to create group.');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = (group: SessionGroup) => {
    Alert.alert(
      'Delete Group',
      `Delete "${group.name}"? Sessions in this group won't be deleted.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            if (!user) return;
            await groupService.deleteGroup(user.id, group.id);
            await loadGroups();
            onGroupsChanged();
          },
        },
      ]
    );
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Groups</Text>
          <TouchableOpacity onPress={onClose}>
            <Text style={styles.closeText}>Done</Text>
          </TouchableOpacity>
        </View>

        <FlatList
          data={groups}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <View style={styles.groupRow}>
              <Text style={styles.groupEmoji}>{item.emoji || '📂'}</Text>
              <View style={styles.groupInfo}>
                <Text style={styles.groupName}>{item.name}</Text>
                {item.description && (
                  <Text style={styles.groupDesc} numberOfLines={1}>
                    {item.description}
                  </Text>
                )}
              </View>
              {item.isPrivate && (
                <Text style={styles.privateBadge}>🔒</Text>
              )}
              <TouchableOpacity onPress={() => handleDelete(item)}>
                <Text style={styles.deleteText}>🗑️</Text>
              </TouchableOpacity>
            </View>
          )}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyText}>No groups yet</Text>
            </View>
          }
        />

        {!showCreate ? (
          <TouchableOpacity
            style={styles.createButton}
            onPress={() => setShowCreate(true)}
          >
            <Text style={styles.createButtonText}>+ New Group</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.createForm}>
            <TextInput
              style={styles.input}
              placeholder="Group name"
              placeholderTextColor={colors.textMuted}
              value={newName}
              onChangeText={setNewName}
            />
            <TextInput
              style={styles.input}
              placeholder="Emoji (e.g. 📚)"
              placeholderTextColor={colors.textMuted}
              value={newEmoji}
              onChangeText={setNewEmoji}
            />
            <TextInput
              style={styles.input}
              placeholder="Description (optional)"
              placeholderTextColor={colors.textMuted}
              value={newDescription}
              onChangeText={setNewDescription}
            />
            <TouchableOpacity
              style={styles.privateToggle}
              onPress={() => setIsPrivate(!isPrivate)}
            >
              <Text style={styles.privateToggleText}>
                {isPrivate ? '🔒 Private' : '🌐 Public'}
              </Text>
            </TouchableOpacity>
            <View style={styles.formActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setShowCreate(false)}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.submitBtn, !newName.trim() && { opacity: 0.5 }]}
                onPress={handleCreate}
                disabled={!newName.trim() || loading}
              >
                <Text style={styles.submitBtnText}>
                  {loading ? 'Creating...' : 'Create'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: {
    fontSize: fontSize.xl,
    fontWeight: '700',
    color: colors.text,
  },
  closeText: {
    fontSize: fontSize.md,
    color: colors.primary,
    fontWeight: '600',
  },
  list: {
    padding: spacing.md,
  },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.sm,
    gap: spacing.md,
  },
  groupEmoji: {
    fontSize: 24,
  },
  groupInfo: {
    flex: 1,
  },
  groupName: {
    fontSize: fontSize.md,
    fontWeight: '600',
    color: colors.text,
  },
  groupDesc: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    marginTop: 2,
  },
  privateBadge: {
    fontSize: 16,
  },
  deleteText: {
    fontSize: 18,
  },
  empty: {
    alignItems: 'center',
    paddingTop: 40,
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: fontSize.md,
  },
  createButton: {
    backgroundColor: colors.primary,
    margin: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
  createButtonText: {
    color: colors.white,
    fontSize: fontSize.md,
    fontWeight: '600',
  },
  createForm: {
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
    gap: spacing.sm,
  },
  input: {
    backgroundColor: colors.surfaceLight,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    color: colors.text,
    fontSize: fontSize.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  privateToggle: {
    paddingVertical: spacing.sm,
  },
  privateToggleText: {
    fontSize: fontSize.md,
    color: colors.text,
  },
  formActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surfaceLight,
    alignItems: 'center',
  },
  cancelBtnText: {
    color: colors.textSecondary,
    fontSize: fontSize.md,
  },
  submitBtn: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
  },
  submitBtnText: {
    color: colors.white,
    fontSize: fontSize.md,
    fontWeight: '600',
  },
});
