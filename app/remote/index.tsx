import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '../../components/PrimaryButton';
import { ScreenShell } from '../../components/ScreenShell';
import { Colors, Spacing, Typography } from '../../constants/theme';

export default function RemoteHomeScreen() {
  const router = useRouter();

  return (
    <ScreenShell
      title="Remote Control"
      subtitle="Use two phones on the same Wi‑Fi network."
      onBack={() => router.back()}
    >
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Host device</Text>
        <Text style={styles.cardText}>
          Install this app on the phone used for recording. It runs the floating teleprompter and
          listens for remote commands.
        </Text>
        <PrimaryButton label="Set Up Host" onPress={() => router.push('/remote/host')} />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Controller device</Text>
        <Text style={styles.cardText}>
          Install the app on a second phone to play, pause, restart, and adjust speed, font size,
          and zoom remotely.
        </Text>
        <PrimaryButton label="Connect as Remote" onPress={() => router.push('/remote/controller')} variant="secondary" />
      </View>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  cardTitle: {
    color: Colors.text,
    fontSize: Typography.heading,
    fontWeight: '700',
  },
  cardText: {
    color: Colors.textMuted,
    lineHeight: 22,
  },
});
