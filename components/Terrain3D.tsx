"use client";

import { useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, Line } from "@react-three/drei";
import * as THREE from "three";

import type { MapObject, Point, Run } from "@/lib/types";
import { createTerrainHeightFn } from "@/lib/terrainHeight";

type Props = {
  width: number;
  height: number;
  seed: string;
  terrainCanvas: HTMLCanvasElement | null;
  maskCanvas: HTMLCanvasElement | null;
  objects: MapObject[];
};

function flattenRunPoints(points: Point[], width: number, height: number, heightFn: (nx: number, ny: number) => number) {
  const out: THREE.Vector3[] = [];

  for (const p of points) {
    const nx = p.x / width;
    const ny = p.y / height;

    // Map into plane coords: center at origin.
    const x = (nx - 0.5) * 2;
    const z = (ny - 0.5) * 2;

    const y = heightFn(nx, ny) * 0.55 + 0.02;
    out.push(new THREE.Vector3(x, y, z));
  }

  return out;
}

function runColor(run: Run) {
  switch (run.difficulty) {
    case "green":
      return "#22c55e";
    case "blue":
      return "#3b82f6";
    case "black":
      return "#111827";
    case "double_black":
      return "#000000";
    case "terrain_park":
      return "#f97316";
  }
}

export function Terrain3D(props: Props) {
  const heightFn = useMemo(() => createTerrainHeightFn(props.seed), [props.seed]);

  const terrainTexture = useMemo(() => {
    if (!props.terrainCanvas) return null;
    const t = new THREE.CanvasTexture(props.terrainCanvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.needsUpdate = true;
    return t;
  }, [props.terrainCanvas]);

  const alphaMap = useMemo(() => {
    if (!props.maskCanvas) return null;
    const t = new THREE.CanvasTexture(props.maskCanvas);
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.needsUpdate = true;
    return t;
  }, [props.maskCanvas]);

  const geom = useMemo(() => {
    const seg = 140;
    const g = new THREE.PlaneGeometry(2, 2, seg, seg);
    const pos = g.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);

      const nx = x / 2 + 0.5;
      const ny = 1 - (y / 2 + 0.5);

      const h = heightFn(nx, ny);
      pos.setZ(i, h * 0.55);
    }

    g.computeVertexNormals();
    return g;
  }, [heightFn]);

  const runs = useMemo(() => props.objects.filter((o) => o.kind === "run") as Run[], [props.objects]);

  return (
    <div className="h-full w-full">
      <Canvas camera={{ position: [1.6, 1.2, 1.8], fov: 50 }}>
        <ambientLight intensity={0.75} />
        <directionalLight position={[2, 3, 1]} intensity={1.2} />
        <group rotation={[-Math.PI / 2, 0, 0]}>
          <mesh geometry={geom}>
            <meshStandardMaterial
              color="#ffffff"
              map={terrainTexture ?? undefined}
              transparent
              alphaMap={alphaMap ?? undefined}
              alphaTest={0.15}
              roughness={0.95}
              metalness={0.0}
            />
          </mesh>

          {runs.map((run) => (
            <Line
              key={run.id}
              points={flattenRunPoints(run.points, props.width, props.height, heightFn)}
              color={runColor(run)}
              lineWidth={2.5}
            />
          ))}
        </group>

        <gridHelper args={[2.5, 20, "#e5e7eb", "#f3f4f6"]} position={[0, -0.01, 0]} />
        <OrbitControls enableDamping dampingFactor={0.08} />
      </Canvas>
    </div>
  );
}
