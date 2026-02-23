import { createTerrainHeightFn } from "./terrainHeight";
import { getMountainStyle } from "./mountainStyles";

export type IllustrationOverlayOptions = {
  width: number;
  height: number;
  seed: string;
  styleId?: string;
};

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

export function generateIllustrationOverlayCanvas(
  opts: IllustrationOverlayOptions,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = opts.width;
  canvas.height = opts.height;

  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const style = getMountainStyle(opts.styleId);

  const heightFn = createTerrainHeightFn(opts.seed);

  // Paper grain
  ctx.fillStyle = "rgba(15, 23, 42, 0.05)";
  for (let i = 0; i < 2200; i++) {
    const x = Math.random() * opts.width;
    const y = Math.random() * opts.height;
    const s = Math.random() * 1.5;
    ctx.fillRect(x, y, s, s);
  }

  // Contour-ish lines. Not true marching squares; it's a stylized sampling.
  const step = style.contourStep;
  const levels = style.contourLevels;

  ctx.globalCompositeOperation = "source-over";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  for (let l = 0; l < levels; l++) {
    const t = l / (levels - 1);
    const level = 0.18 + t * 0.78;

    const alpha = clamp01(style.contourAlphaMin + t * (style.contourAlphaMax - style.contourAlphaMin));
    ctx.strokeStyle = `rgba(15, 23, 42, ${alpha})`;
    ctx.lineWidth = t > 0.75 ? 1.2 : 0.9;

    // Draw short strokes where height is close to the contour level.
    for (let y = 0; y < opts.height; y += step) {
      for (let x = 0; x < opts.width; x += step) {
        const nx = x / opts.width;
        const ny = y / opts.height;
        const h = heightFn(nx, ny);
        const d = Math.abs(h - level);
        if (d > 0.012) continue;

        const ang = (h * 18.0 + nx * 6.0 - ny * 4.0) % (Math.PI * 2);
        const len = 8 + t * 10;

        const x1 = x - Math.cos(ang) * len * 0.5;
        const y1 = y - Math.sin(ang) * len * 0.5;
        const x2 = x + Math.cos(ang) * len * 0.5;
        const y2 = y + Math.sin(ang) * len * 0.5;

        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
    }
  }

  // Subtle shaded vignette (adds illustrated depth).
  const g = ctx.createRadialGradient(
    opts.width * 0.5,
    opts.height * 0.35,
    opts.width * 0.05,
    opts.width * 0.5,
    opts.height * 0.55,
    opts.width * 0.65,
  );
  g.addColorStop(0, "rgba(255,255,255,0.0)");
  g.addColorStop(1, `rgba(15,23,42,${style.vignetteStrength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, opts.width, opts.height);

  return canvas;
}
