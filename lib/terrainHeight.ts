import { createNoise2D } from "simplex-noise";

function hashStringToUint32(str: string) {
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

export function createTerrainHeightFn(seed: string) {
  const rng = mulberry32(hashStringToUint32(seed));
  const noise2D = createNoise2D(rng);

  // Returns height in 0..1 for normalized coords (0..1).
  return (nx: number, ny: number) => {
    // Big smooth "mountain" shape.
    // Higher near the top of the map, and with a central ridge.
    const top = clamp01(1 - ny);
    const ridge = gaussian(nx - 0.5, 0.22);

    // Base profile: smooth dome that tapers to the bottom.
    // Make it steeper near the top, flatter near the base.
    const base = Math.pow(smoothstep(0.0, 1.0, top), 1.6) * (0.55 + 0.45 * ridge);

    // Low-frequency noise (broad terrain variation).
    const n1 = noise2D(nx * 1.6, ny * 1.6);
    const n2 = noise2D(nx * 3.5 + 10.2, ny * 3.5 - 3.1);
    const low = (n1 * 0.7 + n2 * 0.3) * 0.5 + 0.5;

    // Very small high frequency detail so it doesn't look like bumps.
    const detail = noise2D(nx * 10.0 - 5.3, ny * 10.0 + 7.7) * 0.5 + 0.5;

    // Fade detail out towards the base.
    const detailAmt = smoothstep(0.25, 0.9, top) * 0.06;
    const lowAmt = 0.18;

    let h = base + (low - 0.5) * lowAmt + (detail - 0.5) * detailAmt;
    h = clamp01(h);

    // Add a bit of "snow shelf" near the top.
    h = clamp01(h + smoothstep(0.82, 1.0, top) * 0.06);

    return h;
  };
}
