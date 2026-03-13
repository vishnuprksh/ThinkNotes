import React, { memo } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { Session } from '../../../shared';
import { colors, spacing, fontSize, borderRadius } from '../theme';

interface Props {
  session: Session;
}

const DocumentViewer = memo(({ session }: Props) => {
  const sourceType = session.pdfData?.sourceType;
  const pages = session.pdfData?.pages || [];
  const documents = session.pdfData?.documents || [];

  if (pages.length === 0 && documents.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyIcon}>📄</Text>
        <Text style={styles.emptyText}>No document content</Text>
        <Text style={styles.emptySubtext}>
          This session doesn't have any document data yet.
        </Text>
      </View>
    );
  }

  // For PDF sessions show page text, for URL/HTML show article text
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Document info header */}
      <View style={styles.docHeader}>
        <Text style={styles.docTitle}>{session.pdfData?.fileName || session.title}</Text>
        <Text style={styles.docMeta}>
          {sourceType?.toUpperCase()} • {pages.length} page{pages.length !== 1 ? 's' : ''}
        </Text>
      </View>

      {/* Document list for multi-doc sessions */}
      {documents.length > 0 && (
        <View style={styles.docList}>
          {documents.map((doc) => (
            <View key={doc.id} style={styles.docItem}>
              <Text style={styles.docItemIcon}>
                {doc.type === 'pdf' ? '📄' : doc.type === 'url' ? '🌐' : '📝'}
              </Text>
              <Text style={styles.docItemName} numberOfLines={1}>
                {doc.name}
              </Text>
            </View>
          ))}
        </View>
      )}

      {/* Page content */}
      {pages.map((page) => (
        <View key={page.pageNumber} style={styles.pageCard}>
          <View style={styles.pageHeader}>
            <Text style={styles.pageNumber}>Page {page.pageNumber}</Text>
          </View>
          <Text style={styles.pageText} selectable>
            {page.text}
          </Text>
        </View>
      ))}

      {/* Highlights */}
      {session.highlights && session.highlights.length > 0 && (
        <View style={styles.highlightsSection}>
          <Text style={styles.sectionTitle}>
            ✨ Highlights ({session.highlights.length})
          </Text>
          {[...session.highlights].sort((a, b) => a.page - b.page).map((h, i) => (
            <View key={i} style={styles.highlightCard}>
              <Text style={styles.highlightPage}>Page {h.page}</Text>
              <Text style={styles.highlightText} selectable>
                {h.text}
              </Text>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}, (prev, next) => {
    // Only re-render if PDF data or highlights change. 
    // Ignore message updates which are the main cause of the session object reference changing frequently.
    return (
        prev.session.pdfData === next.session.pdfData &&
        prev.session.highlights === next.session.highlights &&
        prev.session.id === next.session.id &&
        prev.session.title === next.session.title
    );
});

export default DocumentViewer;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.md,
    paddingBottom: 40,
  },
  empty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 80,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: spacing.md,
  },
  emptyText: {
    fontSize: fontSize.lg,
    color: colors.text,
    fontWeight: '600',
    marginBottom: spacing.xs,
  },
  emptySubtext: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
  },
  docHeader: {
    marginBottom: spacing.md,
  },
  docTitle: {
    fontSize: fontSize.xl,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  docMeta: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  docList: {
    marginBottom: spacing.md,
  },
  docItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: spacing.sm,
    borderRadius: borderRadius.md,
    marginBottom: spacing.xs,
    gap: spacing.sm,
  },
  docItemIcon: {
    fontSize: 16,
  },
  docItemName: {
    flex: 1,
    fontSize: fontSize.sm,
    color: colors.text,
  },
  pageCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.md,
    overflow: 'hidden',
  },
  pageHeader: {
    backgroundColor: colors.surfaceLight,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  pageNumber: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    fontWeight: '600',
  },
  pageText: {
    padding: spacing.md,
    fontSize: fontSize.sm,
    color: colors.text,
    lineHeight: 22,
  },
  highlightsSection: {
    marginTop: spacing.lg,
  },
  sectionTitle: {
    fontSize: fontSize.lg,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.md,
  },
  highlightCard: {
    backgroundColor: '#312e81',
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
  },
  highlightPage: {
    fontSize: fontSize.xs,
    color: colors.primaryLight,
    fontWeight: '600',
    marginBottom: spacing.xs,
  },
  highlightText: {
    fontSize: fontSize.sm,
    color: colors.text,
    lineHeight: 20,
  },
});
