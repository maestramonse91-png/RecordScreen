import React, { useState } from 'react';
import {
  Camera,
  Crop,
  FlipHorizontal2,
  Mic,
  Monitor,
  RefreshCw,
  Volume2,
} from 'lucide-react';
import type {
  AudioConfig,
  CameraAspect,
  CameraConfig,
  CaptureMode,
  CropRect,
  MaskShape,
  MediaDeviceOption,
  RecordingStatus,
  SubtitleStyleConfig,
} from '../types/studio';
import { buildMaskSvgPath, getEffectiveAspect } from '../utils/canvasMask';
import { SubtitleStyleControls } from './SubtitleStyleControls';

interface InspectorPanelProps {
  captureMode: CaptureMode;
  onSelectCaptureMode: (mode: CaptureMode) => void;
  hasScreen: boolean;
  screenLabel: string;
  screenNaturalSize: { width: number; height: number } | null;
  onRequestScreen: (mode?: CaptureMode) => void;
  onLoadBackgroundFile: (file: File) => void;
  isEditingCrop: boolean;
  onSetEditingCrop: (editing: boolean) => void;
  cropRect: CropRect;
  cameraDevices: MediaDeviceOption[];
  micDevices: MediaDeviceOption[];
  onRefreshDevices: () => void;
  cameraConfig: CameraConfig;
  onChangeCameraConfig: (updater: (prev: CameraConfig) => CameraConfig) => void;
  onToggleCamera: () => void;
  audioConfig: AudioConfig;
  onChangeAudioConfig: (updater: (prev: AudioConfig) => AudioConfig) => void;
  hasSystemAudioTrack: boolean;
  audioLevels: { system: number; mic: number };
  canvasWidth: number;
  canvasHeight: number;
  recordingStatus: RecordingStatus;
  subtitleStyle: SubtitleStyleConfig;
  onChangeSubtitleStyle: (updater: (prev: SubtitleStyleConfig) => SubtitleStyleConfig) => void;
  isTestingDictation: boolean;
  onToggleTestDictation: () => void;
  sampleSubtitleText: string;
  onChangeSampleSubtitleText: (text: string) => void;
  onSubtitleTabChange?: (isSubtitlesTab: boolean) => void;
}

const MASK_OPTIONS: Array<{ id: MaskShape; label: string }> = [
  { id: 'circle', label: 'Circular' },
  { id: 'rounded', label: 'Cuadrada' },
  { id: 'triangle', label: 'Triángulo' },
  { id: 'diamond', label: 'Diamante' },
  { id: 'pentagon', label: 'Pentágono' },
  { id: 'hexagon', label: 'Hexágono' },
  { id: 'octagon', label: 'Octágono' },
  { id: 'star', label: 'Estrella' },
  { id: 'custom', label: 'Polígono' },
];

const BORDER_COLORS = [
  { color: '#FFFFFF', label: 'Blanco' },
  { color: '#0F172A', label: 'Negro' },
  { color: '#3B82F6', label: 'Azul' },
  { color: '#E11D48', label: 'Carmesí' },
  { color: '#10B981', label: 'Esmeralda' },
  { color: '#F59E0B', label: 'Ámbar' },
];

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  captureMode,
  onSelectCaptureMode,
  hasScreen,
  screenLabel,
  screenNaturalSize,
  onRequestScreen,
  onLoadBackgroundFile,
  isEditingCrop,
  onSetEditingCrop,
  cropRect,
  cameraDevices,
  micDevices,
  onRefreshDevices,
  cameraConfig,
  onChangeCameraConfig,
  onToggleCamera,
  audioConfig,
  onChangeAudioConfig,
  hasSystemAudioTrack,
  audioLevels,
  canvasWidth,
  canvasHeight,
  recordingStatus,
  subtitleStyle,
  onChangeSubtitleStyle,
  isTestingDictation,
  onToggleTestDictation,
  sampleSubtitleText,
  onChangeSampleSubtitleText,
  onSubtitleTabChange,
}) => {
  const [tab, setTab] = useState<'sources' | 'camera' | 'subtitles'>('sources');
  const bgFileRef = React.useRef<HTMLInputElement | null>(null);
  const isBusy = recordingStatus !== 'idle';

  const selectTab = (next: 'sources' | 'camera' | 'subtitles') => {
    setTab(next);
    onSubtitleTabChange?.(next === 'subtitles');
  };

  const snapCamera = (pos: 'tl' | 'tr' | 'center' | 'bl' | 'br') => {
    const margin = 0.03;
    const aspect = getEffectiveAspect(cameraConfig.maskShape, cameraConfig.aspectRatio);
    const w = cameraConfig.widthRatio;
    const h = (w * canvasWidth) / aspect / Math.max(1, canvasHeight);

    let x = margin;
    let y = margin;
    if (pos === 'tr') {
      x = Math.max(0, 1 - w - margin);
      y = margin;
    } else if (pos === 'bl') {
      x = margin;
      y = Math.max(0, 1 - h - margin);
    } else if (pos === 'br') {
      x = Math.max(0, 1 - w - margin);
      y = Math.max(0, 1 - h - margin);
    } else if (pos === 'center') {
      x = Math.max(0, (1 - w) / 2);
      y = Math.max(0, (1 - h) / 2);
    }
    onChangeCameraConfig((prev) => ({ ...prev, x, y }));
  };

  return (
    <aside className="w-[340px] xl:w-[368px] shrink-0 border-l border-white/[0.08] bg-[#12151B] flex flex-col min-h-0">
      {/* Inspector Tab Switcher */}
      <div className="h-12 shrink-0 border-b border-white/[0.08] px-3 flex items-center gap-1">
        <button
          type="button"
          onClick={() => selectTab('sources')}
          className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            tab === 'sources'
              ? 'bg-white/[0.10] text-white'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Fuentes
        </button>
        <button
          type="button"
          onClick={() => selectTab('camera')}
          className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            tab === 'camera'
              ? 'bg-white/[0.10] text-white'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Cámara
        </button>
        <button
          type="button"
          onClick={() => selectTab('subtitles')}
          className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            tab === 'subtitles'
              ? 'bg-white/[0.10] text-white'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Subtítulos
        </button>
      </div>

      {/* Scrollable Inspector Body */}
      <div className="flex-1 overflow-y-auto divide-y divide-white/[0.08]">
        {tab === 'sources' ? (
          <>
            {/* Screen Capture Source Section */}
            <section className="p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-200 flex items-center gap-2">
                  <Monitor className="w-3.5 h-3.5 text-blue-400" />
                  Captura de pantalla
                </h3>
                <span
                  className={`text-[11px] font-medium ${
                    hasScreen ? 'text-emerald-400' : 'text-slate-500'
                  }`}
                >
                  {hasScreen ? 'Conectada' : 'Sin fuente'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1 bg-white/[0.04] border border-white/[0.08] rounded-lg p-1">
                {(
                  [
                    { id: 'monitor', label: 'Pantalla' },
                    { id: 'window', label: 'Ventana' },
                    { id: 'custom', label: 'Área' },
                  ] as Array<{ id: CaptureMode; label: string }>
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={isBusy}
                    onClick={() => onSelectCaptureMode(item.id)}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer disabled:opacity-50 ${
                      captureMode === item.id
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {hasScreen && (
                <p className="text-xs text-slate-400 truncate" title={screenLabel}>
                  Fuente: <span className="text-slate-200">{screenLabel}</span>
                </p>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onRequestScreen()}
                  className="flex-1 px-3 py-2 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.10] text-xs font-medium text-slate-100 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {hasScreen ? 'Cambiar fuente' : 'Elegir pantalla / ventana'}
                </button>

                {hasScreen && captureMode === 'custom' && !isBusy && (
                  <button
                    type="button"
                    onClick={() => onSetEditingCrop(!isEditingCrop)}
                    className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                      isEditingCrop
                        ? 'bg-emerald-600 border-emerald-500 text-white'
                        : 'bg-blue-600/20 border-blue-500/40 text-blue-300 hover:bg-blue-600/30'
                    }`}
                    title="Dibujar o ajustar área personalizada"
                  >
                    <Crop className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => bgFileRef.current?.click()}
                className="w-full px-3 py-1.5 rounded-lg bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.08] text-[11px] font-medium text-slate-300 transition-colors cursor-pointer disabled:opacity-50"
              >
                Usar vídeo o imagen local como fondo
              </button>

              <input
                ref={bgFileRef}
                type="file"
                accept="video/*,image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    onLoadBackgroundFile(file);
                    e.target.value = '';
                  }
                }}
              />

              {captureMode === 'custom' && hasScreen && screenNaturalSize && (
                <div className="text-[11px] font-mono tabular-nums text-slate-400 flex items-center justify-between pt-1">
                  <span>
                    Recorte: {Math.round(cropRect.width * screenNaturalSize.width)} ×{' '}
                    {Math.round(cropRect.height * screenNaturalSize.height)} px
                  </span>
                  <span>
                    Pos: {Math.round(cropRect.x * 100)}%, {Math.round(cropRect.y * 100)}%
                  </span>
                </div>
              )}
            </section>

            {/* Camera Device Section */}
            <section className="p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-200 flex items-center gap-2">
                  <Camera className="w-3.5 h-3.5 text-blue-400" />
                  Cámara
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onRefreshDevices}
                    title="Actualizar dispositivos conectados"
                    className="p-1 rounded text-slate-400 hover:text-slate-200 hover:bg-white/[0.06] cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onToggleCamera}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                      cameraConfig.enabled
                        ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/30'
                        : 'bg-white/[0.06] text-slate-400 border border-white/[0.08]'
                    }`}
                  >
                    {cameraConfig.enabled ? 'Activa' : 'Desactivada'}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="camera-device-select"
                  className="block text-[11px] text-slate-400 mb-1.5"
                >
                  Dispositivo de vídeo
                </label>
                <select
                  id="camera-device-select"
                  value={cameraConfig.deviceId}
                  onChange={(e) =>
                    onChangeCameraConfig((prev) => ({
                      ...prev,
                      deviceId: e.target.value,
                      enabled: true,
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#0C0E12] border border-white/[0.10] text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                >
                  {cameraDevices.length === 0 ? (
                    <option value="">Cámara predeterminada</option>
                  ) : (
                    cameraDevices.map((d, idx) => (
                      <option key={d.deviceId || idx} value={d.deviceId}>
                        {d.label || `Cámara ${idx + 1}`}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="flex items-center justify-between pt-0.5">
                <span className="text-xs text-slate-300 flex items-center gap-2">
                  <FlipHorizontal2 className="w-3.5 h-3.5 text-slate-400" />
                  Reflejar horizontalmente
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onChangeCameraConfig((prev) => ({ ...prev, mirror: !prev.mirror }))
                  }
                  className={`w-9 h-5 rounded-full transition-colors p-0.5 cursor-pointer ${
                    cameraConfig.mirror ? 'bg-blue-600' : 'bg-white/[0.14]'
                  }`}
                  aria-pressed={cameraConfig.mirror}
                >
                  <span
                    className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                      cameraConfig.mirror ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </section>

            {/* System Audio Section */}
            <section className="p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-200 flex items-center gap-2">
                  <Volume2 className="w-3.5 h-3.5 text-blue-400" />
                  Audio del equipo
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    onChangeAudioConfig((prev) => ({
                      ...prev,
                      systemEnabled: !prev.systemEnabled,
                    }))
                  }
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                    audioConfig.systemEnabled
                      ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/30'
                      : 'bg-white/[0.06] text-slate-400 border border-white/[0.08]'
                  }`}
                >
                  {audioConfig.systemEnabled ? 'Activo' : 'Silenciado'}
                </button>
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
                  <span>Volumen del sistema</span>
                  <span className="font-mono tabular-nums text-slate-200">
                    {Math.round(audioConfig.systemVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1.5}
                  step={0.05}
                  value={audioConfig.systemVolume}
                  onChange={(e) =>
                    onChangeAudioConfig((prev) => ({
                      ...prev,
                      systemVolume: parseFloat(e.target.value),
                    }))
                  }
                  className="w-full studio-slider"
                />
              </div>

              {/* Real-time System Audio VU Meter */}
              <div className="space-y-1">
                <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-[width] duration-75"
                    style={{
                      width: `${
                        audioConfig.systemEnabled && hasSystemAudioTrack
                          ? Math.round(audioLevels.system * 100)
                          : 0
                      }%`,
                    }}
                  />
                </div>
                <p className="text-[11px] text-slate-500 leading-snug">
                  {hasSystemAudioTrack
                    ? 'Pista de audio del equipo capturada correctamente.'
                    : 'Al elegir pantalla o pestaña, marca "Compartir audio del sistema".'}
                </p>
              </div>
            </section>

            {/* Microphone Section */}
            <section className="p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-200 flex items-center gap-2">
                  <Mic className="w-3.5 h-3.5 text-blue-400" />
                  Micrófono
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    onChangeAudioConfig((prev) => ({
                      ...prev,
                      micEnabled: !prev.micEnabled,
                    }))
                  }
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                    audioConfig.micEnabled
                      ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/30'
                      : 'bg-white/[0.06] text-slate-400 border border-white/[0.08]'
                  }`}
                >
                  {audioConfig.micEnabled ? 'Activo' : 'Silenciado'}
                </button>
              </div>

              <div>
                <label
                  htmlFor="mic-device-select"
                  className="block text-[11px] text-slate-400 mb-1.5"
                >
                  Fuente de micrófono
                </label>
                <select
                  id="mic-device-select"
                  value={audioConfig.micDeviceId}
                  onChange={(e) =>
                    onChangeAudioConfig((prev) => ({
                      ...prev,
                      micDeviceId: e.target.value,
                      micEnabled: true,
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#0C0E12] border border-white/[0.10] text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                >
                  {micDevices.length === 0 ? (
                    <option value="">Micrófono predeterminado</option>
                  ) : (
                    micDevices.map((d, idx) => (
                      <option key={d.deviceId || idx} value={d.deviceId}>
                        {d.label || `Micrófono ${idx + 1}`}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
                  <span>Ganancia de micrófono</span>
                  <span className="font-mono tabular-nums text-slate-200">
                    {Math.round(audioConfig.micVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1.5}
                  step={0.05}
                  value={audioConfig.micVolume}
                  onChange={(e) =>
                    onChangeAudioConfig((prev) => ({
                      ...prev,
                      micVolume: parseFloat(e.target.value),
                    }))
                  }
                  className="w-full studio-slider"
                />
              </div>

              {/* Real-time Mic VU Meter */}
              <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                <div
                  className="h-full bg-blue-500 transition-[width] duration-75"
                  style={{
                    width: `${
                      audioConfig.micEnabled ? Math.round(audioLevels.mic * 100) : 0
                    }%`,
                  }}
                />
              </div>
            </section>
          </>
        ) : tab === 'camera' ? (
          <>
            {/* Camera Mask Shape Grid */}
            <section className="p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-200">
                  Máscara de cámara
                </h3>
                {!cameraConfig.enabled && (
                  <button
                    type="button"
                    onClick={onToggleCamera}
                    className="text-xs text-blue-400 hover:text-blue-300 font-medium cursor-pointer"
                  >
                    Activar cámara
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2">
                {MASK_OPTIONS.map((m) => {
                  const selected = cameraConfig.maskShape === m.id;
                  const svgPath = buildMaskSvgPath(m.id, {
                    sides: m.id === 'custom' ? cameraConfig.sides : undefined,
                    cornerRadius: m.id === 'rounded' ? cameraConfig.cornerRadius : 18,
                    starPoints: m.id === 'star' ? cameraConfig.starPoints : 5,
                  });
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        onChangeCameraConfig((prev) => ({ ...prev, maskShape: m.id }))
                      }
                      className={`flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                        selected
                          ? 'bg-blue-600/20 border-blue-500 text-white'
                          : 'bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-slate-200 hover:bg-white/[0.06]'
                      }`}
                    >
                      <svg viewBox="0 0 100 100" className="w-6 h-6">
                        <path
                          d={svgPath}
                          fill={selected ? 'rgba(59,130,246,0.35)' : 'rgba(255,255,255,0.10)'}
                          stroke={selected ? '#60A5FA' : '#94A3B8'}
                          strokeWidth="6"
                        />
                      </svg>
                      <span className="truncate max-w-full">{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Dynamic Mask Geometry Parameters */}
            <section className="p-5 space-y-4">
              <h3 className="text-xs font-semibold text-slate-200">
                Geometría de máscara
              </h3>

              {cameraConfig.maskShape === 'circle' && (
                <p className="text-xs text-slate-400 leading-relaxed">
                  Máscara circular perfecta 1:1. Puedes ajustar el tamaño, opacidad, borde y moverla por todo el lienzo.
                </p>
              )}

              {cameraConfig.maskShape === 'rounded' && (
                <>
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
                      <span>Redondez de esquinas</span>
                      <span className="font-mono tabular-nums text-slate-200">
                        {cameraConfig.cornerRadius}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={50}
                      step={1}
                      value={cameraConfig.cornerRadius}
                      onChange={(e) =>
                        onChangeCameraConfig((prev) => ({
                          ...prev,
                          cornerRadius: parseInt(e.target.value, 10),
                        }))
                      }
                      className="w-full studio-slider"
                    />
                  </div>

                  <div>
                    <span className="block text-[11px] text-slate-400 mb-1.5">
                      Proporción del recuadro
                    </span>
                    <div className="grid grid-cols-3 gap-1.5 bg-white/[0.04] border border-white/[0.08] rounded-lg p-1">
                      {(['1:1', '4:3', '16:9'] as CameraAspect[]).map((asp) => (
                        <button
                          key={asp}
                          type="button"
                          onClick={() =>
                            onChangeCameraConfig((prev) => ({ ...prev, aspectRatio: asp }))
                          }
                          className={`py-1.5 text-xs font-mono rounded-md transition-colors cursor-pointer ${
                            cameraConfig.aspectRatio === asp
                              ? 'bg-blue-600 text-white'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {asp}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {cameraConfig.maskShape !== 'circle' && cameraConfig.maskShape !== 'rounded' && (
                <>
                  {cameraConfig.maskShape === 'custom' && (
                    <div>
                      <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
                        <span>Número de lados</span>
                        <span className="font-mono tabular-nums text-slate-200">
                          {cameraConfig.sides} lados
                        </span>
                      </div>
                      <input
                        type="range"
                        min={3}
                        max={12}
                        step={1}
                        value={cameraConfig.sides}
                        onChange={(e) =>
                          onChangeCameraConfig((prev) => ({
                            ...prev,
                            sides: parseInt(e.target.value, 10),
                          }))
                        }
                        className="w-full studio-slider"
                      />
                    </div>
                  )}

                  {cameraConfig.maskShape === 'star' && (
                    <>
                      <div>
                        <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
                          <span>Puntas de estrella</span>
                          <span className="font-mono tabular-nums text-slate-200">
                            {cameraConfig.starPoints}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={4}
                          max={10}
                          step={1}
                          value={cameraConfig.starPoints}
                          onChange={(e) =>
                            onChangeCameraConfig((prev) => ({
                              ...prev,
                              starPoints: parseInt(e.target.value, 10),
                            }))
                          }
                          className="w-full studio-slider"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
                          <span>Profundidad interior</span>
                          <span className="font-mono tabular-nums text-slate-200">
                            {Math.round(cameraConfig.starInnerRatio * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.25}
                          max={0.75}
                          step={0.05}
                          value={cameraConfig.starInnerRatio}
                          onChange={(e) =>
                            onChangeCameraConfig((prev) => ({
                              ...prev,
                              starInnerRatio: parseFloat(e.target.value),
                            }))
                          }
                          className="w-full studio-slider"
                        />
                      </div>
                    </>
                  )}

                  <div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
                      <span>Rotación</span>
                      <span className="font-mono tabular-nums text-slate-200">
                        {cameraConfig.rotation}°
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={360}
                      step={5}
                      value={cameraConfig.rotation}
                      onChange={(e) =>
                        onChangeCameraConfig((prev) => ({
                          ...prev,
                          rotation: parseInt(e.target.value, 10),
                        }))
                      }
                      className="w-full studio-slider"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
                      <span>Suavizado de vértices</span>
                      <span className="font-mono tabular-nums text-slate-200">
                        {Math.round(cameraConfig.polygonSmoothness * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={0.35}
                      step={0.02}
                      value={cameraConfig.polygonSmoothness}
                      onChange={(e) =>
                        onChangeCameraConfig((prev) => ({
                          ...prev,
                          polygonSmoothness: parseFloat(e.target.value),
                        }))
                      }
                      className="w-full studio-slider"
                    />
                  </div>
                </>
              )}
            </section>

            {/* Opacity, Size & Border */}
            <section className="p-5 space-y-4">
              <h3 className="text-xs font-semibold text-slate-200">
                Opacidad, tamaño y contorno
              </h3>

              <div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
                  <span>Opacidad</span>
                  <span className="font-mono tabular-nums text-slate-200">
                    {Math.round(cameraConfig.opacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.02}
                  value={cameraConfig.opacity}
                  onChange={(e) =>
                    onChangeCameraConfig((prev) => ({
                      ...prev,
                      opacity: parseFloat(e.target.value),
                    }))
                  }
                  className="w-full studio-slider"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
                  <span>Tamaño de cámara</span>
                  <span className="font-mono tabular-nums text-slate-200">
                    {Math.round(cameraConfig.widthRatio * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={0.65}
                  step={0.01}
                  value={cameraConfig.widthRatio}
                  onChange={(e) =>
                    onChangeCameraConfig((prev) => ({
                      ...prev,
                      widthRatio: parseFloat(e.target.value),
                    }))
                  }
                  className="w-full studio-slider"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
                  <span>Grosor del borde</span>
                  <span className="font-mono tabular-nums text-slate-200">
                    {cameraConfig.borderWidth} px
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={8}
                  step={1}
                  value={cameraConfig.borderWidth}
                  onChange={(e) =>
                    onChangeCameraConfig((prev) => ({
                      ...prev,
                      borderWidth: parseInt(e.target.value, 10),
                    }))
                  }
                  className="w-full studio-slider"
                />
              </div>

              {cameraConfig.borderWidth > 0 && (
                <div className="flex items-center justify-between pt-0.5">
                  <span className="text-[11px] text-slate-400">Color de borde</span>
                  <div className="flex items-center gap-1.5">
                    {BORDER_COLORS.map((swatch) => (
                      <button
                        key={swatch.color}
                        type="button"
                        title={swatch.label}
                        onClick={() =>
                          onChangeCameraConfig((prev) => ({
                            ...prev,
                            borderColor: swatch.color,
                          }))
                        }
                        style={{ backgroundColor: swatch.color }}
                        className={`w-5 h-5 rounded-full border transition-transform cursor-pointer ${
                          cameraConfig.borderColor === swatch.color
                            ? 'border-blue-400 scale-110 ring-2 ring-blue-500/40'
                            : 'border-white/25'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Quick Position Snap */}
            <section className="p-5 space-y-3">
              <h3 className="text-xs font-semibold text-slate-200">
                Posición rápida
              </h3>
              <div className="grid grid-cols-5 gap-1.5">
                {(
                  [
                    { id: 'tl', label: 'Sup. Izq' },
                    { id: 'tr', label: 'Sup. Der' },
                    { id: 'center', label: 'Centro' },
                    { id: 'bl', label: 'Inf. Izq' },
                    { id: 'br', label: 'Inf. Der' },
                  ] as const
                ).map((pos) => (
                  <button
                    key={pos.id}
                    type="button"
                    onClick={() => snapCamera(pos.id)}
                    className="py-1.5 px-1 rounded-md bg-white/[0.04] hover:bg-white/[0.10] border border-white/[0.08] text-[11px] text-slate-300 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {pos.label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                También puedes arrastrar y redimensionar la cámara directamente sobre el lienzo en cualquier momento.
              </p>
            </section>
          </>
        ) : (
          <SubtitleStyleControls
            styleConfig={subtitleStyle}
            onChange={onChangeSubtitleStyle}
            showCaptureOptions
            isTestingDictation={isTestingDictation}
            onToggleTestDictation={onToggleTestDictation}
            samplePreviewText={sampleSubtitleText}
            onChangeSamplePreviewText={onChangeSampleSubtitleText}
          />
        )}
      </div>
    </aside>
  );
};
