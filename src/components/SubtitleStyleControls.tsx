import React from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Mic,
  Sparkles,
  Type,
} from 'lucide-react';
import type {
  SubtitleAnimation,
  SubtitleHighlightMode,
  SubtitlePositionPreset,
  SubtitleStyleConfig,
  TranscriptionEngine,
} from '../types/studio';
import { isWebSpeechSupported } from '../utils/speechTranscriber';
import {
  SUBTITLE_FONT_OPTIONS,
  SUBTITLE_LANGUAGE_OPTIONS,
  SUBTITLE_PRESETS,
} from '../utils/subtitleRenderer';

interface SubtitleStyleControlsProps {
  styleConfig: SubtitleStyleConfig;
  onChange: (updater: (prev: SubtitleStyleConfig) => SubtitleStyleConfig) => void;
  /** Shows transcription engine, language, and live preview / test dictation controls (pre-recording) */
  showCaptureOptions?: boolean;
  isTestingDictation?: boolean;
  onToggleTestDictation?: () => void;
  samplePreviewText?: string;
  onChangeSamplePreviewText?: (text: string) => void;
}

const COLOR_SWATCHES = [
  '#FFFFFF',
  '#FACC15',
  '#38BDF8',
  '#F472B6',
  '#34D399',
  '#FB7185',
  '#090B0E',
];

export const SubtitleStyleControls: React.FC<SubtitleStyleControlsProps> = ({
  styleConfig,
  onChange,
  showCaptureOptions = false,
  isTestingDictation = false,
  onToggleTestDictation,
  samplePreviewText = '',
  onChangeSamplePreviewText,
}) => {
  const webSpeechOk = isWebSpeechSupported();

  const update = (patch: Partial<SubtitleStyleConfig>) => {
    onChange((prev) => ({ ...prev, ...patch }));
  };

  return (
    <div className="divide-y divide-white/[0.08]">
      {/* Capture / Transcription Engine Controls (Studio pre-recording) */}
      {showCaptureOptions && (
        <section className="p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-200 flex items-center gap-2">
              <Mic className="w-3.5 h-3.5 text-blue-400" />
              Subtítulos por voz
            </h3>
            <button
              type="button"
              onClick={() => update({ enabled: !styleConfig.enabled })}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                styleConfig.enabled
                  ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/30'
                  : 'bg-white/[0.06] text-slate-400 border border-white/[0.08]'
              }`}
            >
              {styleConfig.enabled ? 'Activos' : 'Desactivados'}
            </button>
          </div>

          <div>
            <span className="block text-[11px] text-slate-400 mb-1.5">
              Motor de transcripción (sin APIs externas)
            </span>
            <div className="grid grid-cols-2 gap-1 bg-white/[0.04] border border-white/[0.08] rounded-lg p-1">
              {(
                [
                  { id: 'webspeech', label: 'Dictado en vivo' },
                  { id: 'whisper-local', label: 'Whisper local' },
                ] as Array<{ id: TranscriptionEngine; label: string }>
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => update({ engine: item.id, enabled: true })}
                  className={`py-1.5 px-2 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    styleConfig.engine === item.id
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500 leading-snug">
              {styleConfig.engine === 'webspeech'
                ? webSpeechOk
                  ? 'Usa el dictado nativo de Chrome/Chromium en tiempo real. Al terminar podrás editar cada frase.'
                  : 'Tu navegador no expone Web Speech API; usa Whisper local para transcribir automáticamente en el navegador.'
                : 'Descarga y ejecuta el modelo Whisper directamente en tu navegador al detener la grabación.'}
            </p>
          </div>

          <div>
            <label
              htmlFor="subtitle-lang-select"
              className="block text-[11px] text-slate-400 mb-1.5"
            >
              Idioma hablado
            </label>
            <select
              id="subtitle-lang-select"
              value={styleConfig.language}
              onChange={(e) => update({ language: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#0C0E12] border border-white/[0.10] text-xs text-slate-100 focus:outline-none focus:border-blue-500"
            >
              {SUBTITLE_LANGUAGE_OPTIONS.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>

          {onChangeSamplePreviewText && (
            <div>
              <label
                htmlFor="subtitle-sample-input"
                className="block text-[11px] text-slate-400 mb-1.5"
              >
                Texto de prueba en vista previa
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="subtitle-sample-input"
                  type="text"
                  value={samplePreviewText}
                  onChange={(e) => onChangeSamplePreviewText(e.target.value)}
                  placeholder="Vista previa de subtítulos..."
                  className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-[#0C0E12] border border-white/[0.10] text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                />
                {onToggleTestDictation && webSpeechOk && (
                  <button
                    type="button"
                    onClick={onToggleTestDictation}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                      isTestingDictation
                        ? 'bg-rose-600 border-rose-500 text-white'
                        : 'bg-white/[0.06] border-white/[0.10] text-slate-200 hover:bg-white/[0.12]'
                    }`}
                  >
                    {isTestingDictation ? 'Parar prueba' : 'Probar voz'}
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Quick Style Presets */}
      <section className="p-5 space-y-3">
        <h3 className="text-xs font-semibold text-slate-200 flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-blue-400" />
          Estilos rápidos
        </h3>
        <div className="grid grid-cols-2 gap-1.5">
          {SUBTITLE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => update(preset.patch)}
              className="px-2.5 py-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-left text-[11px] font-medium text-slate-200 transition-colors truncate cursor-pointer"
            >
              {preset.name}
            </button>
          ))}
        </div>
      </section>

      {/* Position & Alignment */}
      <section className="p-5 space-y-3.5">
        <h3 className="text-xs font-semibold text-slate-200">Posición y bloque</h3>

        <div className="grid grid-cols-4 gap-1 bg-white/[0.04] border border-white/[0.08] rounded-lg p-1">
          {(
            [
              { id: 'top', label: 'Arriba' },
              { id: 'middle', label: 'Centro' },
              { id: 'bottom', label: 'Abajo' },
              { id: 'custom', label: 'Libre' },
            ] as Array<{ id: SubtitlePositionPreset; label: string }>
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                const y =
                  p.id === 'top'
                    ? 14
                    : p.id === 'middle'
                      ? 50
                      : p.id === 'bottom'
                        ? 84
                        : styleConfig.positionY;
                update({ positionPreset: p.id, positionY: y });
              }}
              className={`py-1.5 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                styleConfig.positionPreset === p.id
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div>
          <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
            <span>Posición vertical</span>
            <span className="font-mono tabular-nums text-slate-200">
              {styleConfig.positionY}%
            </span>
          </div>
          <input
            type="range"
            min={8}
            max={92}
            step={1}
            value={styleConfig.positionY}
            onChange={(e) =>
              update({
                positionPreset: 'custom',
                positionY: parseInt(e.target.value, 10),
              })
            }
            className="w-full studio-slider"
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
            <span>Posición horizontal</span>
            <span className="font-mono tabular-nums text-slate-200">
              {styleConfig.positionX}%
            </span>
          </div>
          <input
            type="range"
            min={15}
            max={85}
            step={1}
            value={styleConfig.positionX}
            onChange={(e) => update({ positionX: parseInt(e.target.value, 10) })}
            className="w-full studio-slider"
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
            <span>Ancho máximo del texto</span>
            <span className="font-mono tabular-nums text-slate-200">
              {styleConfig.maxWidthPct}%
            </span>
          </div>
          <input
            type="range"
            min={40}
            max={95}
            step={1}
            value={styleConfig.maxWidthPct}
            onChange={(e) => update({ maxWidthPct: parseInt(e.target.value, 10) })}
            className="w-full studio-slider"
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
            <span>Máximo de filas</span>
            <span className="font-mono tabular-nums text-slate-200">
              {styleConfig.maxLines} {styleConfig.maxLines === 1 ? 'fila' : 'filas'}
            </span>
          </div>
          <div className="grid grid-cols-5 gap-1 bg-white/[0.04] border border-white/[0.08] rounded-lg p-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => update({ maxLines: n })}
                className={`py-1 text-xs font-mono tabular-nums rounded-md transition-colors cursor-pointer ${
                  styleConfig.maxLines === n
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-[11px] text-slate-400">Alineación</span>
          <div className="flex items-center gap-1 bg-white/[0.04] border border-white/[0.08] rounded-md p-0.5">
            {(
              [
                { id: 'left', Icon: AlignLeft },
                { id: 'center', Icon: AlignCenter },
                { id: 'right', Icon: AlignRight },
              ] as const
            ).map(({ id, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => update({ align: id })}
                className={`p-1.5 rounded transition-colors cursor-pointer ${
                  styleConfig.align === id
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Typography & Font Styles */}
      <section className="p-5 space-y-3.5">
        <h3 className="text-xs font-semibold text-slate-200 flex items-center gap-2">
          <Type className="w-3.5 h-3.5 text-blue-400" />
          Fuente y tamaño
        </h3>

        <div>
          <label
            htmlFor="subtitle-font-select"
            className="block text-[11px] text-slate-400 mb-1.5"
          >
            Familia tipográfica
          </label>
          <select
            id="subtitle-font-select"
            value={styleConfig.fontFamily}
            onChange={(e) => update({ fontFamily: e.target.value })}
            className="w-full px-3 py-2 rounded-lg bg-[#0C0E12] border border-white/[0.10] text-xs text-slate-100 focus:outline-none focus:border-blue-500"
          >
            {SUBTITLE_FONT_OPTIONS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
            <span>Tamaño</span>
            <span className="font-mono tabular-nums text-slate-200">
              {styleConfig.fontSize} px
            </span>
          </div>
          <input
            type="range"
            min={24}
            max={96}
            step={2}
            value={styleConfig.fontSize}
            onChange={(e) => update({ fontSize: parseInt(e.target.value, 10) })}
            className="w-full studio-slider"
          />
        </div>

        <div className="grid grid-cols-3 gap-1 bg-white/[0.04] border border-white/[0.08] rounded-lg p-1">
          {(
            [
              { id: '500', label: 'Normal' },
              { id: '700', label: 'Negrita' },
              { id: '800', label: 'Extra' },
            ] as const
          ).map((w) => (
            <button
              key={w.id}
              type="button"
              onClick={() => update({ fontWeight: w.id })}
              className={`py-1.5 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                styleConfig.fontWeight === w.id
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {w.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => update({ italic: !styleConfig.italic })}
            className={`py-1.5 rounded-lg border text-xs font-medium italic transition-colors cursor-pointer ${
              styleConfig.italic
                ? 'bg-blue-600/20 border-blue-500 text-blue-200'
                : 'bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-slate-200'
            }`}
          >
            Cursiva
          </button>
          <button
            type="button"
            onClick={() => update({ uppercase: !styleConfig.uppercase })}
            className={`py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
              styleConfig.uppercase
                ? 'bg-blue-600/20 border-blue-500 text-blue-200'
                : 'bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-slate-200'
            }`}
          >
            MAYÚSCULAS
          </button>
        </div>

        <div>
          <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
            <span>Espaciado entre letras</span>
            <span className="font-mono tabular-nums text-slate-200">
              {styleConfig.letterSpacing} px
            </span>
          </div>
          <input
            type="range"
            min={-2}
            max={10}
            step={0.5}
            value={styleConfig.letterSpacing}
            onChange={(e) => update({ letterSpacing: parseFloat(e.target.value) })}
            className="w-full studio-slider"
          />
        </div>
      </section>

      {/* Color & Gradients */}
      <section className="p-5 space-y-3.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-slate-200">Color y degradado</h3>
          <button
            type="button"
            onClick={() => update({ gradientEnabled: !styleConfig.gradientEnabled })}
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
              styleConfig.gradientEnabled
                ? 'bg-blue-600/20 text-blue-300 border border-blue-500/40'
                : 'bg-white/[0.06] text-slate-400 border border-white/[0.08]'
            }`}
          >
            {styleConfig.gradientEnabled ? 'Degradado ON' : 'Color sólido'}
          </button>
        </div>

        {!styleConfig.gradientEnabled ? (
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {COLOR_SWATCHES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => update({ textColor: c })}
                  style={{ backgroundColor: c }}
                  className={`w-5 h-5 rounded-full border cursor-pointer ${
                    styleConfig.textColor.toUpperCase() === c
                      ? 'border-blue-400 ring-2 ring-blue-500/40 scale-110'
                      : 'border-white/25'
                  }`}
                />
              ))}
            </div>
            <input
              type="color"
              value={styleConfig.textColor}
              onChange={(e) => update({ textColor: e.target.value })}
              aria-label="Color personalizado del texto"
              className="w-7 h-7 rounded bg-transparent border border-white/15 cursor-pointer"
            />
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <label className="flex items-center justify-between gap-2 bg-white/[0.03] border border-white/[0.08] rounded-lg px-2.5 py-1.5 text-[11px] text-slate-300 cursor-pointer">
                <span>Inicio</span>
                <input
                  type="color"
                  value={styleConfig.gradientColorStart}
                  onChange={(e) => update({ gradientColorStart: e.target.value })}
                  className="w-6 h-6 rounded bg-transparent border-0 cursor-pointer"
                />
              </label>
              <label className="flex items-center justify-between gap-2 bg-white/[0.03] border border-white/[0.08] rounded-lg px-2.5 py-1.5 text-[11px] text-slate-300 cursor-pointer">
                <span>Fin</span>
                <input
                  type="color"
                  value={styleConfig.gradientColorEnd}
                  onChange={(e) => update({ gradientColorEnd: e.target.value })}
                  className="w-6 h-6 rounded bg-transparent border-0 cursor-pointer"
                />
              </label>
            </div>
            <div>
              <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
                <span>Ángulo del degradado</span>
                <span className="font-mono tabular-nums text-slate-200">
                  {styleConfig.gradientAngle}°
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={360}
                step={15}
                value={styleConfig.gradientAngle}
                onChange={(e) => update({ gradientAngle: parseInt(e.target.value, 10) })}
                className="w-full studio-slider"
              />
            </div>
          </div>
        )}
      </section>

      {/* Fondo y Resaltado por palabra */}
      <section className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-slate-200">
            Fondo de subtítulos
          </h3>
          <button
            type="button"
            onClick={() =>
              update({
                highlightBgOpacity: styleConfig.highlightBgOpacity > 0.01 ? 0 : 0.72,
              })
            }
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
              styleConfig.highlightBgOpacity > 0.01
                ? 'bg-blue-600/20 text-blue-300 border border-blue-500/40'
                : 'bg-white/[0.06] text-slate-400 border border-white/[0.08]'
            }`}
          >
            {styleConfig.highlightBgOpacity > 0.01 ? 'Con fondo' : 'Transparente'}
          </button>
        </div>

        <div className="space-y-2.5">
          <div>
            <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
              <span>Opacidad del fondo (0% = sin fondo)</span>
              <span className="font-mono tabular-nums text-slate-200">
                {Math.round(styleConfig.highlightBgOpacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={styleConfig.highlightBgOpacity}
              onChange={(e) =>
                update({ highlightBgOpacity: parseFloat(e.target.value) })
              }
              className="w-full studio-slider"
            />
          </div>

          {styleConfig.highlightBgOpacity > 0.01 && (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-400">Color de fondo</span>
                <input
                  type="color"
                  value={styleConfig.highlightBgColor}
                  onChange={(e) => update({ highlightBgColor: e.target.value })}
                  className="w-7 h-7 rounded bg-transparent border border-white/15 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                  <span>Redondez del fondo</span>
                  <span className="font-mono tabular-nums text-slate-200">
                    {styleConfig.highlightRadius} px
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={24}
                  step={1}
                  value={styleConfig.highlightRadius}
                  onChange={(e) =>
                    update({ highlightRadius: parseInt(e.target.value, 10) })
                  }
                  className="w-full studio-slider"
                />
              </div>
            </>
          )}
        </div>

        <div className="pt-3 border-t border-white/[0.06] space-y-2.5">
          <span className="block text-xs font-semibold text-slate-200">
            Resaltado por palabra
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'none', label: 'Ninguno' },
                { id: 'pill-word', label: 'Píldora' },
                { id: 'underline-word', label: 'Subrayado' },
              ] as Array<{ id: SubtitleHighlightMode; label: string }>
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => update({ highlightMode: mode.id })}
                className={`py-1.5 px-2 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                  styleConfig.highlightMode === mode.id
                    ? 'bg-blue-600/20 border-blue-500 text-white'
                    : 'bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-slate-200'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          {(styleConfig.highlightMode === 'pill-word' ||
            styleConfig.highlightMode === 'underline-word' ||
            styleConfig.animation === 'karaoke') && (
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-slate-400">Color palabra activa</span>
              <input
                type="color"
                value={styleConfig.highlightActiveColor}
                onChange={(e) => update({ highlightActiveColor: e.target.value })}
                className="w-7 h-7 rounded bg-transparent border border-white/15 cursor-pointer"
              />
            </div>
          )}
        </div>
      </section>

      {/* Text Effects: Outline, Shadow, 3D, Glow */}
      <section className="p-5 space-y-4">
        <h3 className="text-xs font-semibold text-slate-200">Efectos de texto</h3>

        {/* Outline */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-300">Contorno (Outline)</span>
            <button
              type="button"
              onClick={() => update({ outlineEnabled: !styleConfig.outlineEnabled })}
              className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer ${
                styleConfig.outlineEnabled
                  ? 'bg-blue-600/20 text-blue-300 border border-blue-500/40'
                  : 'bg-white/[0.06] text-slate-500 border border-white/[0.08]'
              }`}
            >
              {styleConfig.outlineEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
          {styleConfig.outlineEnabled && (
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={styleConfig.outlineColor}
                onChange={(e) => update({ outlineColor: e.target.value })}
                className="w-7 h-7 rounded bg-transparent border border-white/15 cursor-pointer shrink-0"
              />
              <div className="flex-1">
                <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                  <span>Grosor</span>
                  <span className="font-mono tabular-nums">{styleConfig.outlineWidth} px</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={14}
                  step={1}
                  value={styleConfig.outlineWidth}
                  onChange={(e) => update({ outlineWidth: parseInt(e.target.value, 10) })}
                  className="w-full studio-slider"
                />
              </div>
            </div>
          )}
        </div>

        {/* Drop Shadow */}
        <div className="space-y-2 pt-2 border-t border-white/[0.06]">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-300">Sombra</span>
            <button
              type="button"
              onClick={() => update({ shadowEnabled: !styleConfig.shadowEnabled })}
              className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer ${
                styleConfig.shadowEnabled
                  ? 'bg-blue-600/20 text-blue-300 border border-blue-500/40'
                  : 'bg-white/[0.06] text-slate-500 border border-white/[0.08]'
              }`}
            >
              {styleConfig.shadowEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
          {styleConfig.shadowEnabled && (
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={styleConfig.shadowColor}
                  onChange={(e) => update({ shadowColor: e.target.value })}
                  className="w-7 h-7 rounded bg-transparent border border-white/15 cursor-pointer shrink-0"
                />
                <div className="flex-1">
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                    <span>Desenfoque</span>
                    <span className="font-mono tabular-nums">{styleConfig.shadowBlur} px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={30}
                    step={1}
                    value={styleConfig.shadowBlur}
                    onChange={(e) => update({ shadowBlur: parseInt(e.target.value, 10) })}
                    className="w-full studio-slider"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                    <span>Eje X</span>
                    <span className="font-mono tabular-nums">{styleConfig.shadowOffsetX}</span>
                  </div>
                  <input
                    type="range"
                    min={-12}
                    max={12}
                    step={1}
                    value={styleConfig.shadowOffsetX}
                    onChange={(e) => update({ shadowOffsetX: parseInt(e.target.value, 10) })}
                    className="w-full studio-slider"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                    <span>Eje Y</span>
                    <span className="font-mono tabular-nums">{styleConfig.shadowOffsetY}</span>
                  </div>
                  <input
                    type="range"
                    min={-12}
                    max={12}
                    step={1}
                    value={styleConfig.shadowOffsetY}
                    onChange={(e) => update({ shadowOffsetY: parseInt(e.target.value, 10) })}
                    className="w-full studio-slider"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 3D Extrusion */}
        <div className="space-y-2 pt-2 border-t border-white/[0.06]">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-300">Efecto 3D (Extrusión)</span>
            <button
              type="button"
              onClick={() => update({ effect3dEnabled: !styleConfig.effect3dEnabled })}
              className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer ${
                styleConfig.effect3dEnabled
                  ? 'bg-blue-600/20 text-blue-300 border border-blue-500/40'
                  : 'bg-white/[0.06] text-slate-500 border border-white/[0.08]'
              }`}
            >
              {styleConfig.effect3dEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
          {styleConfig.effect3dEnabled && (
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={styleConfig.effect3dColor}
                  onChange={(e) => update({ effect3dColor: e.target.value })}
                  className="w-7 h-7 rounded bg-transparent border border-white/15 cursor-pointer shrink-0"
                />
                <div className="flex-1">
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                    <span>Profundidad</span>
                    <span className="font-mono tabular-nums">{styleConfig.effect3dDepth} px</span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={14}
                    step={1}
                    value={styleConfig.effect3dDepth}
                    onChange={(e) => update({ effect3dDepth: parseInt(e.target.value, 10) })}
                    className="w-full studio-slider"
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                  <span>Ángulo 3D</span>
                  <span className="font-mono tabular-nums">{styleConfig.effect3dAngle}°</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={360}
                  step={15}
                  value={styleConfig.effect3dAngle}
                  onChange={(e) => update({ effect3dAngle: parseInt(e.target.value, 10) })}
                  className="w-full studio-slider"
                />
              </div>
            </div>
          )}
        </div>

        {/* Neon Glow */}
        <div className="space-y-2 pt-2 border-t border-white/[0.06]">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-300">Resplandor (Neón)</span>
            <button
              type="button"
              onClick={() => update({ glowEnabled: !styleConfig.glowEnabled })}
              className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer ${
                styleConfig.glowEnabled
                  ? 'bg-blue-600/20 text-blue-300 border border-blue-500/40'
                  : 'bg-white/[0.06] text-slate-500 border border-white/[0.08]'
              }`}
            >
              {styleConfig.glowEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
          {styleConfig.glowEnabled && (
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={styleConfig.glowColor}
                onChange={(e) => update({ glowColor: e.target.value })}
                className="w-7 h-7 rounded bg-transparent border border-white/15 cursor-pointer shrink-0"
              />
              <div className="flex-1">
                <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                  <span>Intensidad</span>
                  <span className="font-mono tabular-nums">{styleConfig.glowIntensity} px</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={36}
                  step={1}
                  value={styleConfig.glowIntensity}
                  onChange={(e) => update({ glowIntensity: parseInt(e.target.value, 10) })}
                  className="w-full studio-slider"
                />
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Text Entrance & Word Animations */}
      <section className="p-5 space-y-3">
        <h3 className="text-xs font-semibold text-slate-200">Animaciones</h3>
        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              { id: 'none', label: 'Sin animación' },
              { id: 'fade', label: 'Desvanecer' },
              { id: 'pop', label: 'Pop elástico' },
              { id: 'slide-up', label: 'Subir suave' },
              { id: 'typewriter', label: 'Máquina escribir' },
              { id: 'karaoke', label: 'Karaoke palabras' },
            ] as Array<{ id: SubtitleAnimation; label: string }>
          ).map((anim) => (
            <button
              key={anim.id}
              type="button"
              onClick={() => update({ animation: anim.id })}
              className={`py-1.5 px-2 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                styleConfig.animation === anim.id
                  ? 'bg-blue-600/20 border-blue-500 text-white'
                  : 'bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-slate-200'
              }`}
            >
              {anim.label}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
