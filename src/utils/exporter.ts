import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile } from '@ffmpeg/util';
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
    id: 'mp4',
    label: 'MP4 (H.264)',
    extension: 'mp4',
    mimeType: 'video/mp4',
    description: 'Compatibilidad universal para YouTube, web y dispositivos móviles.',
  },
  {
    id: 'webm',
    label: 'WebM (VP8 / VP9)',
    extension: 'webm',
    mimeType: 'video/webm',
    description: 'Formato nativo web ligero. Descarga inmediata si la toma es WebM.',
  },
  {
    id: 'mov',
    label: 'MOV (QuickTime)',
    extension: 'mov',
    mimeType: 'video/quicktime',
    description: 'Estándar ideal para edición profesional en Final Cut, DaVinci y Premiere.',
  },
  {
    id: 'mkv',
    label: 'MKV (Matroska)',
    extension: 'mkv',
    mimeType: 'video/x-matroska',
    description: 'Contenedor flexible de alta calidad para archivo y transmisión.',
  },
  {
    id: 'avi',
    label: 'AVI (MPEG-4)',
    extension: 'avi',
    mimeType: 'video/x-msvideo',
    description: 'Contenedor clásico compatible con reproductores tradicionales de escritorio.',
  },
  {
    id: 'gif',
    label: 'GIF Animado',
    extension: 'gif',
    mimeType: 'image/gif',
    description: 'Clip sin audio optimizado con paleta de colores para compartir rápido.',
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

export function pickBestRecorderMimeType(): string {
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=h264,opus',
    'video/webm',
    'video/mp4;codecs=avc1,mp4a.40.2',
    'video/mp4',
  ];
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

async function burnSubtitlesIntoBlob(
  sourceBlob: Blob,
  width: number,
  height: number,
  durationMs: number,
  hasAudio: boolean,
  segments: SubtitleSegment[],
  style: SubtitleStyleConfig,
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
      video.onerror = () => reject(new Error('No se pudo leer el vídeo para incrustar subtítulos.'));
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

    // Ensure Google Fonts are ready before drawing
    if (document.fonts?.ready) {
      await document.fonts.ready;
    }

    const canvasStream = canvas.captureStream(30);
    const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

    if (hasAudio) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
    const mimeType = pickBestRecorderMimeType();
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
      renderSubtitlesOnCanvas(ctx, w, h, segments, video.currentTime * 1000, style);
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
      const pct = Math.max(2, Math.min(98, Math.round((video.currentTime / effectiveDurSec) * 100)));
      onProgress(pct, `Incrustando subtítulos (${Math.round(video.currentTime)} / ${Math.round(effectiveDurSec)} s)...`);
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
  const safeBase = take.title
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/gi, '-')
    .replace(/^-+|-+$/g, '') || 'grabacion';

  const formatMeta = EXPORT_FORMATS.find((f) => f.id === format)!;
  const filename = `${safeBase}.${formatMeta.extension}`;

  const shouldBurnSubtitles =
    Boolean(options?.burnSubtitles) &&
    take.subtitles.length > 0 &&
    take.subtitleStyle.enabled;

  let workingBlob = take.blob;
  let workingMime = take.mimeType;

  const willDirectCopyAfterBurn =
    quality === 'high' &&
    ((format === 'webm' && workingMime.includes('webm')) ||
      (format === 'mp4' && workingMime.includes('mp4')));

  if (shouldBurnSubtitles) {
    const burnWeight = willDirectCopyAfterBurn ? 0.96 : 0.45;
    const baked = await burnSubtitlesIntoBlob(
      take.blob,
      take.width,
      take.height,
      take.durationMs,
      take.hasAudio,
      take.subtitles,
      { ...take.subtitleStyle, enabled: true },
      (pct, stage) => {
        onProgress(Math.max(2, Math.round(pct * burnWeight)), stage);
      }
    );
    workingBlob = baked.blob;
    workingMime = baked.mimeType;
  }

  const isSourceWebm = workingMime.includes('webm');
  const isSourceMp4 = workingMime.includes('mp4');

  // Instant zero-reencode download when format natively matches recorded/baked stream & high quality selected
  if (quality === 'high' && ((format === 'webm' && isSourceWebm) || (format === 'mp4' && isSourceMp4))) {
    onProgress(100, shouldBurnSubtitles ? 'Subtítulos incrustados y archivo listo' : 'Descarga directa lista');
    return { blob: workingBlob, filename, directCopy: !shouldBurnSubtitles };
  }

  const offset = shouldBurnSubtitles ? 46 : 4;
  const span = shouldBurnSubtitles ? 52 : 92;

  onProgress(offset, 'Cargando motor de conversión multimedia...');
  const ffmpeg = await getFFmpeg();

  const progressHandler = ({ progress }: { progress: number }) => {
    const pct = Math.max(offset + 2, Math.min(98, Math.round(offset + progress * span)));
    onProgress(pct, `Codificando a ${formatMeta.label}...`);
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

    if (format === 'mp4') {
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
      const bitrate = quality === 'high' ? '3M' : quality === 'balanced' ? '1500k' : '800k';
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
      args.push(
        '-c:v', 'mpeg4',
        '-q:v', qscale,
        '-vf', scaleFilter
      );
      if (take.hasAudio) {
        args.push('-c:a', 'aac', '-b:a', '192k');
      } else {
        args.push('-an');
      }
      args.push('-f', 'avi', '-y', outputName);
    } else if (format === 'gif') {
      const gifFps = quality === 'high' ? '14' : quality === 'balanced' ? '10' : '8';
      const gifWidth = quality === 'high' ? '800' : quality === 'balanced' ? '640' : '480';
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
    const bytes = outputData instanceof Uint8Array ? outputData : new TextEncoder().encode(outputData);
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
