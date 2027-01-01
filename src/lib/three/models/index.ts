import type { PropertySceneBuilder } from "../types";
import { PALACE_BUILDERS } from "./batchPalaces";
import { DESERT_OASIS_BUILDERS } from "./batchDesertOasis";
import { NATURE_ISLAND_BUILDERS } from "./batchNatureIslands";
import { NEW_ICONS_A_BUILDERS } from "./batchNewIconsA";
import { NEW_ICONS_B_BUILDERS } from "./batchNewIconsB";
import { NEW_ICONS_C_BUILDERS } from "./batchNewIconsC";
import { NEW_ICONS_D_BUILDERS } from "./batchNewIconsD";

const ALL_BUILDERS: PropertySceneBuilder[] = [
  ...PALACE_BUILDERS,
  ...DESERT_OASIS_BUILDERS,
  ...NATURE_ISLAND_BUILDERS,
  ...NEW_ICONS_A_BUILDERS,
  ...NEW_ICONS_B_BUILDERS,
  ...NEW_ICONS_C_BUILDERS,
  ...NEW_ICONS_D_BUILDERS,
];

export const SCENE_BUILDERS: Record<string, PropertySceneBuilder> =
  Object.fromEntries(ALL_BUILDERS.map((b) => [b.id, b]));

export function getPropertySceneBuilder(
  builderId: string,
): PropertySceneBuilder | undefined {
  return SCENE_BUILDERS[builderId];
}
