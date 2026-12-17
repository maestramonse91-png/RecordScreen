import type { SubtitleSegment } from '../types/studio';
import { SUBTITLE_LANGUAGE_OPTIONS } from './subtitleRenderer';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isWebSpeechSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

function splitIntoSubtitleChunks(
  text: string,
  startMs: number,
  endMs: number,
  maxWordsPerChunk = 8
): SubtitleSegment[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const totalDur = Math.max(800, endMs - startMs);
  if (words.length <= maxWordsPerChunk) {
    return [
      {
        id: `seg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        startMs: Math.round(startMs),
        endMs: Math.round(startMs + totalDur),
        text: words.join(' '),
      },
    ];
  }

  const chunks: string[][] = [];
  for (let i = 0; i < words.length; i += maxWordsPerChunk) {
    chunks.push(words.slice(i, i + maxWordsPerChunk));
  }

  const out: SubtitleSegment[] = [];
  let cursor = startMs;
  for (let i = 0; i < chunks.length; i++) {
    const share = (chunks[i].length / words.length) * totalDur;
    const chunkDur = Math.max(700, share);
    out.push({
      id: `seg-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      startMs: Math.round(cursor),
      endMs: Math.round(cursor + chunkDur),
      text: chunks[i].join(' '),
    });
    cursor += chunkDur;
  }
  return out;
}

export interface LiveDictationCallbacks {
  getElapsedMs: () => number;
  isPaused?: () => boolean;
  onInterimText: (text: string) => void;
  onSegmentsAdded: (segments: SubtitleSegment[]) => void;
  onError?: (message: string) => void;
  onStateChange?: (active: boolean) => void;
}

export class LiveSpeechDictation {
  private recognition: SpeechRecognitionLike | null = null;
  private active = false;
  private language = 'es-ES';
  private callbacks: LiveDictationCallbacks;
  private utteranceStartMs: number | null = null;
  private restartTimer: number | null = null;

  constructor(callbacks: LiveDictationCallbacks) {
    this.callbacks = callbacks;
  }

  public isRunning(): boolean {
    return this.active;
  }

  public start(language: string): boolean {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      this.callbacks.onError?.(
        'El dictado directo en vivo (Web Speech API) requiere Google Chrome o Chromium. Puedes usar Whisper Local al finalizar la grabación.'
      );
      return false;
    }

    this.stop();
    this.language = language;
    this.active = true;
    this.utteranceStartMs = null;
    this.spawnRecognition(Ctor);
    this.callbacks.onStateChange?.(true);
    return true;
  }

  private spawnRecognition(Ctor: SpeechRecognitionCtor): void {
    if (!this.active) return;
    const rec = new Ctor();
    rec.lang = this.language;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onresult = (event) => {
      if (!this.active || this.callbacks.isPaused?.()) return;

      const nowMs = this.callbacks.getElapsedMs();
      let interimCombined = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const transcript = res[0]?.transcript?.trim() || '';
        if (!transcript) continue;

        if (res.isFinal) {
          const start =
            this.utteranceStartMs !== null
              ? Math.min(this.utteranceStartMs, Math.max(0, nowMs - 400))
              : Math.max(0, nowMs - Math.max(1200, transcript.split(/\s+/).length * 320));
          const end = Math.max(start + 900, nowMs);
          const segments = splitIntoSubtitleChunks(transcript, start, end, 8);
          if (segments.length > 0) {
            this.callbacks.onSegmentsAdded(segments);
          }
          this.utteranceStartMs = null;
        } else {
          if (this.utteranceStartMs === null) {
            this.utteranceStartMs = Math.max(0, nowMs - 180);
          }
          interimCombined += (interimCombined ? ' ' : '') + transcript;
        }
      }

      this.callbacks.onInterimText(interimCombined);
    };

    rec.onerror = (event) => {
      if (!this.active) return;
      if (event.error === 'no-speech' || event.error === 'aborted') {
        return;
      }
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        this.callbacks.onError?.(
          'Permiso de micrófono denegado para el dictado de voz.'
        );
        this.stop();
        return;
      }
      if (event.error === 'network') {
        this.callbacks.onError?.(
          'El dictado nativo de Chrome no pudo conectarse; al terminar la grabación puedes usar Whisper Local sin conexión.'
        );
      }
    };

    rec.onend = () => {
      if (!this.active) return;
      this.utteranceStartMs = null;
      this.restartTimer = window.setTimeout(() => {
        if (!this.active) return;
        const NextCtor = getSpeechRecognitionCtor();
        if (NextCtor) {
          try {
            this.spawnRecognition(NextCtor);
          } catch {
            // ignore transient restart failure
          }
        }
      }, 150);
    };

    this.recognition = rec;
    try {
      rec.start();
    } catch {
      // ignore already started error
    }
  }

  public stop(): void {
    this.active = false;
    this.utteranceStartMs = null;
    if (this.restartTimer !== null) {
      window.clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    if (this.recognition) {
      try {
        this.recognition.onend = null;
        this.recognition.onresult = null;
        this.recognition.onerror = null;
        this.recognition.stop();
      } catch {
        // ignore stop errors
      }
      this.recognition = null;
    }
    this.callbacks.onInterimText('');
    this.callbacks.onStateChange?.(false);
  }
}

// Local in-browser Whisper pipeline cache
type WhisperPipeline = (
  audio: Float32Array,
  options?: Record<string, unknown>
) => Promise<{
  text: string;
  chunks?: Array<{ text: string; timestamp: [number, number | null] }>;
}>;

let whisperPipelinePromise: Promise<WhisperPipeline> | null = null;

async function decodeAudioTo16kMono(blob: Blob): Promise<Float32Array> {
  const arrayBuffer = await blob.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const targetSampleRate = 16000;
    const frameCount = Math.max(1, Math.ceil(decoded.duration * targetSampleRate));
    const offlineCtx = new OfflineAudioContext(1, frameCount, targetSampleRate);
    const source = offlineCtx.createBufferSource();
    source.buffer = decoded;
    source.connect(offlineCtx.destination);
    source.start(0);
    const rendered = await offlineCtx.startRendering();
    return rendered.getChannelData(0);
  } finally {
    void ctx.close();
  }
}

export async function transcribeBlobWithLocalWhisper(
  blob: Blob,
  languageCode: string,
  onProgress: (percent: number, stage: string) => void
): Promise<SubtitleSegment[]> {
  onProgress(5, 'Extrayendo pista de audio...');
  const audioSamples = await decodeAudioTo16kMono(blob);

  if (!whisperPipelinePromise) {
    onProgress(12, 'Cargando Whisper Local en el navegador (primera vez)...');
    whisperPipelinePromise = (async () => {
      const { pipeline, env } = await import('@huggingface/transformers');
      env.allowLocalModels = false;
      env.useBrowserCache = true;

      const hasWebGpu = typeof navigator !== 'undefined' && 'gpu' in navigator;

      const transcriber = await pipeline(
        'automatic-speech-recognition',
        'onnx-community/whisper-tiny',
        {
          dtype: 'q8',
          device: hasWebGpu ? 'webgpu' : 'wasm',
          progress_callback: (info: { status?: string; progress?: number; file?: string }) => {
            if (info.status === 'progress' && typeof info.progress === 'number') {
              const pct = Math.max(12, Math.min(72, Math.round(12 + info.progress * 0.6)));
              onProgress(pct, `Descargando modelo Whisper local (${Math.round(info.progress)}%)...`);
            }
          },
        }
      );
      return transcriber as unknown as WhisperPipeline;
    })().catch((err) => {
      whisperPipelinePromise = null;
      throw err;
    });
  }

  const transcriber = await whisperPipelinePromise;
  onProgress(76, 'Transcribiendo voz localmente en tu navegador...');

  const langEntry = SUBTITLE_LANGUAGE_OPTIONS.find((l) => l.code === languageCode);
  const whisperLang = langEntry?.whisperLang || 'spanish';

  const result = await transcriber(audioSamples, {
    language: whisperLang,
    task: 'transcribe',
    chunk_length_s: 30,
    stride_length_s: 5,
    return_timestamps: true,
  });

  onProgress(95, 'Generando bloques de subtítulos...');

  const segments: SubtitleSegment[] = [];
  if (result.chunks && result.chunks.length > 0) {
    result.chunks.forEach((chunk, idx) => {
      const txt = chunk.text.trim();
      if (!txt) return;
      const startSec = chunk.timestamp?.[0] ?? 0;
      const endSec = chunk.timestamp?.[1] ?? startSec + 2.5;
      const pieces = splitIntoSubtitleChunks(
        txt,
        Math.max(0, startSec * 1000),
        Math.max(startSec * 1000 + 600, endSec * 1000),
        8
      );
      pieces.forEach((p, subIdx) => {
        segments.push({
          ...p,
          id: `whisper-${Date.now()}-${idx}-${subIdx}`,
        });
      });
    });
  } else if (result.text.trim()) {
    const approxDurMs = (audioSamples.length / 16000) * 1000;
    segments.push(...splitIntoSubtitleChunks(result.text, 0, Math.max(1200, approxDurMs), 8));
  }

  onProgress(100, 'Transcripción completada');
  return segments;
}
