import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile } from '@ffmpeg/util';
import type { ExportFormat, ExportQuality, RecordedTake } from '../types/studio';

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

export async function exportTakeToFormat(
  take: RecordedTake,
  format: ExportFormat,
  quality: ExportQuality,
  onProgress: (percent: number, stageLabel: string) => void
): Promise<{ blob: Blob; filename: string; directCopy: boolean }> {
  const safeBase = take.title
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/gi, '-')
    .replace(/^-+|-+$/g, '') || 'grabacion';

  const formatMeta = EXPORT_FORMATS.find((f) => f.id === format)!;
  const filename = `${safeBase}.${formatMeta.extension}`;

  const isSourceWebm = take.mimeType.includes('webm');
  const isSourceMp4 = take.mimeType.includes('mp4');

  // Instant zero-reencode download when format natively matches recorded stream & high quality selected
  if (quality === 'high' && ((format === 'webm' && isSourceWebm) || (format === 'mp4' && isSourceMp4))) {
    onProgress(100, 'Descarga directa lista');
    return { blob: take.blob, filename, directCopy: true };
  }

  onProgress(4, 'Cargando motor de conversión multimedia...');
  const ffmpeg = await getFFmpeg();

  const progressHandler = ({ progress }: { progress: number }) => {
    const pct = Math.max(8, Math.min(98, Math.round(progress * 100)));
    onProgress(pct, `Codificando a ${formatMeta.label}...`);
  };
  ffmpeg.on('progress', progressHandler);

  const inputName = isSourceMp4 ? 'input.mp4' : 'input.webm';
  const outputName = `output.${formatMeta.extension}`;

  try {
    onProgress(8, 'Preparando pista de vídeo...');
    const fileData = await fetchFile(take.blob);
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
