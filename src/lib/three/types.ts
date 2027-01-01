import type * as THREE from "three";
import type { TimeOfDayPreset } from "@/types/stay";

export interface MaterialLibrary {
  marbleWhite: THREE.MeshStandardMaterial;
  marbleCream: THREE.MeshStandardMaterial;
  marbleEmerald: THREE.MeshStandardMaterial;
  sandstoneGold: THREE.MeshStandardMaterial;
  sandstonePink: THREE.MeshStandardMaterial;
  sandstoneRed: THREE.MeshStandardMaterial;
  graniteDark: THREE.MeshStandardMaterial;
  plasterIvory: THREE.MeshStandardMaterial;
  terracotta: THREE.MeshStandardMaterial;
  teakWood: THREE.MeshStandardMaterial;
  cedarWood: THREE.MeshStandardMaterial;
  thatch: THREE.MeshStandardMaterial;
  canvasCream: THREE.MeshStandardMaterial;
  brassGold: THREE.MeshStandardMaterial;
  lanternGlow: THREE.MeshStandardMaterial;
  glassClear: THREE.MeshPhysicalMaterial;
  foliageDeep: THREE.MeshStandardMaterial;
  foliagePalm: THREE.MeshStandardMaterial;
  foliagePine: THREE.MeshStandardMaterial;
  snowBright: THREE.MeshStandardMaterial;
  sandCoral: THREE.MeshStandardMaterial;
  sandDesert: THREE.MeshStandardMaterial;
  linenIvory: THREE.MeshStandardMaterial;
  velvetCrimson: THREE.MeshStandardMaterial;
  waterPool: THREE.MeshPhysicalMaterial;
  waterLake: THREE.MeshPhysicalMaterial;
  waterOcean: THREE.MeshPhysicalMaterial;
  dispose: () => void;
}

export interface BuiltSceneResult {
  /** Root group containing all geometry for the estate or suite */
  group: THREE.Group;
  /** Dynamic interior/lantern lights that glow stronger as nightFactor -> 1 */
  nightLights: THREE.Light[];
  /** Emissive materials whose emissiveIntensity scales with nightFactor */
  nightEmissiveMaterials: THREE.MeshStandardMaterial[];
  /** Animated water surfaces for shimmer & ripple updates */
  waterMeshes: THREE.Mesh[];
  /** Optional per-frame lightweight animation hook */
  update?: (elapsed: number, dt: number, nightFactor: number) => void;
}

export interface PropertySceneBuilder {
  id: string;
  buildEstate: (THREE_NS: typeof THREE, mats: MaterialLibrary) => BuiltSceneResult;
  buildSuite: (THREE_NS: typeof THREE, mats: MaterialLibrary) => BuiltSceneResult;
}

export interface TimeOfDayLighting {
  preset: TimeOfDayPreset;
  label: string;
  clockTime: string;
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  fogDensity: number;
  sunColor: string;
  sunIntensity: number;
  sunPosition: [number, number, number];
  ambientColor: string;
  ambientIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  nightFactor: number;
  exposure: number;
}
