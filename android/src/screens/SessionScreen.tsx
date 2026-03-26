import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  authService,
  sessionService,
  callAIStream,
  truncateMessageHistory,
  Session,
  ChatMessage,
  MessageRole,
} from '../../../shared';
import { RootStackParamList } from '../navigation/AppNavigator';
import { colors, spacing, fontSize, borderRadius } from '../theme';
import ChatBubble from '../components/ChatBubble';
import SessionTabs from '../components/SessionTabs';
import NoteEditorSheet from '../components/NoteEditorSheet';
import DocumentViewer from '../components/DocumentViewer';

type Props = NativeStackScreenProps<RootStackParamList, 'Session'>;

type ActiveTab = 'chat' | 'document' | 'notes';

export default function SessionScreen({ route, navigation }: Props) {
  const { sessionId } = route.params;
  const user = authService.getCurrentUser();

  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [inputText, setInputText] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('chat');
  const abortRef = useRef<AbortController | null>(null);
  const flatListRef = useRef<FlatList>(null);

  useEffect(() => {
    loadSession();
    return () => {
      abortRef.current?.abort();
    };
  }, [sessionId]);

  const loadSession = async () => {
    if (!user) return;
    try {
      const sessions = await sessionService.getSessions(user.id);
      const found = sessions.find((s) => s.id === sessionId);
      if (found) {
        setSession(found);
      }
    } catch (e) {
      console.error('Failed to load session:', e);
    } finally {
      setLoading(false);
    }
  };

  const saveSession = useCallback(
    async (updated: Session) => {
      setSession(updated);
      await sessionService.saveSession(updated);
    },
    []
  );

  const handleClearChat = async () => {
    if (!session) return;
    Alert.alert(
      'Clear Chat',
      'Are you sure you want to clear all messages in this session?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            const updated = { ...session, messages: [] };
            saveSession(updated);
          },
        },
      ]
    );
  };

  const handleSend = async () => {
    if (!inputText.trim() || !session || isStreaming) return;

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      role: MessageRole.USER,
      text: inputText.trim(),
    };

    const thinkingMessage: ChatMessage = {
      id: (Date.now() + 1).toString(),
      role: MessageRole.MODEL,
      text: '',
      isThinking: true,
    };

    const updatedMessages = [...session.messages, userMessage, thinkingMessage];
    const updatedSession = { ...session, messages: updatedMessages };
    setSession(updatedSession);
    setInputText('');
    setIsStreaming(true);

    // Scroll to bottom
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);

    const abortController = new AbortController();
    abortRef.current = abortController;

    try {
      const context = session.pdfData.pages
        .slice(0, 20)
        .map((p) => p.text)
        .join('\n')
        .substring(0, 15000);

      const allMessages = [...session.messages, userMessage];
      const truncatedMessages = truncateMessageHistory(allMessages, 7);

      await callAIStream(
        'chat',
        {
          messages: truncatedMessages.map((m) => ({
            role: m.role,
            text: m.text,
          })),
          context,
          sessionGoal: session.sessionGoal || '',
          simplifyMode: text === "Explain for 15yo",
        },
        (fullText) => {
          setSession((prev) => {
            if (!prev) return prev;
            const msgs = [...prev.messages];
            const lastIdx = msgs.length - 1;
            msgs[lastIdx] = {
              ...msgs[lastIdx],
              text: fullText,
              isThinking: false,
            };
            return { ...prev, messages: msgs };
          });
        },
        undefined,
        abortController.signal
      );
    } catch (e: any) {
      if (e.name !== 'AbortError') {
        setSession((prev) => {
          if (!prev) return prev;
          const msgs = [...prev.messages];
          const lastIdx = msgs.length - 1;
          msgs[lastIdx] = {
            ...msgs[lastIdx],
            text: 'Sorry, something went wrong. Please try again.',
            isThinking: false,
          };
          return { ...prev, messages: msgs };
        });
      }
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
      // Auto-save after AI responds
      setSession((prev) => {
        if (prev) sessionService.saveSession(prev);
        return prev;
      });
    }
  };

  const handleStopStreaming = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!session) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>Session not found</Text>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
        >
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBack}>
          <Text style={styles.headerBackText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {session.title || 'Untitled Session'}
        </Text>
        <TouchableOpacity onPress={handleClearChat} style={styles.headerClear}>
          <Text style={styles.headerClearText}>🗑️</Text>
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <SessionTabs activeTab={activeTab} onTabChange={setActiveTab} />

      {/* Content */}
      {activeTab === 'chat' && (
        <KeyboardAvoidingView
          style={styles.chatContainer}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={0}
        >
          <FlatList
            ref={flatListRef}
            data={session.messages}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => <ChatBubble message={item} />}
            contentContainerStyle={styles.messageList}
            onContentSizeChange={() =>
              flatListRef.current?.scrollToEnd({ animated: false })
            }
            ListEmptyComponent={
              <View style={styles.emptyChatContainer}>
                <Text style={styles.emptyChatIcon}>💬</Text>
                <Text style={styles.emptyChatText}>
                  Ask anything about your document
                </Text>
              </View>
            }
          />

          {/* Suggestion Chips */}
          {!isStreaming && (
            <View style={{ paddingHorizontal: 12, paddingBottom: 8 }}>
              <TouchableOpacity
                onPress={() => handleSend("Explain for 15yo")}
                style={{
                  alignSelf: 'flex-start',
                  backgroundColor: colors.primary + '20',
                  borderColor: colors.primary + '40',
                  borderWidth: 1,
                  borderRadius: 20,
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                }}
              >
                <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '600' }}>
                  ✨ Explain for 15yo
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Input */}
          <View style={styles.inputContainer}>
            <TextInput
              style={styles.input}
              placeholder="Ask a question..."
              placeholderTextColor={colors.textMuted}
              value={inputText}
              onChangeText={setInputText}
              multiline
              maxLength={4000}
              editable={!isStreaming}
            />
            {isStreaming ? (
              <TouchableOpacity
                onPress={handleStopStreaming}
                style={styles.stopButton}
              >
                <Text style={styles.stopButtonText}>■</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                onPress={handleSend}
                style={[
                  styles.sendButton,
                  !inputText.trim() && styles.sendButtonDisabled,
                ]}
                disabled={!inputText.trim()}
              >
                <Text style={styles.sendButtonText}>↑</Text>
              </TouchableOpacity>
            )}
          </View>
        </KeyboardAvoidingView>
      )}

      {activeTab === 'document' && (
        <DocumentViewer session={session} />
      )}

      {activeTab === 'notes' && (
        <NoteEditorSheet
          session={session}
          onSave={(editorContent: string) => {
            const updated = { ...session, editorContent };
            saveSession(updated);
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerBack: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerBackText: {
    fontSize: 24,
    color: colors.text,
  },
  headerTitle: {
    flex: 1,
    fontSize: fontSize.lg,
    fontWeight: '600',
    color: colors.text,
    textAlign: 'center',
  },
  headerClear: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerClearText: {
    fontSize: 20,
    color: colors.error || '#FF3B30',
  },
  chatContainer: {
    flex: 1,
  },
  messageList: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },
  emptyChatContainer: {
    alignItems: 'center',
    paddingTop: 100,
  },
  emptyChatIcon: {
    fontSize: 48,
    marginBottom: spacing.md,
  },
  emptyChatText: {
    fontSize: fontSize.md,
    color: colors.textMuted,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  input: {
    flex: 1,
    backgroundColor: colors.surfaceLight,
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.text,
    fontSize: fontSize.md,
    maxHeight: 120,
    marginRight: spacing.sm,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.full,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: colors.surfaceLight,
  },
  sendButtonText: {
    color: colors.white,
    fontSize: 20,
    fontWeight: '700',
  },
  stopButton: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.full,
    backgroundColor: colors.error,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stopButtonText: {
    color: colors.white,
    fontSize: 16,
  },
  errorText: {
    color: colors.textSecondary,
    fontSize: fontSize.lg,
    marginBottom: spacing.md,
  },
  backButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
  },
  backButtonText: {
    color: colors.white,
    fontSize: fontSize.md,
  },
});
