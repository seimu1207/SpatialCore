/**
 * Solid_Nodes of Moodwalk: plain boxes and walls that judge nothing (R-APP2-20, design.md FM1 to FM4).
 * Pure: never throws and writes to none of its arguments. No Edge is ever created.
 */
import type { EditCommand } from "../../../core/model/commands.ts";
import type { LocalizedText, Node, Scenario } from "../../../core/model/scenario-schema.ts";
import type { ZoneFootprint } from "../../../core/view/helpers/settings-schema.ts";
import { insideFootprint } from "./layout.ts";
import { NODE_TYPE_BOX, NODE_TYPE_IMAGE, NODE_TYPE_WALL } from "./names.ts";

/** Solid_Limit (R-APP2-20.2, Q-F8). Solid_Nodes are counted apart from the Image_Limits (R-APP2-20.3). */
export const MAX_SOLIDS = 50;

export type SolidKind = typeof NODE_TYPE_BOX | typeof NODE_TYPE_WALL;

type Vec3 = Node["position"];

/** Default size, height, and label per kind (design.md FM2). The box is about one image panel; the wall is as high as a Zone Wall. */
export const SOLID_DEFAULTS: Record<SolidKind, { scale: Vec3; height: number; label: LocalizedText }> = {
  [NODE_TYPE_BOX]: { scale: { x: 1.2, y: 1.2, z: 1.2 }, height: 1.2, label: { en: "Box", ja: "箱" } },
  [NODE_TYPE_WALL]: { scale: { x: 4, y: 1.2, z: 0.2 }, height: 1.2, label: { en: "Wall", ja: "壁" } },
};

/** Slot offsets (dx, dz) from the Zone center, in the order of design.md FM4. */
export const SOLID_OFFSETS: readonly (readonly [number, number])[] = [
  [0, 0],
  [1.6, 0],
  [-1.6, 0],
  [0, 1],
  [0, -1],
  [3.2, 0],
  [-3.2, 0],
  [1.6, 1],
  [-1.6, 1],
  [1.6, -1],
  [-1.6, -1],
  [3.2, 1],
  [-3.2, 1],
  [3.2, -1],
  [-3.2, -1],
];

/** How many layers of the offset list a Zone may use before no slot is left (design.md FM4). */
const SOLID_LAYERS = 100;

export function isSolidType(type: string): type is SolidKind {
  return type === NODE_TYPE_BOX || type === NODE_TYPE_WALL;
}

/** Number of Solid_Nodes. A Scenario whose `nodes` is not a list counts as 0 (the function never throws). */
export function countSolids(s: Scenario): number {
  if (!Array.isArray(s.nodes)) return 0;
  return s.nodes.filter((n) => isSolidType(n.type)).length;
}

export function countImages(s: Scenario): number {
  return s.nodes.filter((n) => n.type === NODE_TYPE_IMAGE).length;
}

/** `solid-<k>` with the smallest k >= 1 that no Node or Zone id uses (design.md FM3). */
export function newSolidId(s: Scenario): string {
  const used = new Set<string>([...s.nodes.map((n) => n.id), ...s.zones.map((z) => z.id)]);
  let k = 1;
  while (used.has(`solid-${k}`)) k += 1;
  return `solid-${k}`;
}

/**
 * First free slot for a Solid_Node of `kind` in the Zone, or null when the Zone is unknown or has
 * no footprint, or when no slot is free in 100 layers (design.md FM4). A slot is free when its
 * center lies inside the footprint (inclusive) and no Node of that Zone has the same position.
 */
export function solidSlot(
  s: Scenario,
  zoneId: string,
  kind: SolidKind,
  footprints: readonly ZoneFootprint[],
): Vec3 | null {
  const zone = s.zones.find((z) => z.id === zoneId);
  const footprint = footprints.find((f) => f.id === zoneId);
  if (zone === undefined || footprint === undefined) return null;
  const { height } = SOLID_DEFAULTS[kind];
  const taken = s.nodes.filter((n) => n.zone === zoneId).map((n) => n.position);
  for (let layer = 0; layer < SOLID_LAYERS; layer += 1) {
    const y = zone.elevation + height / 2 + layer * height;
    for (const [dx, dz] of SOLID_OFFSETS) {
      const x = footprint.x + dx;
      const z = footprint.z + dz;
      if (!insideFootprint(footprint, x, z)) continue;
      if (taken.some((p) => p.x === x && p.y === y && p.z === z)) continue;
      return { x, y, z };
    }
  }
  return null;
}

export type AddSolid = { ok: true; command: EditCommand } | { ok: false; reason: "limit" | "unknown-zone" };

/**
 * One `addNode` command for a new Solid_Node in the Zone, or a refusal. The limit is checked first.
 * A Zone with no footprint or no free slot gives `unknown-zone`, because the design lists no other reason.
 */
export function addSolidCommand(
  s: Scenario,
  kind: SolidKind,
  zoneId: string,
  footprints: readonly ZoneFootprint[],
): AddSolid {
  if (countSolids(s) >= MAX_SOLIDS) return { ok: false, reason: "limit" };
  const position = solidSlot(s, zoneId, kind, footprints);
  if (position === null) return { ok: false, reason: "unknown-zone" };
  const def = SOLID_DEFAULTS[kind];
  const node: Node = {
    id: newSolidId(s),
    type: kind,
    position,
    rotation: { x: 0, y: 0, z: 0 },
    scale: { ...def.scale },
    front: { text: { ...def.label } },
    zone: zoneId,
    metadata: {},
    attributes: {},
  };
  return { ok: true, command: { kind: "addNode", node } };
}

/** One `removeNode` command, or null unless the Node is a Solid_Node. */
export function removeSolidCommand(s: Scenario, nodeId: string): EditCommand | null {
  const node = s.nodes.find((n) => n.id === nodeId);
  if (node === undefined || !isSolidType(node.type)) return null;
  return { kind: "removeNode", id: nodeId };
}
