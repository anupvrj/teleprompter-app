import AsyncStorage from '@react-native-async-storage/async-storage';

import { RemoteSessionInfo, SavedRemoteHost } from '../types';

const STORAGE_KEY = '@telepromptor/saved-remote-hosts';

function createHostId(ip: string, port: number): string {
  return `${ip.trim()}:${port}`;
}

export async function getSavedRemoteHosts(): Promise<SavedRemoteHost[]> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return [];
  }

  try {
    const parsed = JSON.parse(raw) as SavedRemoteHost[];
    return parsed.sort((a, b) => b.lastConnectedAt - a.lastConnectedAt);
  } catch {
    return [];
  }
}

export async function saveRemoteHost(session: RemoteSessionInfo): Promise<SavedRemoteHost> {
  const hosts = await getSavedRemoteHosts();
  const id = createHostId(session.ip, session.port);
  const saved: SavedRemoteHost = {
    id,
    ip: session.ip.trim(),
    port: session.port,
    pin: session.pin.trim(),
    deviceName: session.deviceName || 'Telepromptor Host',
    lastConnectedAt: Date.now(),
  };

  const nextHosts = [saved, ...hosts.filter((host) => host.id !== id)];
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(nextHosts));
  return saved;
}

export async function removeSavedRemoteHost(id: string): Promise<void> {
  const hosts = await getSavedRemoteHosts();
  const nextHosts = hosts.filter((host) => host.id !== id);
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(nextHosts));
}

export function savedHostToSession(host: SavedRemoteHost): RemoteSessionInfo {
  return {
    ip: host.ip,
    port: host.port,
    pin: host.pin,
    deviceName: host.deviceName,
  };
}

export function formatLastConnected(timestamp: number): string {
  const diffMs = Date.now() - timestamp;
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) {
    return 'Just now';
  }
  if (minutes < 60) {
    return `${minutes}m ago`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours}h ago`;
  }
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}
