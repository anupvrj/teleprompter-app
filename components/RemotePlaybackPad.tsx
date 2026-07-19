import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, Spacing, Typography } from '../constants/theme';

interface RemotePlaybackPadProps {
  isPlaying: boolean;
  onTogglePlayback: () => void;
  onRestart: () => void;
}

export function RemotePlaybackPad({
  isPlaying,
  onTogglePlayback,
  onRestart,
}: RemotePlaybackPadProps) {
  return (
    <View style={styles.container}>
      <Pressable
        style={({ pressed }) => [
          styles.playPauseButton,
          isPlaying ? styles.playPauseButtonActive : styles.playPauseButtonIdle,
          pressed && styles.playPauseButtonPressed,
        ]}
        onPress={onTogglePlayback}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel={isPlaying ? 'Pause teleprompter' : 'Play teleprompter'}
      >
        <Text style={styles.playPauseIcon}>{isPlaying ? '⏸' : '▶'}</Text>
        <Text style={styles.playPauseLabel}>{isPlaying ? 'Pause' : 'Play'}</Text>
      </Pressable>

      <Text style={styles.statusText}>
        {isPlaying ? 'Teleprompter is scrolling' : 'Teleprompter is paused'}
      </Text>

      <Pressable
        style={({ pressed }) => [styles.restartButton, pressed && styles.restartButtonPressed]}
        onPress={onRestart}
        accessibilityRole="button"
        accessibilityLabel="Restart teleprompter from the top"
      >
        <Text style={styles.restartLabel}>Restart from top</Text>
      </Pressable>
    </View>
  );
}

const MAIN_BUTTON_SIZE = 152;

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  playPauseButton: {
    width: MAIN_BUTTON_SIZE,
    height: MAIN_BUTTON_SIZE,
    borderRadius: MAIN_BUTTON_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
  },
  playPauseButtonIdle: {
    backgroundColor: Colors.primary,
    borderColor: '#7AF0FF',
  },
  playPauseButtonActive: {
    backgroundColor: '#FFB74D',
    borderColor: '#FFD699',
  },
  playPauseButtonPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.97 }],
  },
  playPauseIcon: {
    color: '#001018',
    fontSize: 52,
    lineHeight: 56,
    fontWeight: '800',
    marginBottom: 2,
  },
  playPauseLabel: {
    color: '#001018',
    fontSize: Typography.body,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  statusText: {
    color: Colors.textMuted,
    fontSize: Typography.caption,
    textAlign: 'center',
  },
  restartButton: {
    marginTop: Spacing.sm,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceAlt,
    minWidth: 160,
    alignItems: 'center',
  },
  restartButtonPressed: {
    opacity: 0.85,
  },
  restartLabel: {
    color: Colors.textMuted,
    fontSize: Typography.caption,
    fontWeight: '700',
  },
});
