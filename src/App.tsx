import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Check, Copy, ExternalLink, X } from 'lucide-react';
import { InspectorPanel } from './components/InspectorPanel';
import { LibraryExportView } from './components/LibraryExportView';
import { StageViewport } from './components/StageViewport';
import { TopBar, type WorkspaceTab } from './components/TopBar';
import { TransportBar } from './components/TransportBar';
import type {
  AudioConfig,
  CameraConfig,
  CaptureMode,
  CropRect,
  MediaDeviceOption,
  RecordedTake,
  RecordingFps,
  RecordingQuality,
  RecordingStatus,
  SubtitleSegment,
  SubtitleStyleConfig,
} from './types/studio';
import { StudioAudioMixer } from './utils/audioMixer';
import { buildMaskPath, getEffectiveAspect } from './utils/canvasMask';
import { pickBestRecorderMimeType } from './utils/exporter';
import {
  LiveSpeechDictation,
  transcribeBlobWithLocalWhisper,
} from './utils/speechTranscriber';
import { DEFAULT_SUBTITLE_STYLE } from './utils/subtitleRenderer';

function makeEven(n: number): number {
  const rounded = Math.round(n);
  return rounded % 2 === 0 ? rounded : Math.max(2, rounded - 1);
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('studio');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [displayPolicyBlocked, setDisplayPolicyBlocked] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Capture & recording config
  const [captureMode, setCaptureMode] = useState<CaptureMode>('monitor');
  const [cropRect, setCropRect] = useState<CropRect>({
    x: 0.12,
    y: 0.12,
    width: 0.76,
    height: 0.76,
  });
  const [isEditingCrop, setIsEditingCrop] = useState(false);

  const [quality, setQuality] = useState<RecordingQuality>('1080p');
  const [fps, setFps] = useState<RecordingFps>(30);
  const [useCountdown, setUseCountdown] = useState(true);
  const [countdownSeconds, setCountdownSeconds] = useState(3);

  // Devices
  const [cameraDevices, setCameraDevices] = useState<MediaDeviceOption[]>([]);
  const [micDevices, setMicDevices] = useState<MediaDeviceOption[]>([]);

  // Streams state
  const [hasScreen, setHasScreen] = useState(false);
  const [screenLabel, setScreenLabel] = useState('');
  const [screenNaturalSize, setScreenNaturalSize] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [hasSystemAudioTrack, setHasSystemAudioTrack] = useState(false);
  const [hasCamera, setHasCamera] = useState(false);

  const [cameraConfig, setCameraConfig] = useState<CameraConfig>({
    enabled: false,
    deviceId: '',
    mirror: true,
    maskShape: 'circle',
    cornerRadius: 20,
    aspectRatio: '1:1',
    sides: 6,
    rotation: 0,
    starPoints: 5,
    starInnerRatio: 0.45,
    polygonSmoothness: 0.08,
    opacity: 1,
    x: 0.76,
    y: 0.66,
    widthRatio: 0.2,
    borderWidth: 3,
    borderColor: '#FFFFFF',
  });

  const [audioConfig, setAudioConfig] = useState<AudioConfig>({
    systemEnabled: true,
    systemVolume: 1,
    micEnabled: false,
    micDeviceId: '',
    micVolume: 1,
  });

  const [audioLevels, setAudioLevels] = useState({ system: 0, mic: 0 });

  // Recording state
  const [recordingStatus, setRecordingStatus] = useState<RecordingStatus>('idle');
  const [elapsedMs, setElapsedMs] = useState(0);
  const [takes, setTakes] = useState<RecordedTake[]>([]);
  const [selectedTakeId, setSelectedTakeId] = useState<string | null>(null);

  // Subtitles state (pre-recording config + live non-destructive preview)
  const [subtitleStyle, setSubtitleStyle] = useState<SubtitleStyleConfig>(
    DEFAULT_SUBTITLE_STYLE
  );
  const [isSubtitleTabOpen, setIsSubtitleTabOpen] = useState(false);
  const [sampleSubtitleText, setSampleSubtitleText] = useState(
    'Así lucirán tus subtítulos en la grabación y podrás editarlos antes de exportar'
  );
  const [liveSubtitleText, setLiveSubtitleText] = useState('');
  const [isTestingDictation, setIsTestingDictation] = useState(false);
  const [autoWhisperStatus, setAutoWhisperStatus] = useState<string | null>(null);

  // Refs for media elements, streams, mixer, canvas & recorder
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const screenVideoRef = useRef<HTMLVideoElement | null>(null);
  const screenImageRef = useRef<HTMLImageElement | null>(null);
  const screenBgUrlRef = useRef<string | null>(null);
  const cameraVideoRef = useRef<HTMLVideoElement | null>(null);

  const screenStreamRef = useRef<MediaStream | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const mixerRef = useRef<StudioAudioMixer | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  const dictationRef = useRef<LiveSpeechDictation | null>(null);
  const recordedSubtitlesRef = useRef<SubtitleSegment[]>([]);
  const liveClearTimerRef = useRef<number | null>(null);
  const latestInterimRef = useRef('');

  const countdownTimerRef = useRef<number | null>(null);
  const elapsedTimerRef = useRef<number | null>(null);
  const accumulatedMsRef = useRef(0);
  const segmentStartRef = useRef(0);

  // Latest state refs for compositor loop
  const cameraConfigRef = useRef(cameraConfig);
  cameraConfigRef.current = cameraConfig;
  const captureModeRef = useRef(captureMode);
  captureModeRef.current = captureMode;
  const cropRectRef = useRef(cropRect);
  cropRectRef.current = cropRect;
  const isEditingCropRef = useRef(isEditingCrop);
  isEditingCropRef.current = isEditingCrop;
  const hasScreenRef = useRef(hasScreen);
  hasScreenRef.current = hasScreen;
  const hasCameraRef = useRef(hasCamera);
  hasCameraRef.current = hasCamera;
  const recordingStatusRef = useRef(recordingStatus);
  recordingStatusRef.current = recordingStatus;

  // Ensure mixer singleton
  if (!mixerRef.current) {
    mixerRef.current = new StudioAudioMixer();
  }

  // Output canvas dimensions
  const { canvasWidth, canvasHeight } = useMemo(() => {
    let rawW = 1920;
    let rawH = 1080;

    if (hasScreen && screenNaturalSize) {
      if (captureMode === 'custom' && !isEditingCrop) {
        rawW = Math.max(120, Math.round(cropRect.width * screenNaturalSize.width));
        rawH = Math.max(120, Math.round(cropRect.height * screenNaturalSize.height));
      } else {
        rawW = screenNaturalSize.width;
        rawH = screenNaturalSize.height;
      }
    }

    let targetH = rawH;
    let targetW = rawW;

    if (quality === '720p' && rawH > 720) {
      const scale = 720 / rawH;
      targetH = 720;
      targetW = rawW * scale;
    } else if (quality === '1080p' && rawH > 1080) {
      const scale = 1080 / rawH;
      targetH = 1080;
      targetW = rawW * scale;
    } else if (targetW > 3840) {
      const scale = 3840 / targetW;
      targetW = 3840;
      targetH = rawH * scale;
    }

    return {
      canvasWidth: makeEven(targetW),
      canvasHeight: makeEven(targetH),
    };
  }, [hasScreen, screenNaturalSize, captureMode, isEditingCrop, cropRect, quality]);

  const canvasDimRef = useRef({ width: canvasWidth, height: canvasHeight });
  canvasDimRef.current = { width: canvasWidth, height: canvasHeight };

  // Enumerate connected cameras and microphones
  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const cams = all
        .filter((d) => d.kind === 'videoinput')
        .map((d) => ({ deviceId: d.deviceId, label: d.label, kind: d.kind }));
      const mics = all
        .filter((d) => d.kind === 'audioinput')
        .map((d) => ({ deviceId: d.deviceId, label: d.label, kind: d.kind }));

      setCameraDevices(cams);
      setMicDevices(mics);

      setCameraConfig((prev) =>
        !prev.deviceId && cams.length > 0 ? { ...prev, deviceId: cams[0].deviceId } : prev
      );
      setAudioConfig((prev) =>
        !prev.micDeviceId && mics.length > 0 ? { ...prev, micDeviceId: mics[0].deviceId } : prev
      );
    } catch {
      // ignore enumeration errors until permissions granted
    }
  }, []);

  useEffect(() => {
    void refreshDevices();
    navigator.mediaDevices?.addEventListener?.('devicechange', refreshDevices);
    return () => {
      navigator.mediaDevices?.removeEventListener?.('devicechange', refreshDevices);
    };
  }, [refreshDevices]);

  // Create hidden video elements once
  useEffect(() => {
    const sVid = document.createElement('video');
    sVid.muted = true;
    sVid.playsInline = true;
    sVid.autoplay = true;
    screenVideoRef.current = sVid;

    const cVid = document.createElement('video');
    cVid.muted = true;
    cVid.playsInline = true;
    cVid.autoplay = true;
    cameraVideoRef.current = cVid;

    return () => {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      cameraStreamRef.current?.getTracks().forEach((t) => t.stop());
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
      mixerRef.current?.dispose();
    };
  }, []);

  // Screen capture request
  const stopScreenCapture = useCallback(() => {
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    if (screenVideoRef.current) {
      screenVideoRef.current.pause();
      screenVideoRef.current.srcObject = null;
      screenVideoRef.current.removeAttribute('src');
      screenVideoRef.current.loop = false;
    }
    screenImageRef.current = null;
    if (screenBgUrlRef.current) {
      URL.revokeObjectURL(screenBgUrlRef.current);
      screenBgUrlRef.current = null;
    }
    mixerRef.current?.setSystemStream(null, false, 0);
    setHasScreen(false);
    setScreenLabel('');
    setScreenNaturalSize(null);
    setHasSystemAudioTrack(false);
    setIsEditingCrop(false);
  }, []);

  const requestScreenCapture = useCallback(
    async (modeOverride?: CaptureMode) => {
      setErrorMessage(null);
      setDisplayPolicyBlocked(false);
      const targetMode = modeOverride ?? captureMode;

      if (!navigator.mediaDevices?.getDisplayMedia) {
        setErrorMessage(
          'Este navegador no admite captura de pantalla (getDisplayMedia). Prueba en Chrome/Edge/Firefox en una pestaña normal o carga un vídeo/imagen de fondo.'
        );
        return;
      }

      try {
        await mixerRef.current?.resume();
        const displaySurface =
          targetMode === 'window'
            ? 'window'
            : targetMode === 'monitor'
              ? 'monitor'
              : undefined;

        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getDisplayMedia({
            video: {
              ...(displaySurface ? { displaySurface } : {}),
              frameRate: { ideal: fps },
            } as MediaTrackConstraints,
            audio: true,
          });
        } catch (firstErr) {
          const name = firstErr instanceof DOMException ? firstErr.name : '';
          if (name === 'TypeError' || name === 'OverconstrainedError') {
            try {
              stream = await navigator.mediaDevices.getDisplayMedia({
                video: true,
                audio: true,
              });
            } catch (secondErr) {
              const secondName = secondErr instanceof DOMException ? secondErr.name : '';
              if (secondName === 'NotAllowedError' || secondName === 'SecurityError') {
                throw secondErr;
              }
              stream = await navigator.mediaDevices.getDisplayMedia({
                video: true,
                audio: false,
              });
            }
          } else {
            throw firstErr;
          }
        }

        // Clean up any previous screen stream or local background file
        screenStreamRef.current?.getTracks().forEach((t) => t.stop());
        screenImageRef.current = null;
        if (screenBgUrlRef.current) {
          URL.revokeObjectURL(screenBgUrlRef.current);
          screenBgUrlRef.current = null;
        }
        screenStreamRef.current = stream;

        const videoTrack = stream.getVideoTracks()[0];
        if (videoTrack) {
          setScreenLabel(videoTrack.label || 'Pantalla compartida');
          videoTrack.onended = () => {
            stopScreenCapture();
          };
        }

        if (screenVideoRef.current) {
          screenVideoRef.current.removeAttribute('src');
          screenVideoRef.current.loop = false;
          screenVideoRef.current.srcObject = stream;
          screenVideoRef.current.onloadedmetadata = () => {
            if (screenVideoRef.current) {
              setScreenNaturalSize({
                width: screenVideoRef.current.videoWidth || 1920,
                height: screenVideoRef.current.videoHeight || 1080,
              });
            }
          };
          void screenVideoRef.current.play().catch(() => {});
        }

        const hasSysAudio = stream.getAudioTracks().length > 0;
        setHasSystemAudioTrack(hasSysAudio);
        mixerRef.current?.setSystemStream(
          stream,
          audioConfig.systemEnabled,
          audioConfig.systemVolume
        );

        setHasScreen(true);
        if (targetMode === 'custom') {
          setIsEditingCrop(true);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        const name = err instanceof DOMException ? err.name : '';
        const isPolicyError =
          name === 'SecurityError' ||
          /permissions policy|disallowed|display-capture/i.test(msg);

        if (isPolicyError) {
          setDisplayPolicyBlocked(true);
          setErrorMessage(
            'El visor embebido bloqueó la captura de pantalla por política de permisos (display-capture). Abre el estudio en una pestaña nueva o carga un vídeo/imagen de fondo.'
          );
        } else if (name === 'NotAllowedError') {
          setErrorMessage('Se canceló la selección de pantalla o no se concedió permiso.');
        } else {
          setErrorMessage(
            `No se pudo iniciar la captura de pantalla${msg ? `: ${msg}` : '.'}`
          );
        }
      }
    },
    [captureMode, fps, audioConfig.systemEnabled, audioConfig.systemVolume, stopScreenCapture]
  );

  const handleLoadBackgroundFile = useCallback(
    (file: File) => {
      setErrorMessage(null);
      setDisplayPolicyBlocked(false);
      stopScreenCapture();

      const url = URL.createObjectURL(file);
      screenBgUrlRef.current = url;

      if (file.type.startsWith('image/')) {
        const img = new Image();
        img.onload = () => {
          screenImageRef.current = img;
          setScreenNaturalSize({
            width: img.naturalWidth || 1920,
            height: img.naturalHeight || 1080,
          });
          setScreenLabel(file.name);
          setHasScreen(true);
          if (captureModeRef.current === 'custom') {
            setIsEditingCrop(true);
          }
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          screenBgUrlRef.current = null;
          setErrorMessage('No se pudo cargar la imagen seleccionada.');
        };
        img.src = url;
      } else if (file.type.startsWith('video/')) {
        if (screenVideoRef.current) {
          screenVideoRef.current.srcObject = null;
          screenVideoRef.current.src = url;
          screenVideoRef.current.loop = true;
          screenVideoRef.current.onloadedmetadata = () => {
            if (screenVideoRef.current) {
              setScreenNaturalSize({
                width: screenVideoRef.current.videoWidth || 1920,
                height: screenVideoRef.current.videoHeight || 1080,
              });
              setScreenLabel(file.name);
              setHasScreen(true);
              if (captureModeRef.current === 'custom') {
                setIsEditingCrop(true);
              }
            }
          };
          void screenVideoRef.current.play().catch(() => {});
        }
      }
    },
    [stopScreenCapture]
  );

  const handleSelectCaptureMode = useCallback(
    (mode: CaptureMode) => {
      const prevMode = captureMode;
      setCaptureMode(mode);

      if (mode === 'custom') {
        if (hasScreen) {
          setIsEditingCrop(true);
        } else {
          void requestScreenCapture('custom');
        }
        return;
      }

      setIsEditingCrop(false);
      if (!hasScreen || prevMode !== mode) {
        void requestScreenCapture(mode);
      }
    },
    [captureMode, hasScreen, requestScreenCapture]
  );

  // Camera stream lifecycle
  useEffect(() => {
    let cancelled = false;

    const startOrStopCamera = async () => {
      if (!cameraConfig.enabled) {
        cameraStreamRef.current?.getTracks().forEach((t) => t.stop());
        cameraStreamRef.current = null;
        if (cameraVideoRef.current) {
          cameraVideoRef.current.srcObject = null;
        }
        setHasCamera(false);
        return;
      }

      try {
        const constraints: MediaStreamConstraints = {
          video: cameraConfig.deviceId
            ? { deviceId: { exact: cameraConfig.deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
            : { width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        };
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        cameraStreamRef.current?.getTracks().forEach((t) => t.stop());
        cameraStreamRef.current = stream;
        if (cameraVideoRef.current) {
          cameraVideoRef.current.srcObject = stream;
          void cameraVideoRef.current.play().catch(() => {});
        }
        setHasCamera(true);
        void refreshDevices();
      } catch {
        if (!cancelled) {
          setErrorMessage('No se pudo acceder a la cámara seleccionada. Verifica los permisos del navegador.');
          setCameraConfig((prev) => ({ ...prev, enabled: false }));
          setHasCamera(false);
        }
      }
    };

    void startOrStopCamera();
    return () => {
      cancelled = true;
    };
  }, [cameraConfig.enabled, cameraConfig.deviceId, refreshDevices]);

  // Microphone stream lifecycle
  useEffect(() => {
    let cancelled = false;

    const startOrStopMic = async () => {
      if (!audioConfig.micEnabled) {
        micStreamRef.current?.getTracks().forEach((t) => t.stop());
        micStreamRef.current = null;
        mixerRef.current?.setMicStream(null, false, 0);
        return;
      }

      try {
        await mixerRef.current?.resume();
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: audioConfig.micDeviceId
            ? {
                deviceId: { exact: audioConfig.micDeviceId },
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true,
              }
            : {
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true,
              },
          video: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        micStreamRef.current?.getTracks().forEach((t) => t.stop());
        micStreamRef.current = stream;
        mixerRef.current?.setMicStream(stream, true, audioConfig.micVolume);
        void refreshDevices();
      } catch {
        if (!cancelled) {
          setErrorMessage('No se pudo acceder al micrófono. Verifica los permisos del navegador.');
          setAudioConfig((prev) => ({ ...prev, micEnabled: false }));
        }
      }
    };

    void startOrStopMic();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audioConfig.micEnabled, audioConfig.micDeviceId, refreshDevices]);

  // Real-time gain updates without restarting streams
  useEffect(() => {
    mixerRef.current?.updateSystemGain(audioConfig.systemEnabled, audioConfig.systemVolume);
  }, [audioConfig.systemEnabled, audioConfig.systemVolume]);

  useEffect(() => {
    mixerRef.current?.updateMicGain(audioConfig.micEnabled, audioConfig.micVolume);
  }, [audioConfig.micEnabled, audioConfig.micVolume]);

  // VU Meter polling
  useEffect(() => {
    if (activeTab !== 'studio') return;
    const id = window.setInterval(() => {
      if (mixerRef.current) {
        setAudioLevels(mixerRef.current.getLevels());
      }
    }, 60);
    return () => window.clearInterval(id);
  }, [activeTab]);

  // Draw one composite frame onto canvas
  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { width: cw, height: ch } = canvasDimRef.current;
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = '#0B0D11';
    ctx.fillRect(0, 0, cw, ch);

    const sVid = screenVideoRef.current;
    const sImg = screenImageRef.current;
    if (hasScreenRef.current && sVid && sVid.readyState >= 2 && sVid.videoWidth > 0) {
      if (captureModeRef.current === 'custom' && !isEditingCropRef.current) {
        const cr = cropRectRef.current;
        const sx = Math.max(0, cr.x * sVid.videoWidth);
        const sy = Math.max(0, cr.y * sVid.videoHeight);
        const sw = Math.max(1, cr.width * sVid.videoWidth);
        const sh = Math.max(1, cr.height * sVid.videoHeight);
        ctx.drawImage(sVid, sx, sy, sw, sh, 0, 0, cw, ch);
      } else {
        ctx.drawImage(sVid, 0, 0, cw, ch);
      }
    } else if (hasScreenRef.current && sImg && sImg.complete && sImg.naturalWidth > 0) {
      if (captureModeRef.current === 'custom' && !isEditingCropRef.current) {
        const cr = cropRectRef.current;
        const sx = Math.max(0, cr.x * sImg.naturalWidth);
        const sy = Math.max(0, cr.y * sImg.naturalHeight);
        const sw = Math.max(1, cr.width * sImg.naturalWidth);
        const sh = Math.max(1, cr.height * sImg.naturalHeight);
        ctx.drawImage(sImg, sx, sy, sw, sh, 0, 0, cw, ch);
      } else {
        ctx.drawImage(sImg, 0, 0, cw, ch);
      }
    } else {
      // Clean dark gradient canvas when recording camera-only
      const grad = ctx.createLinearGradient(0, 0, cw, ch);
      grad.addColorStop(0, '#0F131A');
      grad.addColorStop(1, '#090B0E');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, cw, ch);
    }

    const cam = cameraConfigRef.current;
    const cVid = cameraVideoRef.current;
    if (
      cam.enabled &&
      hasCameraRef.current &&
      cVid &&
      cVid.readyState >= 2 &&
      cVid.videoWidth > 0 &&
      !isEditingCropRef.current
    ) {
      const effectiveAspect = getEffectiveAspect(cam.maskShape, cam.aspectRatio);
      const camW = cam.widthRatio * cw;
      const camH = camW / effectiveAspect;
      const camX = cam.x * cw;
      const camY = cam.y * ch;

      // Object-cover source rectangle so webcam never stretches
      const srcW = cVid.videoWidth;
      const srcH = cVid.videoHeight;
      const srcAspect = srcW / srcH;
      const dstAspect = camW / camH;

      let cropW = srcW;
      let cropH = srcH;
      let cropX = 0;
      let cropY = 0;

      if (srcAspect > dstAspect) {
        cropW = srcH * dstAspect;
        cropX = (srcW - cropW) / 2;
      } else {
        cropH = srcW / dstAspect;
        cropY = (srcH - cropH) / 2;
      }

      ctx.save();
      ctx.globalAlpha = cam.opacity;
      buildMaskPath(ctx, camX, camY, camW, camH, cam);
      ctx.clip();

      if (cam.mirror) {
        ctx.translate(camX + camW, camY);
        ctx.scale(-1, 1);
        ctx.drawImage(cVid, cropX, cropY, cropW, cropH, 0, 0, camW, camH);
      } else {
        ctx.drawImage(cVid, cropX, cropY, cropW, cropH, camX, camY, camW, camH);
      }
      ctx.restore();

      if (cam.borderWidth > 0) {
        ctx.save();
        ctx.globalAlpha = cam.opacity;
        buildMaskPath(ctx, camX, camY, camW, camH, cam);
        ctx.lineWidth = cam.borderWidth * Math.max(1, cw / 960);
        ctx.strokeStyle = cam.borderColor;
        ctx.stroke();
        ctx.restore();
      }
    }
  }, []);

  // Compositor render loop (RAF when visible + Web Worker timer so background tabs keep recording frames)
  useEffect(() => {
    let rafId = 0;
    let mounted = true;

    const rafLoop = () => {
      if (!mounted) return;
      drawFrame();
      rafId = window.requestAnimationFrame(rafLoop);
    };
    rafId = window.requestAnimationFrame(rafLoop);

    const workerCode = `
      let timer = null;
      self.onmessage = function(e) {
        if (e.data.cmd === 'start') {
          if (timer) clearInterval(timer);
          timer = setInterval(() => self.postMessage('tick'), e.data.interval);
        } else if (e.data.cmd === 'stop') {
          if (timer) clearInterval(timer);
          timer = null;
        }
      };
    `;
    const workerBlob = new Blob([workerCode], { type: 'application/javascript' });
    const workerUrl = URL.createObjectURL(workerBlob);
    const worker = new Worker(workerUrl);

    worker.onmessage = () => {
      if (document.hidden && recordingStatusRef.current === 'recording') {
        drawFrame();
      }
    };
    worker.postMessage({ cmd: 'start', interval: Math.round(1000 / fps) });

    return () => {
      mounted = false;
      window.cancelAnimationFrame(rafId);
      worker.postMessage({ cmd: 'stop' });
      worker.terminate();
      URL.revokeObjectURL(workerUrl);
    };
  }, [drawFrame, fps]);

  const stopDictation = useCallback(() => {
    if (liveClearTimerRef.current !== null) {
      window.clearTimeout(liveClearTimerRef.current);
      liveClearTimerRef.current = null;
    }
    dictationRef.current?.stop();
    dictationRef.current = null;
    setIsTestingDictation(false);
    setLiveSubtitleText('');
    latestInterimRef.current = '';
  }, []);

  const handleToggleTestDictation = useCallback(() => {
    if (isTestingDictation) {
      stopDictation();
      return;
    }
    if (recordingStatus !== 'idle') return;

    const startedAt = performance.now();
    const dict = new LiveSpeechDictation({
      getElapsedMs: () => performance.now() - startedAt,
      onInterimText: (txt) => {
        latestInterimRef.current = txt;
        if (txt) {
          if (liveClearTimerRef.current !== null) {
            window.clearTimeout(liveClearTimerRef.current);
          }
          setLiveSubtitleText(txt);
        }
      },
      onSegmentsAdded: (segs) => {
        const last = segs[segs.length - 1];
        if (last) {
          setLiveSubtitleText(last.text);
          if (liveClearTimerRef.current !== null) {
            window.clearTimeout(liveClearTimerRef.current);
          }
          liveClearTimerRef.current = window.setTimeout(() => {
            setLiveSubtitleText('');
          }, 2200);
        }
      },
      onError: (msg) => setErrorMessage(msg),
      onStateChange: (active) => setIsTestingDictation(active),
    });

    dictationRef.current = dict;
    dict.start(subtitleStyle.language);
  }, [isTestingDictation, recordingStatus, stopDictation, subtitleStyle.language]);

  // Begin actual MediaRecorder capture
  const beginMediaRecording = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    stopDictation();
    setIsEditingCrop(false);
    await mixerRef.current?.resume();

    drawFrame();
    const videoStream = canvas.captureStream(fps);
    const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

    const mixedAudioTracks = mixerRef.current?.getMixedAudioTracks() || [];
    const hasAudio = mixedAudioTracks.length > 0;
    for (const track of mixedAudioTracks) {
      tracks.push(track);
    }

    const combinedStream = new MediaStream(tracks);
    const mimeType = pickBestRecorderMimeType();
    const options: MediaRecorderOptions = {
      ...(mimeType ? { mimeType } : {}),
      videoBitsPerSecond: quality === '720p' ? 4_000_000 : quality === '1080p' ? 8_000_000 : 12_000_000,
    };

    try {
      const recorder = new MediaRecorder(combinedStream, options);
      chunksRef.current = [];
      recordedSubtitlesRef.current = [];

      const recWidth = canvasDimRef.current.width;
      const recHeight = canvasDimRef.current.height;
      const snapshotSubtitleStyle: SubtitleStyleConfig = { ...subtitleStyle };

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        if (elapsedTimerRef.current) {
          window.clearInterval(elapsedTimerRef.current);
          elapsedTimerRef.current = null;
        }

        const totalDuration = accumulatedMsRef.current;
        const danglingInterim = latestInterimRef.current.trim();
        stopDictation();

        if (danglingInterim && snapshotSubtitleStyle.enabled && snapshotSubtitleStyle.engine === 'webspeech') {
          const endMs = Math.max(800, Math.round(totalDuration));
          const startMs = Math.max(0, endMs - Math.max(1000, danglingInterim.split(/\s+/).length * 320));
          recordedSubtitlesRef.current.push({
            id: `seg-end-${Date.now()}`,
            startMs,
            endMs,
            text: danglingInterim,
          });
        }

        const finalMime = recorder.mimeType || mimeType || 'video/webm';
        const blob = new Blob(chunksRef.current, { type: finalMime });
        const url = URL.createObjectURL(blob);

        const now = new Date();
        const pad = (n: number) => String(n).padStart(2, '0');
        const takeTitle = `Grabación ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
        const takeId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

        const initialSubtitles = [...recordedSubtitlesRef.current];

        const newTake: RecordedTake = {
          id: takeId,
          title: takeTitle,
          blob,
          url,
          mimeType: finalMime,
          durationMs: totalDuration,
          width: recWidth,
          height: recHeight,
          createdAt: Date.now(),
          hasAudio,
          subtitles: initialSubtitles,
          subtitleStyle: snapshotSubtitleStyle,
        };

        setTakes((prev) => [newTake, ...prev]);
        setSelectedTakeId(newTake.id);
        setRecordingStatus('idle');
        setElapsedMs(0);
        accumulatedMsRef.current = 0;
        setActiveTab('library');

        // If Whisper local engine was selected before recording, transcribe automatically in browser
        if (
          snapshotSubtitleStyle.enabled &&
          snapshotSubtitleStyle.engine === 'whisper-local' &&
          hasAudio
        ) {
          setAutoWhisperStatus('Transcribiendo con Whisper local en el navegador...');
          void transcribeBlobWithLocalWhisper(
            blob,
            snapshotSubtitleStyle.language,
            (pct, stage) => {
              setAutoWhisperStatus(`${stage} (${pct}%)`);
            }
          )
            .then((segments) => {
              setTakes((prev) =>
                prev.map((t) =>
                  t.id === takeId ? { ...t, subtitles: segments } : t
                )
              );
              setAutoWhisperStatus(null);
            })
            .catch(() => {
              setAutoWhisperStatus(null);
            });
        }
      };

      recorderRef.current = recorder;
      accumulatedMsRef.current = 0;
      segmentStartRef.current = performance.now();
      setElapsedMs(0);

      recorder.start(500);
      setRecordingStatus('recording');

      if (subtitleStyle.enabled && subtitleStyle.engine === 'webspeech') {
        const dict = new LiveSpeechDictation({
          getElapsedMs: () =>
            accumulatedMsRef.current +
            (recordingStatusRef.current === 'recording'
              ? performance.now() - segmentStartRef.current
              : 0),
          isPaused: () => recordingStatusRef.current !== 'recording',
          onInterimText: (txt) => {
            latestInterimRef.current = txt;
            if (txt) {
              if (liveClearTimerRef.current !== null) {
                window.clearTimeout(liveClearTimerRef.current);
              }
              setLiveSubtitleText(txt);
            }
          },
          onSegmentsAdded: (segs) => {
            recordedSubtitlesRef.current.push(...segs);
            const last = segs[segs.length - 1];
            if (last) {
              setLiveSubtitleText(last.text);
              if (liveClearTimerRef.current !== null) {
                window.clearTimeout(liveClearTimerRef.current);
              }
              liveClearTimerRef.current = window.setTimeout(() => {
                setLiveSubtitleText('');
              }, 2400);
            }
          },
          onError: (msg) => setErrorMessage(msg),
        });
        dictationRef.current = dict;
        dict.start(subtitleStyle.language);
      }

      elapsedTimerRef.current = window.setInterval(() => {
        if (recordingStatusRef.current === 'recording') {
          setElapsedMs(accumulatedMsRef.current + (performance.now() - segmentStartRef.current));
        }
      }, 150);
    } catch {
      stopDictation();
      setErrorMessage('No se pudo inicializar el grabador de vídeo en este navegador.');
      setRecordingStatus('idle');
    }
  }, [drawFrame, fps, quality, stopDictation, subtitleStyle]);

  const handleStartRecording = useCallback(() => {
    if (recordingStatus !== 'idle') return;
    if (!hasScreen && !(cameraConfig.enabled && hasCamera)) {
      setErrorMessage('Conecta primero una pantalla/ventana o activa la cámara para grabar.');
      return;
    }

    setErrorMessage(null);

    if (!useCountdown) {
      void beginMediaRecording();
      return;
    }

    setRecordingStatus('countdown');
    setCountdownSeconds(3);
    let remaining = 3;

    countdownTimerRef.current = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        if (countdownTimerRef.current) {
          window.clearInterval(countdownTimerRef.current);
          countdownTimerRef.current = null;
        }
        void beginMediaRecording();
      } else {
        setCountdownSeconds(remaining);
      }
    }, 1000);
  }, [recordingStatus, hasScreen, cameraConfig.enabled, hasCamera, useCountdown, beginMediaRecording]);

  const handlePauseToggle = useCallback(() => {
    const rec = recorderRef.current;
    if (!rec) return;

    if (recordingStatus === 'recording' && rec.state === 'recording') {
      rec.pause();
      accumulatedMsRef.current += performance.now() - segmentStartRef.current;
      setElapsedMs(accumulatedMsRef.current);
      setRecordingStatus('paused');
    } else if (recordingStatus === 'paused' && rec.state === 'paused') {
      rec.resume();
      segmentStartRef.current = performance.now();
      setRecordingStatus('recording');
    }
  }, [recordingStatus]);

  const handleStopRecording = useCallback(() => {
    if (recordingStatus === 'countdown') {
      if (countdownTimerRef.current) {
        window.clearInterval(countdownTimerRef.current);
        countdownTimerRef.current = null;
      }
      setRecordingStatus('idle');
      return;
    }

    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      if (recordingStatus === 'recording') {
        accumulatedMsRef.current += performance.now() - segmentStartRef.current;
      }
      rec.stop();
    } else {
      setRecordingStatus('idle');
    }
  }, [recordingStatus]);

  const handleTopBarPrimaryAction = useCallback(() => {
    if (activeTab === 'library') {
      setActiveTab('studio');
      return;
    }
    if (recordingStatus === 'idle') {
      handleStartRecording();
    } else {
      handleStopRecording();
    }
  }, [activeTab, recordingStatus, handleStartRecording, handleStopRecording]);

  const handleDeleteTake = useCallback((id: string) => {
    setTakes((prev) => {
      const target = prev.find((t) => t.id === id);
      if (target) {
        URL.revokeObjectURL(target.url);
      }
      const next = prev.filter((t) => t.id !== id);
      setSelectedTakeId((curr) => (curr === id ? next[0]?.id ?? null : curr));
      return next;
    });
  }, []);

  const handleRenameTake = useCallback((id: string, title: string) => {
    setTakes((prev) => prev.map((t) => (t.id === id ? { ...t, title } : t)));
  }, []);

  const handleUpdateTakeSubtitles = useCallback(
    (id: string, subtitles: SubtitleSegment[]) => {
      setTakes((prev) =>
        prev.map((t) => (t.id === id ? { ...t, subtitles } : t))
      );
    },
    []
  );

  const handleUpdateTakeSubtitleStyle = useCallback(
    (
      id: string,
      updater: (prev: SubtitleStyleConfig) => SubtitleStyleConfig
    ) => {
      setTakes((prev) =>
        prev.map((t) =>
          t.id === id ? { ...t, subtitleStyle: updater(t.subtitleStyle) } : t
        )
      );
    },
    []
  );

  const canRecord = hasScreen || (cameraConfig.enabled && hasCamera);

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#0C0E12] text-slate-100">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        takesCount={takes.length}
        recordingStatus={recordingStatus}
        onPrimaryAction={handleTopBarPrimaryAction}
      />

      {errorMessage && (
        <div
          role="alert"
          className="shrink-0 bg-rose-950/70 border-b border-rose-500/30 px-6 py-2.5 flex flex-wrap items-center justify-between gap-4 text-xs text-rose-200"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {displayPolicyBlocked && (
              <>
                <a
                  href={typeof window !== 'undefined' ? window.location.href : '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-white/15 hover:bg-white/25 text-white font-medium transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Abrir en pestaña nueva
                </a>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(window.location.href);
                    setCopiedLink(true);
                    window.setTimeout(() => setCopiedLink(false), 2000);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-rose-100 font-medium transition-colors cursor-pointer"
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copiar enlace
                    </>
                  )}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                setErrorMessage(null);
                setDisplayPolicyBlocked(false);
              }}
              className="p-1 rounded hover:bg-white/10 text-rose-300 cursor-pointer"
              aria-label="Cerrar aviso"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {autoWhisperStatus && (
        <div className="shrink-0 bg-blue-950/60 border-b border-blue-500/30 px-6 py-2 text-xs text-blue-200 flex items-center justify-between">
          <span>{autoWhisperStatus}</span>
        </div>
      )}

      {activeTab === 'studio' ? (
        <main className="flex-1 min-h-0 flex flex-col lg:flex-row">
          {/* Center Stage + Bottom Transport */}
          <div className="flex-1 min-w-0 min-h-0 flex flex-col">
            <StageViewport
              canvasRef={canvasRef}
              canvasWidth={canvasWidth}
              canvasHeight={canvasHeight}
              screenNaturalSize={screenNaturalSize}
              fps={fps}
              captureMode={captureMode}
              onSelectCaptureMode={handleSelectCaptureMode}
              hasScreen={hasScreen}
              hasCamera={hasCamera}
              onRequestScreen={requestScreenCapture}
              onStopScreen={stopScreenCapture}
              onLoadBackgroundFile={handleLoadBackgroundFile}
              onToggleCamera={() =>
                setCameraConfig((prev) => ({ ...prev, enabled: !prev.enabled }))
              }
              cameraConfig={cameraConfig}
              onChangeCameraConfig={setCameraConfig}
              cropRect={cropRect}
              onChangeCropRect={setCropRect}
              isEditingCrop={isEditingCrop}
              onSetEditingCrop={setIsEditingCrop}
              recordingStatus={recordingStatus}
              countdownSeconds={countdownSeconds}
              subtitleStyle={subtitleStyle}
              liveSubtitleText={liveSubtitleText}
              showSampleSubtitle={isSubtitleTabOpen}
              sampleSubtitleText={sampleSubtitleText}
            />

            <TransportBar
              status={recordingStatus}
              elapsedMs={elapsedMs}
              countdownSeconds={countdownSeconds}
              useCountdown={useCountdown}
              onToggleCountdown={() => setUseCountdown((v) => !v)}
              quality={quality}
              onChangeQuality={setQuality}
              fps={fps}
              onChangeFps={setFps}
              canRecord={canRecord}
              onStart={handleStartRecording}
              onPauseToggle={handlePauseToggle}
              onStop={handleStopRecording}
            />
          </div>

          {/* Right Studio Inspector */}
          <InspectorPanel
            captureMode={captureMode}
            onSelectCaptureMode={handleSelectCaptureMode}
            hasScreen={hasScreen}
            screenLabel={screenLabel}
            screenNaturalSize={screenNaturalSize}
            onRequestScreen={requestScreenCapture}
            onLoadBackgroundFile={handleLoadBackgroundFile}
            isEditingCrop={isEditingCrop}
            onSetEditingCrop={setIsEditingCrop}
            cropRect={cropRect}
            cameraDevices={cameraDevices}
            micDevices={micDevices}
            onRefreshDevices={refreshDevices}
            cameraConfig={cameraConfig}
            onChangeCameraConfig={setCameraConfig}
            onToggleCamera={() =>
              setCameraConfig((prev) => ({ ...prev, enabled: !prev.enabled }))
            }
            audioConfig={audioConfig}
            onChangeAudioConfig={setAudioConfig}
            hasSystemAudioTrack={hasSystemAudioTrack}
            audioLevels={audioLevels}
            canvasWidth={canvasWidth}
            canvasHeight={canvasHeight}
            recordingStatus={recordingStatus}
            subtitleStyle={subtitleStyle}
            onChangeSubtitleStyle={setSubtitleStyle}
            isTestingDictation={isTestingDictation}
            onToggleTestDictation={handleToggleTestDictation}
            sampleSubtitleText={sampleSubtitleText}
            onChangeSampleSubtitleText={setSampleSubtitleText}
            onSubtitleTabChange={setIsSubtitleTabOpen}
          />
        </main>
      ) : (
        <LibraryExportView
          takes={takes}
          selectedTakeId={selectedTakeId}
          onSelectTake={setSelectedTakeId}
          onRenameTake={handleRenameTake}
          onUpdateTakeSubtitles={handleUpdateTakeSubtitles}
          onUpdateTakeSubtitleStyle={handleUpdateTakeSubtitleStyle}
          onDeleteTake={handleDeleteTake}
          onBackToStudio={() => setActiveTab('studio')}
        />
      )}
    </div>
  );
}
