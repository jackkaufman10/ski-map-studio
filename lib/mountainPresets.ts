import type { MountainPreset, Point } from "./types";

export const STAGE_WIDTH = 1000;
export const STAGE_HEIGHT = 700;

export const MOUNTAIN_PRESETS: MountainPreset[] = [
  { id: "jackson-bowl", name: "Jackson Bowl" },
  { id: "soft-two-peaks", name: "Soft Two Peaks" },
  { id: "classic-resort", name: "Classic Resort" },
  { id: "broad-shoulders", name: "Broad Shoulders" },
  { id: "gentle-ridge", name: "Gentle Ridge" },
];

function p(x: number, y: number): Point {
  return { x, y };
}

function chaikinOpen(points: Point[], iterations: number) {
  let pts = points;
  for (let it = 0; it < iterations; it++) {
    if (pts.length < 3) return pts;
    const next: Point[] = [pts[0]!];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]!;
      const b = pts[i + 1]!;
      const q = p(a.x * 0.75 + b.x * 0.25, a.y * 0.75 + b.y * 0.25);
      const r = p(a.x * 0.25 + b.x * 0.75, a.y * 0.25 + b.y * 0.75);
      next.push(q, r);
    }
    next.push(pts[pts.length - 1]!);
    pts = next;
  }
  return pts;
}

function closed(points: Point[]) {
  // Ensure the polygon has a bottom "base" so it fills the screen.
  const h = STAGE_HEIGHT;
  const left = points[0]?.x ?? 0;
  const right = points[points.length - 1]?.x ?? STAGE_WIDTH;
  return [...points, p(right, h + 80), p(left, h + 80)];
}

function scale(points: Point[], sx: number, sy: number, origin: Point): Point[] {
  return points.map((pt) => ({
    x: origin.x + (pt.x - origin.x) * sx,
    y: origin.y + (pt.y - origin.y) * sy,
  }));
}

function ridge(points: Point[]) {
  const poly = closed(chaikinOpen(points, 2));
  // Make presets fill more of the stage while keeping their shape.
  // Scale around a baseline near the bottom edge so the base stays grounded.
  return scale(poly, 1.12, 1.1, p(STAGE_WIDTH / 2, STAGE_HEIGHT - 18));
}

export function mountainPolygonPoints(presetId: string): Point[] {
  const h = STAGE_HEIGHT;

  // Polygon is expected to be closed by the renderer.
  // The bottom is a flat line (like the base of the map).
  switch (presetId) {
    case "jackson-bowl":
      return ridge([
        p(10, h - 18),
        p(110, h - 130),
        p(210, h - 260),
        p(300, h - 360),
        p(380, h - 430),
        p(460, 190),
        p(520, 210),
        p(600, 195),
        p(680, h - 420),
        p(770, h - 340),
        p(860, h - 250),
        p(940, h - 140),
        p(990, h - 18),
      ]);

    case "soft-two-peaks":
      return ridge([
        // Two mellow summits with a wide saddle (no steep spikes).
        p(10, h - 18),
        p(110, h - 130),
        p(210, h - 260),
        p(300, h - 335),

        // Left peak (rounded)
        p(370, 280),
        p(420, 268),
        p(470, 286),

        // Bowl/saddle between peaks: visible dip + flatter "base" area.
        // (We dip down, hold a bit flatter, then rise back up.)
        p(500, h - 295),
        p(530, h - 245),
        p(560, h - 215),
        p(600, h - 215),
        p(630, h - 240),
        p(655, h - 295),

        // Right peak (rounded)
        p(635, 276),
        p(685, 266),
        p(735, 284),

        p(810, h - 310),
        p(880, h - 240),
        p(950, h - 135),
        p(990, h - 18),
      ]);

    case "classic-resort":
      return ridge([
        // Resort-map "hero peak" with a secondary knob + gentle bowls.
        p(10, h - 18),
        p(110, h - 115),
        p(210, h - 210),
        p(300, h - 300),
        p(380, h - 360),
        p(445, 240),
        p(500, 215),
        p(540, 245),
        p(600, h - 375),
        p(690, h - 320),
        p(780, h - 245),
        p(870, h - 155),
        p(960, h - 75),
        p(990, h - 18),
      ]);

    case "broad-shoulders":
      return ridge([
        // Plateau-ish crown with very wide shoulders (reads "big massif" without spikes).
        p(10, h - 18),
        p(140, h - 105),
        p(260, h - 190),
        p(360, h - 250),
        p(440, h - 290),
        p(500, 285),
        p(560, 290),
        p(630, h - 285),
        // Back-bowl on the skier's right side.
        p(700, h - 235),
        p(760, h - 265),
        p(820, h - 215),
        p(890, h - 155),
        p(950, h - 105),
        p(990, h - 18),
      ]);

    case "gentle-ridge":
      return ridge([
        // Asymmetric ridge: high on the left, slowly stepping down to the right.
        p(10, h - 18),
        p(120, h - 140),
        p(210, h - 240),
        p(280, h - 320),
        p(330, 230),
        p(400, 240),
        p(470, 255),
        p(560, h - 290),
        p(660, h - 270),
        p(770, h - 235),
        p(880, h - 185),
        p(960, h - 120),
        p(990, h - 18),
      ]);
    default:
      return mountainPolygonPoints("classic-resort");
  }
}

export function mountainFacetPolygons(presetId: string): Point[][] {
  const h = STAGE_HEIGHT;

  // Facets are simple polygons that approximate separate "faces".
  // These are not physically accurate, just meant to read as an illustrated mountain.
  switch (presetId) {
    case "classic-resort":
    default: {
      const apex = p(520, 170);
      return [
        [p(40, h - 20), p(270, h - 270), p(430, h - 390), apex],
        [p(430, h - 390), apex, p(610, h - 400), p(780, h - 220)],
        [p(160, h - 140), p(360, h - 340), p(690, h - 320), p(900, h - 130)],
      ];
    }
  }
}
