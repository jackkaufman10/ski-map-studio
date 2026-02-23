"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Stage, Layer, Line, Rect, Image as KonvaImage, Group, Text, Circle, Shape } from "react-konva";
import type Konva from "konva";
import { BACKGROUND_PRESETS } from "@/lib/backgroundPresets";
import {
  MOUNTAIN_PRESETS,
  mountainPolygonPoints,
  STAGE_HEIGHT,
  STAGE_WIDTH,
} from "@/lib/mountainPresets";
import { MOUNTAIN_STYLES } from "@/lib/mountainStyles";
import { generateTerrainCanvas } from "@/lib/terrainTexture";
import { generateIllustrationOverlayCanvas } from "@/lib/illustrationOverlay";
import { Terrain3D } from "@/components/Terrain3D";
import { difficultyLabel, useStudioStore } from "@/lib/store";
import type { Lift, MapObject, Point, Run, RunTag, SceneryStamp, SceneryType } from "@/lib/types";

const TAGS: { tag: RunTag; label: string }[] = [
  { tag: "gladed", label: "Gladed" },
  { tag: "extreme", label: "Extreme" },
  { tag: "moguls", label: "Moguls" },
  { tag: "groomed", label: "Groomed" },
];

function flattenPoints(points: Point[]) {
  const flat: number[] = [];
  for (const p of points) flat.push(p.x, p.y);
  return flat;
}

function sceneryTypeLabel(t: SceneryType) {
  switch (t) {
    case "house":
      return "House";
    case "lake":
      return "Lake";
  }
}

function runLabelAnchor(points: Point[]) {
  if (points.length < 2) {
    return {
      x: points[0]?.x ?? 0,
      y: points[0]?.y ?? 0,
      ang: 0,
      nx: 0,
      ny: -1,
    };
  }

  // True half-length along the polyline.
  let total = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]!;
    const b = points[i + 1]!;
    total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  const half = total / 2;

  let acc = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]!;
    const b = points[i + 1]!;
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    if (segLen < 1e-6) continue;

    if (acc + segLen >= half) {
      const t = (half - acc) / segLen;
      const x = a.x + (b.x - a.x) * t;
      const y = a.y + (b.y - a.y) * t;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.max(1e-6, Math.hypot(dx, dy));
      const ux = dx / len;
      const uy = dy / len;
      const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
      return { x, y, ang, nx: -uy, ny: ux };
    }
    acc += segLen;
  }

  // Fallback to the last segment.
  const a = points[points.length - 2]!;
  const b = points[points.length - 1]!;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.max(1e-6, Math.hypot(dx, dy));
  const ux = dx / len;
  const uy = dy / len;
  const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
  return { x: b.x, y: b.y, ang, nx: -uy, ny: ux };
}

function approxTextWidth(text: string, fontSize: number) {
  // Rough but stable enough for centering labels without measuring.
  return text.length * fontSize * 0.58;
}

function runSymbol(run: Run) {
  switch (run.difficulty) {
    case "green":
      return "●";
    case "blue":
      return "■";
    case "black":
      return "◆";
    case "double_black":
      return "◆◆";
    case "terrain_park":
      return "";
  }
}

function runSymbolColor(run: Run) {
  return runStrokeColor(run);
}

function midpoint(points: Point[]) {
  if (points.length === 0) return null;
  const mid = Math.floor(points.length / 2);
  return points[mid] ?? null;
}

function runStrokeColor(run: Run) {
  switch (run.difficulty) {
    case "green":
      return "#22c55e";
    case "blue":
      return "#3b82f6";
    case "black":
      return "#0f172a";
    case "double_black":
      return "#111827";
    case "terrain_park":
      return "#f97316";
  }
}

function mapObjectLabel(obj: MapObject) {
  if (obj.kind === "run") return obj.name || "Run";
  if (obj.kind === "lift") return obj.name || "Lift";
  return "Tree";
}

function treeFill() {
  return "rgba(6, 95, 70, 0.85)";
}

function treeStroke() {
  return "rgba(15, 23, 42, 0.35)";
}

function TreeStampShape(props: {
  id: string;
  x: number;
  y: number;
  size: number;
  rotation: number;
  isSelected: boolean;
  onSelect: (e: any) => void;
}) {
  const { x, y, size: s, rotation, isSelected, onSelect } = props;
  return (
    <Shape
      x={x}
      y={y}
      rotation={(rotation * 180) / Math.PI}
      onClick={onSelect}
      sceneFunc={(ctx, shape) => {
        ctx.save();

        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(-s * 0.65, s * 0.05);
        ctx.lineTo(s * 0.65, s * 0.05);
        ctx.closePath();
        ctx.fillStyle = treeFill();
        ctx.fill();
        ctx.strokeStyle = treeStroke();
        ctx.lineWidth = isSelected ? 1.6 : 1.2;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, -s * 0.65);
        ctx.lineTo(-s * 0.55, s * 0.22);
        ctx.lineTo(s * 0.55, s * 0.22);
        ctx.closePath();
        ctx.fillStyle = "rgba(6, 95, 70, 0.78)";
        ctx.fill();
        ctx.strokeStyle = treeStroke();
        ctx.lineWidth = isSelected ? 1.5 : 1.1;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, -s * 0.35);
        ctx.lineTo(-s * 0.45, s * 0.42);
        ctx.lineTo(s * 0.45, s * 0.42);
        ctx.closePath();
        ctx.fillStyle = "rgba(6, 95, 70, 0.7)";
        ctx.fill();
        ctx.strokeStyle = treeStroke();
        ctx.lineWidth = isSelected ? 1.4 : 1.0;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, s * 0.42);
        ctx.lineTo(0, s * 0.85);
        ctx.strokeStyle = "rgba(101, 67, 33, 0.65)";
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        ctx.stroke();

        ctx.restore();
        ctx.fillStrokeShape(shape);
      }}
      perfectDrawEnabled={false}
    />
  );
}

function liftStroke() {
  return "#8b1d1d";
}

function liftTypeLabel(t: Lift["liftType"]) {
  switch (t) {
    case "express":
      return "Express Lift";
    case "download":
      return "Downloading Lift";
    case "chair":
      return "Chairlift";
    case "surface":
      return "Surface Lift";
    case "carpet":
      return "Carpet Lift";
    case "gondola":
      return "Gondola";
    case "aerial_tram":
      return "Aerial Tram";
    case "t_bar":
      return "T-Bar";
  }
}

export function Studio() {
  const stageRef = useRef<Konva.Stage | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const isPaintingTreesRef = useRef(false);
  const lastTreePtRef = useRef<{ x: number; y: number } | null>(null);
  const isErasingSceneryRef = useRef(false);
  const lastErasePtRef = useRef<{ x: number; y: number } | null>(null);
  const [terrainCanvas, setTerrainCanvas] = useState<HTMLCanvasElement | null>(null);
  const [illustrationCanvas, setIllustrationCanvas] = useState<HTMLCanvasElement | null>(null);
  const [maskCanvas, setMaskCanvas] = useState<HTMLCanvasElement | null>(null);
  const [viewMode, setViewMode] = useState<"edit2d" | "preview3d">("edit2d");
  const [sceneryType, setSceneryType] = useState<SceneryType>("house");
  const [canvasSize, setCanvasSize] = useState<{ w: number; h: number }>({
    w: STAGE_WIDTH,
    h: STAGE_HEIGHT,
  });

  const tool = useStudioStore((s) => s.tool);
  const backgroundPresetId = useStudioStore((s) => s.backgroundPresetId);
  const mountainPresetId = useStudioStore((s) => s.mountainPresetId);
  const mountainStyleId = useStudioStore((s) => s.mountainStyleId);
  const objects = useStudioStore((s) => s.objects);
  const selectedObjectId = useStudioStore((s) => s.selectedObjectId);
  const draft = useStudioStore((s) => s.draft);

  const setTool = useStudioStore((s) => s.setTool);
  const setBackgroundPresetId = useStudioStore((s) => s.setBackgroundPresetId);
  const setMountainPresetId = useStudioStore((s) => s.setMountainPresetId);
  const setMountainStyleId = useStudioStore((s) => s.setMountainStyleId);
  const startDraft = useStudioStore((s) => s.startDraft);
  const addDraftPoint = useStudioStore((s) => s.addDraftPoint);
  const cancelDraft = useStudioStore((s) => s.cancelDraft);
  const commitDraft = useStudioStore((s) => s.commitDraft);
  const addTreeStamp = useStudioStore((s) => s.addTreeStamp);
  const addSceneryStamp = useStudioStore((s) => s.addSceneryStamp);
  const eraseSceneryAt = useStudioStore((s) => s.eraseSceneryAt);
  const selectObject = useStudioStore((s) => s.selectObject);
  const updateRun = useStudioStore((s) => s.updateRun);
  const updateLift = useStudioStore((s) => s.updateLift);
  const updateScenery = useStudioStore((s) => s.updateScenery);
  const deleteSelected = useStudioStore((s) => s.deleteSelected);
  const exportJson = useStudioStore((s) => s.exportJson);
  const importJson = useStudioStore((s) => s.importJson);

  const selectedObject = useMemo(
    () => objects.find((o) => o.id === selectedObjectId) ?? null,
    [objects, selectedObjectId],
  );

  const backgroundPreset = useMemo(
    () => BACKGROUND_PRESETS.find((p) => p.id === backgroundPresetId) ?? BACKGROUND_PRESETS[0],
    [backgroundPresetId],
  );

  const mountainPoly = useMemo(() => mountainPolygonPoints(mountainPresetId), [mountainPresetId]);
  const mountainPoints = useMemo(() => flattenPoints(mountainPoly), [mountainPoly]);

  useEffect(() => {
    const canvas = generateTerrainCanvas({
      width: STAGE_WIDTH,
      height: STAGE_HEIGHT,
      seed: `mountain:${mountainPresetId}:${backgroundPresetId}:${mountainStyleId}`,
      styleId: mountainStyleId,
    });
    setTerrainCanvas(canvas);

    const overlay = generateIllustrationOverlayCanvas({
      width: STAGE_WIDTH,
      height: STAGE_HEIGHT,
      seed: `mountain:${mountainPresetId}:${backgroundPresetId}:${mountainStyleId}`,
      styleId: mountainStyleId,
    });
    setIllustrationCanvas(overlay);
  }, [mountainPresetId, backgroundPresetId, mountainStyleId]);

  useEffect(() => {
    const c = document.createElement("canvas");
    c.width = STAGE_WIDTH;
    c.height = STAGE_HEIGHT;
    const ctx = c.getContext("2d");
    if (!ctx) {
      setMaskCanvas(c);
      return;
    }

    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = "black";
    ctx.fillRect(0, 0, c.width, c.height);

    if (mountainPoly.length > 0) {
      ctx.fillStyle = "white";
      ctx.beginPath();
      ctx.moveTo(mountainPoly[0]!.x, mountainPoly[0]!.y);
      for (let i = 1; i < mountainPoly.length; i++) {
        const pt = mountainPoly[i]!;
        ctx.lineTo(pt.x, pt.y);
      }
      ctx.closePath();
      ctx.fill();
    }

    setMaskCanvas(c);
  }, [mountainPoly]);

  useEffect(() => {
    function update() {
      const el = canvasWrapRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const w = Math.max(320, Math.floor(rect.width));
      const h = Math.max(320, Math.floor(rect.height));
      setCanvasSize({ w, h });
    }

    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  const stageScale = useMemo(() => {
    const sx = canvasSize.w / STAGE_WIDTH;
    const sy = canvasSize.h / STAGE_HEIGHT;
    // Fill the available space (can stretch a bit).
    return {
      sx: Math.max(0.6, sx),
      sy: Math.max(0.6, sy),
    };
  }, [canvasSize]);

  function stageToMapPoint(stage: Konva.Stage) {
    const pos = stage.getPointerPosition();
    if (!pos) return null;
    return { x: pos.x / stageScale.sx, y: pos.y / stageScale.sy };
  }

  function paintTreeAt(pt: { x: number; y: number }) {
    // Paint a small cluster each time to feel more like a brush.
    const count = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < count; i++) {
      const jx = (Math.random() - 0.5) * 22;
      const jy = (Math.random() - 0.5) * 18;
      addTreeStamp({ x: pt.x + jx, y: pt.y + jy });
    }
  }

  function onStagePointerDown() {
    const stage = stageRef.current;
    if (!stage) return;

    const pt = stageToMapPoint(stage);
    if (!pt) return;

    if (tool === "draw_run") {
      if (!draft) startDraft("run");
      addDraftPoint(pt);
      return;
    }

    if (tool === "draw_lift") {
      if (!draft) startDraft("lift");
      addDraftPoint(pt);
      return;
    }

    if (tool === "trees") {
      isPaintingTreesRef.current = true;
      lastTreePtRef.current = pt;
      paintTreeAt(pt);
      return;
    }

    if (tool === "erase_scenery") {
      isErasingSceneryRef.current = true;
      lastErasePtRef.current = pt;
      eraseSceneryAt(pt, 22);
      return;
    }

    if (tool === "scenery") {
      addSceneryStamp(pt, sceneryType, { select: true });
      return;
    }

    const rawPos = stage.getPointerPosition();
    if (!rawPos) return;
    const clickedOnEmpty = stage.getIntersection(rawPos) === null;
    if (clickedOnEmpty) selectObject(null);
  }

  function onStagePointerMove() {
    if (tool === "trees") {
      if (!isPaintingTreesRef.current) return;

      const stage = stageRef.current;
      if (!stage) return;
      const pt = stageToMapPoint(stage);
      if (!pt) return;

      const last = lastTreePtRef.current;
      if (!last) {
        lastTreePtRef.current = pt;
        paintTreeAt(pt);
        return;
      }

      const dx = pt.x - last.x;
      const dy = pt.y - last.y;
      const dist2 = dx * dx + dy * dy;

      // Spacing between stamps (in map pixels).
      if (dist2 < 18 * 18) return;

      lastTreePtRef.current = pt;
      paintTreeAt(pt);
      return;
    }

    if (tool === "erase_scenery") {
      if (!isErasingSceneryRef.current) return;

      const stage = stageRef.current;
      if (!stage) return;
      const pt = stageToMapPoint(stage);
      if (!pt) return;

      const last = lastErasePtRef.current;
      if (!last) {
        lastErasePtRef.current = pt;
        eraseSceneryAt(pt, 22);
        return;
      }

      const dx = pt.x - last.x;
      const dy = pt.y - last.y;
      const dist2 = dx * dx + dy * dy;

      if (dist2 < 16 * 16) return;

      lastErasePtRef.current = pt;
      eraseSceneryAt(pt, 22);
    }
  }

  function onStagePointerUp() {
    isPaintingTreesRef.current = false;
    lastTreePtRef.current = null;
    isErasingSceneryRef.current = false;
    lastErasePtRef.current = null;
  }

  async function onClickExport() {
    const json = exportJson();
    await navigator.clipboard.writeText(json);
    alert("Copied map JSON to clipboard.");
  }

  async function onClickImport() {
    const json = prompt("Paste map JSON here:");
    if (!json) return;
    try {
      importJson(json);
    } catch {
      alert("That JSON didn’t work.");
    }
  }

  return (
    <div className="flex h-screen bg-zinc-50 text-zinc-950">
      <div className="flex w-full flex-col min-h-0">
        <header className="flex items-center justify-between border-b border-zinc-200 bg-white px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="text-lg font-semibold">Ski Map Studio</div>
            <div className="text-sm text-zinc-500">v0</div>
          </div>

          <div className="flex items-center gap-2">
            <button
              className={`rounded-md px-3 py-2 text-sm font-medium ${
                viewMode === "edit2d"
                  ? "bg-zinc-900 text-white"
                  : "bg-zinc-100 hover:bg-zinc-200"
              }`}
              onClick={() => setViewMode("edit2d")}
              type="button"
            >
              2D Edit
            </button>
            <button
              className={`rounded-md px-3 py-2 text-sm font-medium ${
                viewMode === "preview3d"
                  ? "bg-zinc-900 text-white"
                  : "bg-zinc-100 hover:bg-zinc-200"
              }`}
              onClick={() => setViewMode("preview3d")}
              type="button"
            >
              3D Preview
            </button>

            <div className="mx-2 h-6 w-px bg-zinc-200" />

            <button
              className={`rounded-md px-3 py-2 text-sm font-medium ${
                tool === "select" ? "bg-zinc-900 text-white" : "bg-zinc-100 hover:bg-zinc-200"
              }`}
              onClick={() => setTool("select")}
              type="button"
              disabled={viewMode !== "edit2d"}
            >
              Select
            </button>
            <button
              className={`rounded-md px-3 py-2 text-sm font-medium ${
                tool === "draw_run" ? "bg-zinc-900 text-white" : "bg-zinc-100 hover:bg-zinc-200"
              }`}
              onClick={() => setTool("draw_run")}
              type="button"
              disabled={viewMode !== "edit2d"}
            >
              Draw Run
            </button>
            <button
              className={`rounded-md px-3 py-2 text-sm font-medium ${
                tool === "draw_lift" ? "bg-zinc-900 text-white" : "bg-zinc-100 hover:bg-zinc-200"
              }`}
              onClick={() => setTool("draw_lift")}
              type="button"
              disabled={viewMode !== "edit2d"}
            >
              Draw Lift
            </button>

            <button
              className={`rounded-md px-3 py-2 text-sm font-medium ${
                tool === "trees" ? "bg-zinc-900 text-white" : "bg-zinc-100 hover:bg-zinc-200"
              }`}
              onClick={() => setTool("trees")}
              type="button"
              disabled={viewMode !== "edit2d"}
            >
              Trees
            </button>

            <button
              className={`rounded-md px-3 py-2 text-sm font-medium ${
                tool === "scenery" ? "bg-zinc-900 text-white" : "bg-zinc-100 hover:bg-zinc-200"
              }`}
              onClick={() => setTool("scenery")}
              type="button"
              disabled={viewMode !== "edit2d"}
            >
              Scenery
            </button>

            <button
              className={`rounded-md px-3 py-2 text-sm font-medium ${
                tool === "erase_scenery" ? "bg-zinc-900 text-white" : "bg-zinc-100 hover:bg-zinc-200"
              }`}
              onClick={() => setTool("erase_scenery")}
              type="button"
              disabled={viewMode !== "edit2d"}
            >
              Erase
            </button>

            {tool === "scenery" ? (
              <select
                className="ml-1 rounded-md border border-zinc-200 bg-white px-2 py-2 text-sm"
                value={sceneryType}
                onChange={(e) => setSceneryType(e.target.value as SceneryType)}
                disabled={viewMode !== "edit2d"}
              >
                {(["house", "lake"] as const).map((t) => (
                  <option key={t} value={t}>
                    {sceneryTypeLabel(t)}
                  </option>
                ))}
              </select>
            ) : null}

            <div className="mx-2 h-6 w-px bg-zinc-200" />

            <button
              className="rounded-md bg-zinc-100 px-3 py-2 text-sm font-medium hover:bg-zinc-200"
              onClick={() => commitDraft()}
              type="button"
              disabled={!draft}
            >
              Finish
            </button>
            <button
              className="rounded-md bg-zinc-100 px-3 py-2 text-sm font-medium hover:bg-zinc-200"
              onClick={() => cancelDraft()}
              type="button"
              disabled={!draft}
            >
              Cancel
            </button>

            <div className="mx-2 h-6 w-px bg-zinc-200" />

            <button
              className="rounded-md bg-zinc-100 px-3 py-2 text-sm font-medium hover:bg-zinc-200"
              onClick={onClickExport}
              type="button"
            >
              Copy JSON
            </button>
            <button
              className="rounded-md bg-zinc-100 px-3 py-2 text-sm font-medium hover:bg-zinc-200"
              onClick={onClickImport}
              type="button"
            >
              Import JSON
            </button>
          </div>
        </header>

        <div className="grid flex-1 min-h-0 grid-cols-12 gap-0">
          <div className="col-span-9 flex flex-col min-h-0 border-r border-zinc-200 bg-white">
            <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
              <div className="flex items-center gap-3">
                <div className="text-sm font-medium text-zinc-700">Mountain</div>
                <select
                  className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm"
                  value={mountainPresetId}
                  onChange={(e) => setMountainPresetId(e.target.value)}
                >
                  {MOUNTAIN_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>

                <div className="mx-1 h-6 w-px bg-zinc-200" />

                <div className="text-sm font-medium text-zinc-700">Style</div>
                <select
                  className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm"
                  value={mountainStyleId}
                  onChange={(e) => setMountainStyleId(e.target.value as any)}
                >
                  {MOUNTAIN_STYLES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>

                <div className="mx-1 h-6 w-px bg-zinc-200" />

                <div className="text-sm font-medium text-zinc-700">Background</div>
                <select
                  className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm"
                  value={backgroundPresetId}
                  onChange={(e) => setBackgroundPresetId(e.target.value)}
                >
                  {BACKGROUND_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="relative flex-1 min-h-0" ref={canvasWrapRef}>
              {viewMode === "preview3d" ? (
                <Terrain3D
                  width={STAGE_WIDTH}
                  height={STAGE_HEIGHT}
                  seed={`mountain:${mountainPresetId}:${backgroundPresetId}`}
                  terrainCanvas={terrainCanvas}
                  maskCanvas={maskCanvas}
                  objects={objects}
                />
              ) : (
                <>
                  <div
                    className="absolute inset-0"
                    style={{ backgroundImage: backgroundPreset?.backgroundCss ?? undefined }}
                  />

                  <Stage
                    ref={(node) => {
                      stageRef.current = node;
                    }}
                    width={canvasSize.w}
                    height={canvasSize.h}
                    scaleX={stageScale.sx}
                    scaleY={stageScale.sy}
                    className="relative"
                    onMouseDown={onStagePointerDown}
                    onMouseMove={onStagePointerMove}
                    onMouseUp={onStagePointerUp}
                    onMouseLeave={onStagePointerUp}
                  >
                    <Layer>
                      <Rect
                        x={0}
                        y={0}
                        width={STAGE_WIDTH}
                        height={STAGE_HEIGHT}
                        fillEnabled={false}
                        listening={false}
                      />

                      <Group
                        clipFunc={(ctx) => {
                          if (mountainPoly.length === 0) return;
                          ctx.beginPath();
                          ctx.moveTo(mountainPoly[0]!.x, mountainPoly[0]!.y);
                          for (let i = 1; i < mountainPoly.length; i++) {
                            const pt = mountainPoly[i]!;
                            ctx.lineTo(pt.x, pt.y);
                          }
                          ctx.closePath();
                        }}
                        listening={false}
                      >
                        {terrainCanvas ? (
                          <KonvaImage
                            image={terrainCanvas}
                            x={0}
                            y={0}
                            width={STAGE_WIDTH}
                            height={STAGE_HEIGHT}
                            opacity={0.92}
                            listening={false}
                          />
                        ) : null}

                        {illustrationCanvas ? (
                          <KonvaImage
                            image={illustrationCanvas}
                            x={0}
                            y={0}
                            width={STAGE_WIDTH}
                            height={STAGE_HEIGHT}
                            opacity={0.55}
                            listening={false}
                          />
                        ) : null}

                        <Line
                          points={mountainPoints}
                          closed
                          fillEnabled={false}
                          stroke="rgba(15, 23, 42, 0.14)"
                          strokeWidth={2}
                          shadowColor="rgba(0,0,0,0.18)"
                          shadowBlur={18}
                          shadowOffset={{ x: 0, y: 10 }}
                          shadowOpacity={0.25}
                          listening={false}
                        />
                      </Group>

                      <Group>
                        {objects
                          .filter((o) => o.kind === "tree")
                          .map((tree) => {
                            const t = tree as Extract<MapObject, { kind: "tree" }>;
                            const isSelected = t.id === selectedObjectId;
                            return (
                              <TreeStampShape
                                key={t.id}
                                id={t.id}
                                x={t.x}
                                y={t.y}
                                size={t.size}
                                rotation={t.rotation}
                                isSelected={isSelected}
                                onSelect={(e) => {
                                  e.cancelBubble = true;
                                  selectObject(t.id);
                                }}
                              />
                            );
                          })}

                      </Group>

                      <Group
                        clipFunc={(ctx) => {
                          if (mountainPoly.length === 0) return;
                          ctx.beginPath();
                          ctx.moveTo(mountainPoly[0]!.x, mountainPoly[0]!.y);
                          for (let i = 1; i < mountainPoly.length; i++) {
                            const pt = mountainPoly[i]!;
                            ctx.lineTo(pt.x, pt.y);
                          }
                          ctx.closePath();
                        }}
                      >
                        {objects
                          .filter((o) => o.kind === "scenery")
                          .map((s) => {
                            const sc = s as SceneryStamp;
                            const x = sc.x;
                            const y = sc.y;
                            const size = sc.size;
                            const rot = (sc.rotation * 180) / Math.PI;

                            const isSelected = sc.id === selectedObjectId;

                            const lakeFill = "rgba(59, 130, 246, 0.38)";
                            const lakeStroke = "rgba(30, 64, 175, 0.35)";

                            const houseFill = "rgba(148, 83, 46, 0.58)";
                            const roofFill = "rgba(127, 29, 29, 0.58)";
                            const houseStroke = "rgba(15, 23, 42, 0.35)";

                            function onSceneryClick(e: any) {
                              e.cancelBubble = true;
                              selectObject(sc.id);
                            }

                            if (sc.sceneryType === "lake") {
                              const r = size * 0.8;
                              return (
                                <Group
                                  key={sc.id}
                                  x={x}
                                  y={y}
                                  rotation={rot}
                                  offsetX={0}
                                  offsetY={0}
                                  onClick={onSceneryClick}
                                >
                                  <Line
                                    points={[
                                      -r,
                                      0,
                                      -r * 0.6,
                                      -r * 0.55,
                                      0,
                                      -r * 0.8,
                                      r * 0.65,
                                      -r * 0.35,
                                      r,
                                      0,
                                      r * 0.6,
                                      r * 0.55,
                                      0,
                                      r * 0.8,
                                      -r * 0.65,
                                      r * 0.35,
                                    ]}
                                    closed
                                    fill={lakeFill}
                                    stroke={lakeStroke}
                                    strokeWidth={isSelected ? 3 : 2}
                                    lineJoin="round"
                                  />
                                </Group>
                              );
                            }

                            // house
                            const bw = size * 0.9;
                            const bh = size * 0.65;
                            const roof = [
                              -bw,
                              -bh,
                              0,
                              -bh - size * 0.55,
                              bw,
                              -bh,
                            ];
                            return (
                              <Group
                                key={sc.id}
                                x={x}
                                y={y}
                                rotation={rot}
                                onClick={onSceneryClick}
                              >
                                <Line
                                  points={roof}
                                  closed
                                  fill={roofFill}
                                  stroke={houseStroke}
                                  strokeWidth={isSelected ? 2.4 : 1.8}
                                  lineJoin="round"
                                />
                                <Rect
                                  x={-bw}
                                  y={-bh}
                                  width={bw * 2}
                                  height={bh * 1.8}
                                  fill={houseFill}
                                  stroke={houseStroke}
                                  strokeWidth={isSelected ? 2.2 : 1.6}
                                  cornerRadius={3}
                                />
                                <Rect
                                  x={-size * 0.18}
                                  y={-bh + size * 0.45}
                                  width={size * 0.36}
                                  height={size * 0.6}
                                  fill="rgba(15, 23, 42, 0.25)"
                                  strokeEnabled={false}
                                  listening={false}
                                />
                              </Group>
                            );
                          })}
                      </Group>

                      {objects.map((obj) => {
                        const isSelected = obj.id === selectedObjectId;

                        if (obj.kind === "tree") return null;
                        if (obj.kind === "scenery") return null;
                        // Legacy guard: if an imported JSON contains old labels, ignore them.
                        if ((obj as any).kind === "label") return null;

                        if (obj.kind === "run") {
                          const run = obj;
                          const stroke = runStrokeColor(run);
                          const anchor = runLabelAnchor(run.points);
                          const sym = runSymbol(run);
                          const symColor = runSymbolColor(run);
                          const ang = anchor.ang;
                          const n = { nx: anchor.nx, ny: anchor.ny };
                          const symbolW = run.difficulty === "terrain_park" ? 20 : 18;
                          const gap = run.name ? 6 : 0;
                          const nameW = run.name ? approxTextWidth(run.name, 14) : 0;
                          const blockW = symbolW + gap + nameW;
                          const startX = -blockW / 2;
                          return (
                            <Group
                              key={obj.id}
                              onClick={(e) => {
                                e.cancelBubble = true;
                                selectObject(obj.id);
                              }}
                            >
                              <Line
                                points={flattenPoints(obj.points)}
                                stroke={stroke}
                                strokeWidth={isSelected ? 8 : 6}
                                lineCap="round"
                                lineJoin="round"
                                shadowEnabled={isSelected}
                                shadowColor={isSelected ? "rgba(0,0,0,0.25)" : undefined}
                                shadowBlur={isSelected ? 8 : 0}
                                shadowOffset={isSelected ? { x: 0, y: 2 } : undefined}
                                shadowOpacity={isSelected ? 0.4 : 0}
                              />

                              {run.points.length >= 2 ? (
                                <Group
                                  x={anchor.x + n.nx * 16}
                                  y={anchor.y + n.ny * 16}
                                  rotation={ang}
                                  listening={false}
                                >
                                  {run.difficulty === "terrain_park" ? (
                                    <Rect
                                      x={startX}
                                      y={-6}
                                      width={20}
                                      height={12}
                                      cornerRadius={6}
                                      fill={symColor}
                                      strokeEnabled={false}
                                      shadowEnabled={false}
                                      perfectDrawEnabled={false}
                                    />
                                  ) : (
                                    <Text
                                      text={sym}
                                      x={startX}
                                      y={-10}
                                      fontSize={18}
                                      fill={symColor}
                                      stroke="rgba(15, 23, 42, 0.35)"
                                      strokeWidth={0.6}
                                    />
                                  )}
                                  {run.name ? (
                                    <Text
                                      text={run.name}
                                      x={startX + symbolW + gap}
                                      y={-8}
                                      fontSize={14}
                                      fill="rgba(15, 23, 42, 0.82)"
                                      stroke="rgba(255, 255, 255, 0.55)"
                                      strokeWidth={3}
                                    />
                                  ) : null}
                                </Group>
                              ) : null}
                            </Group>
                          );
                        }

                        if (obj.kind !== "lift") return null;

                        const lift = obj as Extract<MapObject, { kind: "lift" }>;
                        const pts = lift.points ?? [];
                        const a = pts[0] ?? null;
                        const b = pts[pts.length - 1] ?? null;
                        const stroke = liftStroke();
                        const mainWidth = isSelected ? 6 : 5;

                        const dash =
                          lift.liftType === "express"
                            ? [18, 10]
                            : lift.liftType === "surface"
                              ? [4, 10]
                              : undefined;

                        const shouldDouble = lift.liftType === "carpet";
                        const shouldDownload = lift.liftType === "download";

                        const dx = a && b ? b.x - a.x : 1;
                        const dy = a && b ? b.y - a.y : 0;
                        const len = Math.max(1, Math.hypot(dx, dy));
                        const nx = -dy / len;
                        const ny = dx / len;
                        const offset = 4;

                        const chevrons: { points: number[]; key: string }[] = [];
                        if (shouldDownload && a && b) {
                          const steps = 4;
                          for (let i = 1; i <= steps; i++) {
                            const t = i / (steps + 1);
                            const cx = a.x + dx * t;
                            const cy = a.y + dy * t;
                            const s = 10;
                            const ux = dx / len;
                            const uy = dy / len;
                            const tipX = cx + ux * s;
                            const tipY = cy + uy * s;
                            const backX = cx - ux * s;
                            const backY = cy - uy * s;
                            const leftX = backX + nx * (s * 0.7);
                            const leftY = backY + ny * (s * 0.7);
                            const rightX = backX - nx * (s * 0.7);
                            const rightY = backY - ny * (s * 0.7);
                            chevrons.push({
                              key: `c_${lift.id}_${i}`,
                              points: [leftX, leftY, tipX, tipY, rightX, rightY],
                            });
                          }
                        }

                        const endR = 9;
                        const endFill = "rgba(255,255,255,0.9)";

                        function onLiftClick(e: any) {
                          e.cancelBubble = true;
                          selectObject(obj.id);
                        }

                        return (
                          <Group key={obj.id}>
                            {shouldDouble ? (
                              <>
                                <Line
                                  points={flattenPoints(
                                    pts.map((p) => ({ x: p.x + nx * offset, y: p.y + ny * offset })),
                                  )}
                                  stroke={stroke}
                                  strokeWidth={3}
                                  lineCap="round"
                                  lineJoin="round"
                                  onClick={onLiftClick}
                                />
                                <Line
                                  points={flattenPoints(
                                    pts.map((p) => ({ x: p.x - nx * offset, y: p.y - ny * offset })),
                                  )}
                                  stroke={stroke}
                                  strokeWidth={3}
                                  lineCap="round"
                                  lineJoin="round"
                                  onClick={onLiftClick}
                                />
                              </>
                            ) : (
                              <Line
                                points={flattenPoints(pts)}
                                stroke={stroke}
                                strokeWidth={mainWidth}
                                dash={dash}
                                lineCap="round"
                                lineJoin="round"
                                onClick={onLiftClick}
                              />
                            )}

                            {shouldDownload
                              ? chevrons.map((c) => (
                                  <Line
                                    key={c.key}
                                    points={c.points}
                                    closed
                                    fill={stroke}
                                    strokeEnabled={false}
                                    onClick={onLiftClick}
                                  />
                                ))
                              : null}

                            {a ? (
                              <Circle
                                x={a.x}
                                y={a.y}
                                radius={endR}
                                fill={endFill}
                                stroke={stroke}
                                strokeWidth={3}
                                onClick={onLiftClick}
                              />
                            ) : null}
                            {b ? (
                              <Circle
                                x={b.x}
                                y={b.y}
                                radius={endR}
                                fill={endFill}
                                stroke={stroke}
                                strokeWidth={3}
                                onClick={onLiftClick}
                              />
                            ) : null}
                          </Group>
                        );
                      })}

                      {draft ? (
                        <Line
                          points={flattenPoints(draft.points)}
                          stroke={draft.kind === "run" ? "#2563eb" : "#6b7280"}
                          strokeWidth={4}
                          dash={[6, 6]}
                          lineCap="round"
                          lineJoin="round"
                          listening={false}
                        />
                      ) : null}
                    </Layer>
                  </Stage>
                </>
              )}
            </div>
          </div>

          <aside className="col-span-3 flex flex-col bg-white">
            <div className="border-b border-zinc-200 px-4 py-3">
              <div className="text-sm font-medium text-zinc-700">Properties</div>
            </div>

            <div className="flex flex-1 flex-col gap-4 p-4">
              {!selectedObject ? (
                <div className="text-sm text-zinc-500">
                  Click a run or lift to edit it.
                </div>
              ) : (
                <>
                  <div className="rounded-lg border border-zinc-200 p-3">
                    <div className="text-xs font-medium uppercase tracking-wide text-zinc-500">
                      {selectedObject.kind}
                    </div>
                    <div className="mt-1 text-base font-semibold text-zinc-900">
                      {mapObjectLabel(selectedObject)}
                    </div>
                  </div>

                  {selectedObject.kind === "run" ? (
                    <>
                      <label className="flex flex-col gap-2">
                        <div className="text-sm font-medium text-zinc-700">Name</div>
                        <input
                          className="rounded-md border border-zinc-200 px-3 py-2 text-sm"
                          value={selectedObject.name}
                          onChange={(e) => updateRun(selectedObject.id, { name: e.target.value })}
                        />
                      </label>

                      <label className="flex flex-col gap-2">
                        <div className="text-sm font-medium text-zinc-700">Difficulty</div>
                        <select
                          className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm"
                          value={selectedObject.difficulty}
                          onChange={(e) =>
                            updateRun(selectedObject.id, {
                              difficulty: e.target.value as Run["difficulty"],
                            })
                          }
                        >
                          {(
                            [
                              "green",
                              "blue",
                              "black",
                              "double_black",
                              "terrain_park",
                            ] as const
                          ).map((d) => (
                            <option key={d} value={d}>
                              {difficultyLabel(d)}
                            </option>
                          ))}
                        </select>
                      </label>

                      <div className="flex flex-col gap-2">
                        <div className="text-sm font-medium text-zinc-700">Tags</div>
                        <div className="flex flex-wrap gap-2">
                          {TAGS.map(({ tag, label }) => {
                            const active = selectedObject.tags.includes(tag);
                            return (
                              <button
                                key={tag}
                                className={`rounded-full px-3 py-1 text-sm ${
                                  active
                                    ? "bg-zinc-900 text-white"
                                    : "bg-zinc-100 text-zinc-900 hover:bg-zinc-200"
                                }`}
                                type="button"
                                onClick={() => {
                                  const next = active
                                    ? selectedObject.tags.filter((t) => t !== tag)
                                    : [...selectedObject.tags, tag];
                                  updateRun(selectedObject.id, { tags: next });
                                }}
                              >
                                {label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  ) : selectedObject.kind === "lift" ? (
                    <>
                      <label className="flex flex-col gap-2">
                        <div className="text-sm font-medium text-zinc-700">Name</div>
                        <input
                          className="rounded-md border border-zinc-200 px-3 py-2 text-sm"
                          value={selectedObject.name}
                          onChange={(e) => updateLift(selectedObject.id, { name: e.target.value })}
                        />
                      </label>

                      <label className="flex flex-col gap-2">
                        <div className="text-sm font-medium text-zinc-700">Type</div>
                        <select
                          className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm"
                          value={selectedObject.liftType}
                          onChange={(e) =>
                            updateLift(selectedObject.id, {
                              liftType: e.target.value as Lift["liftType"],
                            })
                          }
                        >
                          {(
                            [
                              "express",
                              "download",
                              "chair",
                              "surface",
                              "carpet",
                            ] as const
                          ).map((t) => (
                            <option key={t} value={t}>
                              {liftTypeLabel(t)}
                            </option>
                          ))}
                        </select>
                      </label>
                    </>
                  ) : selectedObject.kind === "scenery" ? (
                    <>
                      <label className="flex flex-col gap-2">
                        <div className="text-sm font-medium text-zinc-700">Type</div>
                        <select
                          className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm"
                          value={selectedObject.sceneryType}
                          onChange={(e) =>
                            updateScenery(selectedObject.id, {
                              sceneryType: e.target.value as SceneryType,
                            })
                          }
                        >
                          {(["house", "lake"] as const).map((t) => (
                            <option key={t} value={t}>
                              {sceneryTypeLabel(t)}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="flex flex-col gap-2">
                        <div className="text-sm font-medium text-zinc-700">Size</div>
                        <input
                          className="rounded-md border border-zinc-200 px-3 py-2 text-sm"
                          type="range"
                          min={8}
                          max={60}
                          value={Math.round(selectedObject.size)}
                          onChange={(e) =>
                            updateScenery(selectedObject.id, {
                              size: Number(e.target.value),
                            })
                          }
                        />
                      </label>

                      <label className="flex flex-col gap-2">
                        <div className="text-sm font-medium text-zinc-700">Rotation</div>
                        <input
                          className="rounded-md border border-zinc-200 px-3 py-2 text-sm"
                          type="range"
                          min={-180}
                          max={180}
                          value={Math.round((selectedObject.rotation * 180) / Math.PI)}
                          onChange={(e) =>
                            updateScenery(selectedObject.id, {
                              rotation: (Number(e.target.value) * Math.PI) / 180,
                            })
                          }
                        />
                      </label>
                    </>
                  ) : null}

                  <button
                    className="mt-auto rounded-md bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700"
                    type="button"
                    onClick={() => deleteSelected()}
                  >
                    Delete
                  </button>
                </>
              )}
            </div>

            <div className="border-t border-zinc-200 p-4">
              <div className="text-sm font-medium text-zinc-700">Lift Key</div>
              <div className="mt-3 flex flex-col gap-3">
                {(
                  [
                    { t: "express", label: "Express Lift" },
                    { t: "download", label: "Downloading Lift" },
                    { t: "chair", label: "Chairlift" },
                    { t: "surface", label: "Surface Lift" },
                    { t: "carpet", label: "Carpet Lift" },
                  ] as const
                ).map(({ t, label }) => (
                  <div key={t} className="flex items-center justify-between gap-3">
                    <svg width="120" height="22" viewBox="0 0 120 22">
                      <circle cx="12" cy="11" r="8" fill="white" stroke={liftStroke()} strokeWidth="3" />
                      <circle cx="108" cy="11" r="8" fill="white" stroke={liftStroke()} strokeWidth="3" />
                      {t === "carpet" ? (
                        <>
                          <line x1="20" y1="8" x2="100" y2="8" stroke={liftStroke()} strokeWidth="3" strokeLinecap="round" />
                          <line x1="20" y1="14" x2="100" y2="14" stroke={liftStroke()} strokeWidth="3" strokeLinecap="round" />
                        </>
                      ) : t === "download" ? (
                        <>
                          <line x1="20" y1="11" x2="100" y2="11" stroke={liftStroke()} strokeWidth="5" strokeLinecap="round" />
                          <polygon points="52,11 44,7 44,15" fill={liftStroke()} />
                          <polygon points="68,11 60,7 60,15" fill={liftStroke()} />
                        </>
                      ) : (
                        <line
                          x1="20"
                          y1="11"
                          x2="100"
                          y2="11"
                          stroke={liftStroke()}
                          strokeWidth="5"
                          strokeLinecap="round"
                          strokeDasharray={t === "express" ? "14 8" : t === "surface" ? "3 10" : undefined}
                        />
                      )}
                    </svg>
                    <div className="text-xs font-medium text-zinc-700">{label}</div>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
