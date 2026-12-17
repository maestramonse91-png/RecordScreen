import React, { useEffect, useRef, useState } from 'react';
import {
  AppWindow,
  Camera,
  Check,
  Crop,
  Monitor,
  Move,
  RotateCcw,
  X,
} from 'lucide-react';
import type {
  CameraConfig,
  CaptureMode,
  CropRect,
  RecordingFps,
  RecordingStatus,
  SubtitleStyleConfig,
} from '../types/studio';
import { getEffectiveAspect } from '../utils/canvasMask';
import { renderSubtitlesOnCanvas } from '../utils/subtitleRenderer';

interface StageViewportProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  canvasWidth: number;
  canvasHeight: number;
  screenNaturalSize: { width: number; height: number } | null;
  fps: RecordingFps;
  captureMode: CaptureMode;
  onSelectCaptureMode: (mode: CaptureMode) => void;
  hasScreen: boolean;
  hasCamera: boolean;
  onRequestScreen: (mode?: CaptureMode) => void;
  onStopScreen: () => void;
  onLoadBackgroundFile: (file: File) => void;
  onToggleCamera: () => void;
  cameraConfig: CameraConfig;
  onChangeCameraConfig: (updater: (prev: CameraConfig) => CameraConfig) => void;
  cropRect: CropRect;
  onChangeCropRect: (rect: CropRect) => void;
  isEditingCrop: boolean;
  onSetEditingCrop: (editing: boolean) => void;
  recordingStatus: RecordingStatus;
  countdownSeconds: number;
  subtitleStyle: SubtitleStyleConfig;
  liveSubtitleText: string;
  showSampleSubtitle: boolean;
  sampleSubtitleText: string;
}

type DragType =
  | { kind: 'cam-move'; startClientX: number; startClientY: number; startX: number; startY: number }
  | {
      kind: 'cam-resize';
      corner: 'nw' | 'ne' | 'sw' | 'se';
      startClientX: number;
      startClientY: number;
      startX: number;
      startY: number;
      startW: number;
      startH: number;
    }
  | {
      kind: 'crop-move';
      startClientX: number;
      startClientY: number;
      startRect: CropRect;
    }
  | {
      kind: 'crop-resize';
      handle: 'nw' | 'ne' | 'sw' | 'se' | 'n' | 's' | 'e' | 'w';
      startClientX: number;
      startClientY: number;
      startRect: CropRect;
    };

export const StageViewport: React.FC<StageViewportProps> = ({
  canvasRef,
  canvasWidth,
  canvasHeight,
  screenNaturalSize,
  fps,
  captureMode,
  onSelectCaptureMode,
  hasScreen,
  hasCamera,
  onRequestScreen,
  onStopScreen,
  onLoadBackgroundFile,
  onToggleCamera,
  cameraConfig,
  onChangeCameraConfig,
  cropRect,
  onChangeCropRect,
  isEditingCrop,
  onSetEditingCrop,
  recordingStatus,
  countdownSeconds,
  subtitleStyle,
  liveSubtitleText,
  showSampleSubtitle,
  sampleSubtitleText,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageBoxRef = useRef<HTMLDivElement | null>(null);
  const subtitleOverlayRef = useRef<HTMLCanvasElement | null>(null);
  const bgInputRef = useRef<HTMLInputElement | null>(null);
  const [boxSize, setBoxSize] = useState<{ width: number; height: number }>({
    width: 960,
    height: 540,
  });
  const [dragState, setDragState] = useState<DragType | null>(null);
  const [hoverCam, setHoverCam] = useState(false);

  // Render live subtitle overlay preview (never baked into the recorded canvasRef)
  useEffect(() => {
    const overlay = subtitleOverlayRef.current;
    if (!overlay) return;
    if (overlay.width !== canvasWidth || overlay.height !== canvasHeight) {
      overlay.width = canvasWidth;
      overlay.height = canvasHeight;
    }

    const previewText =
      liveSubtitleText.trim() ||
      (showSampleSubtitle && subtitleStyle.enabled ? sampleSubtitleText.trim() : '');

    let rafId = 0;
    const drawOverlay = () => {
      const ctx = overlay.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, canvasWidth, canvasHeight);
      if (subtitleStyle.enabled && previewText && !isEditingCrop) {
        renderSubtitlesOnCanvas(
          ctx,
          canvasWidth,
          canvasHeight,
          [],
          0,
          subtitleStyle,
          previewText
        );
      }
      if (subtitleStyle.enabled && previewText && subtitleStyle.animation === 'karaoke') {
        rafId = window.requestAnimationFrame(drawOverlay);
      }
    };

    drawOverlay();
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [
    canvasWidth,
    canvasHeight,
    subtitleStyle,
    liveSubtitleText,
    showSampleSubtitle,
    sampleSubtitleText,
    isEditingCrop,
  ]);

  // Measure outer stage well to fit canvas cleanly at exact aspect ratio
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const pad = 28;
      const availW = Math.max(240, rect.width - pad);
      const availH = Math.max(180, rect.height - pad);
      const targetAspect = canvasWidth / Math.max(1, canvasHeight);

      let w = availW;
      let h = w / targetAspect;
      if (h > availH) {
        h = availH;
        w = h * targetAspect;
      }
      setBoxSize({ width: Math.floor(w), height: Math.floor(h) });
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [canvasWidth, canvasHeight]);

  const effectiveAspect = getEffectiveAspect(cameraConfig.maskShape, cameraConfig.aspectRatio);
  const camNormW = cameraConfig.widthRatio;
  const camNormH = (camNormW * canvasWidth) / effectiveAspect / Math.max(1, canvasHeight);

  // Pointer drag handlers for camera & crop
  useEffect(() => {
    if (!dragState) return;

    const handlePointerMove = (e: PointerEvent) => {
      const stage = stageBoxRef.current;
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const dx = (e.clientX - dragState.startClientX) / rect.width;
      const dy = (e.clientY - dragState.startClientY) / rect.height;

      if (dragState.kind === 'cam-move') {
        const nextX = Math.max(0, Math.min(1 - camNormW, dragState.startX + dx));
        const nextY = Math.max(0, Math.min(1 - camNormH, dragState.startY + dy));
        onChangeCameraConfig((prev) => ({ ...prev, x: nextX, y: nextY }));
      } else if (dragState.kind === 'cam-resize') {
        const { corner, startX, startY, startW, startH } = dragState;
        let nextW = startW;
        if (corner === 'se' || corner === 'ne') {
          nextW = startW + dx;
        } else {
          nextW = startW - dx;
        }
        nextW = Math.max(0.1, Math.min(0.65, nextW));
        const nextH = (nextW * canvasWidth) / effectiveAspect / Math.max(1, canvasHeight);

        let nextX = startX;
        let nextY = startY;
        if (corner === 'nw' || corner === 'sw') {
          nextX = startX + (startW - nextW);
        }
        if (corner === 'nw' || corner === 'ne') {
          nextY = startY + (startH - nextH);
        }

        // Clamp inside canvas
        nextX = Math.max(0, Math.min(1 - nextW, nextX));
        nextY = Math.max(0, Math.min(1 - nextH, nextY));

        onChangeCameraConfig((prev) => ({
          ...prev,
          x: nextX,
          y: nextY,
          widthRatio: nextW,
        }));
      } else if (dragState.kind === 'crop-move') {
        const { startRect } = dragState;
        const nx = Math.max(0, Math.min(1 - startRect.width, startRect.x + dx));
        const ny = Math.max(0, Math.min(1 - startRect.height, startRect.y + dy));
        onChangeCropRect({ ...startRect, x: nx, y: ny });
      } else if (dragState.kind === 'crop-resize') {
        const { handle, startRect } = dragState;
        const minSize = 0.08;
        let left = startRect.x;
        let top = startRect.y;
        let right = startRect.x + startRect.width;
        let bottom = startRect.y + startRect.height;

        if (handle.includes('w')) {
          left = Math.max(0, Math.min(right - minSize, startRect.x + dx));
        }
        if (handle.includes('e')) {
          right = Math.min(1, Math.max(left + minSize, startRect.x + startRect.width + dx));
        }
        if (handle.includes('n')) {
          top = Math.max(0, Math.min(bottom - minSize, startRect.y + dy));
        }
        if (handle.includes('s')) {
          bottom = Math.min(1, Math.max(top + minSize, startRect.y + startRect.height + dy));
        }

        onChangeCropRect({
          x: left,
          y: top,
          width: right - left,
          height: bottom - top,
        });
      }
    };

    const handlePointerUp = () => {
      setDragState(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [dragState, camNormW, camNormH, canvasWidth, canvasHeight, effectiveAspect, onChangeCameraConfig, onChangeCropRect]);

  const isBusy = recordingStatus !== 'idle';
  const cropPxW = screenNaturalSize ? Math.round(cropRect.width * screenNaturalSize.width) : canvasWidth;
  const cropPxH = screenNaturalSize ? Math.round(cropRect.height * screenNaturalSize.height) : canvasHeight;

  return (
    <div className="flex-1 min-w-0 flex flex-col bg-[#090B0E]">
      {/* Stage Top Utility Strip */}
      <div className="h-12 shrink-0 border-b border-white/[0.08] bg-[#0F1217] px-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-white/[0.04] border border-white/[0.08] rounded-lg p-0.5">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onSelectCaptureMode('monitor')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                captureMode === 'monitor'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              Pantalla
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onSelectCaptureMode('window')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                captureMode === 'window'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <AppWindow className="w-3.5 h-3.5" />
              Ventana
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onSelectCaptureMode('custom')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                captureMode === 'custom'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Crop className="w-3.5 h-3.5" />
              Área personalizada
            </button>
          </div>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => onRequestScreen()}
            className="px-3 py-1.5 text-xs font-medium rounded-lg bg-white/[0.06] border border-white/[0.10] text-slate-200 hover:bg-white/[0.12] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            {hasScreen ? 'Cambiar fuente' : 'Capturar pantalla'}
          </button>

          {hasScreen && captureMode === 'custom' && !isBusy && (
            <button
              type="button"
              onClick={() => onSetEditingCrop(!isEditingCrop)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                isEditingCrop
                  ? 'bg-emerald-600 border-emerald-500 text-white'
                  : 'bg-blue-600/20 border-blue-500/40 text-blue-300 hover:bg-blue-600/30'
              }`}
            >
              {isEditingCrop ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Aplicar área
                </>
              ) : (
                <>
                  <Crop className="w-3.5 h-3.5" />
                  Editar área
                </>
              )}
            </button>
          )}

          {hasScreen && !isBusy && (
            <button
              type="button"
              onClick={onStopScreen}
              title="Desconectar captura de pantalla"
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Tabular Canvas Output Readout */}
        <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400 font-mono tabular-nums whitespace-nowrap">
          <span>
            {canvasWidth} × {canvasHeight}
          </span>
          <span aria-hidden="true">·</span>
          <span>{fps} fps</span>
        </div>
      </div>

      {/* Stage Canvas Well */}
      <div
        ref={containerRef}
        className="relative flex-1 min-h-0 studio-stage-grid flex items-center justify-center overflow-hidden p-3"
      >
        <div
          ref={stageBoxRef}
          style={{ width: boxSize.width, height: boxSize.height }}
          className="relative rounded-lg overflow-hidden border border-white/[0.10] bg-[#0B0D11] shadow-2xl select-none"
        >
          {/* Live Compositor Canvas */}
          <canvas
            ref={canvasRef}
            className="block w-full h-full"
          />

          {/* Non-destructive Live Subtitle Preview Overlay */}
          <canvas
            ref={subtitleOverlayRef}
            className="pointer-events-none absolute inset-0 z-20 w-full h-full"
          />

          {/* Interactive Camera Drag & Resize Overlay (hidden during crop-edit mode) */}
          {!isEditingCrop && cameraConfig.enabled && hasCamera && (
            <div
              onPointerEnter={() => setHoverCam(true)}
              onPointerLeave={() => setHoverCam(false)}
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setDragState({
                  kind: 'cam-move',
                  startClientX: e.clientX,
                  startClientY: e.clientY,
                  startX: cameraConfig.x,
                  startY: cameraConfig.y,
                });
              }}
              style={{
                left: `${cameraConfig.x * 100}%`,
                top: `${cameraConfig.y * 100}%`,
                width: `${camNormW * 100}%`,
                height: `${camNormH * 100}%`,
              }}
              className={`absolute cursor-move transition-colors ${
                hoverCam || dragState?.kind === 'cam-move' || dragState?.kind === 'cam-resize'
                  ? 'ring-2 ring-blue-500/80 bg-blue-500/[0.04]'
                  : 'ring-1 ring-white/20 hover:ring-blue-500/80'
              }`}
              title="Arrastra para mover la cámara o usa las esquinas para redimensionar"
            >
              {/* Drag center badge on hover */}
              {(hoverCam || dragState?.kind === 'cam-move') && (
                <div className="pointer-events-none absolute left-1.5 top-1.5 px-1.5 py-0.5 rounded bg-slate-950/85 text-[10px] font-medium text-slate-200 flex items-center gap-1">
                  <Move className="w-2.5 h-2.5 text-blue-400" />
                  Cámara
                </div>
              )}

              {/* 4 Corner Resize Handles */}
              {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => {
                const posClass =
                  corner === 'nw'
                    ? '-left-1.5 -top-1.5 cursor-nwse-resize'
                    : corner === 'ne'
                      ? '-right-1.5 -top-1.5 cursor-nesw-resize'
                      : corner === 'sw'
                        ? '-left-1.5 -bottom-1.5 cursor-nesw-resize'
                        : '-right-1.5 -bottom-1.5 cursor-nwse-resize';

                return (
                  <button
                    key={corner}
                    type="button"
                    aria-label={`Redimensionar cámara desde esquina ${corner}`}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setDragState({
                        kind: 'cam-resize',
                        corner,
                        startClientX: e.clientX,
                        startClientY: e.clientY,
                        startX: cameraConfig.x,
                        startY: cameraConfig.y,
                        startW: camNormW,
                        startH: camNormH,
                      });
                    }}
                    className={`absolute w-3.5 h-3.5 rounded-sm bg-white border-2 border-blue-600 shadow-sm transition-opacity ${posClass} ${
                      hoverCam || dragState ? 'opacity-100' : 'opacity-65'
                    }`}
                  />
                );
              })}
            </div>
          )}

          {/* Custom Area Interactive Crop Overlay */}
          {isEditingCrop && hasScreen && (
            <div className="absolute inset-0">
              {/* Dimmed regions around crop box */}
              <div
                className="absolute inset-x-0 top-0 bg-black/65 pointer-events-none"
                style={{ height: `${cropRect.y * 100}%` }}
              />
              <div
                className="absolute inset-x-0 bottom-0 bg-black/65 pointer-events-none"
                style={{ height: `${(1 - cropRect.y - cropRect.height) * 100}%` }}
              />
              <div
                className="absolute left-0 bg-black/65 pointer-events-none"
                style={{
                  top: `${cropRect.y * 100}%`,
                  height: `${cropRect.height * 100}%`,
                  width: `${cropRect.x * 100}%`,
                }}
              />
              <div
                className="absolute right-0 bg-black/65 pointer-events-none"
                style={{
                  top: `${cropRect.y * 100}%`,
                  height: `${cropRect.height * 100}%`,
                  width: `${(1 - cropRect.x - cropRect.width) * 100}%`,
                }}
              />

              {/* Active Crop Rectangle */}
              <div
                onPointerDown={(e) => {
                  e.preventDefault();
                  setDragState({
                    kind: 'crop-move',
                    startClientX: e.clientX,
                    startClientY: e.clientY,
                    startRect: cropRect,
                  });
                }}
                style={{
                  left: `${cropRect.x * 100}%`,
                  top: `${cropRect.y * 100}%`,
                  width: `${cropRect.width * 100}%`,
                  height: `${cropRect.height * 100}%`,
                }}
                className="absolute border-2 border-blue-400 cursor-move"
              >
                {/* Rule-of-thirds subtle hairlines */}
                <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                  <div className="border-r border-b border-white/15" />
                  <div className="border-r border-b border-white/15" />
                  <div className="border-b border-white/15" />
                  <div className="border-r border-b border-white/15" />
                  <div className="border-r border-b border-white/15" />
                  <div className="border-b border-white/15" />
                  <div className="border-r border-white/15" />
                  <div className="border-r border-white/15" />
                  <div />
                </div>

                {/* Dimensions & Quick Apply Toolbar */}
                <div
                  onPointerDown={(e) => e.stopPropagation()}
                  className="absolute left-2 top-2 flex items-center gap-2 bg-slate-950/90 border border-white/15 rounded-md px-2.5 py-1 text-xs shadow-lg"
                >
                  <span className="font-mono tabular-nums text-slate-200">
                    {cropPxW} × {cropPxH} px
                  </span>
                  <button
                    type="button"
                    onClick={() => onChangeCropRect({ x: 0.1, y: 0.1, width: 0.8, height: 0.8 })}
                    className="text-slate-400 hover:text-white cursor-pointer"
                    title="Restablecer recorte"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetEditingCrop(false)}
                    className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-medium cursor-pointer"
                  >
                    Aplicar
                  </button>
                </div>

                {/* 8 Crop Resize Handles */}
                {(
                  [
                    { h: 'nw', cls: '-left-1.5 -top-1.5 cursor-nwse-resize' },
                    { h: 'ne', cls: '-right-1.5 -top-1.5 cursor-nesw-resize' },
                    { h: 'sw', cls: '-left-1.5 -bottom-1.5 cursor-nesw-resize' },
                    { h: 'se', cls: '-right-1.5 -bottom-1.5 cursor-nwse-resize' },
                    { h: 'n', cls: 'left-1/2 -translate-x-1/2 -top-1.5 cursor-ns-resize' },
                    { h: 's', cls: 'left-1/2 -translate-x-1/2 -bottom-1.5 cursor-ns-resize' },
                    { h: 'w', cls: '-left-1.5 top-1/2 -translate-y-1/2 cursor-ew-resize' },
                    { h: 'e', cls: '-right-1.5 top-1/2 -translate-y-1/2 cursor-ew-resize' },
                  ] as const
                ).map(({ h, cls }) => (
                  <button
                    key={h}
                    type="button"
                    aria-label={`Ajustar borde ${h} del área`}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setDragState({
                        kind: 'crop-resize',
                        handle: h,
                        startClientX: e.clientX,
                        startClientY: e.clientY,
                        startRect: cropRect,
                      });
                    }}
                    className={`absolute w-3 h-3 rounded-sm bg-blue-400 border border-slate-950 ${cls}`}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Empty Stage Prompt when neither screen nor camera is connected */}
          {!hasScreen && (!hasCamera || !cameraConfig.enabled) && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center bg-[#0C0E12]/90">
              <h2 className="font-display text-xl font-semibold text-slate-100 max-w-md text-balance">
                Prepara tu escena de grabación
              </h2>
              <p className="mt-2 text-sm text-slate-400 max-w-md leading-relaxed">
                Elige capturar una pantalla completa, una ventana o un área personalizada, y combina tu cámara con máscaras geométricas y audio del equipo.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => onRequestScreen()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-semibold text-white transition-colors cursor-pointer"
                >
                  <Monitor className="w-4 h-4" />
                  Elegir pantalla o ventana
                </button>
                <button
                  type="button"
                  onClick={onToggleCamera}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white/[0.06] border border-white/[0.12] hover:bg-white/[0.12] text-sm font-medium text-slate-100 transition-colors cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  Activar cámara
                </button>
                <button
                  type="button"
                  onClick={() => bgInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white/[0.04] border border-white/[0.10] hover:bg-white/[0.10] text-sm font-medium text-slate-300 transition-colors cursor-pointer"
                >
                  Cargar vídeo o imagen
                </button>
              </div>
            </div>
          )}

          <input
            ref={bgInputRef}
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

          {/* Countdown Overlay */}
          {recordingStatus === 'countdown' && (
            <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center pointer-events-none">
              <span className="font-mono tabular-nums text-7xl font-bold text-white">
                {countdownSeconds}
              </span>
              <span className="mt-2 text-sm font-medium text-slate-300">
                Preparando grabación...
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
