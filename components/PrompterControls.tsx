import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, Spacing, Typography } from '../constants/theme';
import { OverlayOrientation, PrompterSettings } from '../types';

interface PrompterControlsProps {
  settings: PrompterSettings;
  onChange: (settings: PrompterSettings) => void;
  compact?: boolean;
}

function StepperRow({
  label,
  value,
  min,
  max,
  step,
  suffix,
  onDecrease,
  onIncrease,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  suffix?: string;
  onDecrease: () => void;
  onIncrease: () => void;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.rowLabel}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value}>
          {value.toFixed(step < 1 ? 1 : 0)}
          {suffix ?? ''}
        </Text>
      </View>
      <View style={styles.stepper}>
        <Pressable
          style={styles.stepButton}
          onPress={onDecrease}
          disabled={value <= min}
        >
          <Text style={styles.stepText}>-</Text>
        </Pressable>
        <Pressable
          style={styles.stepButton}
          onPress={onIncrease}
          disabled={value >= max}
        >
          <Text style={styles.stepText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function PrompterControls({ settings, onChange, compact = false }: PrompterControlsProps) {
  const update = (partial: Partial<PrompterSettings>) => {
    onChange({ ...settings, ...partial });
  };

  const toggleOrientation = (orientation: OverlayOrientation) => {
    update({ orientation });
  };

  return (
    <View style={[styles.container, compact && styles.compact]}>
      <StepperRow
        label="Font size"
        value={settings.fontSize}
        min={14}
        max={72}
        step={2}
        onDecrease={() => update({ fontSize: Math.max(14, settings.fontSize - 2) })}
        onIncrease={() => update({ fontSize: Math.min(72, settings.fontSize + 2) })}
      />
      <StepperRow
        label="Scroll speed"
        value={settings.scrollSpeed}
        min={5}
        max={120}
        step={5}
        onDecrease={() => update({ scrollSpeed: Math.max(5, settings.scrollSpeed - 5) })}
        onIncrease={() => update({ scrollSpeed: Math.min(120, settings.scrollSpeed + 5) })}
      />
      <StepperRow
        label="Zoom"
        value={settings.zoom}
        min={0.5}
        max={2}
        step={0.1}
        suffix="x"
        onDecrease={() => update({ zoom: Math.max(0.5, Number((settings.zoom - 0.1).toFixed(1))) })}
        onIncrease={() => update({ zoom: Math.min(2, Number((settings.zoom + 0.1).toFixed(1))) })}
      />

      <View style={styles.row}>
        <Text style={styles.label}>Orientation</Text>
        <View style={styles.orientationGroup}>
          {(['portrait', 'landscape'] as OverlayOrientation[]).map((orientation) => (
            <Pressable
              key={orientation}
              style={[
                styles.orientationButton,
                settings.orientation === orientation && styles.orientationActive,
              ]}
              onPress={() => toggleOrientation(orientation)}
            >
              <Text
                style={[
                  styles.orientationText,
                  settings.orientation === orientation && styles.orientationTextActive,
                ]}
              >
                {orientation}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <Pressable
        style={styles.toggleRow}
        onPress={() => update({ autoFitScreen: !settings.autoFitScreen })}
      >
        <Text style={styles.label}>Auto-fit to screen</Text>
        <Text style={styles.value}>{settings.autoFitScreen ? 'On' : 'Off'}</Text>
      </Pressable>

      <Pressable
        style={styles.toggleRow}
        onPress={() => update({ mirrorText: !settings.mirrorText })}
      >
        <Text style={styles.label}>Mirror text</Text>
        <Text style={styles.value}>{settings.mirrorText ? 'On' : 'Off'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.md,
  },
  compact: {
    gap: Spacing.sm,
  },
  row: {
    gap: Spacing.sm,
  },
  rowLabel: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    color: Colors.text,
    fontSize: Typography.body,
    fontWeight: '600',
  },
  value: {
    color: Colors.primary,
    fontSize: Typography.body,
    fontWeight: '700',
  },
  stepper: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  stepButton: {
    flex: 1,
    backgroundColor: Colors.surfaceAlt,
    borderRadius: 12,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  stepText: {
    color: Colors.text,
    fontSize: 20,
    fontWeight: '700',
  },
  orientationGroup: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  orientationButton: {
    flex: 1,
    paddingVertical: Spacing.sm,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: Colors.surfaceAlt,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  orientationActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  orientationText: {
    color: Colors.textMuted,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  orientationTextActive: {
    color: '#001018',
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
  },
});
