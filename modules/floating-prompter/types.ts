export type OverlayOrientation = 'portrait' | 'landscape';

export interface OverlayOptions {
  width?: number;
  height?: number;
  x?: number;
  y?: number;
  fontSize?: number;
  scrollSpeed?: number;
  zoom?: number;
  orientation?: OverlayOrientation;
  mirrorText?: boolean;
  autoFitScreen?: boolean;
}

export interface OverlayState {
  isPlaying: boolean;
  scrollOffset: number;
  fontSize: number;
  scrollSpeed: number;
  zoom: number;
  orientation: OverlayOrientation;
  width: number;
  height: number;
}
