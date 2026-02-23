export type MountainStyleId =
  | "classic-snow"
  | "blue-ice"
  | "alpenglow"
  | "vintage-ink";

export type MountainStyle = {
  id: MountainStyleId;
  name: string;

  // Terrain palette
  snowLo: string;
  snowHi: string;
  rockLo: string;
  rockHi: string;
  warmLight: string;
  coolShadow: string;
  blueIce: string;

  // Terrain tuning
  bandSteps: number;
  rockinessThreshold: number;
  rockinessStrength: number;
  shadeBase: number;
  shadeStrength: number;

  // Grain
  grainDarkAlpha: number;
  grainDarkCount: number;
  grainLightAlpha: number;
  grainLightCount: number;

  // Illustration overlay
  contourStep: number;
  contourLevels: number;
  contourAlphaMin: number;
  contourAlphaMax: number;
  vignetteStrength: number;
};

export const MOUNTAIN_STYLES: MountainStyle[] = [
  {
    id: "classic-snow",
    name: "Classic Snow",
    snowLo: "#eff6ff",
    snowHi: "#ffffff",
    rockLo: "#334155",
    rockHi: "#cbd5e1",
    warmLight: "#fff7d6",
    coolShadow: "#dbeafe",
    blueIce: "#bfdbfe",
    bandSteps: 12,
    rockinessThreshold: 0.74,
    rockinessStrength: 0.55,
    shadeBase: 0.56,
    shadeStrength: 0.95,
    grainDarkAlpha: 0.10,
    grainDarkCount: 1100,
    grainLightAlpha: 0.13,
    grainLightCount: 650,
    contourStep: 6,
    contourLevels: 18,
    contourAlphaMin: 0.05,
    contourAlphaMax: 0.15,
    vignetteStrength: 0.12,
  },
  {
    id: "blue-ice",
    name: "Blue Ice",
    snowLo: "#dbeafe",
    snowHi: "#ffffff",
    rockLo: "#1e293b",
    rockHi: "#94a3b8",
    warmLight: "#f8fafc",
    coolShadow: "#bfdbfe",
    blueIce: "#60a5fa",
    bandSteps: 16,
    rockinessThreshold: 0.82,
    rockinessStrength: 0.30,
    shadeBase: 0.60,
    shadeStrength: 1.05,
    grainDarkAlpha: 0.06,
    grainDarkCount: 700,
    grainLightAlpha: 0.18,
    grainLightCount: 1100,
    contourStep: 10,
    contourLevels: 12,
    contourAlphaMin: 0.04,
    contourAlphaMax: 0.12,
    vignetteStrength: 0.08,
  },
  {
    id: "alpenglow",
    name: "Alpenglow",
    snowLo: "#fff7ed",
    snowHi: "#ffffff",
    rockLo: "#3f2d20",
    rockHi: "#cbd5e1",
    warmLight: "#fed7aa",
    coolShadow: "#dbeafe",
    blueIce: "#bae6fd",
    bandSteps: 9,
    rockinessThreshold: 0.70,
    rockinessStrength: 0.65,
    shadeBase: 0.52,
    shadeStrength: 1.1,
    grainDarkAlpha: 0.11,
    grainDarkCount: 1250,
    grainLightAlpha: 0.12,
    grainLightCount: 520,
    contourStep: 5,
    contourLevels: 22,
    contourAlphaMin: 0.04,
    contourAlphaMax: 0.16,
    vignetteStrength: 0.10,
  },
  {
    id: "vintage-ink",
    name: "Vintage Ink",
    snowLo: "#fbf2d5",
    snowHi: "#fffdf6",
    rockLo: "#1f2937",
    rockHi: "#9ca3af",
    warmLight: "#fef3c7",
    coolShadow: "#e5e7eb",
    blueIce: "#e5e7eb",
    bandSteps: 7,
    rockinessThreshold: 0.84,
    rockinessStrength: 0.25,
    shadeBase: 0.59,
    shadeStrength: 0.75,
    grainDarkAlpha: 0.22,
    grainDarkCount: 2400,
    grainLightAlpha: 0.05,
    grainLightCount: 200,
    contourStep: 4,
    contourLevels: 26,
    contourAlphaMin: 0.06,
    contourAlphaMax: 0.22,
    vignetteStrength: 0.20,
  },
];

export function getMountainStyle(id: string | null | undefined): MountainStyle {
  return (
    MOUNTAIN_STYLES.find((s) => s.id === id) ??
    MOUNTAIN_STYLES.find((s) => s.id === "classic-snow")!
  );
}
