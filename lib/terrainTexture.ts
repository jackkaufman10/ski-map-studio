import { createNoise2D } from "simplex-noise";
import { getMountainStyle } from "./mountainStyles";

export type TerrainTextureOptions = {
  width: number;
  height: number;
  seed: string;
  styleId?: string;
};

function hashStringToUint32(str: string) {
  // Simple, stable string hash.
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function gaussian(x: number, sigma: number) {
  const s2 = sigma * sigma;
  return Math.exp(-(x * x) / (2 * s2));
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function hexToRgb(hex: string) {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return { r, g, b };
}

function mixColor(a: { r: number; g: number; b: number }, b: { r: number; g: number; b: number }, t: number) {
  return {
    r: Math.round(lerp(a.r, b.r, t)),
    g: Math.round(lerp(a.g, b.g, t)),
    b: Math.round(lerp(a.b, b.b, t)),
  };
}

function quantize(v: number, steps: number) {
  if (steps <= 1) return v;
  const q = Math.round(v * (steps - 1)) / (steps - 1);
  return q;
}

export function generateTerrainCanvas(opts: TerrainTextureOptions): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = opts.width;
  canvas.height = opts.height;

  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const style = getMountainStyle(opts.styleId);

  const rng = mulberry32(hashStringToUint32(opts.seed));
  const noise2D = createNoise2D(rng);

  const img = ctx.createImageData(opts.width, opts.height);

  const snowHi = hexToRgb(style.snowHi);
  const snowLo = hexToRgb(style.snowLo);
  const rockHi = hexToRgb(style.rockHi);
  const rockLo = hexToRgb(style.rockLo);

  // Extra tints to push an illustrated, faceted look.
  const warmLight = hexToRgb(style.warmLight);
  const coolShadow = hexToRgb(style.coolShadow);
  const blueIce = hexToRgb(style.blueIce);
  const deepShadow = hexToRgb("#0f172a");

  // Fake sunlight direction for shading.
  const lightDx = -0.7;
  const lightDy = -0.4;

  const w = opts.width;
  const h = opts.height;

  // Generate a height field + shading.
  // This is intentionally not geospatially accurate — it's for “looks real enough”.
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const nx = x / w;
      const ny = y / h;

      // Big smooth mountain profile (matches 3D height function).
      const top = clamp01(1 - ny);
      const ridge = gaussian(nx - 0.5, 0.22);
      const baseProfile = Math.pow(smoothstep(0.0, 1.0, top), 1.6) * (0.55 + 0.45 * ridge);

      const n1 = noise2D(nx * 1.6, ny * 1.6);
      const n2 = noise2D(nx * 3.5 + 10.2, ny * 3.5 - 3.1);
      const low = (n1 * 0.7 + n2 * 0.3) * 0.5 + 0.5;

      const detail = noise2D(nx * 10.0 - 5.3, ny * 10.0 + 7.7) * 0.5 + 0.5;
      const detailAmt = smoothstep(0.25, 0.9, top) * 0.06;
      const lowAmt = 0.18;

      let heightVal = baseProfile + (low - 0.5) * lowAmt + (detail - 0.5) * detailAmt;
      heightVal = clamp01(heightVal + smoothstep(0.82, 1.0, top) * 0.06);

      // Approx gradient for shading.
      const eps = 1 / w;
      const hR = (noise2D((nx + eps) * 1.6, ny * 1.6) * 0.5 + 0.5) * 0.5 + heightVal * 0.5;
      const hD = (noise2D(nx * 1.6, (ny + eps) * 1.6) * 0.5 + 0.5) * 0.5 + heightVal * 0.5;
      const dx = (hR - heightVal) * 1.6;
      const dy = (hD - heightVal) * 1.6;
      // Increase contrast a bit.
      const shade = clamp01(style.shadeBase + (dx * lightDx + dy * lightDy) * style.shadeStrength);

      // Decide between snow vs rock.
      // Facet/banding: very subtle contour banding so it reads more like an illustrated map.
      const band = quantize(heightVal, style.bandSteps);

      // Make it much snowier: push rockiness higher up and reduce amplitude.
      const rockiness =
        clamp01((heightVal - style.rockinessThreshold) * 3.0) * style.rockinessStrength;
      const snowColor = mixColor(snowLo, snowHi, clamp01(band * 0.95 + 0.05));
      const rockColor = mixColor(rockLo, rockHi, clamp01(0.15 + heightVal));
      let color = mixColor(snowColor, rockColor, rockiness);

      // Add some colder ice tint in flatter shaded areas.
      const iceAmt = clamp01((0.66 - heightVal) * 1.6) * clamp01(0.62 - shade);
      color = mixColor(color, blueIce, iceAmt * 0.22);

      // Warm highlights + cool shadows.
      const warmAmt = clamp01((shade - 0.58) * 1.5);
      const coolAmt = clamp01((0.58 - shade) * 1.5);
      color = mixColor(color, warmLight, warmAmt * 0.18);
      color = mixColor(color, coolShadow, coolAmt * 0.22);

      // Apply shading.
      const lit = lerp(0.72, 1.06, shade);
      let r = Math.round(color.r * lit);
      let g = Math.round(color.g * lit);
      let b = Math.round(color.b * lit);

      // Punch shadows slightly so ridges pop.
      const shadowPunch = clamp01((0.52 - shade) * 1.2);
      const shadowTint = mixColor(deepShadow, coolShadow, 0.35);
      const shadowed = mixColor({ r, g, b }, shadowTint, shadowPunch * 0.22);
      r = shadowed.r;
      g = shadowed.g;
      b = shadowed.b;

      const idx = (y * w + x) * 4;
      img.data[idx] = clamp01(r / 255) * 255;
      img.data[idx + 1] = clamp01(g / 255) * 255;
      img.data[idx + 2] = clamp01(b / 255) * 255;
      img.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);

  // Snow grain + sparkles.
  ctx.globalAlpha = style.grainDarkAlpha;
  ctx.fillStyle = "#0f172a";
  for (let i = 0; i < style.grainDarkCount; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const s = Math.random() * 1.8;
    ctx.fillRect(x, y, s, s);
  }

  ctx.globalAlpha = style.grainLightAlpha;
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  for (let i = 0; i < style.grainLightCount; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const s = Math.random() * 1.6;
    ctx.fillRect(x, y, s, s);
  }

  ctx.globalAlpha = 1;

  return canvas;
}
