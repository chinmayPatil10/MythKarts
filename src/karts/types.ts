import type { BufferGeometry } from 'three';

/** `close` is seen up close; `far` has far fewer faces. */
export type Detail = 'close' | 'far';
export type Vec3 = [number, number, number];
export type AnchorName = 'engine' | 'flair' | 'driver';
export type SlotName = 'body' | AnchorName;
export type WheelSpec = { position: Vec3; radius: number; front: boolean; geometry: BufferGeometry };
/** One kart split into swappable slots. +Z forward, +Y up, +X left, origin on the road. */
export type KartModel = {
  /** `body` is authored around the kart origin; the others around their own anchor. */
  slots: Record<SlotName, BufferGeometry>;
  anchors: Record<AnchorName, Vec3>;
  wheels: WheelSpec[];
  /** Unlit, glowing parts, around the kart origin. */
  glow?: BufferGeometry;
  /** See-through parts (canopies), around the kart origin. */
  glass?: BufferGeometry;
  /** A craft that floats: it bobs over a light patch of this colour. */
  hover?: number;
};
export type KartBuilder = (detail: Detail) => KartModel;
