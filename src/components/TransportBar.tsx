import React from 'react';
import { Circle, Pause, Play, Square } from 'lucide-react';
import type { RecordingFps, RecordingQuality, RecordingStatus } from '../types/studio';

interface TransportBarProps {
  status: RecordingStatus;
  elapsedMs: number;
  countdownSeconds: number;
  useCountdown: boolean;
  onToggleCountdown: () => void;
  quality: RecordingQuality;
  onChangeQuality: (q: RecordingQuality) => void;
  fps: RecordingFps;
  onChangeFps: (fps: RecordingFps) => void;
  canRecord: boolean;
  onStart: () => void;
  onPauseToggle: () => void;
  onStop: () => void;
}

export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hours > 0) {
    return `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export const TransportBar: React.FC<TransportBarProps> = ({
  status,
  elapsedMs,
  countdownSeconds,
  useCountdown,
  onToggleCountdown,
  quality,
  onChangeQuality,
  fps,
  onChangeFps,
  canRecord,
  onStart,
  onPauseToggle,
  onStop,
}) => {
  const isRecording = status === 'recording';
  const isPaused = status === 'paused';
  const isCountdown = status === 'countdown';
  const isBusy = isRecording || isPaused || isCountdown;

  const statusText = isRecording
    ? 'Grabando'
    : isPaused
      ? 'Pausado'
      : isCountdown
        ? `Iniciando en ${countdownSeconds} s`
        : 'Listo para grabar';

  return (
    <div className="h-16 shrink-0 border-t border-white/[0.08] bg-[#101318] px-5 flex items-center justify-between gap-4">
      {/* Left: Live timer & genuine state indicator */}
      <div className="flex items-center gap-4 min-w-[200px]">
        <div className="flex items-center gap-2">
          {isRecording && (
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500 animate-pulse" aria-hidden="true" />
          )}
          {isPaused && (
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" aria-hidden="true" />
          )}
          {isCountdown && (
            <span className="h-2.5 w-2.5 rounded-full bg-blue-500" aria-hidden="true" />
          )}
          {status === 'idle' && (
            <span className="h-2.5 w-2.5 rounded-full bg-slate-600" aria-hidden="true" />
          )}
          <span
            className={`text-xs font-medium whitespace-nowrap ${
              isRecording
                ? 'text-rose-400'
                : isPaused
                  ? 'text-amber-400'
                  : isCountdown
                    ? 'text-blue-400'
                    : 'text-slate-400'
            }`}
          >
            {statusText}
          </span>
        </div>

        <span className="text-slate-700" aria-hidden="true">
          |
        </span>

        <span className="font-mono tabular-nums text-lg font-semibold text-slate-100 tracking-tight">
          {formatDuration(elapsedMs)}
        </span>
      </div>

      {/* Center: Primary transport controls */}
      <div className="flex items-center gap-2.5">
        {status === 'idle' ? (
          <button
            type="button"
            onClick={onStart}
            disabled={!canRecord}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              canRecord
                ? 'bg-rose-600 text-white hover:bg-rose-500'
                : 'bg-white/[0.06] text-slate-500 cursor-not-allowed'
            }`}
          >
            <Circle className="w-3.5 h-3.5 fill-current" />
            Grabar
          </button>
        ) : isCountdown ? (
          <button
            type="button"
            onClick={onStop}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-white/[0.08] text-slate-100 hover:bg-white/[0.14] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
            Cancelar
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={onPauseToggle}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isPaused
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25'
                  : 'bg-white/[0.06] border-white/[0.10] text-slate-100 hover:bg-white/[0.12]'
              }`}
            >
              {isPaused ? (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Reanudar
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5 fill-current" />
                  Pausar
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onStop}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-rose-600 text-white hover:bg-rose-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              Detener
            </button>
          </>
        )}
      </div>

      {/* Right: Output quality & countdown toggles */}
      <div className="hidden lg:flex items-center gap-3 shrink-0">
        <button
          type="button"
          disabled={isBusy}
          onClick={onToggleCountdown}
          className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
            useCountdown
              ? 'bg-blue-600/20 border-blue-500/40 text-blue-300'
              : 'bg-white/[0.04] border-white/[0.08] text-slate-400 hover:text-slate-200'
          }`}
          title="Cuenta regresiva antes de comenzar a grabar"
        >
          Cuenta: {useCountdown ? '3 s' : '0 s'}
        </button>

        <div className="flex items-center bg-white/[0.04] border border-white/[0.08] rounded-md p-0.5">
          {(['720p', '1080p', 'native'] as RecordingQuality[]).map((q) => (
            <button
              key={q}
              type="button"
              disabled={isBusy}
              onClick={() => onChangeQuality(q)}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                quality === q
                  ? 'bg-white/[0.12] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {q === 'native' ? 'Nativa' : q}
            </button>
          ))}
        </div>

        <div className="flex items-center bg-white/[0.04] border border-white/[0.08] rounded-md p-0.5">
          {([30, 60] as RecordingFps[]).map((rate) => (
            <button
              key={rate}
              type="button"
              disabled={isBusy}
              onClick={() => onChangeFps(rate)}
              className={`px-2.5 py-1 text-xs font-mono tabular-nums font-medium rounded transition-colors whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                fps === rate
                  ? 'bg-white/[0.12] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {rate} fps
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
