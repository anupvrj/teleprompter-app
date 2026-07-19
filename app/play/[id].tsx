import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '../../components/PrimaryButton';
import { PrompterControls } from '../../components/PrompterControls';
import { ScreenShell } from '../../components/ScreenShell';
import { Colors, Spacing, Typography } from '../../constants/theme';
import {
  applyPlaybackSettings,
  launchFloatingPrompter,
  pauseOverlay,
  playOverlay,
  restartOverlay,
  stopFloatingPrompter,
  subscribeOverlayEvents,
} from '../../lib/overlayService';
import { getScript, saveScript } from '../../lib/scriptStorage';
import { DEFAULT_SETTINGS, PrompterSettings, Script } from '../../types';

export default function PlayScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [script, setScript] = useState<Script | null>(null);
  const [settings, setSettings] = useState<PrompterSettings>(DEFAULT_SETTINGS);
  const [isPlaying, setIsPlaying] = useState(false);
  const [overlayActive, setOverlayActive] = useState(false);

  useEffect(() => {
    if (!id) {
      return;
    }

    void getScript(id).then((loaded) => {
      if (!loaded) {
        Alert.alert('Not found', 'This script no longer exists.', [
          { text: 'OK', onPress: () => router.back() },
        ]);
        return;
      }
      setScript(loaded);
      setSettings(loaded.settings);
    });
  }, [id, router]);

  useEffect(() => {
    const unsubscribe = subscribeOverlayEvents(
      (state) => setIsPlaying(state.isPlaying),
      () => setOverlayActive(false)
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (overlayActive) {
      applyPlaybackSettings(settings);
    }
  }, [settings, overlayActive]);

  const persistSettings = async (nextSettings: PrompterSettings) => {
    setSettings(nextSettings);
    if (script) {
      const updated = await saveScript({
        id: script.id,
        title: script.title,
        content: script.content,
        settings: nextSettings,
      });
      setScript(updated);
    }
  };

  const handleLaunchOverlay = async () => {
    if (!script) {
      return;
    }

    try {
      await launchFloatingPrompter({ ...script, settings });
      setOverlayActive(true);
      setIsPlaying(true);
      Alert.alert(
        'Floating teleprompter active',
        Platform.OS === 'android'
          ? 'Script is auto-scrolling. Drag the top bar to move, pinch with two fingers to resize, tap ▶/⏸ to control playback, then open your camera app.'
          : 'Overlay requires an Android development build.'
      );
    } catch (error) {
      Alert.alert('Unable to launch overlay', error instanceof Error ? error.message : 'Unknown error');
    }
  };

  const handleStopOverlay = async () => {
    await stopFloatingPrompter();
    setOverlayActive(false);
    setIsPlaying(false);
  };

  if (!script) {
    return (
      <ScreenShell title="Player" onBack={() => router.back()}>
        <Text style={styles.loading}>Loading...</Text>
      </ScreenShell>
    );
  }

  return (
    <ScreenShell
      title={script.title}
      subtitle="Tune settings and launch the floating overlay over your camera."
      onBack={() => router.back()}
    >
      <ScrollView contentContainerStyle={styles.content}>
        <PrompterControls settings={settings} onChange={(value) => void persistSettings(value)} />

        {overlayActive ? (
          <View style={styles.playbackSection}>
            <Text style={styles.playbackLabel}>Overlay playback</Text>
            <View style={styles.controlsRow}>
              <PrimaryButton
                label={isPlaying ? 'Pause' : 'Play'}
                style={styles.controlButton}
                onPress={() => {
                  if (isPlaying) {
                    pauseOverlay();
                  } else {
                    playOverlay();
                  }
                  setIsPlaying(!isPlaying);
                }}
              />
              <PrimaryButton
                label="Restart"
                variant="secondary"
                style={styles.controlButton}
                onPress={() => {
                  restartOverlay();
                  setIsPlaying(true);
                }}
              />
            </View>
          </View>
        ) : null}

        <PrimaryButton
          label={overlayActive ? 'Stop Floating Overlay' : 'Launch Floating Overlay'}
          onPress={() => void (overlayActive ? handleStopOverlay() : handleLaunchOverlay())}
          variant={overlayActive ? 'danger' : 'primary'}
        />

        <PrimaryButton
          label="Use as Remote Host"
          variant="secondary"
          onPress={() => router.push({ pathname: '/remote/host', params: { scriptId: script.id } })}
        />

        <PrimaryButton label="Edit Script" variant="secondary" onPress={() => router.push(`/script/${script.id}`)} />
      </ScrollView>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: Spacing.md,
    paddingBottom: Spacing.xl,
  },
  playbackSection: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.md,
    marginBottom: Spacing.xs,
  },
  playbackLabel: {
    color: Colors.textMuted,
    fontSize: Typography.caption,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  controlsRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  controlButton: {
    flex: 1,
  },
  loading: {
    color: Colors.textMuted,
  },
});
