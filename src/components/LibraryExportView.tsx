import React, { useEffect, useRef, useState } from 'react';
import {
  Captions,
  Download,
  FileText,
  Film,
  Loader2,
  Play,
  Plus,
  Sparkles,
  Trash2,
  Video,
} from 'lucide-react';
import type {
  ExportFormat,
  ExportQuality,
  RecordedTake,
  SubtitleSegment,
  SubtitleStyleConfig,
} from '../types/studio';
import {
  EXPORT_FORMATS,
  exportTakeToFormat,
  triggerBlobDownload,
} from '../utils/exporter';
import { transcribeBlobWithLocalWhisper } from '../utils/speechTranscriber';
import {
  exportSubtitlesToSrt,
  exportSubtitlesToVtt,
  renderSubtitlesOnCanvas,
} from '../utils/subtitleRenderer';
import { SubtitleStyleControls } from './SubtitleStyleControls';
import { formatDuration } from './TransportBar';

interface LibraryExportViewProps {
  takes: RecordedTake[];
  selectedTakeId: string | null;
  onSelectTake: (id: string) => void;
  onRenameTake: (id: string, title: string) => void;
  onUpdateTakeSubtitles: (id: string, subtitles: SubtitleSegment[]) => void;
  onUpdateTakeSubtitleStyle: (
    id: string,
    updater: (prev: SubtitleStyleConfig) => SubtitleStyleConfig
  ) => void;
  onDeleteTake: (id: string) => void;
  onBackToStudio: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(1)} MB`;
}

export const LibraryExportView: React.FC<LibraryExportViewProps> = ({
  takes,
  selectedTakeId,
  onSelectTake,
  onRenameTake,
  onUpdateTakeSubtitles,
  onUpdateTakeSubtitleStyle,
  onDeleteTake,
  onBackToStudio,
}) => {
  const [rightTab, setRightTab] = useState<'subtitles' | 'style' | 'export'>('subtitles');
  const [selectedFormat, setSelectedFormat] = useState<ExportFormat>('webm');
  const [selectedQuality, setSelectedQuality] = useState<ExportQuality>('high');
  const [burnSubtitles, setBurnSubtitles] = useState(true);

  const [isExporting, setIsExporting] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [exportError, setExportError] = useState<string | null>(null);
  const [lastSuccessMsg, setLastSuccessMsg] = useState<string | null>(null);

  const [isTranscribing, setIsTranscribing] = useState(false);
  const [whisperPct, setWhisperPct] = useState(0);
  const [whisperLabel, setWhisperLabel] = useState('');
  const [whisperError, setWhisperError] = useState<string | null>(null);

  const [currentVideoMs, setCurrentVideoMs] = useState(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const previewOverlayRef = useRef<HTMLCanvasElement | null>(null);

  const activeTake = takes.find((t) => t.id === selectedTakeId) || takes[0] || null;

  // Keep subtitle preview canvas synced with video playback & style/segment edits
  useEffect(() => {
    const video = videoRef.current;
    const canvas = previewOverlayRef.current;
    if (!video || !canvas || !activeTake) return;

    const w = Math.max(2, activeTake.width);
    const h = Math.max(2, activeTake.height);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    let rafId = 0;

    const renderFrame = () => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const ms = video.currentTime * 1000;
      ctx.clearRect(0, 0, w, h);
      if (activeTake.subtitleStyle.enabled && activeTake.subtitles.length > 0) {
        renderSubtitlesOnCanvas(
          ctx,
          w,
          h,
          activeTake.subtitles,
          ms,
          activeTake.subtitleStyle
        );
      }
    };

    const tick = () => {
      renderFrame();
      setCurrentVideoMs(video.currentTime * 1000);
      if (!video.paused && !video.ended) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onPlay = () => {
      window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(tick);
    };
    const onPauseOrSeek = () => {
      window.cancelAnimationFrame(rafId);
      renderFrame();
      setCurrentVideoMs(video.currentTime * 1000);
    };

    renderFrame();
    video.addEventListener('play', onPlay);
    video.addEventListener('pause', onPauseOrSeek);
    video.addEventListener('ended', onPauseOrSeek);
    video.addEventListener('seeked', onPauseOrSeek);
    video.addEventListener('timeupdate', onPauseOrSeek);

    return () => {
      window.cancelAnimationFrame(rafId);
      video.removeEventListener('play', onPlay);
      video.removeEventListener('pause', onPauseOrSeek);
      video.removeEventListener('ended', onPauseOrSeek);
      video.removeEventListener('seeked', onPauseOrSeek);
      video.removeEventListener('timeupdate', onPauseOrSeek);
    };
  }, [activeTake, activeTake?.subtitles, activeTake?.subtitleStyle]);

  const handleWhisperTranscribe = async () => {
    if (!activeTake || isTranscribing) return;
    if (!activeTake.hasAudio) {
      setWhisperError('Esta grabación no contiene pista de audio para transcribir.');
      return;
    }

    setIsTranscribing(true);
    setWhisperPct(3);
    setWhisperLabel('Preparando transcripción local...');
    setWhisperError(null);

    try {
      const generated = await transcribeBlobWithLocalWhisper(
        activeTake.blob,
        activeTake.subtitleStyle.language,
        (pct, stage) => {
          setWhisperPct(pct);
          setWhisperLabel(stage);
        }
      );
      onUpdateTakeSubtitles(activeTake.id, generated);
      onUpdateTakeSubtitleStyle(activeTake.id, (prev) => ({
        ...prev,
        enabled: true,
      }));
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo completar la transcripción local.';
      setWhisperError(msg);
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleAddSegment = () => {
    if (!activeTake) return;
    const start = Math.round(currentVideoMs);
    const end = Math.min(
      Math.max(start + 2200, activeTake.durationMs || start + 2500),
      start + 2500
    );
    const nextSeg: SubtitleSegment = {
      id: `seg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      startMs: start,
      endMs: Math.max(start + 600, end),
      text: 'Nuevo subtítulo',
    };
    const nextList = [...activeTake.subtitles, nextSeg].sort(
      (a, b) => a.startMs - b.startMs
    );
    onUpdateTakeSubtitles(activeTake.id, nextList);
    onUpdateTakeSubtitleStyle(activeTake.id, (prev) => ({ ...prev, enabled: true }));
  };

  const handleSegmentChange = (
    segId: string,
    patch: Partial<SubtitleSegment>
  ) => {
    if (!activeTake) return;
    const next = activeTake.subtitles.map((s) =>
      s.id === segId ? { ...s, ...patch } : s
    );
    onUpdateTakeSubtitles(activeTake.id, next);
  };

  const handleDeleteSegment = (segId: string) => {
    if (!activeTake) return;
    onUpdateTakeSubtitles(
      activeTake.id,
      activeTake.subtitles.filter((s) => s.id !== segId)
    );
  };

  const handleSeekTo = (ms: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = Math.max(0, ms / 1000);
    }
  };

  const handleDownloadSubtitleFile = (kind: 'srt' | 'vtt') => {
    if (!activeTake || activeTake.subtitles.length === 0) return;
    const content =
      kind === 'srt'
        ? exportSubtitlesToSrt(activeTake.subtitles)
        : exportSubtitlesToVtt(activeTake.subtitles);
    const blob = new Blob([content], {
      type: kind === 'srt' ? 'application/x-subrip' : 'text/vtt',
    });
    const base =
      activeTake.title
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/gi, '-')
        .replace(/^-+|-+$/g, '') || 'subtitulos';
    triggerBlobDownload(blob, `${base}.${kind}`);
  };

  const handleExport = async (override?: {
    format?: ExportFormat;
    quality?: ExportQuality;
    burn?: boolean;
  }) => {
    if (!activeTake || isExporting) return;
    const fmt = override?.format ?? selectedFormat;
    const qual = override?.quality ?? selectedQuality;
    const shouldBurn =
      (override?.burn ?? burnSubtitles) &&
      activeTake.subtitles.length > 0 &&
      activeTake.subtitleStyle.enabled;

    setIsExporting(true);
    setProgressPct(2);
    setProgressLabel('Iniciando exportación...');
    setExportError(null);
    setLastSuccessMsg(null);

    try {
      const result = await exportTakeToFormat(
        activeTake,
        fmt,
        qual,
        (pct, label) => {
          setProgressPct(pct);
          setProgressLabel(label);
        },
        {
          burnSubtitles: shouldBurn,
        }
      );
      triggerBlobDownload(result.blob, result.filename);
      setLastSuccessMsg(
        result.directCopy
          ? `Descarga instantánea completada: ${result.filename}`
          : `Archivo exportado: ${result.filename} (${formatBytes(result.blob.size)})`
      );
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'No se pudo completar la conversión del vídeo.';
      setExportError(
        `Error al exportar a ${fmt.toUpperCase()}: ${message}`
      );
    } finally {
      setIsExporting(false);
    }
  };

  if (takes.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-[#0C0E12]">
        <div className="w-12 h-12 rounded-xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-center mb-4">
          <Film className="w-6 h-6 text-slate-400" />
        </div>
        <h2 className="font-display text-xl font-semibold text-slate-100">
          Aún no tienes grabaciones
        </h2>
        <p className="mt-2 text-sm text-slate-400 max-w-md leading-relaxed">
          Graba tu pantalla, cámara con máscara y dictado de voz desde el estudio. Al detener la grabación aparecerá aquí lista para editar los subtítulos y exportar a MP4, WebM, MOV, MKV, AVI o GIF.
        </p>
        <button
          type="button"
          onClick={onBackToStudio}
          className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-sm font-semibold text-white transition-colors cursor-pointer"
        >
          <Video className="w-4 h-4" />
          Ir al estudio para grabar
        </button>
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:flex-row bg-[#0C0E12]">
      {/* Left: Video Preview with Live Subtitle Canvas Overlay & Takes List */}
      <div className="flex-1 min-w-0 flex flex-col min-h-0 overflow-y-auto p-6 space-y-6">
        {activeTake && (
          <div className="space-y-4">
            <div className="rounded-xl overflow-hidden border border-white/[0.08] bg-[#07080B] flex items-center justify-center max-h-[54vh]">
              <div
                className="relative max-h-[54vh] max-w-full flex items-center justify-center"
                style={{
                  aspectRatio: `${activeTake.width} / ${activeTake.height}`,
                }}
              >
                <video
                  ref={videoRef}
                  key={activeTake.id}
                  src={activeTake.url}
                  controls
                  playsInline
                  className="w-full h-full block bg-black"
                />
                <canvas
                  ref={previewOverlayRef}
                  className="pointer-events-none absolute inset-0 w-full h-full"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
              <div className="flex-1 min-w-0">
                <input
                  type="text"
                  value={activeTake.title}
                  onChange={(e) => onRenameTake(activeTake.id, e.target.value)}
                  aria-label="Nombre de la grabación"
                  className="w-full bg-transparent font-display text-lg font-semibold text-slate-100 focus:outline-none focus:border-b focus:border-blue-500 pb-0.5"
                />
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
                  <span>{formatDuration(activeTake.durationMs)}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {activeTake.width} × {activeTake.height}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{formatBytes(activeTake.blob.size)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeTake.hasAudio ? 'Con audio' : 'Sin audio'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeTake.subtitles.length} subtítulos</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onDeleteTake(activeTake.id)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/[0.08] bg-white/[0.03] hover:bg-rose-500/10 hover:border-rose-500/30 hover:text-rose-300 text-xs font-medium text-slate-300 transition-colors cursor-pointer shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Eliminar toma
              </button>
            </div>
          </div>
        )}

        {/* Recorded Takes List */}
        <div className="space-y-3">
          <h3 className="text-xs font-semibold text-slate-300">
            Tomas grabadas en esta sesión
          </h3>

          <div className="divide-y divide-white/[0.06] border border-white/[0.08] rounded-xl overflow-hidden bg-[#12151B]">
            {takes.map((take) => {
              const isSelected = activeTake?.id === take.id;
              return (
                <div
                  key={take.id}
                  className={`flex items-center justify-between gap-4 px-4 py-3 transition-colors ${
                    isSelected ? 'bg-blue-600/15' : 'hover:bg-white/[0.03]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectTake(take.id)}
                    className="flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <p
                      className={`text-sm font-medium truncate ${
                        isSelected ? 'text-white' : 'text-slate-200'
                      }`}
                    >
                      {take.title}
                    </p>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
                      <span>{formatDuration(take.durationMs)}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {take.width} × {take.height}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{take.subtitles.length} subtítulos</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteTake(take.id)}
                    title="Eliminar grabación"
                    className="p-2 rounded-md text-slate-500 hover:text-rose-400 hover:bg-white/[0.06] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right: Subtitle Editor, Style Tweaker & Direct Multi-Format Export */}
      <aside className="w-full lg:w-[420px] shrink-0 border-t lg:border-t-0 lg:border-l border-white/[0.08] bg-[#12151B] flex flex-col min-h-0">
        {/* Tabs */}
        <div className="h-12 shrink-0 border-b border-white/[0.08] px-3 flex items-center gap-1">
          <button
            type="button"
            onClick={() => setRightTab('subtitles')}
            className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              rightTab === 'subtitles'
                ? 'bg-white/[0.10] text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Subtítulos
          </button>
          <button
            type="button"
            onClick={() => setRightTab('style')}
            className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              rightTab === 'style'
                ? 'bg-white/[0.10] text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Estilo y efectos
          </button>
          <button
            type="button"
            onClick={() => setRightTab('export')}
            className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              rightTab === 'export'
                ? 'bg-white/[0.10] text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Exportar
          </button>
        </div>

        {/* Tab Body */}
        {rightTab === 'subtitles' && activeTake && (
          <div className="flex-1 min-h-0 flex flex-col">
            {/* Subtitle Actions Toolbar */}
            <div className="p-4 border-b border-white/[0.08] space-y-3 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-200 flex items-center gap-2">
                  <Captions className="w-4 h-4 text-blue-400" />
                  Editor de subtítulos
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateTakeSubtitleStyle(activeTake.id, (prev) => ({
                      ...prev,
                      enabled: !prev.enabled,
                    }))
                  }
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                    activeTake.subtitleStyle.enabled
                      ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/30'
                      : 'bg-white/[0.06] text-slate-400 border border-white/[0.08]'
                  }`}
                >
                  {activeTake.subtitleStyle.enabled ? 'Visibles' : 'Ocultos'}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isTranscribing || !activeTake.hasAudio}
                  onClick={handleWhisperTranscribe}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-xs font-medium text-blue-200 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  title="Ejecuta el modelo Whisper directamente en tu navegador sin APIs externas"
                >
                  {isTranscribing ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Transcribiendo...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      {activeTake.subtitles.length > 0
                        ? 'Re-transcribir (Whisper local)'
                        : 'Transcribir con Whisper local'}
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleAddSegment}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.10] text-xs font-medium text-slate-100 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Añadir
                </button>
              </div>

              {isTranscribing && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-300 truncate">{whisperLabel}</span>
                    <span className="font-mono tabular-nums text-blue-400">
                      {whisperPct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                    <div
                      className="h-full bg-blue-500 transition-[width] duration-150"
                      style={{ width: `${whisperPct}%` }}
                    />
                  </div>
                </div>
              )}

              {whisperError && (
                <p className="text-[11px] text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-md px-2.5 py-1.5">
                  {whisperError}
                </p>
              )}

              {activeTake.subtitles.length > 0 && (
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-slate-400">
                    Edita el texto o tiempos antes de exportar.
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleDownloadSubtitleFile('srt')}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/[0.04] hover:bg-white/[0.10] border border-white/[0.08] text-[11px] font-mono text-slate-300 cursor-pointer"
                    >
                      <FileText className="w-3 h-3" />
                      .SRT
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadSubtitleFile('vtt')}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/[0.04] hover:bg-white/[0.10] border border-white/[0.08] text-[11px] font-mono text-slate-300 cursor-pointer"
                    >
                      <FileText className="w-3 h-3" />
                      .VTT
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Editable Subtitle Segments */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {activeTake.subtitles.length === 0 ? (
                <div className="py-10 px-4 text-center space-y-2">
                  <p className="text-xs font-medium text-slate-300">
                    No hay subtítulos en esta toma todavía
                  </p>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Pulsa "Transcribir con Whisper local" para generar subtítulos automáticos directamente en tu navegador, o usa "+ Añadir" para crearlos manualmente.
                  </p>
                </div>
              ) : (
                activeTake.subtitles.map((seg, idx) => {
                  const isCurrent =
                    currentVideoMs >= seg.startMs && currentVideoMs <= seg.endMs;
                  return (
                    <div
                      key={seg.id}
                      className={`rounded-lg border p-3 space-y-2 transition-colors ${
                        isCurrent
                          ? 'bg-blue-600/15 border-blue-500/50'
                          : 'bg-white/[0.02] border-white/[0.08]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-slate-400">
                          <span className="text-slate-500">#{idx + 1}</span>
                          <input
                            type="number"
                            step={0.1}
                            min={0}
                            value={Number((seg.startMs / 1000).toFixed(2))}
                            onChange={(e) => {
                              const nextStart = Math.max(
                                0,
                                Math.round(parseFloat(e.target.value || '0') * 1000)
                              );
                              handleSegmentChange(seg.id, {
                                startMs: nextStart,
                                endMs: Math.max(nextStart + 300, seg.endMs),
                              });
                            }}
                            aria-label="Inicio en segundos"
                            className="w-16 px-1.5 py-0.5 rounded bg-[#0C0E12] border border-white/[0.10] text-slate-200 focus:outline-none focus:border-blue-500"
                          />
                          <span>→</span>
                          <input
                            type="number"
                            step={0.1}
                            min={0.1}
                            value={Number((seg.endMs / 1000).toFixed(2))}
                            onChange={(e) => {
                              const nextEnd = Math.max(
                                seg.startMs + 300,
                                Math.round(parseFloat(e.target.value || '0') * 1000)
                              );
                              handleSegmentChange(seg.id, { endMs: nextEnd });
                            }}
                            aria-label="Fin en segundos"
                            className="w-16 px-1.5 py-0.5 rounded bg-[#0C0E12] border border-white/[0.10] text-slate-200 focus:outline-none focus:border-blue-500"
                          />
                          <span>s</span>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleSeekTo(seg.startMs)}
                            title="Ir a este momento en el vídeo"
                            className="p-1 rounded text-slate-400 hover:text-blue-400 hover:bg-white/[0.06] cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSegment(seg.id)}
                            title="Eliminar subtítulo"
                            className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-white/[0.06] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <textarea
                        rows={2}
                        value={seg.text}
                        onChange={(e) =>
                          handleSegmentChange(seg.id, { text: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 rounded-md bg-[#0C0E12] border border-white/[0.08] text-xs text-slate-100 leading-relaxed focus:outline-none focus:border-blue-500 resize-y"
                      />
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {rightTab === 'style' && activeTake && (
          <div className="flex-1 overflow-y-auto">
            <SubtitleStyleControls
              styleConfig={activeTake.subtitleStyle}
              onChange={(updater) =>
                onUpdateTakeSubtitleStyle(activeTake.id, updater)
              }
            />
          </div>
        )}

        {rightTab === 'export' && activeTake && (
          <div className="flex-1 overflow-y-auto p-6 flex flex-col justify-between gap-6">
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-100">
                  Exportación de vídeo
                </h2>
                <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                  {burnSubtitles && activeTake.subtitles.length > 0 && activeTake.subtitleStyle.enabled
                    ? 'Al incrustar subtítulos se renderiza cada fotograma con aceleración por GPU (WebCodecs) para incluir tus estilos y efectos.'
                    : 'Sin incrustación en los píxeles, el formato nativo WebM se descarga al instante sin recodificar.'}
                </p>
              </div>

              {/* Burn-in Subtitles Option */}
              <div className="p-3.5 rounded-lg border border-white/[0.08] bg-white/[0.02] space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-200">
                      Incrustar subtítulos al exportar
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {activeTake.subtitles.length > 0
                        ? `${activeTake.subtitles.length} bloques · ${
                            burnSubtitles && activeTake.subtitleStyle.enabled
                              ? 'Renderizado por GPU'
                              : 'Desactivado (descarga rápida)'
                          }`
                        : 'No hay subtítulos en esta toma.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={activeTake.subtitles.length === 0 || isExporting}
                    onClick={() => setBurnSubtitles((v) => !v)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 ${
                      burnSubtitles && activeTake.subtitles.length > 0
                        ? 'bg-blue-600 text-white'
                        : 'bg-white/[0.06] text-slate-400 border border-white/[0.08]'
                    }`}
                  >
                    {burnSubtitles && activeTake.subtitles.length > 0 ? 'Sí' : 'No'}
                  </button>
                </div>
                {activeTake.subtitles.length > 0 &&
                  burnSubtitles &&
                  activeTake.subtitleStyle.enabled && (
                    <p className="text-[11px] text-slate-400 leading-snug pt-1 border-t border-white/[0.06]">
                      Incrustar texto estilizado reescribe el vídeo fotograma a fotograma. Si prefieres descarga inmediata, desactiva esta opción o exporta el archivo .SRT/.VTT aparte.
                    </p>
                  )}
              </div>

              {/* Format Selection */}
              <div className="space-y-2">
                <span className="block text-xs font-medium text-slate-300">
                  Formato de salida
                </span>
                <div className="space-y-1.5">
                  {EXPORT_FORMATS.map((fmt) => {
                    const active = selectedFormat === fmt.id;
                    return (
                      <button
                        key={fmt.id}
                        type="button"
                        disabled={isExporting}
                        onClick={() => setSelectedFormat(fmt.id)}
                        className={`w-full text-left px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer disabled:opacity-60 ${
                          active
                            ? 'bg-blue-600/20 border-blue-500 text-white'
                            : 'bg-white/[0.02] border-white/[0.08] text-slate-300 hover:bg-white/[0.05]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold">{fmt.label}</span>
                          <span className="font-mono text-[11px] text-slate-400 uppercase">
                            .{fmt.extension}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-400 leading-snug">
                          {fmt.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quality Selection */}
              <div className="space-y-2">
                <span className="block text-xs font-medium text-slate-300">
                  Calidad y compresión
                </span>
                <div className="grid grid-cols-3 gap-1.5 bg-white/[0.04] border border-white/[0.08] rounded-lg p-1">
                  {(
                    [
                      { id: 'high', label: 'Alta' },
                      { id: 'balanced', label: 'Equilibrada' },
                      { id: 'compact', label: 'Compacta' },
                    ] as Array<{ id: ExportQuality; label: string }>
                  ).map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      disabled={isExporting}
                      onClick={() => setSelectedQuality(q.id)}
                      className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer disabled:opacity-60 ${
                        selectedQuality === q.id
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {q.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Export Trigger & Live Progress */}
            <div className="space-y-3 pt-4 border-t border-white/[0.08]">
              {isExporting && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300 truncate">{progressLabel}</span>
                    <span className="font-mono tabular-nums text-blue-400 font-semibold">
                      {progressPct}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-white/[0.08] overflow-hidden">
                    <div
                      className="h-full bg-blue-500 transition-[width] duration-150"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              )}

              {exportError && (
                <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
                  {exportError}
                </p>
              )}

              {lastSuccessMsg && !isExporting && (
                <p className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2">
                  {lastSuccessMsg}
                </p>
              )}

              <button
                type="button"
                disabled={!activeTake || isExporting}
                onClick={() => handleExport()}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:bg-white/[0.08] disabled:text-slate-500 text-sm font-semibold text-white transition-colors cursor-pointer"
              >
                {isExporting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Exportando vídeo...
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    Exportar y descargar .{selectedFormat}
                  </>
                )}
              </button>

              {activeTake.subtitles.length > 0 &&
                burnSubtitles &&
                activeTake.subtitleStyle.enabled &&
                !isExporting && (
                  <button
                    type="button"
                    onClick={() =>
                      handleExport({
                        format: activeTake.mimeType.includes('mp4') ? 'mp4' : 'webm',
                        quality: 'high',
                        burn: false,
                      })
                    }
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] text-xs font-medium text-slate-300 transition-colors cursor-pointer"
                  >
                    Descarga instantánea sin incrustar (
                    {activeTake.mimeType.includes('mp4') ? '.mp4' : '.webm'})
                  </button>
                )}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};
