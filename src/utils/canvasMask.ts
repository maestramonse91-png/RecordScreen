import type { CameraAspect, CameraConfig, MaskShape } from '../types/studio';

export function getEffectiveAspect(shape: MaskShape, aspect: CameraAspect): number {
  if (shape === 'rounded') {
    if (aspect === '16:9') return 16 / 9;
    if (aspect === '4:3') return 4 / 3;
    return 1;
  }
  // Circle and symmetric polygons render cleanly inside a 1:1 bounding box
  return 1;
}

export function getPolygonVertices(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  sides: number,
  rotationDeg: number
): Array<{ x: number; y: number }> {
  const pts: Array<{ x: number; y: number }> = [];
  const radOffset = ((rotationDeg - 90) * Math.PI) / 180;
  for (let i = 0; i < sides; i++) {
    const angle = radOffset + (i * 2 * Math.PI) / sides;
    pts.push({
      x: cx + rx * Math.cos(angle),
      y: cy + ry * Math.sin(angle),
    });
  }
  return pts;
}

export function getStarVertices(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  points: number,
  innerRatio: number,
  rotationDeg: number
): Array<{ x: number; y: number }> {
  const pts: Array<{ x: number; y: number }> = [];
  const total = points * 2;
  const radOffset = ((rotationDeg - 90) * Math.PI) / 180;
  for (let i = 0; i < total; i++) {
    const angle = radOffset + (i * 2 * Math.PI) / total;
    const scale = i % 2 === 0 ? 1 : innerRatio;
    pts.push({
      x: cx + rx * scale * Math.cos(angle),
      y: cy + ry * scale * Math.sin(angle),
    });
  }
  return pts;
}

export function tracePolygonWithSmoothness(
  ctx: CanvasRenderingContext2D,
  vertices: Array<{ x: number; y: number }>,
  smoothness: number
): void {
  const n = vertices.length;
  if (n < 3) return;

  if (smoothness <= 0.005) {
    ctx.moveTo(vertices[0].x, vertices[0].y);
    for (let i = 1; i < n; i++) {
      ctx.lineTo(vertices[i].x, vertices[i].y);
    }
    ctx.closePath();
    return;
  }

  const t = Math.min(0.45, Math.max(0, smoothness));
  for (let i = 0; i < n; i++) {
    const prev = vertices[(i - 1 + n) % n];
    const curr = vertices[i];
    const next = vertices[(i + 1) % n];

    const startX = curr.x + (prev.x - curr.x) * t;
    const startY = curr.y + (prev.y - curr.y) * t;
    const endX = curr.x + (next.x - curr.x) * t;
    const endY = curr.y + (next.y - curr.y) * t;

    if (i === 0) {
      ctx.moveTo(startX, startY);
    } else {
      ctx.lineTo(startX, startY);
    }
    ctx.quadraticCurveTo(curr.x, curr.y, endX, endY);
  }
  ctx.closePath();
}

export function getShapeSides(shape: MaskShape, customSides: number): number {
  switch (shape) {
    case 'triangle':
      return 3;
    case 'diamond':
      return 4;
    case 'pentagon':
      return 5;
    case 'hexagon':
      return 6;
    case 'octagon':
      return 8;
    case 'custom':
      return Math.max(3, Math.min(12, customSides));
    default:
      return 6;
  }
}

export function buildMaskPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  config: Pick<
    CameraConfig,
    'maskShape' | 'cornerRadius' | 'sides' | 'rotation' | 'starPoints' | 'starInnerRatio' | 'polygonSmoothness'
  >
): void {
  ctx.beginPath();
  const cx = x + w / 2;
  const cy = y + h / 2;
  const rx = w / 2;
  const ry = h / 2;

  if (config.maskShape === 'circle') {
    const r = Math.min(rx, ry);
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.closePath();
    return;
  }

  if (config.maskShape === 'rounded') {
    const radius = (Math.max(0, Math.min(50, config.cornerRadius)) / 100) * Math.min(w, h);
    ctx.roundRect(x, y, w, h, radius);
    ctx.closePath();
    return;
  }

  if (config.maskShape === 'star') {
    const pts = getStarVertices(
      cx,
      cy,
      rx,
      ry,
      Math.max(4, Math.min(10, config.starPoints)),
      Math.max(0.2, Math.min(0.8, config.starInnerRatio)),
      config.rotation
    );
    tracePolygonWithSmoothness(ctx, pts, config.polygonSmoothness);
    return;
  }

  const sides = getShapeSides(config.maskShape, config.sides);
  const pts = getPolygonVertices(cx, cy, rx, ry, sides, config.rotation);
  tracePolygonWithSmoothness(ctx, pts, config.polygonSmoothness);
}

/**
 * Generates an SVG path string inside a 0..100 viewBox for crisp mask selector thumbnails
 */
export function buildMaskSvgPath(
  shape: MaskShape,
  opts?: { sides?: number; rotation?: number; cornerRadius?: number; starPoints?: number }
): string {
  const cx = 50;
  const cy = 50;
  const r = 42;

  if (shape === 'circle') {
    return `M ${cx - r}, ${cy} a ${r},${r} 0 1,0 ${r * 2},0 a ${r},${r} 0 1,0 -${r * 2},0`;
  }

  if (shape === 'rounded') {
    const rad = ((opts?.cornerRadius ?? 18) / 100) * 84;
    const x = 8;
    const y = 8;
    const w = 84;
    const h = 84;
    return [
      `M ${x + rad} ${y}`,
      `H ${x + w - rad}`,
      `Q ${x + w} ${y} ${x + w} ${y + rad}`,
      `V ${y + h - rad}`,
      `Q ${x + w} ${y + h} ${x + w - rad} ${y + h}`,
      `H ${x + rad}`,
      `Q ${x} ${y + h} ${x} ${y + h - rad}`,
      `V ${y + rad}`,
      `Q ${x} ${y} ${x + rad} ${y}`,
      'Z',
    ].join(' ');
  }

  if (shape === 'star') {
    const pts = getStarVertices(cx, cy, r, r, opts?.starPoints ?? 5, 0.45, opts?.rotation ?? 0);
    return pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ') + ' Z';
  }

  const sides = getShapeSides(shape, opts?.sides ?? 6);
  const pts = getPolygonVertices(cx, cy, r, r, sides, opts?.rotation ?? 0);
  return pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ') + ' Z';
}
