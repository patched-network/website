import type { Ink } from './ink';

export interface ParamDef {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  default: number;
  /** Restart the scene when this changes (otherwise it applies live). */
  reset?: boolean;
}

export type Params = Record<string, number>;

export interface Scene {
  update(dt: number): void;
  draw(ink: Ink, t: number): void;
}

export interface SceneDef {
  title: string;
  /** Logical height; logical width is always W. */
  height: number;
  params: ParamDef[];
  /** `p` is live: read it each frame rather than copying values out. */
  create(p: Params): Scene;
}

export const W = 640;

export const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];
