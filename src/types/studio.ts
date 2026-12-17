export type CaptureMode = 'monitor' | 'window' | 'custom';

export type MaskShape =
  | 'circle'
  | 'rounded'
  | 'triangle'
  | 'diamond'
  | 'pentagon'
  | 'hexagon'
  | 'octagon'
  | 'star'
  | 'custom';

export type CameraAspect = '1:1' | '4:3' | '16:9';

export interface CameraConfig {
  enabled: boolean;
  deviceId: string;
  mirror: boolean;
  maskShape: MaskShape;
  cornerRadius: number; // 0 to 50 (%)
  aspectRatio: CameraAspect;
  sides: number; // 3 to 12 for custom polygon
  rotation: number; // 0 to 360 deg
  starPoints: number; // 4 to 10
  starInnerRatio: number; // 0.25 to 0.75
  polygonSmoothness: number; // 0 to 0.35
  opacity: number; // 0.1 to 1.0
  x: number; // normalized left [0..1]
  y: number; // normalized top [0..1]
  widthRatio: number; // normalized width relative to canvas width [0.10..0.65]
  borderWidth: number; // 0 to 8 px
  borderColor: string;
}

export interface CropRect {
  x: number; // normalized [0..1]
  y: number; // normalized [0..1]
  width: number; // normalized [0.05..1]
  height: number; // normalized [0.05..1]
}

export interface AudioConfig {
  systemEnabled: boolean;
  systemVolume: number; // 0 to 1.5
  micEnabled: boolean;
  micDeviceId: string;
  micVolume: number; // 0 to 1.5
}

export type RecordingQuality = '720p' | '1080p' | 'native';
export type RecordingFps = 30 | 60;

export type ExportFormat = 'mp4' | 'webm' | 'mov' | 'mkv' | 'avi' | 'gif';
export type ExportQuality = 'high' | 'balanced' | 'compact';

export type RecordingStatus = 'idle' | 'countdown' | 'recording' | 'paused';

export type TranscriptionEngine = 'webspeech' | 'whisper-local';
export type SubtitlePositionPreset = 'top' | 'middle' | 'bottom' | 'custom';
export type SubtitleAnimation =
  | 'none'
  | 'fade'
  | 'pop'
  | 'slide-up'
  | 'typewriter'
  | 'karaoke';
export type SubtitleHighlightMode = 'none' | 'box' | 'pill-word' | 'underline-word';

export interface SubtitleStyleConfig {
  enabled: boolean;
  engine: TranscriptionEngine;
  language: string;
  positionPreset: SubtitlePositionPreset;
  positionY: number; // 8 to 92 (%)
  positionX: number; // 15 to 85 (%)
  maxWidthPct: number; // 40 to 95 (%)
  maxLines: number; // 1 to 6 lines
  align: 'left' | 'center' | 'right';
  fontFamily: string;
  fontSize: number; // base px at 1080p height (24..96)
  fontWeight: '500' | '700' | '800';
  italic: boolean;
  uppercase: boolean;
  letterSpacing: number; // -2 to 10 px
  lineHeight: number; // 1.05 to 1.6
  textColor: string;
  gradientEnabled: boolean;
  gradientColorStart: string;
  gradientColorEnd: string;
  gradientAngle: number; // 0 to 360 deg
  outlineEnabled: boolean;
  outlineColor: string;
  outlineWidth: number; // 1 to 14 px
  shadowEnabled: boolean;
  shadowColor: string;
  shadowBlur: number; // 0 to 30 px
  shadowOffsetX: number; // -12 to 12 px
  shadowOffsetY: number; // -12 to 12 px
  effect3dEnabled: boolean;
  effect3dDepth: number; // 2 to 14 px
  effect3dColor: string;
  effect3dAngle: number; // 0 to 360 deg
  glowEnabled: boolean;
  glowColor: string;
  glowIntensity: number; // 4 to 36 px
  highlightMode: SubtitleHighlightMode;
  highlightBgColor: string;
  highlightBgOpacity: number; // 0.1 to 1.0
  highlightActiveColor: string;
  highlightRadius: number; // 0 to 24 px
  animation: SubtitleAnimation;
}

export interface SubtitleSegment {
  id: string;
  startMs: number;
  endMs: number;
  text: string;
}

export interface RecordedTake {
  id: string;
  title: string;
  blob: Blob;
  url: string;
  mimeType: string;
  durationMs: number;
  width: number;
  height: number;
  createdAt: number;
  hasAudio: boolean;
  subtitles: SubtitleSegment[];
  subtitleStyle: SubtitleStyleConfig;
}

export interface MediaDeviceOption {
  deviceId: string;
  label: string;
  kind: MediaDeviceKind;
}
