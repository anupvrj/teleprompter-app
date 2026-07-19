import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenShell } from '../components/ScreenShell';
import { ScriptCard } from '../components/ScriptCard';
import { Colors, Spacing, Typography } from '../constants/theme';
import { deleteScript, getScripts } from '../lib/scriptStorage';
import { Script } from '../types';

export default function HomeScreen() {
  const router = useRouter();
  const [scripts, setScripts] = useState<Script[]>([]);

  const loadScripts = useCallback(async () => {
    const items = await getScripts();
    setScripts(items);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadScripts();
    }, [loadScripts])
  );

  const confirmDelete = (script: Script) => {
    Alert.alert('Delete script?', `Remove "${script.title}" permanently?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void deleteScript(script.id).then(loadScripts);
        },
      },
    ]);
  };

  return (
    <ScreenShell
      title="Telepromptor"
      subtitle="Floating scripts for camera recording, with remote control from a second phone."
      rightAction={
        <Pressable style={styles.remoteChip} onPress={() => router.push('/remote')}>
          <Text style={styles.remoteChipText}>Remote</Text>
        </Pressable>
      }
    >
      <View style={styles.hero}>
        <Text style={styles.heroTitle}>Your scripts</Text>
        <Text style={styles.heroText}>
          Save multiple scripts, launch a resizable floating overlay over your camera app, and
          control playback from another Android device on the same Wi‑Fi network.
        </Text>
      </View>

      <FlatList
        data={scripts}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>No scripts yet</Text>
            <Text style={styles.emptyText}>
              Create your first script to start using the floating teleprompter.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <ScriptCard
            script={item}
            onPress={() => router.push(`/script/${item.id}`)}
            onPlay={() => router.push(`/play/${item.id}`)}
            onDelete={() => confirmDelete(item)}
          />
        )}
      />

      <PrimaryButton label="New Script" onPress={() => router.push('/script/new')} />
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  hero: {
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  heroTitle: {
    color: Colors.text,
    fontSize: Typography.heading,
    fontWeight: '700',
  },
  heroText: {
    color: Colors.textMuted,
    lineHeight: 22,
  },
  listContent: {
    gap: Spacing.md,
    paddingBottom: Spacing.lg,
    flexGrow: 1,
  },
  emptyState: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.sm,
  },
  emptyTitle: {
    color: Colors.text,
    fontSize: Typography.heading,
    fontWeight: '700',
  },
  emptyText: {
    color: Colors.textMuted,
    lineHeight: 22,
  },
  remoteChip: {
    backgroundColor: Colors.surfaceAlt,
    borderRadius: 999,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  remoteChipText: {
    color: Colors.primary,
    fontWeight: '700',
  },
});
