import React, { useState } from 'react';
import { Download, Film, Loader2, Trash2, Video } from 'lucide-react';
import type { ExportFormat, ExportQuality, RecordedTake } from '../types/studio';
import { EXPORT_FORMATS, exportTakeToFormat, triggerBlobDownload } from '../utils/exporter';
import { formatDuration } from './TransportBar';

interface LibraryExportViewProps {
  takes: RecordedTake[];
  selectedTakeId: string | null;
  onSelectTake: (id: string) => void;
  onRenameTake: (id: string, title: string) => void;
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
  onDeleteTake,
  onBackToStudio,
}) => {
  const [selectedFormat, setSelectedFormat] = useState<ExportFormat>('mp4');
  const [selectedQuality, setSelectedQuality] = useState<ExportQuality>('high');
  const [isExporting, setIsExporting] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [exportError, setExportError] = useState<string | null>(null);
  const [lastSuccessMsg, setLastSuccessMsg] = useState<string | null>(null);

  const activeTake = takes.find((t) => t.id === selectedTakeId) || takes[0] || null;

  const handleExport = async () => {
    if (!activeTake || isExporting) return;
    setIsExporting(true);
    setProgressPct(2);
    setProgressLabel('Iniciando exportación...');
    setExportError(null);
    setLastSuccessMsg(null);

    try {
      const result = await exportTakeToFormat(
        activeTake,
        selectedFormat,
        selectedQuality,
        (pct, label) => {
          setProgressPct(pct);
          setProgressLabel(label);
        }
      );
      triggerBlobDownload(result.blob, result.filename);
      setLastSuccessMsg(
        result.directCopy
          ? `Descargado directamente como ${result.filename}`
          : `Archivo exportado: ${result.filename} (${formatBytes(result.blob.size)})`
      );
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'No se pudo completar la conversión del vídeo.';
      setExportError(
        `Error al exportar a ${selectedFormat.toUpperCase()}: ${message}`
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
          Graba tu pantalla, cámara con máscara y audio desde el estudio. Al detener la grabación aparecerá aquí lista para previsualizar y exportar a MP4, WebM, MOV, MKV, AVI o GIF.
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
      {/* Left: Video Preview & Takes List */}
      <div className="flex-1 min-w-0 flex flex-col min-h-0 overflow-y-auto p-6 space-y-6">
        {activeTake && (
          <div className="space-y-4">
            <div className="rounded-xl overflow-hidden border border-white/[0.08] bg-[#07080B] aspect-video max-h-[52vh] flex items-center justify-center">
              <video
                key={activeTake.id}
                src={activeTake.url}
                controls
                playsInline
                className="w-full h-full object-contain"
              />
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
                      <span>{formatBytes(take.blob.size)}</span>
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

      {/* Right: Direct Multi-Format Export Panel */}
      <aside className="w-full lg:w-[390px] shrink-0 border-t lg:border-t-0 lg:border-l border-white/[0.08] bg-[#12151B] p-6 flex flex-col justify-between gap-6 overflow-y-auto">
        <div className="space-y-6">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-100">
              Exportación directa
            </h2>
            <p className="mt-1 text-xs text-slate-400 leading-relaxed">
              Convierte y descarga tu grabación directamente en tu navegador al formato que necesites.
            </p>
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
            onClick={handleExport}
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
        </div>
      </aside>
    </div>
  );
};
