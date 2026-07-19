import { AppState, Platform } from 'react-native';
import * as Network from 'expo-network';

import {
  canDrawOverlays,
  hideOverlay,
  pauseOverlay,
  playOverlay,
  requestOverlayPermission,
  restartOverlay,
  setOverlayFontSize,
  setOverlayAutoFitScreen,
  setOverlayOrientation,
  setOverlayScript,
  setOverlayScrollSpeed,
  setOverlayZoom,
  showOverlay,
  subscribeOverlayEvents,
} from 'floating-prompter';

import { PrompterSettings, Script } from '../types';

function waitForAppForeground(): Promise<void> {
  if (AppState.currentState === 'active') {
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        subscription.remove();
        resolve();
      }
    });
  });
}

export async function ensureOverlayPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return false;
  }

  let granted = await canDrawOverlays();
  if (granted) {
    return true;
  }

  await requestOverlayPermission();
  await waitForAppForeground();
  granted = await canDrawOverlays();
  return granted;
}

export async function launchFloatingPrompter(script: Script): Promise<boolean> {
  if (Platform.OS !== 'android') {
    throw new Error('Floating overlay is Android only. Build a development client with npx expo run:android.');
  }

  const granted = await ensureOverlayPermission();
  if (!granted) {
    throw new Error(
      "Overlay permission is required. Open Android Settings, enable 'Display over other apps' for Telepromptor, then try again."
    );
  }

  const { settings } = script;

  return showOverlay(script.content, {
    width: settings.orientation === 'landscape' ? 900 : 420,
    height: settings.orientation === 'landscape' ? 420 : 720,
    fontSize: settings.fontSize,
    scrollSpeed: settings.scrollSpeed,
    zoom: settings.zoom,
    orientation: settings.orientation,
    mirrorText: settings.mirrorText,
    autoFitScreen: settings.autoFitScreen,
  }).then((shown) => {
    if (shown) {
      playOverlay();
    }
    return shown;
  });
}

export async function stopFloatingPrompter(): Promise<void> {
  if (Platform.OS !== 'android') {
    return;
  }
  await hideOverlay();
}

export function applyPlaybackSettings(settings: PrompterSettings): void {
  setOverlayFontSize(settings.fontSize);
  setOverlayScrollSpeed(settings.scrollSpeed);
  setOverlayZoom(settings.zoom);
  setOverlayOrientation(settings.orientation);
  setOverlayAutoFitScreen(settings.autoFitScreen);
}

export function applyRemotePlayback(
  action: 'play' | 'pause' | 'restart',
  settings?: Partial<PrompterSettings>,
  script?: Script
): void {
  if (script) {
    setOverlayScript(script.content);
  }

  if (settings?.fontSize != null) {
    setOverlayFontSize(settings.fontSize);
  }
  if (settings?.scrollSpeed != null) {
    setOverlayScrollSpeed(settings.scrollSpeed);
  }
  if (settings?.zoom != null) {
    setOverlayZoom(settings.zoom);
  }
  if (settings?.orientation) {
    setOverlayOrientation(settings.orientation);
  }
  if (settings?.autoFitScreen != null) {
    setOverlayAutoFitScreen(settings.autoFitScreen);
  }

  if (action === 'play') {
    playOverlay();
  } else if (action === 'pause') {
    pauseOverlay();
  } else {
    restartOverlay();
  }
}

export {
  playOverlay,
  pauseOverlay,
  restartOverlay,
  subscribeOverlayEvents,
} from 'floating-prompter';

export async function getDeviceIpAddress(): Promise<string | null> {
  try {
    const ip = await Network.getIpAddressAsync();
    return ip || null;
  } catch {
    return null;
  }
}
