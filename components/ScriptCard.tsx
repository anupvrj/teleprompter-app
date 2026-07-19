import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, Spacing, Typography } from '../constants/theme';
import { Script } from '../types';

interface ScriptCardProps {
  script: Script;
  onPress: () => void;
  onPlay: () => void;
  onDelete: () => void;
}

export function ScriptCard({ script, onPress, onPlay, onDelete }: ScriptCardProps) {
  const preview = script.content.trim().slice(0, 120);

  return (
    <Pressable style={styles.card} onPress={onPress}>
      <View style={styles.header}>
        <Text style={styles.title}>{script.title}</Text>
        <Text style={styles.meta}>
          {new Date(script.updatedAt).toLocaleDateString()} · {script.content.length} chars
        </Text>
      </View>
      <Text style={styles.preview} numberOfLines={3}>
        {preview || 'Empty script'}
      </Text>
      <View style={styles.actions}>
        <Pressable style={[styles.button, styles.playButton]} onPress={onPlay}>
          <Text style={styles.playText}>Float Play</Text>
        </Pressable>
        <Pressable style={[styles.button, styles.deleteButton]} onPress={onDelete}>
          <Text style={styles.deleteText}>Delete</Text>
        </Pressable>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.sm,
  },
  header: {
    gap: 4,
  },
  title: {
    color: Colors.text,
    fontSize: Typography.heading,
    fontWeight: '700',
  },
  meta: {
    color: Colors.textMuted,
    fontSize: Typography.caption,
  },
  preview: {
    color: Colors.textMuted,
    fontSize: Typography.body,
    lineHeight: 22,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  button: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: 999,
  },
  playButton: {
    backgroundColor: Colors.primary,
  },
  playText: {
    color: '#001018',
    fontWeight: '700',
  },
  deleteButton: {
    backgroundColor: Colors.surfaceAlt,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  deleteText: {
    color: Colors.danger,
    fontWeight: '600',
  },
});
