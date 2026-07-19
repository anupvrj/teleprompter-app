import { CameraView, useCameraPermissions } from 'expo-camera';
import { useEffect, useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';

import { Colors, Spacing, Typography } from '../constants/theme';
import { PrimaryButton } from './PrimaryButton';

interface HostQrScannerProps {
  visible: boolean;
  onClose: () => void;
  onScan: (value: string) => void;
}

export function HostQrScanner({ visible, onClose, onScan }: HostQrScannerProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const [hasScanned, setHasScanned] = useState(false);

  useEffect(() => {
    if (visible) {
      setHasScanned(false);
    }
  }, [visible]);

  if (!visible) {
    return null;
  }

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={styles.container}>
        <Text style={styles.title}>Scan host QR code</Text>
        <Text style={styles.subtitle}>
          Point this phone at the QR shown on the recording phone’s Remote Host screen.
        </Text>

        {!permission?.granted ? (
          <View style={styles.permissionBox}>
            <Text style={styles.permissionText}>Camera access is needed to scan the host QR code.</Text>
            <PrimaryButton label="Allow Camera" onPress={() => void requestPermission()} />
          </View>
        ) : (
          <View style={styles.cameraWrap}>
            <CameraView
              style={styles.camera}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={({ data }) => {
                if (hasScanned) {
                  return;
                }
                setHasScanned(true);
                onScan(data);
                onClose();
              }}
            />
            <View style={styles.frame} />
          </View>
        )}

        <PrimaryButton label="Cancel" variant="secondary" onPress={onClose} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    padding: Spacing.lg,
    gap: Spacing.md,
    justifyContent: 'center',
  },
  title: {
    color: Colors.text,
    fontSize: Typography.title,
    fontWeight: '800',
    textAlign: 'center',
  },
  subtitle: {
    color: Colors.textMuted,
    textAlign: 'center',
    lineHeight: 22,
  },
  permissionBox: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: Spacing.lg,
    gap: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  permissionText: {
    color: Colors.textMuted,
    lineHeight: 22,
  },
  cameraWrap: {
    height: 360,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  camera: {
    flex: 1,
  },
  frame: {
    ...StyleSheet.absoluteFill,
    borderWidth: 2,
    borderColor: Colors.primary,
    margin: Spacing.xl,
    borderRadius: 16,
  },
});
