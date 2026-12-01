import { useMemo } from "react";
import { effectiveFootprints } from "../helpers/effective-footprints.ts";
import { previewFootprints, previewZones } from "../helpers/zone-preview.ts";
import { canStartZoneGesture } from "../helpers/zone-gesture-rules.ts";
import { type Corner, cornerPoint, rectOf, type Rect } from "../helpers/zone-rect.ts";
import { SELECTION_COLOR } from "./node-panel.tsx";
import type { ViewSnapshot, ViewStore } from "./view-store.ts";
import { beginHeight, beginResize } from "./zone-gesture.ts";
import { useZoneGesture } from "./zone-gesture-hook.ts";

/** How far the outline sits above the floor, so it is not hidden inside it (FV9). */
const OUTLINE_LIFT = 0.03;
/** Side of the handle cubes (FV9). */
const HANDLE_SIZE = 0.4;
/** Height of the height handle above the top of the walls (FV9). */
const HEIGHT_HANDLE_LIFT = 0.8;
const CORNERS: readonly Corner[] = ["nw", "ne", "sw", "se"];

/** The four corners of a rectangle at height `y`, in order around its border. */
export function outlinePoints(r: Rect, y: number): Float32Array {
  const x0 = r.x - r.width / 2;
  const x1 = r.x + r.width / 2;
  const z0 = r.z - r.depth / 2;
  const z1 = r.z + r.depth / 2;
  return new Float32Array([x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1]);
}

/**
 * The selection outline, the four corner handles, and the height handle of the selected Zone while Zone_Editing
 * is on (R-VIEW-26.2, 26.5, 28.1, 28.2, 28.5, 29.1, 29.6). They follow the previewed rectangle and elevation during
 * a Zone Gesture (FV11). A press starts the gesture its handle names; the gesture rules are in `zone-gesture.ts`.
 */
export function ZoneHandles({ snapshot, store }: { snapshot: ViewSnapshot; store: ViewStore }): React.JSX.Element | null {
  const { history, settings, view, zonePreview } = snapshot;
  const selectedId = view.selection?.kind === "zone" && view.zoneEditing ? view.selection.id : null;
  const footprint = useMemo(() => {
    if (selectedId === null) return null;
    const fps = previewFootprints(effectiveFootprints(history.present, settings), zonePreview);
    return fps.find((f) => f.id === selectedId) ?? null;
  }, [selectedId, history.present, settings, zonePreview]);
  const elevation = useMemo(() => {
    if (selectedId === null) return 0;
    return previewZones(history.present.zones, zonePreview).find((z) => z.id === selectedId)?.elevation ?? 0;
  }, [selectedId, history.present.zones, zonePreview]);
  const rect = footprint === null ? null : rectOf(footprint);
  const points = useMemo(
    () => (rect === null ? null : outlinePoints(rect, elevation + OUTLINE_LIFT)),
    [rect, elevation],
  );
  const height = useZoneGesture(store, (e) => {
    if (selectedId === null || rect === null) return null;
    if (e.nativeEvent.button !== 0 || store.gizmoHot || !canStartZoneGesture(store.getSnapshot().view)) return null;
    return beginHeight(selectedId, rect, elevation, { x: e.nativeEvent.clientX, y: e.nativeEvent.clientY }, e.ray, e.camera.position);
  });
  const resize = useZoneGesture(store, (e) => {
    // The corner the handle names comes from its userData (set below), so one hook serves all four handles.
    const corner = (e.object.userData as { corner?: Corner }).corner;
    if (selectedId === null || rect === null || corner === undefined) return null;
    if (e.nativeEvent.button !== 0 || store.gizmoHot || !canStartZoneGesture(store.getSnapshot().view)) return null;
    return beginResize(selectedId, rect, elevation, corner, { x: e.nativeEvent.clientX, y: e.nativeEvent.clientY });
  });
  if (points === null || rect === null || selectedId === null) return null;
  const handleY = elevation + settings.wallHeight + HEIGHT_HANDLE_LIFT;
  const cornerY = elevation + OUTLINE_LIFT;
  return (
    <>
      <lineLoop>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[points, 3]} />
        </bufferGeometry>
        <lineBasicMaterial color={SELECTION_COLOR} depthTest={false} />
      </lineLoop>
      {CORNERS.map((corner) => {
        const p = cornerPoint(rect, corner);
        return (
          <mesh
            key={corner}
            userData={{ corner }}
            position={[p.x, cornerY, p.z]}
            onPointerDown={(e) => {
              e.stopPropagation();
              resize.onPointerDown(e);
            }}
            onPointerMove={resize.onPointerMove}
            onPointerUp={resize.onPointerUp}
            onPointerCancel={resize.onPointerCancel}
            onLostPointerCapture={resize.onLostPointerCapture}
          >
            <boxGeometry args={[HANDLE_SIZE, HANDLE_SIZE, HANDLE_SIZE]} />
            <meshBasicMaterial color={SELECTION_COLOR} depthTest={false} />
          </mesh>
        );
      })}
      <mesh
        position={[rect.x, handleY, rect.z]}
        onPointerDown={(e) => {
          e.stopPropagation();
          height.onPointerDown(e);
        }}
        onPointerMove={height.onPointerMove}
        onPointerUp={height.onPointerUp}
        onPointerCancel={height.onPointerCancel}
        onLostPointerCapture={height.onLostPointerCapture}
      >
        <boxGeometry args={[HANDLE_SIZE, HANDLE_SIZE, HANDLE_SIZE]} />
        <meshBasicMaterial color={SELECTION_COLOR} depthTest={false} />
      </mesh>
    </>
  );
}
