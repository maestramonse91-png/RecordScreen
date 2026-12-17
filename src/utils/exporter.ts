import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile } from '@ffmpeg/util';
import {
  ArrayBufferTarget as Mp4ArrayBufferTarget,
  Muxer as Mp4Muxer,
} from 'mp4-muxer';
import {
  ArrayBufferTarget as WebmArrayBufferTarget,
  Muxer as WebmMuxer,
} from 'webm-muxer';
import type {
  ExportFormat,
  ExportQuality,
  RecordedTake,
  SubtitleSegment,
  SubtitleStyleConfig,
} from '../types/studio';
import { renderSubtitlesOnCanvas } from './subtitleRenderer';

export interface ExportFormatInfo {
  id: ExportFormat;
  label: string;
  extension: string;
  mimeType: string;
  description: string;
}

export const EXPORT_FORMATS: ExportFormatInfo[] = [
  {
    id: 'webm',
    label: 'WebM (Nativo · VP8 / VP9)',
    extension: 'webm',
    mimeType: 'video/webm',
    description:
      'Formato por defecto. Descarga instantánea sin recodificar si no incrustas subtítulos.',
  },
  {
    id: 'mp4',
    label: 'MP4 (H.264 · GPU)',
    extension: 'mp4',
    mimeType: 'video/mp4',
    description:
      'Compatibilidad universal para YouTube, web y móviles con aceleración por hardware.',
  },
  {
    id: 'mov',
    label: 'MOV (QuickTime)',
    extension: 'mov',
    mimeType: 'video/quicktime',
    description:
      'Estándar ideal para edición profesional en Final Cut, DaVinci y Premiere.',
  },
  {
    id: 'mkv',
    label: 'MKV (Matroska)',
    extension: 'mkv',
    mimeType: 'video/x-matroska',
    description:
      'Contenedor flexible de alta calidad generado directamente sin recodificación lenta.',
  },
  {
    id: 'avi',
    label: 'AVI (MPEG-4)',
    extension: 'avi',
    mimeType: 'video/x-msvideo',
    description:
      'Contenedor clásico compatible con reproductores tradicionales de escritorio.',
  },
  {
    id: 'gif',
    label: 'GIF Animado',
    extension: 'gif',
    mimeType: 'image/gif',
    description:
      'Clip sin audio optimizado con paleta de colores para compartir rápido.',
  },
];

let ffmpegInstance: FFmpeg | null = null;
let ffmpegLoaded = false;

async function getFFmpeg(onLog?: (msg: string) => void): Promise<FFmpeg> {
  if (!ffmpegInstance) {
    ffmpegInstance = new FFmpeg();
  }
  if (onLog) {
    ffmpegInstance.on('log', ({ message }) => {
      onLog(message);
    });
  }
  if (!ffmpegLoaded) {
    const baseURL = new URL('ffmpeg', document.baseURI).href.replace(/\/$/, '');
    await ffmpegInstance.load({
      coreURL: `${baseURL}/ffmpeg-core.js`,
      wasmURL: `${baseURL}/ffmpeg-core.wasm`,
    });
    ffmpegLoaded = true;
  }
  return ffmpegInstance;
}

export function pickBestRecorderMimeType(preferredFormat?: 'webm' | 'mp4'): string {
  const webmCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=h264,opus',
    'video/webm',
  ];
  const mp4Candidates = [
    'video/mp4;codecs=avc1,mp4a.40.2',
    'video/mp4',
  ];
  const candidates =
    preferredFormat === 'mp4'
      ? [...mp4Candidates, ...webmCandidates]
      : [...webmCandidates, ...mp4Candidates];

  for (const mime of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function getTargetVideoBitrate(width: number, height: number, quality: ExportQuality): number {
  const pixels = Math.max(1, width * height);
  if (quality === 'high') {
    return Math.min(14_000_000, Math.max(3_500_000, Math.round(pixels * 4.5)));
  }
  if (quality === 'balanced') {
    return Math.min(6_500_000, Math.max(1_800_000, Math.round(pixels * 2.2)));
  }
  return Math.min(3_000_000, Math.max(900_000, Math.round(pixels * 1.1)));
}

async function selectSupportedVideoEncoderConfig(
  container: 'mp4' | 'webm',
  width: number,
  height: number,
  bitrate: number
): Promise<{
  encoderConfig: VideoEncoderConfig;
  muxerCodec: string;
} | null> {
  if (typeof VideoEncoder === 'undefined') return null;

  const candidates =
    container === 'mp4'
      ? [
          { codec: 'avc1.640033', muxerCodec: 'avc' },
          { codec: 'avc1.4d0033', muxerCodec: 'avc' },
          { codec: 'avc1.420033', muxerCodec: 'avc' },
          { codec: 'avc1.64002a', muxerCodec: 'avc' },
          { codec: 'avc1.4d002a', muxerCodec: 'avc' },
          { codec: 'avc1.42001f', muxerCodec: 'avc' },
        ]
      : [
          { codec: 'vp8', muxerCodec: 'V_VP8' },
          { codec: 'vp09.00.41.08', muxerCodec: 'V_VP9' },
          { codec: 'vp09.00.10.08', muxerCodec: 'V_VP9' },
        ];

  const hwModes: HardwareAcceleration[] = ['prefer-hardware', 'no-preference'];

  for (const hw of hwModes) {
    for (const candidate of candidates) {
      const cfg: VideoEncoderConfig = {
        codec: candidate.codec,
        width,
        height,
        bitrate,
        framerate: 30,
        hardwareAcceleration: hw,
        latencyMode: 'quality',
        ...(container === 'mp4' ? { avc: { format: 'avc' } } : {}),
      };
      try {
        const support = await VideoEncoder.isConfigSupported(cfg);
        if (support.supported && support.config) {
          return {
            encoderConfig: support.config,
            muxerCodec: candidate.muxerCodec,
          };
        }
      } catch {
        // try next candidate
      }
    }
  }
  return null;
}

async function selectSupportedAudioEncoderConfig(
  container: 'mp4' | 'webm',
  numberOfChannels: number,
  sampleRate: number,
  bitrate: number
): Promise<{
  encoderConfig: AudioEncoderConfig;
  muxerCodec: 'aac' | 'A_OPUS';
} | null> {
  if (typeof AudioEncoder === 'undefined') return null;

  const codec = container === 'mp4' ? 'mp4a.40.2' : 'opus';
  const muxerCodec = container === 'mp4' ? 'aac' : 'A_OPUS';
  const cfg: AudioEncoderConfig = {
    codec,
    numberOfChannels,
    sampleRate,
    bitrate,
  };
  try {
    const support = await AudioEncoder.isConfigSupported(cfg);
    if (support.supported && support.config) {
      return {
        encoderConfig: support.config,
        muxerCodec,
      };
    }
  } catch {
    // unsupported
  }
  return null;
}

async function decodeAndNormalizeAudio(
  sourceBlob: Blob,
  targetSampleRate = 48000
): Promise<AudioBuffer | null> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  const tempCtx = new AudioCtx();
  try {
    const rawBuffer = await sourceBlob.arrayBuffer();
    const decoded = await tempCtx.decodeAudioData(rawBuffer.slice(0));
    const channels = Math.min(2, Math.max(1, decoded.numberOfChannels));
    if (decoded.sampleRate === targetSampleRate && decoded.numberOfChannels === channels) {
      return decoded;
    }
    const targetLength = Math.max(1, Math.ceil(decoded.duration * targetSampleRate));
    const offline = new OfflineAudioContext(channels, targetLength, targetSampleRate);
    const src = offline.createBufferSource();
    src.buffer = decoded;
    src.connect(offline.destination);
    src.start(0);
    return await offline.startRendering();
  } catch {
    return null;
  } finally {
    await tempCtx.close().catch(() => undefined);
  }
}

interface VideoFrameCallbackMetadataCompat {
  mediaTime: number;
}

async function encodeTakeWithWebCodecs(
  take: RecordedTake,
  targetContainer: 'mp4' | 'webm' | 'mkv',
  quality: ExportQuality,
  burnSubtitles: boolean,
  onProgress: (percent: number, stageLabel: string) => void
): Promise<{ blob: Blob; mimeType: string } | null> {
  if (
    typeof VideoEncoder === 'undefined' ||
    typeof VideoFrame === 'undefined' ||
    typeof AudioData === 'undefined'
  ) {
    return null;
  }

  const muxContainer: 'mp4' | 'webm' = targetContainer === 'mp4' ? 'mp4' : 'webm';
  const w = Math.max(2, take.width & ~1);
  const h = Math.max(2, take.height & ~1);
  const videoBitrate = getTargetVideoBitrate(w, h, quality);
  const audioBitrate = quality === 'compact' ? 128_000 : 192_000;

  const videoSupport = await selectSupportedVideoEncoderConfig(
    muxContainer,
    w,
    h,
    videoBitrate
  );
  if (!videoSupport) {
    return null;
  }

  let normalizedAudio: AudioBuffer | null = null;
  let audioSupport: Awaited<ReturnType<typeof selectSupportedAudioEncoderConfig>> = null;

  if (take.hasAudio) {
    onProgress(5, 'Decodificando pista de audio...');
    normalizedAudio = await decodeAndNormalizeAudio(take.blob, 48000);
    if (normalizedAudio) {
      audioSupport = await selectSupportedAudioEncoderConfig(
        muxContainer,
        normalizedAudio.numberOfChannels,
        normalizedAudio.sampleRate,
        audioBitrate
      );
      // If browser WebCodecs cannot encode AAC for MP4 with audio, let MediaRecorder/FFmpeg fallback handle it
      if (!audioSupport) {
        return null;
      }
    }
  }

  if (burnSubtitles && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const url = URL.createObjectURL(take.blob);
  const video = document.createElement('video');
  video.src = url;
  video.playsInline = true;
  video.preload = 'auto';
  video.muted = true;

  let videoEncoder: VideoEncoder | null = null;
  let audioEncoder: AudioEncoder | null = null;

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve();
      video.onerror = () => reject(new Error('No se pudo cargar el vídeo fuente.'));
    });

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      return null;
    }

    let mp4Muxer: Mp4Muxer<Mp4ArrayBufferTarget> | null = null;
    let webmMuxer: WebmMuxer<WebmArrayBufferTarget> | null = null;

    if (muxContainer === 'mp4') {
      mp4Muxer = new Mp4Muxer({
        target: new Mp4ArrayBufferTarget(),
        video: {
          codec: videoSupport.muxerCodec as 'avc',
          width: w,
          height: h,
        },
        ...(normalizedAudio && audioSupport
          ? {
              audio: {
                codec: 'aac',
                numberOfChannels: normalizedAudio.numberOfChannels,
                sampleRate: normalizedAudio.sampleRate,
              },
            }
          : {}),
        fastStart: 'in-memory',
        firstTimestampBehavior: 'offset',
      });
    } else {
      webmMuxer = new WebmMuxer({
        target: new WebmArrayBufferTarget(),
        type: targetContainer === 'mkv' ? 'matroska' : 'webm',
        video: {
          codec: videoSupport.muxerCodec,
          width: w,
          height: h,
        },
        ...(normalizedAudio && audioSupport
          ? {
              audio: {
                codec: 'A_OPUS',
                numberOfChannels: normalizedAudio.numberOfChannels,
                sampleRate: normalizedAudio.sampleRate,
              },
            }
          : {}),
        firstTimestampBehavior: 'offset',
      });
    }

    let encoderFatalError: Error | null = null;

    videoEncoder = new VideoEncoder({
      output: (chunk, meta) => {
        if (mp4Muxer) mp4Muxer.addVideoChunk(chunk, meta);
        else if (webmMuxer) webmMuxer.addVideoChunk(chunk, meta);
      },
      error: (err) => {
        encoderFatalError = err instanceof Error ? err : new Error(String(err));
      },
    });
    videoEncoder.configure(videoSupport.encoderConfig);

    if (normalizedAudio && audioSupport) {
      audioEncoder = new AudioEncoder({
        output: (chunk, meta) => {
          if (mp4Muxer) mp4Muxer.addAudioChunk(chunk, meta);
          else if (webmMuxer) webmMuxer.addAudioChunk(chunk, meta);
        },
        error: (err) => {
          encoderFatalError = err instanceof Error ? err : new Error(String(err));
        },
      });
      audioEncoder.configure(audioSupport.encoderConfig);

      onProgress(10, 'Codificando audio...');
      const channels = normalizedAudio.numberOfChannels;
      const sampleRate = normalizedAudio.sampleRate;
      const totalFrames = normalizedAudio.length;
      const chunkFrames = 4096;

      for (let offset = 0; offset < totalFrames; offset += chunkFrames) {
        if (encoderFatalError) throw encoderFatalError;
        const count = Math.min(chunkFrames, totalFrames - offset);
        const planar = new Float32Array(count * channels);
        for (let ch = 0; ch < channels; ch++) {
          const channelSlice = normalizedAudio
            .getChannelData(ch)
            .subarray(offset, offset + count);
          planar.set(channelSlice, ch * count);
        }
        const audioData = new AudioData({
          format: 'f32-planar',
          sampleRate,
          numberOfFrames: count,
          numberOfChannels: channels,
          timestamp: Math.round((offset / sampleRate) * 1_000_000),
          data: planar,
        });
        audioEncoder.encode(audioData);
        audioData.close();

        if (audioEncoder.encodeQueueSize > 24) {
          await new Promise((r) => setTimeout(r, 4));
        }
      }
      await audioEncoder.flush();
    }

    const effectiveDurSec =
      Number.isFinite(video.duration) && video.duration > 0
        ? video.duration
        : Math.max(0.5, take.durationMs / 1000);

    const subtitleStyle: SubtitleStyleConfig = { ...take.subtitleStyle, enabled: true };
    let encodedFrames = 0;
    let lastTimestampUs = -1;
    let lastKeyFrameUs = -2_000_000;

    const encodeCurrentCanvas = (timestampUs: number) => {
      if (!videoEncoder || encoderFatalError) return;
      if (timestampUs <= lastTimestampUs) return;

      ctx.drawImage(video, 0, 0, w, h);
      if (burnSubtitles) {
        renderSubtitlesOnCanvas(
          ctx,
          w,
          h,
          take.subtitles,
          timestampUs / 1000,
          subtitleStyle
        );
      }

      const frame = new VideoFrame(canvas, { timestamp: timestampUs });
      const keyFrame =
        encodedFrames === 0 || timestampUs - lastKeyFrameUs >= 2_000_000;
      if (keyFrame) lastKeyFrameUs = timestampUs;
      videoEncoder.encode(frame, { keyFrame });
      frame.close();
      lastTimestampUs = timestampUs;
      encodedFrames += 1;
    };

    // Draw & encode exact t=0 keyframe first
    video.currentTime = 0;
    await new Promise<void>((resolve) => {
      if (video.readyState >= 2) {
        resolve();
      } else {
        video.oncanplay = () => resolve();
      }
    });
    encodeCurrentCanvas(0);

    // Accelerate playback 2x so 30fps streams align cleanly with 60Hz frame callbacks
    const rvfcVideo = video as HTMLVideoElement & {
      requestVideoFrameCallback?: (
        cb: (now: DOMHighResTimeStamp, meta: VideoFrameCallbackMetadataCompat) => void
      ) => number;
    };
    const hasRVFC = typeof rvfcVideo.requestVideoFrameCallback === 'function';
    try {
      video.playbackRate = hasRVFC ? 2.0 : 1.5;
    } catch {
      video.playbackRate = 1.0;
    }

    const stagePrefix = burnSubtitles
      ? 'Renderizando subtítulos por GPU'
      : 'Transcodificando por GPU';

    await new Promise<void>((resolve, reject) => {
      let finished = false;
      let rafId = 0;
      let bgInterval = 0;

      const finish = () => {
        if (finished) return;
        finished = true;
        window.cancelAnimationFrame(rafId);
        window.clearInterval(bgInterval);
        resolve();
      };

      const reportProgress = (timeSec: number) => {
        const pct = Math.max(
          15,
          Math.min(95, Math.round(15 + (timeSec / effectiveDurSec) * 80))
        );
        onProgress(
          pct,
          `${stagePrefix} (${Math.min(Math.round(timeSec), Math.round(effectiveDurSec))} / ${Math.round(effectiveDurSec)} s)...`
        );
      };

      const handleBackpressure = async () => {
        if (videoEncoder && videoEncoder.encodeQueueSize > 10 && !video.paused && !video.ended) {
          video.pause();
          while (videoEncoder.encodeQueueSize > 4 && !encoderFatalError) {
            await new Promise((r) => setTimeout(r, 8));
          }
          if (!finished && !video.ended) {
            await video.play().catch(() => undefined);
          }
        }
      };

      video.onended = () => {
        const finalUs = Math.max(
          lastTimestampUs + 1000,
          Math.round(effectiveDurSec * 1_000_000)
        );
        try {
          encodeCurrentCanvas(finalUs);
        } catch {
          // ignore tail frame error
        }
        finish();
      };

      video.onerror = () => {
        finished = true;
        window.cancelAnimationFrame(rafId);
        window.clearInterval(bgInterval);
        reject(new Error('Error leyendo fotogramas durante la exportación por GPU.'));
      };

      if (hasRVFC && rvfcVideo.requestVideoFrameCallback) {
        const onFrame = (
          _now: DOMHighResTimeStamp,
          meta: VideoFrameCallbackMetadataCompat
        ) => {
          if (finished) return;
          if (encoderFatalError) {
            finished = true;
            reject(encoderFatalError);
            return;
          }
          const tsUs = Math.max(16_000, Math.round(meta.mediaTime * 1_000_000));
          encodeCurrentCanvas(tsUs);
          reportProgress(meta.mediaTime);
          void handleBackpressure();
          if (!video.ended) {
            rvfcVideo.requestVideoFrameCallback!(onFrame);
          }
        };
        rvfcVideo.requestVideoFrameCallback(onFrame);
      } else {
        const tick = () => {
          if (finished || video.ended) return;
          if (encoderFatalError) {
            finished = true;
            reject(encoderFatalError);
            return;
          }
          const tsUs = Math.max(16_000, Math.round(video.currentTime * 1_000_000));
          encodeCurrentCanvas(tsUs);
          reportProgress(video.currentTime);
          rafId = window.requestAnimationFrame(tick);
        };
        rafId = window.requestAnimationFrame(tick);
      }

      // Keep frames flowing even if user switches browser tab during export
      bgInterval = window.setInterval(() => {
        if (document.hidden && !finished && !video.ended && !video.paused) {
          const tsUs = Math.max(16_000, Math.round(video.currentTime * 1_000_000));
          encodeCurrentCanvas(tsUs);
          reportProgress(video.currentTime);
        }
      }, 33);

      video.play().catch((err) => {
        finished = true;
        window.clearInterval(bgInterval);
        reject(err);
      });
    });

    if (encoderFatalError) throw encoderFatalError;

    onProgress(97, 'Finalizando contenedor de vídeo...');
    await videoEncoder.flush();

    if (mp4Muxer) {
      mp4Muxer.finalize();
      const outBlob = new Blob([mp4Muxer.target.buffer], { type: 'video/mp4' });
      return { blob: outBlob, mimeType: 'video/mp4' };
    }
    if (webmMuxer) {
      webmMuxer.finalize();
      const outMime =
        targetContainer === 'mkv' ? 'video/x-matroska' : 'video/webm';
      const outBlob = new Blob([webmMuxer.target.buffer], { type: outMime });
      return { blob: outBlob, mimeType: outMime };
    }
    return null;
  } catch {
    return null;
  } finally {
    video.pause();
    video.removeAttribute('src');
    URL.revokeObjectURL(url);
    try {
      if (videoEncoder && videoEncoder.state !== 'closed') {
        videoEncoder.close();
      }
    } catch {
      // ignore close error
    }
    try {
      if (audioEncoder && audioEncoder.state !== 'closed') {
        audioEncoder.close();
      }
    } catch {
      // ignore close error
    }
  }
}

async function burnSubtitlesIntoBlob(
  sourceBlob: Blob,
  width: number,
  height: number,
  durationMs: number,
  hasAudio: boolean,
  segments: SubtitleSegment[],
  style: SubtitleStyleConfig,
  preferredFormat: 'webm' | 'mp4',
  onProgress: (percent: number, stageLabel: string) => void
): Promise<{ blob: Blob; mimeType: string }> {
  const url = URL.createObjectURL(sourceBlob);
  const video = document.createElement('video');
  video.src = url;
  video.playsInline = true;
  video.preload = 'auto';
  video.muted = !hasAudio;

  let audioCtx: AudioContext | null = null;
  let rafId = 0;
  let intervalId = 0;

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve();
      video.onerror = () =>
        reject(new Error('No se pudo leer el vídeo para incrustar subtítulos.'));
    });

    const w = Math.max(2, width % 2 === 0 ? width : width - 1);
    const h = Math.max(2, height % 2 === 0 ? height : height - 1);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('No se pudo crear el lienzo de exportación.');
    }

    if (document.fonts?.ready) {
      await document.fonts.ready;
    }

    const canvasStream = canvas.captureStream(30);
    const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

    if (hasAudio) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      audioCtx = new AudioCtx();
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }
      const sourceNode = audioCtx.createMediaElementSource(video);
      const destNode = audioCtx.createMediaStreamDestination();
      sourceNode.connect(destNode);
      destNode.stream.getAudioTracks().forEach((t) => tracks.push(t));
    }

    const combinedStream = new MediaStream(tracks);
    const mimeType = pickBestRecorderMimeType(preferredFormat);
    const recorder = new MediaRecorder(combinedStream, {
      ...(mimeType ? { mimeType } : {}),
      videoBitsPerSecond: 10_000_000,
    });
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        chunks.push(e.data);
      }
    };

    const effectiveDurSec =
      Number.isFinite(video.duration) && video.duration > 0
        ? video.duration
        : Math.max(0.5, durationMs / 1000);

    const drawCurrent = () => {
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(video, 0, 0, w, h);
      renderSubtitlesOnCanvas(
        ctx,
        w,
        h,
        segments,
        video.currentTime * 1000,
        style
      );
    };

    video.currentTime = 0;
    drawCurrent();

    const completedPromise = new Promise<Blob>((resolve) => {
      recorder.onstop = () => {
        const finalMime = recorder.mimeType || mimeType || 'video/webm';
        resolve(new Blob(chunks, { type: finalMime }));
      };
    });

    recorder.start(250);
    await video.play();

    const tick = () => {
      if (video.ended || video.paused) return;
      drawCurrent();
      const pct = Math.max(
        2,
        Math.min(98, Math.round((video.currentTime / effectiveDurSec) * 100))
      );
      onProgress(
        pct,
        `Incrustando subtítulos (${Math.round(video.currentTime)} / ${Math.round(effectiveDurSec)} s)...`
      );
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    intervalId = window.setInterval(() => {
      if (document.hidden && !video.ended && !video.paused) {
        drawCurrent();
      }
    }, 33);

    await new Promise<void>((resolve) => {
      video.onended = () => resolve();
    });

    drawCurrent();
    if (recorder.state !== 'inactive') {
      recorder.stop();
    }

    const bakedBlob = await completedPromise;
    return {
      blob: bakedBlob,
      mimeType: bakedBlob.type || mimeType || 'video/webm',
    };
  } finally {
    window.cancelAnimationFrame(rafId);
    window.clearInterval(intervalId);
    video.pause();
    video.removeAttribute('src');
    URL.revokeObjectURL(url);
    if (audioCtx) {
      void audioCtx.close();
    }
  }
}

export async function exportTakeToFormat(
  take: RecordedTake,
  format: ExportFormat,
  quality: ExportQuality,
  onProgress: (percent: number, stageLabel: string) => void,
  options?: { burnSubtitles?: boolean }
): Promise<{ blob: Blob; filename: string; directCopy: boolean }> {
  const safeBase =
    take.title
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/gi, '-')
      .replace(/^-+|-+$/g, '') || 'grabacion';

  const formatMeta = EXPORT_FORMATS.find((f) => f.id === format)!;
  const filename = `${safeBase}.${formatMeta.extension}`;

  const shouldBurnSubtitles =
    Boolean(options?.burnSubtitles) &&
    take.subtitles.length > 0 &&
    take.subtitleStyle.enabled;

  const isOriginalWebm = take.mimeType.includes('webm');
  const isOriginalMp4 = take.mimeType.includes('mp4');

  // 1. Instant zero-reencode download when no subtitles need burning and container matches original
  if (
    !shouldBurnSubtitles &&
    quality === 'high' &&
    ((format === 'webm' && isOriginalWebm) || (format === 'mp4' && isOriginalMp4))
  ) {
    onProgress(100, 'Descarga directa inmediata');
    return { blob: take.blob, filename, directCopy: true };
  }

  // 2. Fast GPU-accelerated WebCodecs path for MP4, WebM, and MKV (both with & without subtitle burn-in)
  if (format === 'mp4' || format === 'webm' || format === 'mkv') {
    const gpuResult = await encodeTakeWithWebCodecs(
      take,
      format,
      quality,
      shouldBurnSubtitles,
      onProgress
    );
    if (gpuResult) {
      onProgress(
        100,
        shouldBurnSubtitles
          ? 'Subtítulos incrustados por GPU y archivo listo'
          : 'Exportación por GPU completada'
      );
      return { blob: gpuResult.blob, filename, directCopy: false };
    }
  }

  // 3. Fast GPU MP4 + instant FFmpeg stream-copy remux for MOV (avoids slow libx264 WASM transcoding)
  let workingBlob = take.blob;
  let workingMime = take.mimeType;
  let bakedWithGpuH264 = false;

  if (format === 'mov' || (shouldBurnSubtitles && (format === 'avi' || format === 'gif'))) {
    const gpuMp4 = await encodeTakeWithWebCodecs(
      take,
      'mp4',
      quality,
      shouldBurnSubtitles,
      (pct, stage) => {
        const weight = format === 'mov' ? 0.85 : 0.5;
        onProgress(Math.max(2, Math.round(pct * weight)), stage);
      }
    );
    if (gpuMp4) {
      workingBlob = gpuMp4.blob;
      workingMime = gpuMp4.mimeType;
      bakedWithGpuH264 = true;
    }
  }

  if (shouldBurnSubtitles && !bakedWithGpuH264) {
    // Fallback for browsers without WebCodecs
    const preferredContainer = format === 'mp4' || format === 'mov' ? 'mp4' : 'webm';
    const willDirectCopyAfterBurn =
      quality === 'high' &&
      ((format === 'webm' && preferredContainer === 'webm') ||
        (format === 'mp4' && preferredContainer === 'mp4'));

    const burnWeight = willDirectCopyAfterBurn ? 0.96 : 0.45;
    const baked = await burnSubtitlesIntoBlob(
      take.blob,
      take.width,
      take.height,
      take.durationMs,
      take.hasAudio,
      take.subtitles,
      { ...take.subtitleStyle, enabled: true },
      preferredContainer,
      (pct, stage) => {
        onProgress(Math.max(2, Math.round(pct * burnWeight)), stage);
      }
    );
    workingBlob = baked.blob;
    workingMime = baked.mimeType;
  }

  const isSourceWebm = workingMime.includes('webm');
  const isSourceMp4 = workingMime.includes('mp4');

  if (
    quality === 'high' &&
    ((format === 'webm' && isSourceWebm) || (format === 'mp4' && isSourceMp4))
  ) {
    onProgress(
      100,
      shouldBurnSubtitles
        ? 'Subtítulos incrustados y archivo listo'
        : 'Descarga directa lista'
    );
    return { blob: workingBlob, filename, directCopy: !shouldBurnSubtitles };
  }

  // 4. FFmpeg WASM path (stream-copy for MOV when H.264 GPU already encoded, or transcode for AVI/GIF/fallback)
  const offset = bakedWithGpuH264 ? 86 : shouldBurnSubtitles ? 46 : 4;
  const span = bakedWithGpuH264 ? 12 : shouldBurnSubtitles ? 52 : 92;

  onProgress(offset, 'Cargando motor de empaquetado multimedia...');
  const ffmpeg = await getFFmpeg();

  const progressHandler = ({ progress }: { progress: number }) => {
    const pct = Math.max(
      offset + 2,
      Math.min(98, Math.round(offset + progress * span))
    );
    onProgress(pct, `Procesando a ${formatMeta.label}...`);
  };
  ffmpeg.on('progress', progressHandler);

  const inputName = isSourceMp4 ? 'input.mp4' : 'input.webm';
  const outputName = `output.${formatMeta.extension}`;

  try {
    onProgress(offset + 2, 'Preparando pista de vídeo...');
    const fileData = await fetchFile(workingBlob);
    await ffmpeg.writeFile(inputName, fileData);

    const crf = quality === 'high' ? '18' : quality === 'balanced' ? '23' : '28';
    const scaleFilter = 'scale=trunc(iw/2)*2:trunc(ih/2)*2';
    const args: string[] = ['-i', inputName];

    if (format === 'mov' && bakedWithGpuH264) {
      args.push('-c:v', 'copy');
      if (take.hasAudio) {
        args.push('-c:a', 'copy');
      } else {
        args.push('-an');
      }
      args.push('-f', 'mov', '-y', outputName);
    } else if (format === 'mp4') {
      args.push(
        '-c:v', 'libx264',
        '-preset', 'ultrafast',
        '-crf', crf,
        '-pix_fmt', 'yuv420p',
        '-vf', scaleFilter
      );
      if (take.hasAudio) {
        args.push('-c:a', 'aac', '-b:a', quality === 'compact' ? '128k' : '192k');
      } else {
        args.push('-an');
      }
      args.push('-movflags', '+faststart', '-y', outputName);
    } else if (format === 'mov') {
      args.push(
        '-c:v', 'libx264',
        '-preset', 'ultrafast',
        '-crf', crf,
        '-pix_fmt', 'yuv420p',
        '-vf', scaleFilter
      );
      if (take.hasAudio) {
        args.push('-c:a', 'aac', '-b:a', '192k');
      } else {
        args.push('-an');
      }
      args.push('-f', 'mov', '-y', outputName);
    } else if (format === 'mkv') {
      args.push(
        '-c:v', 'libx264',
        '-preset', 'ultrafast',
        '-crf', crf,
        '-pix_fmt', 'yuv420p',
        '-vf', scaleFilter
      );
      if (take.hasAudio) {
        args.push('-c:a', 'aac', '-b:a', '192k');
      } else {
        args.push('-an');
      }
      args.push('-f', 'matroska', '-y', outputName);
    } else if (format === 'webm') {
      const vp8Crf = quality === 'high' ? '10' : quality === 'balanced' ? '20' : '30';
      const bitrate =
        quality === 'high' ? '3M' : quality === 'balanced' ? '1500k' : '800k';
      args.push(
        '-c:v', 'libvpx',
        '-crf', vp8Crf,
        '-b:v', bitrate,
        '-deadline', 'realtime',
        '-cpu-used', '4',
        '-vf', scaleFilter
      );
      if (take.hasAudio) {
        args.push('-c:a', 'libvorbis', '-q:a', '4');
      } else {
        args.push('-an');
      }
      args.push('-y', outputName);
    } else if (format === 'avi') {
      const qscale = quality === 'high' ? '3' : quality === 'balanced' ? '5' : '8';
      args.push('-c:v', 'mpeg4', '-q:v', qscale, '-vf', scaleFilter);
      if (take.hasAudio) {
        args.push('-c:a', 'aac', '-b:a', '192k');
      } else {
        args.push('-an');
      }
      args.push('-f', 'avi', '-y', outputName);
    } else if (format === 'gif') {
      const gifFps = quality === 'high' ? '14' : quality === 'balanced' ? '10' : '8';
      const gifWidth =
        quality === 'high' ? '800' : quality === 'balanced' ? '640' : '480';
      args.push(
        '-vf',
        `fps=${gifFps},scale=${gifWidth}:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse`,
        '-loop', '0',
        '-y', outputName
      );
    }

    await ffmpeg.exec(args);
    onProgress(99, 'Empaquetando archivo...');
    const outputData = await ffmpeg.readFile(outputName);
    const bytes =
      outputData instanceof Uint8Array
        ? outputData
        : new TextEncoder().encode(outputData);
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const outBlob = new Blob([copy.buffer], { type: formatMeta.mimeType });

    onProgress(100, 'Exportación completada');
    return { blob: outBlob, filename, directCopy: false };
  } finally {
    ffmpeg.off('progress', progressHandler);
    try {
      await ffmpeg.deleteFile(inputName);
    } catch {
      // ignore cleanup
    }
    try {
      await ffmpeg.deleteFile(outputName);
    } catch {
      // ignore cleanup
    }
  }
}

