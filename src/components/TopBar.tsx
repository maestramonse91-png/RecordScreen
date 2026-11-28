import React from 'react';
import type { RecordingStatus } from '../types/studio';

export type WorkspaceTab = 'studio' | 'library';

interface TopBarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  takesCount: number;
  recordingStatus: RecordingStatus;
  onPrimaryAction: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  takesCount,
  recordingStatus,
  onPrimaryAction,
}) => {
  const isActiveRecording = recordingStatus === 'recording' || recordingStatus === 'paused';

  const primaryLabel =
    activeTab === 'library'
      ? 'Volver al estudio'
      : isActiveRecording
        ? 'Detener grabación'
        : recordingStatus === 'countdown'
          ? 'Cancelar cuenta'
          : 'Iniciar grabación';

  return (
    <header className="h-14 shrink-0 border-b border-white/[0.08] bg-[#101318] px-6 flex items-center justify-between gap-8">
      {/* Zone 1: Single text element wordmark */}
      <span className="font-display text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0 select-none">
        Lente Estudio
      </span>

      {/* Zone 2: Clean single-line navigation links */}
      <nav className="flex items-center gap-7" aria-label="Navegación principal">
        <button
          type="button"
          onClick={() => onSelectTab('studio')}
          className={`relative py-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'studio'
              ? 'text-white'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Estudio
          {activeTab === 'studio' && (
            <span className="absolute inset-x-0 bottom-0 h-0.5 bg-blue-500" />
          )}
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('library')}
          className={`relative py-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'library'
              ? 'text-white'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {takesCount > 0 ? `Biblioteca · ${takesCount}` : 'Biblioteca'}
          {activeTab === 'library' && (
            <span className="absolute inset-x-0 bottom-0 h-0.5 bg-blue-500" />
          )}
        </button>
      </nav>

      {/* Zone 3: Single primary action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onPrimaryAction}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'library'
              ? 'bg-slate-100 text-slate-950 hover:bg-white'
              : isActiveRecording
                ? 'bg-rose-600 text-white hover:bg-rose-500'
                : 'bg-rose-600 text-white hover:bg-rose-500'
          }`}
        >
          {primaryLabel}
        </button>
      </div>
    </header>
  );
};
