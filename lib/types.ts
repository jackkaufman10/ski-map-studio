export type Difficulty = "green" | "blue" | "black" | "double_black" | "terrain_park";

export type RunTag =
  | "gladed"
  | "extreme"
  | "moguls"
  | "groomed";

export type Point = {
  x: number;
  y: number;
};

export type Run = {
  id: string;
  kind: "run";
  name: string;
  difficulty: Difficulty;
  tags: RunTag[];
  points: Point[];
};

export type Lift = {
  id: string;
  kind: "lift";
  name: string;
  liftType:
    | "chair"
    | "express"
    | "gondola"
    | "aerial_tram"
    | "surface"
    | "t_bar"
    | "carpet"
    | "download";
  points: Point[];
};

export type TreeStamp = {
  id: string;
  kind: "tree";
  x: number;
  y: number;
  size: number;
  rotation: number;
};

export type SceneryType = "house" | "lake";

export type SceneryStamp = {
  id: string;
  kind: "scenery";
  sceneryType: SceneryType;
  x: number;
  y: number;
  size: number;
  rotation: number;
};

export type MapObject = Run | Lift | TreeStamp | SceneryStamp;

export type BackgroundPreset = {
  id: string;
  name: string;
  backgroundCss: string;
};

export type MountainPreset = {
  id: string;
  name: string;
};
