import React, { useState } from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  Alert,
  Modal,
  View,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import { Session, PDFDocumentData, sessionService, storageService } from '../../../shared';
import { colors, spacing, fontSize, borderRadius } from '../theme';

interface Props {
  userId: string;
  activeGroupId: string;
  onSessionCreated: (session: Session) => void;
}

export default function NewSessionFAB({ userId, activeGroupId, onSessionCreated }: Props) {
  const [showMenu, setShowMenu] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [urlText, setUrlText] = useState('');
  const [loading, setLoading] = useState(false);

  const createNoteSession = async () => {
    setShowMenu(false);
    const sessionId = Date.now().toString();
    const pdfData: PDFDocumentData = {
      sourceType: 'note',
      fileName: 'New Note',
      totalPages: 0,
      pages: [],
      fileData: null,
      documents: [],
    };
    const newSession: Session = {
      id: sessionId,
      userId,
      groupId: activeGroupId,
      title: 'New Note',
      updatedAt: Date.now(),
      pdfData,
      messages: [],
      highlights: [],
      notes: [],
      summary: '',
      editorContent: '',
    };
    await sessionService.saveSession(newSession);
    onSessionCreated(newSession);
  };

  const pickPDF = async () => {
    setShowMenu(false);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets?.[0]) return;

      setLoading(true);
      const asset = result.assets[0];
      const sessionId = Date.now().toString();

      // Read file as base64 and convert to binary for upload
      const base64 = await FileSystem.readAsStringAsync(asset.uri, {
        encoding: 'base64' as any,
      });

      // Convert base64 to ArrayBuffer
      const binaryString = atob(base64);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      const arrayBuffer = bytes.buffer;

      // Upload to Firebase Storage
      const downloadUrl = await storageService.uploadSessionPDF(userId, sessionId, arrayBuffer);

      const pdfData: PDFDocumentData = {
        sourceType: 'pdf',
        fileName: asset.name || 'Document',
        totalPages: 0,
        pages: [{ pageNumber: 1, text: 'PDF uploaded. Processing...' }],
        fileData: null,
        storagePath: downloadUrl,
        documents: [],
      };

      const newSession: Session = {
        id: sessionId,
        userId,
        groupId: activeGroupId,
        title: asset.name?.replace('.pdf', '') || 'PDF Document',
        updatedAt: Date.now(),
        pdfData,
        messages: [],
        highlights: [],
        notes: [],
        summary: '',
      };

      await sessionService.saveSession(newSession);
      onSessionCreated(newSession);
    } catch (e) {
      console.error('PDF pick error:', e);
      Alert.alert('Error', 'Failed to upload PDF. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const createUrlSession = async () => {
    if (!urlText.trim()) return;
    setShowUrlInput(false);
    setLoading(true);

    try {
      const sessionId = Date.now().toString();
      const pdfData: PDFDocumentData = {
        sourceType: 'url',
        url: urlText.trim(),
        fileName: urlText.trim(),
        totalPages: 0,
        pages: [{ pageNumber: 1, text: 'Fetching article content...' }],
        fileData: null,
        documents: [],
      };

      const newSession: Session = {
        id: sessionId,
        userId,
        groupId: activeGroupId,
        title: 'Web Article',
        updatedAt: Date.now(),
        pdfData,
        messages: [],
        highlights: [],
        notes: [],
        summary: '',
      };

      await sessionService.saveSession(newSession);
      onSessionCreated(newSession);
      setUrlText('');
    } catch (e) {
      Alert.alert('Error', 'Failed to create URL session.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Loading overlay */}
      {loading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Creating session...</Text>
        </View>
      )}

      {/* FAB */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => setShowMenu(true)}
        activeOpacity={0.8}
      >
        <Text style={styles.fabText}>+</Text>
      </TouchableOpacity>

      {/* Menu Modal */}
      <Modal
        visible={showMenu}
        transparent
        animationType="fade"
        onRequestClose={() => setShowMenu(false)}
      >
        <TouchableOpacity
          style={styles.overlay}
          activeOpacity={1}
          onPress={() => setShowMenu(false)}
        >
          <View style={styles.menu}>
            <Text style={styles.menuTitle}>New Session</Text>
            <MenuItem icon="📝" label="Note" onPress={createNoteSession} />
            <MenuItem icon="📄" label="Import PDF" onPress={pickPDF} />
            <MenuItem
              icon="🌐"
              label="Web URL"
              onPress={() => {
                setShowMenu(false);
                setShowUrlInput(true);
              }}
            />
          </View>
        </TouchableOpacity>
      </Modal>

      {/* URL Input Modal */}
      <Modal
        visible={showUrlInput}
        transparent
        animationType="slide"
        onRequestClose={() => setShowUrlInput(false)}
      >
        <TouchableOpacity
          style={styles.overlay}
          activeOpacity={1}
          onPress={() => setShowUrlInput(false)}
        >
          <View style={styles.urlModal}>
            <Text style={styles.menuTitle}>Enter URL</Text>
            <TextInput
              style={styles.urlInput}
              placeholder="https://..."
              placeholderTextColor={colors.textMuted}
              value={urlText}
              onChangeText={setUrlText}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
            />
            <TouchableOpacity
              style={[styles.urlButton, !urlText.trim() && { opacity: 0.5 }]}
              onPress={createUrlSession}
              disabled={!urlText.trim()}
            >
              <Text style={styles.urlButtonText}>Start Session</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

function MenuItem({
  icon,
  label,
  onPress,
}: {
  icon: string;
  label: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity style={styles.menuItem} onPress={onPress} activeOpacity={0.7}>
      <Text style={styles.menuIcon}>{icon}</Text>
      <Text style={styles.menuLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 8,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  fabText: {
    fontSize: 32,
    color: colors.white,
    lineHeight: 34,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  menu: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    padding: spacing.lg,
    paddingBottom: 40,
  },
  menuTitle: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.md,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  menuIcon: {
    fontSize: 24,
  },
  menuLabel: {
    fontSize: fontSize.md,
    color: colors.text,
  },
  urlModal: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    padding: spacing.lg,
    paddingBottom: 40,
  },
  urlInput: {
    backgroundColor: colors.surfaceLight,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    color: colors.text,
    fontSize: fontSize.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  urlButton: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  urlButtonText: {
    color: colors.white,
    fontSize: fontSize.md,
    fontWeight: '600',
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 999,
  },
  loadingText: {
    color: colors.text,
    fontSize: fontSize.md,
    marginTop: spacing.md,
  },
});
