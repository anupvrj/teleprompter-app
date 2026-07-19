import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { PrimaryButton } from '../../components/PrimaryButton';
import { ScreenShell } from '../../components/ScreenShell';
import { Colors, Spacing, Typography } from '../../constants/theme';
import { launchFloatingPrompter } from '../../lib/overlayService';
import { getScript, getScripts } from '../../lib/scriptStorage';
import {
  createRemoteSessionPayload,
  formatRemoteSessionDetails,
  getRemotePlaybackState,
  startRemoteHost,
  stopRemoteHost,
} from '../../lib/remoteControl';
import { PlaybackState, RemoteSessionInfo, Script } from '../../types';

export default function RemoteHostScreen() {
  const router = useRouter();
  const { scriptId } = useLocalSearchParams<{ scriptId?: string }>();
  const [scripts, setScripts] = useState<Script[]>([]);
  const [selectedScript, setSelectedScript] = useState<Script | null>(null);
  const [session, setSession] = useState<RemoteSessionInfo | null>(null);
  const [state, setState] = useState<PlaybackState | null>(null);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    void getScripts().then(async (items) => {
      setScripts(items);
      if (scriptId) {
        const script = await getScript(scriptId);
        if (script) {
          setSelectedScript(script);
        }
      } else if (items[0]) {
        setSelectedScript(items[0]);
      }
    });

    return () => {
      void stopRemoteHost();
    };
  }, [scriptId]);

  useEffect(() => {
    if (!session) {
      return;
    }

    const interval = setInterval(() => {
      setState(getRemotePlaybackState());
    }, 1000);

    return () => clearInterval(interval);
  }, [session]);

  const qrValue = useMemo(() => {
    if (!session) {
      return '';
    }
    return createRemoteSessionPayload(session);
  }, [session]);

  const handleStartHost = async () => {
    if (!selectedScript) {
      Alert.alert('Choose a script', 'Create a script before starting remote host mode.');
      return;
    }

    setStarting(true);
    try {
      const info = await startRemoteHost({
        id: selectedScript.id,
        title: selectedScript.title,
        settings: {
          scriptId: selectedScript.id,
          scriptTitle: selectedScript.title,
          isPlaying: false,
          fontSize: selectedScript.settings.fontSize,
          scrollSpeed: selectedScript.settings.scrollSpeed,
          zoom: selectedScript.settings.zoom,
          orientation: selectedScript.settings.orientation,
          overlayActive: true,
        },
      });

      try {
        await launchFloatingPrompter(selectedScript);
      } catch (overlayError) {
        await stopRemoteHost();
        throw overlayError;
      }

      setSession(info);
      setState(getRemotePlaybackState());
    } catch (error) {
      Alert.alert('Host failed', error instanceof Error ? error.message : 'Unknown error');
    } finally {
      setStarting(false);
    }
  };

  const handleStopHost = async () => {
    await stopRemoteHost();
    setSession(null);
    setState(null);
  };

  return (
    <ScreenShell
      title="Remote Host"
      subtitle="This phone shows the floating teleprompter and accepts remote commands."
      onBack={() => router.back()}
    >
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <Text style={styles.label}>Selected script</Text>
          <Text style={styles.value}>{selectedScript?.title ?? 'No script available'}</Text>
          {scripts.length > 1 ? (
            <View style={styles.scriptList}>
              {scripts.map((script) => (
                <PrimaryButton
                  key={script.id}
                  label={script.title}
                  variant={selectedScript?.id === script.id ? 'primary' : 'secondary'}
                  onPress={() => setSelectedScript(script)}
                />
              ))}
            </View>
          ) : null}
        </View>

        {!session ? (
          <PrimaryButton
            label={starting ? 'Starting host...' : 'Start Remote Host + Overlay'}
            onPress={() => void handleStartHost()}
            disabled={starting || !selectedScript}
          />
        ) : (
          <>
            <View style={styles.qrCard}>
              <Text style={styles.cardTitle}>Pair the controller phone</Text>
              <Text style={styles.instructions}>
                On the second phone open Telepromptor → Remote → Connect as Remote → Scan Host QR.
                Do not use the normal camera app.
              </Text>
              <View style={styles.qrWrap}>
                <QRCode value={qrValue} size={220} backgroundColor="#FFFFFF" color="#000000" />
              </View>
              <Text style={styles.detailTitle}>Or enter these manually on the controller phone:</Text>
              <Text style={styles.detail}>{formatRemoteSessionDetails(session)}</Text>
            </View>

            {state ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Live status</Text>
                <Text style={styles.detail}>Script: {state.scriptTitle}</Text>
                <Text style={styles.detail}>Playing: {state.isPlaying ? 'Yes' : 'No'}</Text>
                <Text style={styles.detail}>Font: {state.fontSize}</Text>
                <Text style={styles.detail}>Speed: {state.scrollSpeed}</Text>
                <Text style={styles.detail}>Zoom: {state.zoom}x</Text>
              </View>
            ) : null}

            <PrimaryButton label="Stop Remote Host" variant="danger" onPress={() => void handleStopHost()} />
          </>
        )}
      </ScrollView>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: Spacing.md,
    paddingBottom: Spacing.xl,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.sm,
  },
  qrCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.md,
    alignItems: 'center',
  },
  qrWrap: {
    backgroundColor: '#FFFFFF',
    padding: Spacing.md,
    borderRadius: 16,
  },
  cardTitle: {
    color: Colors.text,
    fontSize: Typography.heading,
    fontWeight: '700',
  },
  label: {
    color: Colors.textMuted,
  },
  value: {
    color: Colors.text,
    fontSize: Typography.heading,
    fontWeight: '700',
  },
  detail: {
    color: Colors.text,
    fontSize: Typography.body,
    lineHeight: 24,
    textAlign: 'center',
  },
  detailTitle: {
    color: Colors.textMuted,
    fontSize: Typography.body,
    textAlign: 'center',
  },
  instructions: {
    color: Colors.textMuted,
    lineHeight: 22,
    textAlign: 'center',
  },
  scriptList: {
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
});
