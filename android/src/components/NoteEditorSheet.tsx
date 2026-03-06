import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Session } from '../../../shared';
import { colors, spacing, fontSize, borderRadius } from '../theme';

interface Props {
  session: Session;
  onSave: (content: string) => void;
}

export default function NoteEditorSheet({ session, onSave }: Props) {
  const [content, setContent] = useState(session.editorContent || '');
  const [isBold, setIsBold] = useState(false);
  const [isItalic, setIsItalic] = useState(false);
  const inputRef = useRef<TextInput>(null);
  const saveTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const handleChange = (text: string) => {
    setContent(text);
    // Auto-save with debounce
    if (saveTimeout.current) clearTimeout(saveTimeout.current);
    saveTimeout.current = setTimeout(() => {
      onSave(text);
    }, 1500);
  };

  return (
    <View style={styles.container}>
      {/* Toolbar */}
      <View style={styles.toolbar}>
        <ToolbarButton
          label="B"
          active={isBold}
          bold
          onPress={() => setIsBold(!isBold)}
        />
        <ToolbarButton
          label="I"
          active={isItalic}
          italic
          onPress={() => setIsItalic(!isItalic)}
        />
        <View style={styles.toolbarSpacer} />
        <TouchableOpacity
          style={styles.saveButton}
          onPress={() => onSave(content)}
        >
          <Text style={styles.saveButtonText}>Save</Text>
        </TouchableOpacity>
      </View>

      {/* Editor */}
      <ScrollView style={styles.editorScroll} keyboardDismissMode="interactive">
        <TextInput
          ref={inputRef}
          style={[
            styles.editor,
            isBold && styles.editorBold,
            isItalic && styles.editorItalic,
          ]}
          value={content}
          onChangeText={handleChange}
          multiline
          placeholder="Start writing your notes..."
          placeholderTextColor={colors.textMuted}
          textAlignVertical="top"
          autoCorrect
        />
      </ScrollView>
    </View>
  );
}

function ToolbarButton({
  label,
  active,
  bold,
  italic,
  onPress,
}: {
  label: string;
  active: boolean;
  bold?: boolean;
  italic?: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.toolbarBtn, active && styles.toolbarBtnActive]}
      onPress={onPress}
    >
      <Text
        style={[
          styles.toolbarBtnText,
          bold && { fontWeight: '700' },
          italic && { fontStyle: 'italic' },
          active && styles.toolbarBtnTextActive,
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  toolbarBtn: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.sm,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.xs,
  },
  toolbarBtnActive: {
    backgroundColor: colors.primaryDark,
  },
  toolbarBtnText: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
  },
  toolbarBtnTextActive: {
    color: colors.white,
  },
  toolbarSpacer: {
    flex: 1,
  },
  saveButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.md,
  },
  saveButtonText: {
    color: colors.white,
    fontSize: fontSize.sm,
    fontWeight: '600',
  },
  editorScroll: {
    flex: 1,
  },
  editor: {
    flex: 1,
    padding: spacing.md,
    color: colors.text,
    fontSize: fontSize.md,
    lineHeight: 24,
    minHeight: 400,
  },
  editorBold: {
    fontWeight: '700',
  },
  editorItalic: {
    fontStyle: 'italic',
  },
});
