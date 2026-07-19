import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { PrimaryButton } from '../../components/PrimaryButton';
import { PrompterControls } from '../../components/PrompterControls';
import { ScreenShell } from '../../components/ScreenShell';
import { Colors, Spacing, Typography } from '../../constants/theme';
import { saveScript } from '../../lib/scriptStorage';
import { DEFAULT_SETTINGS, PrompterSettings } from '../../types';

export default function NewScriptScreen() {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [settings, setSettings] = useState<PrompterSettings>(DEFAULT_SETTINGS);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!content.trim()) {
      Alert.alert('Script required', 'Add some text before saving.');
      return;
    }

    setSaving(true);
    try {
      const saved = await saveScript({ title, content, settings });
      router.replace(`/play/${saved.id}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenShell title="New Script" subtitle="Write your script and tune playback settings." onBack={() => router.back()}>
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
            <PrimaryButton label={saving ? 'Saving...' : 'Save Script'} onPress={() => void handleSave()} disabled={saving} />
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
});
