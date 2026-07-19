export type OverlayOrientation = 'portrait' | 'landscape';

export interface PrompterSettings {
  fontSize: number;
  scrollSpeed: number;
  zoom: number;
  orientation: OverlayOrientation;
  mirrorText: boolean;
  autoFitScreen: boolean;
}

export interface Script {
  id: string;
  title: string;
  content: string;
  createdAt: number;
  updatedAt: number;
  settings: PrompterSettings;
}

export interface PlaybackState {
  scriptId: string | null;
  scriptTitle: string;
  isPlaying: boolean;
  fontSize: number;
  scrollSpeed: number;
  zoom: number;
  orientation: OverlayOrientation;
  overlayActive: boolean;
}

export const DEFAULT_SETTINGS: PrompterSettings = {
  fontSize: 28,
  scrollSpeed: 40,
  zoom: 1,
  orientation: 'portrait',
  mirrorText: false,
  autoFitScreen: true,
};

export const REMOTE_PORT = 9876;

export type RemoteCommand =
  | { type: 'HANDSHAKE'; pin: string }
  | { type: 'PLAY' }
  | { type: 'PAUSE' }
  | { type: 'RESTART' }
  | { type: 'SET_FONT'; value: number }
  | { type: 'SET_SPEED'; value: number }
  | { type: 'SET_ZOOM'; value: number }
  | { type: 'SET_ORIENTATION'; value: OverlayOrientation }
  | { type: 'SET_AUTO_FIT'; value: boolean }
  | { type: 'LOAD_SCRIPT'; scriptId: string }
  | {
      type: 'LOAD_SCRIPT_CONTENT';
      title: string;
      content: string;
      settings: PrompterSettings;
    }
  | { type: 'GET_STATE' };

export type RemoteResponse =
  | { type: 'ACK'; command: string }
  | { type: 'ERROR'; message: string }
  | { type: 'STATE'; payload: PlaybackState };

export interface RemoteSessionInfo {
  ip: string;
  port: number;
  pin: string;
  deviceName: string;
}

export interface SavedRemoteHost {
  id: string;
  ip: string;
  port: number;
  pin: string;
  deviceName: string;
  lastConnectedAt: number;
}
