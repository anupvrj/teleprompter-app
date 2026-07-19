import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { HostQrScanner } from '../../components/HostQrScanner';
import { PrimaryButton } from '../../components/PrimaryButton';
import { PrompterControls } from '../../components/PrompterControls';
import { RemotePlaybackPad } from '../../components/RemotePlaybackPad';
import { ScreenShell } from '../../components/ScreenShell';
import { Colors, Spacing, Typography } from '../../constants/theme';
import { getScripts } from '../../lib/scriptStorage';
import {
  formatLastConnected,
  getSavedRemoteHosts,
  removeSavedRemoteHost,
  saveRemoteHost,
  savedHostToSession,
} from '../../lib/remoteHostStorage';
import { parseRemoteSessionPayload, RemoteConnection } from '../../lib/remoteControl';
import { DEFAULT_SETTINGS, PlaybackState, PrompterSettings, RemoteSessionInfo, SavedRemoteHost, Script } from '../../types';

export default function RemoteControllerScreen() {
  const router = useRouter();
  const [ip, setIp] = useState('');
  const [port, setPort] = useState('9876');
  const [pin, setPin] = useState('');
  const [connectionText, setConnectionText] = useState('');
  const [connected, setConnected] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [state, setState] = useState<PlaybackState | null>(null);
  const [settings, setSettings] = useState<PrompterSettings>(DEFAULT_SETTINGS);
  const [scripts, setScripts] = useState<Script[]>([]);
  const [connection, setConnection] = useState<RemoteConnection | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [savedHosts, setSavedHosts] = useState<SavedRemoteHost[]>([]);
  const [connectingHostId, setConnectingHostId] = useState<string | null>(null);

  const refreshSavedHosts = useCallback(async () => {
    setSavedHosts(await getSavedRemoteHosts());
  }, []);

  useEffect(() => {
    void getScripts().then(setScripts);
    void refreshSavedHosts();
    return () => {
      connection?.disconnect();
    };
  }, [connection, refreshSavedHosts]);

  const applySession = useCallback((session: RemoteSessionInfo) => {
    setIp(session.ip);
    setPort(String(session.port));
    setPin(session.pin);
    setConnectionText(`${session.ip}:${session.port} PIN ${session.pin}`);
  }, []);

  const connectWithSession = useCallback(
    async (session: RemoteSessionInfo, savedHostId?: string) => {
      setConnecting(true);
      setConnectingHostId(savedHostId ?? `${session.ip}:${session.port}`);
      try {
        connection?.disconnect();
        const remote = new RemoteConnection(session);
        await remote.connect(
          (nextState) => {
            setState(nextState);
            setSettings((current) => ({
              fontSize: nextState.fontSize,
              scrollSpeed: nextState.scrollSpeed,
              zoom: nextState.zoom,
              orientation: nextState.orientation,
              mirrorText: false,
              autoFitScreen: current.autoFitScreen,
            }));
          },
          (message) => Alert.alert('Remote error', message)
        );
        setConnection(remote);
        setConnected(true);
        applySession(session);
        await saveRemoteHost(session);
        await refreshSavedHosts();
        remote.send({ type: 'GET_STATE' });
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        Alert.alert(
          'Connection failed',
          message.includes('Invalid PIN')
            ? `${message}\n\nThe host PIN may have changed. Scan the host QR once to update this saved connection.`
            : `${message}\n\nMake sure both phones are on the same Wi‑Fi and the host screen is still running.`
        );
      } finally {
        setConnecting(false);
        setConnectingHostId(null);
      }
    },
    [applySession, connection, refreshSavedHosts]
  );

  const handleIncomingPayload = useCallback(
    (payload: string) => {
      const session = parseRemoteSessionPayload(payload);
      if (!session) {
        Alert.alert(
          'Invalid QR code',
          'Scan the QR from Telepromptor → Remote → Set Up Host on the recording phone.'
        );
        return;
      }
      void connectWithSession(session);
    },
    [connectWithSession]
  );

  useEffect(() => {
    const handleUrl = (url: string | null) => {
      if (!url) {
        return;
      }
      const parsed = Linking.parse(url);
      if (parsed.hostname === 'connect' || parsed.path === 'connect') {
        handleIncomingPayload(url);
      }
    };

    void Linking.getInitialURL().then(handleUrl);
    const subscription = Linking.addEventListener('url', ({ url }) => handleUrl(url));
    return () => subscription.remove();
  }, [handleIncomingPayload]);

  const session = useMemo<RemoteSessionInfo | null>(() => {
    if (connectionText.trim()) {
      const parsed = parseRemoteSessionPayload(connectionText.trim());
      if (parsed) {
        return parsed;
      }
    }

    if (!ip.trim() || !pin.trim()) {
      return null;
    }

    return {
      ip: ip.trim(),
      port: Number(port) || 9876,
      pin: pin.trim(),
      deviceName: 'Telepromptor Host',
    };
  }, [connectionText, ip, pin, port]);

  const connect = async () => {
    if (!session) {
      Alert.alert('Missing details', 'Scan the host QR code or enter IP, port, and PIN manually.');
      return;
    }

    await connectWithSession(session);
  };

  const pasteFromClipboard = async () => {
    const text = await Clipboard.getStringAsync();
    const session = parseRemoteSessionPayload(text);
    if (!session) {
      Alert.alert(
        'Nothing to paste',
        'Copy the host details from the QR scan result, or scan using the in-app scanner instead of the phone camera app.'
      );
      return;
    }
    applySession(session);
    Alert.alert('Details filled', 'Tap Connect to link to the recording phone.');
  };

  const disconnect = () => {
    connection?.disconnect();
    setConnection(null);
    setConnected(false);
    setState(null);
  };

  const handleRemoveSavedHost = (host: SavedRemoteHost) => {
    Alert.alert('Remove saved host?', `${host.deviceName} (${host.ip})`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          void removeSavedRemoteHost(host.id).then(refreshSavedHosts);
        },
      },
    ]);
  };

  const sendSettings = (nextSettings: PrompterSettings) => {
    setSettings(nextSettings);
    if (!connection) {
      return;
    }
    connection.send({ type: 'SET_FONT', value: nextSettings.fontSize });
    connection.send({ type: 'SET_SPEED', value: nextSettings.scrollSpeed });
    connection.send({ type: 'SET_ZOOM', value: nextSettings.zoom });
    connection.send({ type: 'SET_ORIENTATION', value: nextSettings.orientation });
    connection.send({ type: 'SET_AUTO_FIT', value: nextSettings.autoFitScreen });
  };

  const toggleRemotePlayback = () => {
    if (!connection) {
      return;
    }
    if (state?.isPlaying) {
      connection.send({ type: 'PAUSE' });
      setState((current) => (current ? { ...current, isPlaying: false } : current));
    } else {
      connection.send({ type: 'PLAY' });
      setState((current) => (current ? { ...current, isPlaying: true } : current));
    }
  };

  return (
    <ScreenShell
      title="Remote Controller"
      subtitle="Use this phone to control the teleprompter on the recording phone."
      onBack={() => router.back()}
    >
      <ScrollView contentContainerStyle={styles.content}>
        {!connected ? (
          <>
            {savedHosts.length > 0 ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Saved hosts</Text>
                <Text style={styles.detail}>Tap a host to reconnect when it is online.</Text>
                <View style={styles.savedHostList}>
                  {savedHosts.map((host) => {
                    const isConnecting = connectingHostId === host.id;
                    return (
                      <View key={host.id} style={styles.savedHostRow}>
                        <Pressable
                          style={({ pressed }) => [
                            styles.savedHostButton,
                            pressed && styles.savedHostButtonPressed,
                            isConnecting && styles.savedHostButtonConnecting,
                          ]}
                          disabled={connecting}
                          onPress={() => void connectWithSession(savedHostToSession(host), host.id)}
                        >
                          <Text style={styles.savedHostTitle}>{host.deviceName}</Text>
                          <Text style={styles.savedHostMeta}>
                            {host.ip}:{host.port} · PIN {host.pin}
                          </Text>
                          <Text style={styles.savedHostMeta}>
                            {isConnecting ? 'Connecting...' : `Last connected ${formatLastConnected(host.lastConnectedAt)}`}
                          </Text>
                        </Pressable>
                        <Pressable
                          style={styles.removeSavedHostButton}
                          onPress={() => handleRemoveSavedHost(host)}
                          accessibilityRole="button"
                          accessibilityLabel={`Remove ${host.deviceName}`}
                        >
                          <Text style={styles.removeSavedHostLabel}>✕</Text>
                        </Pressable>
                      </View>
                    );
                  })}
                </View>
              </View>
            ) : null}

            <View style={styles.stepsCard}>
              <Text style={styles.cardTitle}>How to connect</Text>
              <Text style={styles.step}>1. On the recording phone: Remote → Set Up Host → Start Remote Host</Text>
              <Text style={styles.step}>2. On this phone: tap Scan Host QR below</Text>
              <Text style={styles.step}>3. Point the camera at the QR on the host phone</Text>
              <Text style={styles.note}>
                Do not use the normal phone camera app — it only shows text. Scan inside Telepromptor.
              </Text>
            </View>

            <PrimaryButton
              label={connecting ? 'Connecting...' : 'Scan Host QR'}
              onPress={() => setScanning(true)}
              disabled={connecting}
            />
            <PrimaryButton label="Paste copied host details" variant="secondary" onPress={() => void pasteFromClipboard()} />

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Manual connection</Text>
              <Text style={styles.detail}>Enter the IP, Port, and PIN shown under the host QR code.</Text>
              <TextInput
                style={styles.input}
                placeholder="Host IP address (e.g. 192.168.1.12)"
                placeholderTextColor={Colors.textMuted}
                value={ip}
                onChangeText={setIp}
                autoCapitalize="none"
              />
              <TextInput
                style={styles.input}
                placeholder="Port (default 9876)"
                placeholderTextColor={Colors.textMuted}
                value={port}
                onChangeText={setPort}
                keyboardType="number-pad"
              />
              <TextInput
                style={styles.input}
                placeholder="PIN (4 digits from host screen)"
                placeholderTextColor={Colors.textMuted}
                value={pin}
                onChangeText={setPin}
                keyboardType="number-pad"
              />
              <PrimaryButton
                label={connecting ? 'Connecting...' : 'Connect manually'}
                onPress={() => void connect()}
                disabled={connecting}
                variant="secondary"
              />
            </View>
          </>
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Connected</Text>
              <Text style={styles.detail}>Script: {state?.scriptTitle ?? 'Waiting for state...'}</Text>
              <Text style={styles.detail}>Playing: {state?.isPlaying ? 'Yes' : 'No'}</Text>
            </View>

            <RemotePlaybackPad
              isPlaying={Boolean(state?.isPlaying)}
              onTogglePlayback={toggleRemotePlayback}
              onRestart={() => {
                connection?.send({ type: 'RESTART' });
                setState((current) => (current ? { ...current, isPlaying: true } : current));
              }}
            />

            <PrompterControls settings={settings} onChange={sendSettings} compact />

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Load script on host</Text>
              <View style={styles.scriptList}>
                {scripts.map((script) => (
                  <PrimaryButton
                    key={script.id}
                    label={script.title}
                    variant="secondary"
                    onPress={() =>
                      connection?.send({
                        type: 'LOAD_SCRIPT_CONTENT',
                        title: script.title,
                        content: script.content,
                        settings: script.settings,
                      })
                    }
                  />
                ))}
              </View>
            </View>

            <PrimaryButton label="Disconnect" variant="danger" onPress={disconnect} />
          </>
        )}
      </ScrollView>

      <HostQrScanner
        visible={scanning}
        onClose={() => setScanning(false)}
        onScan={handleIncomingPayload}
      />
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: Spacing.md,
    paddingBottom: Spacing.xl,
  },
  stepsCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.sm,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.sm,
  },
  cardTitle: {
    color: Colors.text,
    fontSize: Typography.heading,
    fontWeight: '700',
  },
  step: {
    color: Colors.text,
    lineHeight: 22,
  },
  note: {
    color: Colors.primary,
    lineHeight: 22,
    marginTop: Spacing.sm,
  },
  detail: {
    color: Colors.textMuted,
    lineHeight: 22,
  },
  input: {
    backgroundColor: Colors.surfaceAlt,
    color: Colors.text,
    borderRadius: 12,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  savedHostList: {
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  savedHostRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: Spacing.sm,
  },
  savedHostButton: {
    flex: 1,
    backgroundColor: Colors.surfaceAlt,
    borderRadius: 14,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 4,
  },
  savedHostButtonPressed: {
    opacity: 0.9,
  },
  savedHostButtonConnecting: {
    borderColor: Colors.primary,
  },
  savedHostTitle: {
    color: Colors.text,
    fontSize: Typography.body,
    fontWeight: '700',
  },
  savedHostMeta: {
    color: Colors.textMuted,
    fontSize: Typography.caption,
    lineHeight: 18,
  },
  removeSavedHostButton: {
    width: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeSavedHostLabel: {
    color: Colors.textMuted,
    fontSize: 16,
    fontWeight: '700',
  },
  scriptList: {
    gap: Spacing.sm,
  },
});
