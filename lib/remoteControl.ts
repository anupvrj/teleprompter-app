import TcpSocket from 'react-native-tcp-socket';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { getScript } from './scriptStorage';
import {
  applyRemotePlayback,
  getDeviceIpAddress,
  launchFloatingPrompter,
  stopFloatingPrompter,
} from './overlayService';
import {
  DEFAULT_SETTINGS,
  PlaybackState,
  REMOTE_PORT,
  RemoteCommand,
  RemoteResponse,
  RemoteSessionInfo,
} from '../types';

type SocketInstance = ReturnType<typeof TcpSocket.createConnection>;
type ServerInstance = ReturnType<typeof TcpSocket.createServer>;

let server: ServerInstance | null = null;
let activeClient: SocketInstance | null = null;
let sessionPin = '';
let playbackState: PlaybackState = {
  scriptId: null,
  scriptTitle: 'No script loaded',
  isPlaying: false,
  ...DEFAULT_SETTINGS,
  overlayActive: false,
};

function encodeMessage(message: RemoteResponse | RemoteCommand): string {
  return `${JSON.stringify(message)}\n`;
}

function parseMessages(buffer: string): { messages: Array<RemoteCommand | RemoteResponse>; remainder: string } {
  const parts = buffer.split('\n');
  const remainder = parts.pop() ?? '';
  const messages: Array<RemoteCommand | RemoteResponse> = [];

  for (const part of parts) {
    if (!part.trim()) {
      continue;
    }
    try {
      messages.push(JSON.parse(part) as RemoteCommand | RemoteResponse);
    } catch {
      // Ignore malformed chunks.
    }
  }

  return { messages, remainder };
}

function sendResponse(socket: SocketInstance, response: RemoteResponse): void {
  socket.write(encodeMessage(response));
}

function updateState(partial: Partial<PlaybackState>): PlaybackState {
  playbackState = { ...playbackState, ...partial };
  if (activeClient) {
    sendResponse(activeClient, { type: 'STATE', payload: playbackState });
  }
  return playbackState;
}

async function handleCommand(command: RemoteCommand): Promise<void> {
  if (!activeClient) {
    return;
  }

  try {
    switch (command.type) {
      case 'HANDSHAKE': {
        if (command.pin !== sessionPin) {
          sendResponse(activeClient, { type: 'ERROR', message: 'Invalid PIN' });
          return;
        }
        sendResponse(activeClient, { type: 'ACK', command: 'HANDSHAKE' });
        sendResponse(activeClient, { type: 'STATE', payload: playbackState });
        return;
      }
      case 'GET_STATE': {
        sendResponse(activeClient, { type: 'STATE', payload: playbackState });
        return;
      }
      case 'PLAY': {
        applyRemotePlayback('play');
        updateState({ isPlaying: true });
        sendResponse(activeClient, { type: 'ACK', command: 'PLAY' });
        return;
      }
      case 'PAUSE': {
        applyRemotePlayback('pause');
        updateState({ isPlaying: false });
        sendResponse(activeClient, { type: 'ACK', command: 'PAUSE' });
        return;
      }
      case 'RESTART': {
        applyRemotePlayback('restart');
        updateState({ isPlaying: true });
        sendResponse(activeClient, { type: 'ACK', command: 'RESTART' });
        return;
      }
      case 'SET_FONT': {
        applyRemotePlayback('pause', { fontSize: command.value });
        updateState({ fontSize: command.value });
        sendResponse(activeClient, { type: 'ACK', command: 'SET_FONT' });
        return;
      }
      case 'SET_SPEED': {
        applyRemotePlayback('pause', { scrollSpeed: command.value });
        updateState({ scrollSpeed: command.value });
        sendResponse(activeClient, { type: 'ACK', command: 'SET_SPEED' });
        return;
      }
      case 'SET_ZOOM': {
        applyRemotePlayback('pause', { zoom: command.value });
        updateState({ zoom: command.value });
        sendResponse(activeClient, { type: 'ACK', command: 'SET_ZOOM' });
        return;
      }
      case 'SET_ORIENTATION': {
        applyRemotePlayback('pause', { orientation: command.value });
        updateState({ orientation: command.value });
        sendResponse(activeClient, { type: 'ACK', command: 'SET_ORIENTATION' });
        return;
      }
      case 'SET_AUTO_FIT': {
        applyRemotePlayback('pause', { autoFitScreen: command.value });
        sendResponse(activeClient, { type: 'ACK', command: 'SET_AUTO_FIT' });
        return;
      }
      case 'LOAD_SCRIPT': {
        const script = await getScript(command.scriptId);
        if (!script) {
          sendResponse(activeClient, { type: 'ERROR', message: 'Script not found on host device' });
          return;
        }

        await launchFloatingPrompter(script);
        updateState({
          scriptId: script.id,
          scriptTitle: script.title,
          fontSize: script.settings.fontSize,
          scrollSpeed: script.settings.scrollSpeed,
          zoom: script.settings.zoom,
          orientation: script.settings.orientation,
          overlayActive: true,
          isPlaying: false,
        });
        sendResponse(activeClient, { type: 'ACK', command: 'LOAD_SCRIPT' });
        return;
      }
      case 'LOAD_SCRIPT_CONTENT': {
        const script = {
          id: 'remote',
          title: command.title,
          content: command.content,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          settings: command.settings,
        };
        await launchFloatingPrompter(script);
        updateState({
          scriptId: null,
          scriptTitle: command.title,
          fontSize: command.settings.fontSize,
          scrollSpeed: command.settings.scrollSpeed,
          zoom: command.settings.zoom,
          orientation: command.settings.orientation,
          overlayActive: true,
          isPlaying: false,
        });
        sendResponse(activeClient, { type: 'ACK', command: 'LOAD_SCRIPT_CONTENT' });
        return;
      }
      default:
        sendResponse(activeClient, { type: 'ERROR', message: 'Unknown command' });
    }
  } catch (error) {
    sendResponse(activeClient, {
      type: 'ERROR',
      message: error instanceof Error ? error.message : 'Command failed',
    });
  }
}

function createPin(): string {
  return `${Math.floor(1000 + Math.random() * 9000)}`;
}

const HOST_PIN_STORAGE_KEY = '@telepromptor/host-session-pin';

async function getOrCreateHostPin(): Promise<string> {
  const existing = await AsyncStorage.getItem(HOST_PIN_STORAGE_KEY);
  if (existing && /^\d{4}$/.test(existing)) {
    return existing;
  }

  const pin = createPin();
  await AsyncStorage.setItem(HOST_PIN_STORAGE_KEY, pin);
  return pin;
}

export async function startRemoteHost(initialScript?: {
  id: string;
  title: string;
  settings: PlaybackState;
}): Promise<RemoteSessionInfo> {
  if (server) {
    await stopRemoteHost();
  }

  sessionPin = await getOrCreateHostPin();
  const ip = (await getDeviceIpAddress()) ?? '0.0.0.0';

  if (initialScript) {
    playbackState = {
      scriptId: initialScript.id,
      scriptTitle: initialScript.title,
      isPlaying: false,
      fontSize: initialScript.settings.fontSize,
      scrollSpeed: initialScript.settings.scrollSpeed,
      zoom: initialScript.settings.zoom,
      orientation: initialScript.settings.orientation,
      overlayActive: true,
    };
  }

  await new Promise<void>((resolve, reject) => {
    server = TcpSocket.createServer((socket) => {
      activeClient = socket as SocketInstance;
      let buffer = '';

      socket.on('data', (data) => {
        buffer += data.toString();
        const parsed = parseMessages(buffer);
        buffer = parsed.remainder;
        parsed.messages.forEach((message) => {
          if ('type' in message && message.type !== 'STATE' && message.type !== 'ACK' && message.type !== 'ERROR') {
            void handleCommand(message as RemoteCommand);
          }
        });
      });

      socket.on('close', () => {
        if (activeClient === socket) {
          activeClient = null;
        }
      });
    });

    server.on('error', reject);
    server.listen({ port: REMOTE_PORT, host: '0.0.0.0' }, () => resolve());
  });

  return {
    ip,
    port: REMOTE_PORT,
    pin: sessionPin,
    deviceName: 'Telepromptor Host',
  };
}

export async function stopRemoteHost(): Promise<void> {
  activeClient?.destroy();
  activeClient = null;

  if (server) {
    await new Promise<void>((resolve) => {
      server?.close(() => resolve());
    });
    server = null;
  }

  await stopFloatingPrompter();
  playbackState = {
    scriptId: null,
    scriptTitle: 'No script loaded',
    isPlaying: false,
    ...DEFAULT_SETTINGS,
    overlayActive: false,
  };
}

export function getRemotePlaybackState(): PlaybackState {
  return playbackState;
}

export function createRemoteSessionPayload(info: RemoteSessionInfo): string {
  const query = new URLSearchParams({
    ip: info.ip,
    port: String(info.port),
    pin: info.pin,
  });
  return `telepromptor://connect?${query.toString()}`;
}

export function formatRemoteSessionDetails(info: RemoteSessionInfo): string {
  return `IP: ${info.ip}\nPort: ${info.port}\nPIN: ${info.pin}`;
}

export function parseRemoteSessionPayload(payload: string): RemoteSessionInfo | null {
  const trimmed = payload.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed.startsWith('telepromptor://')) {
    try {
      const url = new URL(trimmed);
      const ip = url.searchParams.get('ip');
      const port = Number(url.searchParams.get('port') ?? REMOTE_PORT);
      const pin = url.searchParams.get('pin');
      if (ip && pin) {
        return {
          ip,
          port: Number.isFinite(port) ? port : REMOTE_PORT,
          pin,
          deviceName: 'Telepromptor Host',
        };
      }
    } catch {
      // Fall through to JSON parsing.
    }
  }

  const candidates = [trimmed];
  const jsonMatch = trimmed.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    candidates.push(jsonMatch[0]);
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate) as RemoteSessionInfo;
      if (parsed.ip && parsed.port && parsed.pin) {
        return {
          ip: String(parsed.ip),
          port: Number(parsed.port),
          pin: String(parsed.pin),
          deviceName: parsed.deviceName ?? 'Telepromptor Host',
        };
      }
    } catch {
      // Try next candidate.
    }
  }

  return null;
}

export class RemoteConnection {
  private socket: SocketInstance | null = null;
  private buffer = '';
  private connected = false;

  constructor(private readonly session: RemoteSessionInfo) {}

  connect(
    onState: (state: PlaybackState) => void,
    onError: (message: string) => void
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      let handshakeComplete = false;

      this.socket = TcpSocket.createConnection(
        { port: this.session.port, host: this.session.ip },
        () => {
          this.connected = true;
          this.socket?.write(encodeMessage({ type: 'HANDSHAKE', pin: this.session.pin }));
        }
      );

      this.socket.on('data', (data) => {
        this.buffer += data.toString();
        const parsed = parseMessages(this.buffer);
        this.buffer = parsed.remainder;

        parsed.messages.forEach((message) => {
          if (message.type === 'ACK' && message.command === 'HANDSHAKE' && !handshakeComplete) {
            handshakeComplete = true;
            resolve();
            return;
          }
          if (message.type === 'STATE') {
            onState((message as RemoteResponse & { payload: PlaybackState }).payload);
          }
          if (message.type === 'ERROR') {
            const errorMessage = (message as RemoteResponse & { message: string }).message;
            if (!handshakeComplete) {
              this.disconnect();
              reject(new Error(errorMessage));
              return;
            }
            onError(errorMessage);
          }
        });
      });

      this.socket.on('error', (error) => {
        if (!handshakeComplete) {
          reject(error);
        } else {
          onError(error.message);
        }
      });

      this.socket.on('close', () => {
        if (!handshakeComplete) {
          reject(new Error('Could not reach host. Make sure it is online on the same Wi‑Fi.'));
          return;
        }
        onError('Connection closed');
      });
    });
  }

  send(command: RemoteCommand): void {
    if (!this.socket) {
      return;
    }
    this.socket.write(encodeMessage(command));
  }

  disconnect(): void {
    this.socket?.destroy();
    this.socket = null;
    this.connected = false;
  }
}
