import { requireNativeModule, EventSubscription } from 'expo-modules-core';

import type { OverlayOptions, OverlayOrientation, OverlayState } from './types';

export type { OverlayOptions, OverlayOrientation, OverlayState };

type NativeFloatingPrompter = {
  canDrawOverlays: () => Promise<boolean>;
  requestOverlayPermission: () => Promise<void>;
  show: (text: string, options: OverlayOptions) => Promise<boolean>;
  hide: () => Promise<boolean>;
  isShowing: () => Promise<boolean>;
  play: () => void;
  pause: () => void;
  restart: () => void;
  setScript: (text: string) => void;
  setFontSize: (size: number) => void;
  setScrollSpeed: (speed: number) => void;
  setZoom: (zoom: number) => void;
  setOrientation: (orientation: OverlayOrientation) => void;
  setAutoFitScreen: (enabled: boolean) => void;
  togglePlayPause: () => void;
  getState: () => Promise<OverlayState | null>;
  addListener: (
    eventName: 'onStateChange' | 'onOverlayClosed',
    listener: (event: OverlayState | Record<string, never>) => void
  ) => EventSubscription;
};

const NativeModule = requireNativeModule<NativeFloatingPrompter>('FloatingPrompter');

export async function canDrawOverlays(): Promise<boolean> {
  return NativeModule.canDrawOverlays();
}

export async function requestOverlayPermission(): Promise<void> {
  return NativeModule.requestOverlayPermission();
}

export async function showOverlay(text: string, options: OverlayOptions = {}): Promise<boolean> {
  return NativeModule.show(text, options);
}

export async function hideOverlay(): Promise<boolean> {
  return NativeModule.hide();
}

export async function isOverlayShowing(): Promise<boolean> {
  return NativeModule.isShowing();
}

export function playOverlay(): void {
  NativeModule.play();
}

export function pauseOverlay(): void {
  NativeModule.pause();
}

export function restartOverlay(): void {
  NativeModule.restart();
}

export function setOverlayScript(text: string): void {
  NativeModule.setScript(text);
}

export function setOverlayFontSize(size: number): void {
  NativeModule.setFontSize(size);
}

export function setOverlayScrollSpeed(speed: number): void {
  NativeModule.setScrollSpeed(speed);
}

export function setOverlayZoom(zoom: number): void {
  NativeModule.setZoom(zoom);
}

export function setOverlayOrientation(orientation: OverlayOrientation): void {
  NativeModule.setOrientation(orientation);
}

export function setOverlayAutoFitScreen(enabled: boolean): void {
  NativeModule.setAutoFitScreen(enabled);
}

export function toggleOverlayPlayPause(): void {
  NativeModule.togglePlayPause();
}

export async function getOverlayState(): Promise<OverlayState | null> {
  return NativeModule.getState();
}

export function subscribeOverlayEvents(
  onStateChange: (state: OverlayState) => void,
  onClosed: () => void
): () => void {
  const stateSub = NativeModule.addListener('onStateChange', (payload) => {
    onStateChange(payload as OverlayState);
  });
  const closeSub = NativeModule.addListener('onOverlayClosed', () => {
    onClosed();
  });

  return () => {
    stateSub.remove();
    closeSub.remove();
  };
}
