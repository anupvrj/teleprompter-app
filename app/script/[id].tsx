import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { PrimaryButton } from '../../components/PrimaryButton';
import { PrompterControls } from '../../components/PrompterControls';
import { ScreenShell } from '../../components/ScreenShell';
import { Colors, Spacing, Typography } from '../../constants/theme';
import { getScript, saveScript } from '../../lib/scriptStorage';
import { DEFAULT_SETTINGS, PrompterSettings } from '../../types';

export default function EditScriptScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [settings, setSettings] = useState<PrompterSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) {
      return;
    }
    void getScript(id).then((script) => {
      if (!script) {
        Alert.alert('Not found', 'This script no longer exists.', [
          { text: 'OK', onPress: () => router.back() },
        ]);
        return;
      }
      setTitle(script.title);
      setContent(script.content);
      setSettings(script.settings);
      setLoading(false);
    });
  }, [id, router]);

  const handleSave = async () => {
    if (!id || !content.trim()) {
      Alert.alert('Script required', 'Add some text before saving.');
      return;
    }

    setSaving(true);
    try {
      await saveScript({ id, title, content, settings });
      router.back();
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <ScreenShell title="Edit Script" onBack={() => router.back()}>
        <Text style={styles.loading}>Loading...</Text>
      </ScreenShell>
    );
  }

  return (
    <ScreenShell title="Edit Script" subtitle="Update content and playback settings." onBack={() => router.back()}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <TextInput
            style={styles.titleInput}
            placeholder="Script title"
            placeholderTextColor={Colors.textMuted}
            value={title}
            onChangeText={setTitle}
          />
          <TextInput
            style={styles.contentInput}
            placeholder="Paste or type your script here..."
            placeholderTextColor={Colors.textMuted}
            value={content}
            onChangeText={setContent}
            multiline
            textAlignVertical="top"
          />

          <PrompterControls settings={settings} onChange={setSettings} />

          <View style={styles.actions}>
            <PrimaryButton label={saving ? 'Saving...' : 'Save Changes'} onPress={() => void handleSave()} disabled={saving} />
            <PrimaryButton label="Open Player" onPress={() => router.push(`/play/${id}`)} variant="secondary" />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    gap: Spacing.md,
    paddingBottom: Spacing.xl,
  },
  titleInput: {
    backgroundColor: Colors.surface,
    color: Colors.text,
    borderRadius: 14,
    padding: Spacing.md,
    fontSize: Typography.heading,
    fontWeight: '700',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  contentInput: {
    backgroundColor: Colors.surface,
    color: Colors.text,
    borderRadius: 14,
    padding: Spacing.md,
    minHeight: 180,
    fontSize: Typography.body,
    lineHeight: 24,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  actions: {
    gap: Spacing.sm,
  },
  loading: {
    color: Colors.textMuted,
  },
});
