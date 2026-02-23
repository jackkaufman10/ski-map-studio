import type { BackgroundPreset } from "./types";

export const BACKGROUND_PRESETS: BackgroundPreset[] = [
  {
    id: "snow-paper",
    name: "Snow Paper",
    backgroundCss:
      "radial-gradient(circle at 20% 20%, rgba(255,255,255,0.9), rgba(255,255,255,0) 40%), radial-gradient(circle at 80% 30%, rgba(255,255,255,0.85), rgba(255,255,255,0) 45%), radial-gradient(circle at 40% 85%, rgba(15,23,42,0.06), rgba(15,23,42,0) 55%), linear-gradient(180deg, #f8fafc, #e2e8f0)",
  },
  {
    id: "vintage-paper",
    name: "Vintage Paper",
    backgroundCss:
      "radial-gradient(circle at 30% 25%, rgba(255,255,255,0.55), rgba(255,255,255,0) 45%), radial-gradient(circle at 70% 70%, rgba(15,23,42,0.08), rgba(15,23,42,0) 55%), linear-gradient(180deg, #fbf2d5 0%, #f4e2b7 55%, #ead3a2 100%)",
  },
  {
    id: "sunset-ridge",
    name: "Sunset Ridge",
    backgroundCss:
      "linear-gradient(180deg, #ffe4e6 0%, #fff7ed 35%, #e0f2fe 100%)",
  },
  {
    id: "night-blueprint",
    name: "Night Blueprint",
    backgroundCss:
      "linear-gradient(180deg, #0b1220, #0a0f1a), repeating-linear-gradient(90deg, rgba(255,255,255,0.07) 0, rgba(255,255,255,0.07) 1px, transparent 1px, transparent 48px), repeating-linear-gradient(0deg, rgba(255,255,255,0.05) 0, rgba(255,255,255,0.05) 1px, transparent 1px, transparent 48px)",
  },
  {
    id: "glade-green",
    name: "Glade Green",
    backgroundCss:
      "radial-gradient(circle at 30% 30%, rgba(16,185,129,0.18), rgba(16,185,129,0) 45%), radial-gradient(circle at 70% 60%, rgba(34,197,94,0.14), rgba(34,197,94,0) 55%), linear-gradient(180deg, #f1f5f9, #e2e8f0)",
  },
];
