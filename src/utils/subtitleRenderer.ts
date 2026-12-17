import type { SubtitleSegment, SubtitleStyleConfig } from '../types/studio';

export const DEFAULT_SUBTITLE_STYLE: SubtitleStyleConfig = {
  enabled: true,
  engine: 'webspeech',
  language: 'es-ES',
  positionPreset: 'bottom',
  positionY: 84,
  positionX: 50,
  maxWidthPct: 78,
  maxLines: 2,
  align: 'center',
  fontFamily: 'Plus Jakarta Sans',
  fontSize: 48,
  fontWeight: '700',
  italic: false,
  uppercase: false,
  letterSpacing: 0,
  lineHeight: 1.25,
  textColor: '#FFFFFF',
  gradientEnabled: false,
  gradientColorStart: '#60A5FA',
  gradientColorEnd: '#F472B6',
  gradientAngle: 90,
  outlineEnabled: true,
  outlineColor: '#090B0E',
  outlineWidth: 5,
  shadowEnabled: true,
  shadowColor: '#000000',
  shadowBlur: 12,
  shadowOffsetX: 0,
  shadowOffsetY: 4,
  effect3dEnabled: false,
  effect3dDepth: 6,
  effect3dColor: '#1E3A8A',
  effect3dAngle: 135,
  glowEnabled: false,
  glowColor: '#3B82F6',
  glowIntensity: 18,
  highlightMode: 'none',
  highlightBgColor: '#090B0E',
  highlightBgOpacity: 0,
  highlightActiveColor: '#2563EB',
  highlightRadius: 12,
  animation: 'pop',
};

export const SUBTITLE_FONT_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans' },
  { value: 'Montserrat', label: 'Montserrat' },
  { value: 'Oswald', label: 'Oswald (Condensada)' },
  { value: 'Bebas Neue', label: 'Bebas Neue (Impacto)' },
  { value: 'Playfair Display', label: 'Playfair Display (Serif)' },
  { value: 'DM Sans', label: 'DM Sans' },
  { value: 'JetBrains Mono', label: 'JetBrains Mono' },
];

export const SUBTITLE_LANGUAGE_OPTIONS: Array<{
  code: string;
  whisperLang: string;
  label: string;
}> = [
  { code: 'es-ES', whisperLang: 'spanish', label: 'Español (España)' },
  { code: 'es-MX', whisperLang: 'spanish', label: 'Español (Latinoamérica)' },
  { code: 'en-US', whisperLang: 'english', label: 'Inglés (EE. UU.)' },
  { code: 'pt-BR', whisperLang: 'portuguese', label: 'Portugués (Brasil)' },
  { code: 'fr-FR', whisperLang: 'french', label: 'Francés' },
  { code: 'de-DE', whisperLang: 'german', label: 'Alemán' },
  { code: 'it-IT', whisperLang: 'italian', label: 'Italiano' },
];

export const SUBTITLE_PRESETS: Array<{
  id: string;
  name: string;
  patch: Partial<SubtitleStyleConfig>;
}> = [
  {
    id: 'clean-studio',
    name: 'Estudio limpio',
    patch: {
      fontFamily: 'Plus Jakarta Sans',
      fontWeight: '700',
      uppercase: false,
      italic: false,
      textColor: '#FFFFFF',
      gradientEnabled: false,
      outlineEnabled: true,
      outlineColor: '#090B0E',
      outlineWidth: 5,
      shadowEnabled: true,
      shadowBlur: 12,
      effect3dEnabled: false,
      glowEnabled: false,
      highlightMode: 'none',
      highlightBgColor: '#090B0E',
      highlightBgOpacity: 0,
      animation: 'pop',
    },
  },
  {
    id: 'impact-3d',
    name: 'Impacto 3D',
    patch: {
      fontFamily: 'Bebas Neue',
      fontWeight: '800',
      uppercase: true,
      italic: false,
      textColor: '#FACC15',
      gradientEnabled: true,
      gradientColorStart: '#FEF08A',
      gradientColorEnd: '#F59E0B',
      gradientAngle: 180,
      outlineEnabled: true,
      outlineColor: '#0F172A',
      outlineWidth: 7,
      effect3dEnabled: true,
      effect3dDepth: 8,
      effect3dColor: '#7C2D12',
      effect3dAngle: 135,
      shadowEnabled: true,
      shadowBlur: 14,
      glowEnabled: false,
      highlightMode: 'none',
      highlightBgOpacity: 0,
      animation: 'pop',
    },
  },
  {
    id: 'karaoke-pill',
    name: 'Karaoke activo',
    patch: {
      fontFamily: 'Montserrat',
      fontWeight: '800',
      uppercase: false,
      italic: false,
      textColor: '#FFFFFF',
      gradientEnabled: false,
      outlineEnabled: true,
      outlineColor: '#0F172A',
      outlineWidth: 6,
      effect3dEnabled: false,
      shadowEnabled: true,
      shadowBlur: 10,
      glowEnabled: false,
      highlightMode: 'pill-word',
      highlightBgOpacity: 0,
      highlightActiveColor: '#E11D48',
      highlightRadius: 10,
      animation: 'karaoke',
    },
  },
  {
    id: 'neon-gradient',
    name: 'Degradado neón',
    patch: {
      fontFamily: 'Oswald',
      fontWeight: '700',
      uppercase: true,
      italic: false,
      gradientEnabled: true,
      gradientColorStart: '#38BDF8',
      gradientColorEnd: '#F472B6',
      gradientAngle: 90,
      outlineEnabled: true,
      outlineColor: '#090B0E',
      outlineWidth: 4,
      effect3dEnabled: false,
      glowEnabled: true,
      glowColor: '#38BDF8',
      glowIntensity: 20,
      shadowEnabled: false,
      highlightMode: 'none',
      highlightBgOpacity: 0,
      animation: 'slide-up',
    },
  },
  {
    id: 'editorial-serif',
    name: 'Editorial clásico',
    patch: {
      fontFamily: 'Playfair Display',
      fontWeight: '600' as '700',
      uppercase: false,
      italic: true,
      textColor: '#F8FAFC',
      gradientEnabled: false,
      outlineEnabled: false,
      effect3dEnabled: false,
      glowEnabled: false,
      shadowEnabled: true,
      shadowColor: '#000000',
      shadowBlur: 16,
      highlightMode: 'none',
      highlightBgColor: '#090B0E',
      highlightBgOpacity: 0.55,
      highlightRadius: 8,
      animation: 'fade',
    },
  },
];

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0');
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

interface WordToken {
  word: string;
  index: number;
  width: number;
}

function measureWordWithSpacing(
  ctx: CanvasRenderingContext2D,
  text: string,
  letterSpacingPx: number
): number {
  if (!text) return 0;
  if (Math.abs(letterSpacingPx) < 0.05) {
    return ctx.measureText(text).width;
  }
  let total = 0;
  for (let i = 0; i < text.length; i++) {
    total += ctx.measureText(text[i]).width;
    if (i < text.length - 1) total += letterSpacingPx;
  }
  return total;
}

function drawTextWithSpacing(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  letterSpacingPx: number,
  mode: 'fill' | 'stroke'
): void {
  if (Math.abs(letterSpacingPx) < 0.05) {
    if (mode === 'stroke') {
      ctx.strokeText(text, x, y);
    } else {
      ctx.fillText(text, x, y);
    }
    return;
  }
  let cursor = x;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (mode === 'stroke') {
      ctx.strokeText(ch, cursor, y);
    } else {
      ctx.fillText(ch, cursor, y);
    }
    cursor += ctx.measureText(ch).width + letterSpacingPx;
  }
}

export function getActiveSubtitleAtTime(
  segments: SubtitleSegment[],
  currentMs: number
): SubtitleSegment | null {
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (currentMs >= seg.startMs && currentMs <= seg.endMs) {
      return seg;
    }
  }
  return null;
}

export function renderSubtitlesOnCanvas(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  segments: SubtitleSegment[],
  currentMs: number,
  style: SubtitleStyleConfig,
  overrideText?: string | null
): void {
  if (!style.enabled && !overrideText) return;

  let activeSeg: SubtitleSegment | null = null;
  let rawText = '';

  if (overrideText && overrideText.trim().length > 0) {
    rawText = overrideText.trim();
  } else {
    activeSeg = getActiveSubtitleAtTime(segments, currentMs);
    if (!activeSeg || !activeSeg.text.trim()) return;
    rawText = activeSeg.text.trim();
  }

  const displayRaw = style.uppercase ? rawText.toUpperCase() : rawText;
  const scale = canvasHeight / 1080;

  // Animation progress calculation
  let animAlpha = 1;
  let animScale = 1;
  let animOffsetY = 0;
  let wordProgress = 1; // 0..1 across words for karaoke / typewriter

  if (activeSeg) {
    const dur = Math.max(120, activeSeg.endMs - activeSeg.startMs);
    const localTime = Math.max(0, currentMs - activeSeg.startMs);
    const timeRemaining = Math.max(0, activeSeg.endMs - currentMs);

    if (style.animation === 'fade') {
      const inAlpha = Math.min(1, localTime / 180);
      const outAlpha = Math.min(1, timeRemaining / 160);
      animAlpha = Math.min(inAlpha, outAlpha);
    } else if (style.animation === 'pop') {
      const t = Math.min(1, localTime / 200);
      // Slight overshoot settle
      animScale = t < 0.7 ? 0.78 + (t / 0.7) * 0.27 : 1.05 - ((t - 0.7) / 0.3) * 0.05;
      animAlpha = Math.min(1, localTime / 90);
    } else if (style.animation === 'slide-up') {
      const t = Math.min(1, localTime / 220);
      const ease = 1 - Math.pow(1 - t, 3);
      animOffsetY = (1 - ease) * 26 * scale;
      animAlpha = ease;
    } else if (style.animation === 'typewriter') {
      const t = Math.min(1, localTime / (dur * 0.85));
      const charCount = Math.max(1, Math.ceil(displayRaw.length * t));
      wordProgress = t;
      // Slice characters progressively
      const sliced = displayRaw.slice(0, charCount);
      rawText = sliced;
    } else if (style.animation === 'karaoke') {
      wordProgress = Math.min(1, localTime / dur);
    }
  } else if (overrideText && style.animation === 'karaoke') {
    // Subtle looping demo wave when previewing sample text
    wordProgress = ((performance.now() % 2400) / 2400);
  }

  const finalString =
    style.animation === 'typewriter' && activeSeg
      ? displayRaw.slice(0, Math.max(1, Math.ceil(displayRaw.length * wordProgress)))
      : displayRaw;

  const wordsRaw = finalString.split(/\s+/).filter(Boolean);
  if (wordsRaw.length === 0) return;

  const fontSizePx = Math.max(12, style.fontSize * scale);
  const letterSpacingPx = style.letterSpacing * scale;
  const fontStylePrefix = style.italic ? 'italic ' : '';
  const fontSpec = `${fontStylePrefix}${style.fontWeight} ${fontSizePx}px "${style.fontFamily}", "Plus Jakarta Sans", sans-serif`;

  ctx.save();
  ctx.font = fontSpec;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  const spaceWidth = Math.max(fontSizePx * 0.28, ctx.measureText(' ').width + letterSpacingPx);
  const maxLineWidth = Math.max(120, (style.maxWidthPct / 100) * canvasWidth);

  // Word wrap into lines
  const lines: WordToken[][] = [];
  let currentLine: WordToken[] = [];
  let currentLineW = 0;

  for (let i = 0; i < wordsRaw.length; i++) {
    const wStr = wordsRaw[i];
    const wWidth = measureWordWithSpacing(ctx, wStr, letterSpacingPx);
    const addedW = currentLine.length === 0 ? wWidth : spaceWidth + wWidth;

    if (currentLine.length > 0 && currentLineW + addedW > maxLineWidth) {
      lines.push(currentLine);
      currentLine = [{ word: wStr, index: i, width: wWidth }];
      currentLineW = wWidth;
    } else {
      currentLine.push({ word: wStr, index: i, width: wWidth });
      currentLineW += addedW;
    }
  }
  if (currentLine.length > 0) {
    lines.push(currentLine);
  }

  // Enforce configurable maxLines (default 2)
  const maxLines = Math.max(1, Math.min(6, style.maxLines || 2));
  let visibleLines = lines;
  if (lines.length > maxLines) {
    if (activeSeg) {
      const dur = Math.max(120, activeSeg.endMs - activeSeg.startMs);
      const localTime = Math.max(0, currentMs - activeSeg.startMs);
      const progress = Math.min(0.9999, localTime / dur);
      const totalPages = Math.ceil(lines.length / maxLines);
      const pageIdx = Math.min(totalPages - 1, Math.floor(progress * totalPages));
      visibleLines = lines.slice(pageIdx * maxLines, (pageIdx + 1) * maxLines);
    } else {
      visibleLines = lines.slice(-maxLines);
    }
  }

  const lineMetrics = visibleLines.map((line) => {
    const totalW =
      line.reduce((acc, tk) => acc + tk.width, 0) +
      Math.max(0, line.length - 1) * spaceWidth;
    return { tokens: line, width: totalW };
  });

  const maxBlockW = Math.max(...lineMetrics.map((m) => m.width));
  const lineStep = fontSizePx * style.lineHeight;
  const blockH = visibleLines.length * lineStep;

  // Position anchor
  const presetY =
    style.positionPreset === 'top'
      ? 14
      : style.positionPreset === 'middle'
        ? 50
        : style.positionPreset === 'bottom'
          ? 84
          : style.positionY;

  const anchorX = (style.positionX / 100) * canvasWidth;
  const anchorY = (presetY / 100) * canvasHeight + animOffsetY;

  // Keep subtitle block comfortably inside canvas bounds
  const halfBlockH = blockH / 2;
  const clampedCenterY = Math.max(
    halfBlockH + 16 * scale,
    Math.min(canvasHeight - halfBlockH - 16 * scale, anchorY)
  );

  ctx.globalAlpha = Math.max(0, Math.min(1, animAlpha));
  ctx.translate(anchorX, clampedCenterY);
  ctx.scale(animScale, animScale);

  const blockTopY = -blockH / 2;
  const activeWordIdx = Math.min(
    wordsRaw.length - 1,
    Math.floor(wordProgress * wordsRaw.length)
  );

  // Draw configurable background box (0% opacity = 100% transparent / no background)
  if (style.highlightBgOpacity > 0.005) {
    const padX = fontSizePx * 0.48;
    const padY = fontSizePx * 0.28;
    const boxW = maxBlockW + padX * 2;
    const boxH = blockH + padY * 2;
    const boxX =
      style.align === 'left'
        ? -maxBlockW / 2 - padX
        : style.align === 'right'
          ? maxBlockW / 2 - boxW + padX
          : -boxW / 2;
    const boxY = blockTopY - padY;

    ctx.save();
    ctx.fillStyle = hexToRgba(style.highlightBgColor, style.highlightBgOpacity);
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, style.highlightRadius * scale);
    ctx.fill();
    ctx.restore();
  }

  // Compute fill style (solid or linear gradient over block bounds)
  let mainFillStyle: string | CanvasGradient = style.textColor;
  if (style.gradientEnabled) {
    const rad = (style.gradientAngle * Math.PI) / 180;
    const halfDiag = Math.max(maxBlockW, blockH) * 0.55;
    const gx = Math.cos(rad) * halfDiag;
    const gy = Math.sin(rad) * halfDiag;
    const grad = ctx.createLinearGradient(-gx, -gy, gx, gy);
    grad.addColorStop(0, style.gradientColorStart);
    grad.addColorStop(1, style.gradientColorEnd);
    mainFillStyle = grad;
  }

  // Render each line and word
  lineMetrics.forEach((lineInfo, lineIdx) => {
    const lineCenterY = blockTopY + lineIdx * lineStep + lineStep / 2;
    let cursorX =
      style.align === 'left'
        ? -maxBlockW / 2
        : style.align === 'right'
          ? maxBlockW / 2 - lineInfo.width
          : -lineInfo.width / 2;

    lineInfo.tokens.forEach((token) => {
      const isSpokenOrActive =
        style.animation === 'karaoke'
          ? token.index <= activeWordIdx
          : token.index === activeWordIdx;
      const isActiveWord = token.index === activeWordIdx;

      // Word-level highlight pill or underline
      if (style.highlightMode === 'pill-word' && isActiveWord) {
        const px = fontSizePx * 0.22;
        const py = fontSizePx * 0.14;
        ctx.save();
        ctx.fillStyle = style.highlightActiveColor;
        ctx.beginPath();
        ctx.roundRect(
          cursorX - px,
          lineCenterY - fontSizePx * 0.5 - py,
          token.width + px * 2,
          fontSizePx + py * 2,
          style.highlightRadius * scale
        );
        ctx.fill();
        ctx.restore();
      } else if (style.highlightMode === 'underline-word' && isActiveWord) {
        ctx.save();
        ctx.fillStyle = style.highlightActiveColor;
        const barH = Math.max(2, fontSizePx * 0.11);
        ctx.beginPath();
        ctx.roundRect(
          cursorX,
          lineCenterY + fontSizePx * 0.48,
          token.width,
          barH,
          barH / 2
        );
        ctx.fill();
        ctx.restore();
      }

      // 1. 3D Extrusion layers
      if (style.effect3dEnabled && style.effect3dDepth > 0) {
        const rad3d = (style.effect3dAngle * Math.PI) / 180;
        const dxStep = Math.cos(rad3d) * scale;
        const dyStep = Math.sin(rad3d) * scale;
        const steps = Math.max(1, Math.round(style.effect3dDepth));
        ctx.save();
        ctx.fillStyle = style.effect3dColor;
        if (style.outlineEnabled) {
          ctx.strokeStyle = style.effect3dColor;
          ctx.lineWidth = Math.max(1, style.outlineWidth * scale);
          ctx.lineJoin = 'round';
        }
        for (let d = steps; d >= 1; d--) {
          const ox = cursorX + dxStep * d;
          const oy = lineCenterY + dyStep * d;
          if (style.outlineEnabled) {
            drawTextWithSpacing(ctx, token.word, ox, oy, letterSpacingPx, 'stroke');
          }
          drawTextWithSpacing(ctx, token.word, ox, oy, letterSpacingPx, 'fill');
        }
        ctx.restore();
      }

      // 2. Shadow & Glow setup for foreground face
      ctx.save();
      if (style.glowEnabled) {
        ctx.shadowColor = style.glowColor;
        ctx.shadowBlur = style.glowIntensity * scale;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
      } else if (style.shadowEnabled) {
        ctx.shadowColor = style.shadowColor;
        ctx.shadowBlur = style.shadowBlur * scale;
        ctx.shadowOffsetX = style.shadowOffsetX * scale;
        ctx.shadowOffsetY = style.shadowOffsetY * scale;
      }

      // 3. Outline stroke
      if (style.outlineEnabled && style.outlineWidth > 0) {
        ctx.strokeStyle = style.outlineColor;
        ctx.lineWidth = style.outlineWidth * scale;
        ctx.lineJoin = 'round';
        ctx.miterLimit = 2;
        drawTextWithSpacing(ctx, token.word, cursorX, lineCenterY, letterSpacingPx, 'stroke');
      }

      // 4. Foreground Fill (solid, gradient, or karaoke highlight tint)
      if (
        style.animation === 'karaoke' &&
        !style.gradientEnabled &&
        style.highlightMode !== 'pill-word'
      ) {
        ctx.fillStyle = isSpokenOrActive
          ? style.highlightActiveColor
          : hexToRgba(style.textColor, 0.72);
      } else {
        ctx.fillStyle = mainFillStyle;
      }

      // Second pass glow without shadow clipping if both glow & outline exist
      drawTextWithSpacing(ctx, token.word, cursorX, lineCenterY, letterSpacingPx, 'fill');
      ctx.restore();

      cursorX += token.width + spaceWidth;
    });
  });

  ctx.restore();
}

function formatSrtTimestamp(ms: number): string {
  const safe = Math.max(0, Math.round(ms));
  const hrs = Math.floor(safe / 3600000);
  const mins = Math.floor((safe % 3600000) / 60000);
  const secs = Math.floor((safe % 60000) / 1000);
  const millis = safe % 1000;
  const p2 = (n: number) => String(n).padStart(2, '0');
  const p3 = (n: number) => String(n).padStart(3, '0');
  return `${p2(hrs)}:${p2(mins)}:${p2(secs)},${p3(millis)}`;
}

function formatVttTimestamp(ms: number): string {
  return formatSrtTimestamp(ms).replace(',', '.');
}

export function exportSubtitlesToSrt(segments: SubtitleSegment[]): string {
  return segments
    .map(
      (seg, i) =>
        `${i + 1}\n${formatSrtTimestamp(seg.startMs)} --> ${formatSrtTimestamp(seg.endMs)}\n${seg.text.trim()}`
    )
    .join('\n\n');
}

export function exportSubtitlesToVtt(segments: SubtitleSegment[]): string {
  const body = segments
    .map(
      (seg) =>
        `${formatVttTimestamp(seg.startMs)} --> ${formatVttTimestamp(seg.endMs)}\n${seg.text.trim()}`
    )
    .join('\n\n');
  return `WEBVTT\n\n${body}`;
}
