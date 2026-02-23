import { create } from "zustand";
import type {
  BackgroundPreset,
  Difficulty,
  Lift,
  MapObject,
  Point,
  Run,
  RunTag,
  SceneryStamp,
  SceneryType,
} from "./types";
import { BACKGROUND_PRESETS } from "./backgroundPresets";
import { MOUNTAIN_PRESETS } from "./mountainPresets";
import type { MountainStyleId } from "./mountainStyles";

type Tool =
  | "select"
  | "draw_run"
  | "draw_lift"
  | "trees"
  | "scenery"
  | "erase_scenery";

type DraftPolyline = {
  kind: "run" | "lift";
  points: Point[];
};

type StudioState = {
  tool: Tool;
  backgroundPresetId: string;
  mountainPresetId: string;
  mountainStyleId: MountainStyleId;
  objects: MapObject[];
  selectedObjectId: string | null;
  draft: DraftPolyline | null;

  setTool: (tool: Tool) => void;
  setBackgroundPresetId: (id: string) => void;
  setMountainPresetId: (id: string) => void;
  setMountainStyleId: (id: MountainStyleId) => void;

  startDraft: (kind: DraftPolyline["kind"]) => void;
  addDraftPoint: (pt: Point) => void;
  cancelDraft: () => void;
  commitDraft: () => void;

  addTreeStamp: (pt: Point, opts?: { select?: boolean }) => void;
  addSceneryStamp: (pt: Point, sceneryType: SceneryType, opts?: { select?: boolean }) => void;
  eraseSceneryAt: (pt: Point, radius: number) => void;

  selectObject: (id: string | null) => void;
  updateRun: (id: string, patch: Partial<Pick<Run, "name" | "difficulty" | "tags">>) => void;
  updateLift: (id: string, patch: Partial<Pick<Lift, "name" | "liftType">>) => void;
  updateScenery: (id: string, patch: Partial<Pick<SceneryStamp, "sceneryType" | "size" | "rotation">>) => void;
  deleteSelected: () => void;

  exportJson: () => string;
  importJson: (json: string) => void;

  getBackgroundPresets: () => BackgroundPreset[];
};

function newId(prefix: string) {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Math.random().toString(16).slice(2)}${Date.now().toString(16)}`;
}

function defaultRun(): Omit<Run, "id" | "points"> {
  return {
    kind: "run",
    name: "",
    difficulty: "blue",
    tags: [],
  };
}

function normalizeTags(tags: RunTag[]) {
  return Array.from(new Set(tags));
}

export const useStudioStore = create<StudioState>((set, get) => ({
  tool: "select",
  backgroundPresetId: BACKGROUND_PRESETS[0]?.id ?? "snow-paper",
  mountainPresetId: MOUNTAIN_PRESETS[0]?.id ?? "classic-resort",
  mountainStyleId: "classic-snow",
  objects: [],
  selectedObjectId: null,
  draft: null,

  setTool: (tool) =>
    set(() => ({
      tool,
      selectedObjectId: tool === "select" ? get().selectedObjectId : null,
      draft: tool === "select" ? get().draft : null,
    })),

  setBackgroundPresetId: (id) => set(() => ({ backgroundPresetId: id })),

  setMountainPresetId: (id) => set(() => ({ mountainPresetId: id })),

  setMountainStyleId: (id) => set(() => ({ mountainStyleId: id })),

  startDraft: (kind) => set(() => ({ draft: { kind, points: [] }, selectedObjectId: null })),

  addDraftPoint: (pt) =>
    set((state) => {
      if (!state.draft) return state;
      return { draft: { ...state.draft, points: [...state.draft.points, pt] } };
    }),

  eraseSceneryAt: (pt, radius) =>
    set((state) => {
      const r2 = radius * radius;
      const before = state.objects;
      const after = before.filter((o) => {
        if (o.kind !== "scenery" && o.kind !== "tree") return true;
        const dx = o.x - pt.x;
        const dy = o.y - pt.y;
        return dx * dx + dy * dy > r2;
      });
      if (after.length === before.length) return state;
      const selectedGone = state.selectedObjectId ? !after.some((o) => o.id === state.selectedObjectId) : false;
      return {
        objects: after,
        selectedObjectId: selectedGone ? null : state.selectedObjectId,
      };
    }),

  addSceneryStamp: (pt, sceneryType, opts) =>
    set((state) => {
      const select = opts?.select ?? false;
      const size = 16 + Math.random() * 10;
      const rotation = (Math.random() - 0.5) * 0.8;
      const scenery: MapObject = {
        id: newId("scenery"),
        kind: "scenery",
        sceneryType,
        x: pt.x,
        y: pt.y,
        size,
        rotation,
      };
      return {
        objects: [...state.objects, scenery],
        selectedObjectId: select ? scenery.id : state.selectedObjectId,
      };
    }),

  addTreeStamp: (pt, opts) =>
    set((state) => {
      const select = opts?.select ?? false;
      const size = 10 + Math.random() * 10;
      const rotation = (Math.random() - 0.5) * 0.9;
      const tree: MapObject = {
        id: newId("tree"),
        kind: "tree",
        x: pt.x,
        y: pt.y,
        size,
        rotation,
      };
      return {
        objects: [...state.objects, tree],
        selectedObjectId: select ? tree.id : state.selectedObjectId,
      };
    }),

  cancelDraft: () => set(() => ({ draft: null })),

  commitDraft: () =>
    set((state) => {
      if (!state.draft) return state;
      if (state.draft.points.length < 2) return { draft: null };

      if (state.draft.kind === "run") {
        const base = defaultRun();
        const run: Run = {
          id: newId("run"),
          ...base,
          name: `Run ${state.objects.filter((o) => o.kind === "run").length + 1}`,
          tags: base.tags,
          points: state.draft.points,
        };
        return {
          objects: [...state.objects, run],
          selectedObjectId: run.id,
          draft: null,
          tool: "select",
        };
      }

      const lift: MapObject = {
        id: newId("lift"),
        kind: "lift",
        name: `Lift ${state.objects.filter((o) => o.kind === "lift").length + 1}`,
        liftType: "chair",
        points: state.draft.points,
      };

      return {
        objects: [...state.objects, lift],
        selectedObjectId: lift.id,
        draft: null,
        tool: "select",
      };
    }),

  selectObject: (id) => set(() => ({ selectedObjectId: id, tool: "select" })),

  updateRun: (id, patch) =>
    set((state) => ({
      objects: state.objects.map((obj) => {
        if (obj.id !== id) return obj;
        if (obj.kind !== "run") return obj;
        return {
          ...obj,
          ...patch,
          tags: patch.tags ? normalizeTags(patch.tags) : obj.tags,
        };
      }),
    })),

  updateLift: (id, patch) =>
    set((state) => ({
      objects: state.objects.map((obj) => {
        if (obj.id !== id) return obj;
        if (obj.kind !== "lift") return obj;
        return {
          ...obj,
          ...patch,
        };
      }),
    })),

  updateScenery: (id, patch) =>
    set((state) => ({
      objects: state.objects.map((obj) => {
        if (obj.id !== id) return obj;
        if (obj.kind !== "scenery") return obj;
        return {
          ...obj,
          ...patch,
        };
      }),
    })),

  deleteSelected: () =>
    set((state) => {
      if (!state.selectedObjectId) return state;
      return {
        objects: state.objects.filter((o) => o.id !== state.selectedObjectId),
        selectedObjectId: null,
      };
    }),

  exportJson: () => {
    const state = get();
    return JSON.stringify(
      {
        version: 1,
        backgroundPresetId: state.backgroundPresetId,
        mountainPresetId: state.mountainPresetId,
        mountainStyleId: state.mountainStyleId,
        objects: state.objects,
      },
      null,
      2,
    );
  },

  importJson: (json) => {
    const parsed = JSON.parse(json) as {
      version?: number;
      backgroundPresetId?: string;
      mountainPresetId?: string;
      mountainStyleId?: MountainStyleId;
      objects?: MapObject[];
    };

    set(() => ({
      backgroundPresetId: parsed.backgroundPresetId ?? get().backgroundPresetId,
      mountainPresetId: parsed.mountainPresetId ?? get().mountainPresetId,
      mountainStyleId: parsed.mountainStyleId ?? get().mountainStyleId,
      objects: Array.isArray(parsed.objects) ? parsed.objects : [],
      selectedObjectId: null,
      tool: "select",
      draft: null,
    }));
  },

  getBackgroundPresets: () => BACKGROUND_PRESETS,
}));

export function difficultyLabel(d: Difficulty) {
  switch (d) {
    case "green":
      return "Green";
    case "blue":
      return "Blue";
    case "black":
      return "Black";
    case "double_black":
      return "Double Black";
    case "terrain_park":
      return "Terrain Park";
  }
}
