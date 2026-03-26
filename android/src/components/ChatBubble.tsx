import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { ChatMessage, MessageRole } from '../../../shared';
import { colors, spacing, fontSize, borderRadius } from '../theme';

interface Props {
  message: ChatMessage;
}

export default function ChatBubble({ message }: Props) {
  const isUser = message.role === MessageRole.USER;

  if (message.isThinking) {
    return (
      <View style={[styles.bubble, styles.modelBubble]}>
        <Text style={styles.thinkingText}>Thinking...</Text>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.bubble,
        isUser ? styles.userBubble : styles.modelBubble,
      ]}
    >
      {!isUser && (
        <Text style={styles.roleLabel}>🧠 ThinkNotes AI</Text>
      )}
      <Text
        style={[
          styles.messageText,
          isUser && styles.userMessageText,
        ]}
        selectable
      >
        {message.text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    maxWidth: '85%',
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    marginVertical: spacing.xs,
  },
  userBubble: {
    backgroundColor: colors.chatUser,
    alignSelf: 'flex-end',
    borderBottomRightRadius: borderRadius.sm,
  },
  modelBubble: {
    backgroundColor: colors.chatModel,
    alignSelf: 'flex-start',
    borderBottomLeftRadius: borderRadius.sm,
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  roleLabel: {
    fontSize: fontSize.xs,
    color: colors.primary,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: spacing.xs,
  },
  messageText: {
    fontSize: fontSize.md,
    color: colors.text,
    lineHeight: 24,
    letterSpacing: 0.2,
  },
  userMessageText: {
    color: colors.white,
  },
  thinkingText: {
    fontSize: fontSize.md,
    color: colors.textMuted,
    fontStyle: 'italic',
  },
});
