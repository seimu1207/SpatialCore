import { memo } from "react";
import { BoxGeometry, EdgesGeometry, LineBasicMaterial, MeshStandardMaterial } from "three";
import type { Node } from "../../model/scenario-schema.ts";
import { SOLID_BASE_SIZE } from "../helpers/node-size.ts";
import type { NodeStyle } from "../helpers/theme-schema.ts";
import { SELECTION_COLOR, useNodeGesture } from "./node-panel.tsx";
import type { ViewStore } from "./view-store.ts";

/** One box shared by every solid Node; the group scale sets the size (design.md "Solid drawing"). */
const SOLID_SHAPE_GEOMETRY = new BoxGeometry(1, 1, 1);
/** Outline of the shared box, shared by every solid Node. */
const SOLID_EDGES = new EdgesGeometry(SOLID_SHAPE_GEOMETRY);

/** Opaque, untextured face material, one per fill color, shared by every solid with that fill. */
const faceMaterials = new Map<string, MeshStandardMaterial>();
function faceMaterial(fill: string): MeshStandardMaterial {
  let m = faceMaterials.get(fill);
  if (m === undefined) {
    m = new MeshStandardMaterial({ color: fill });
    faceMaterials.set(fill, m);
  }
  return m;
}

/** Outline material, one per color, shared by every solid with that color. */
const outlineMaterials = new Map<string, LineBasicMaterial>();
function outlineMaterial(color: string): LineBasicMaterial {
  let m = outlineMaterials.get(color);
  if (m === undefined) {
    m = new LineBasicMaterial({ color });
    outlineMaterials.set(color, m);
  }
  return m;
}

type SolidShapeProps = {
  node: Node;
  style: NodeStyle;
  store: ViewStore;
  selected: boolean;
  editMode: "view" | "edit";
};

/**
 * A solid Node: one opaque box with no texture, no Face content, and no Detail_Layer (R-VIEW-30.2).
 * It is an ordinary depth-tested mesh, so it is not a Wall (R-VIEW-30.7).
 */
export const SolidShape = memo(function SolidShape({ node, style, store, selected, editMode }: SolidShapeProps): React.JSX.Element {
  const handlers = useNodeGesture(node, store, selected, editMode);
  const outline = selected && editMode === "edit" ? SELECTION_COLOR : style.border;
  return (
    <group
      position={[node.position.x, node.position.y, node.position.z]}
      rotation={[node.rotation.x, node.rotation.y, node.rotation.z, "XYZ"]}
      scale={[SOLID_BASE_SIZE * node.scale.x, SOLID_BASE_SIZE * node.scale.y, SOLID_BASE_SIZE * node.scale.z]}
    >
      <mesh
        geometry={SOLID_SHAPE_GEOMETRY}
        material={faceMaterial(style.fill)}
        userData={{ nodeId: node.id }}
        {...handlers}
      />
      <lineSegments geometry={SOLID_EDGES} material={outlineMaterial(outline)} />
    </group>
  );
});
