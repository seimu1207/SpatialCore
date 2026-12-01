import { Canvas } from "@react-three/fiber";
import { memo, useMemo, useRef, useSyncExternalStore } from "react";
import { CameraRig } from "./camera-rig.tsx";
import { ConnectOverlay, ConnectProjector } from "./connect-overlay.tsx";
import { EdgeLines } from "./edge-line.tsx";
import { FogVolumes } from "./fog-volume.tsx";
import { FrameDriver } from "./frame-driver.tsx";
import { Gizmo } from "./gizmo.tsx";
import type { ImageCache } from "./image-cache.ts";
import { computeVisibleSet } from "../helpers/visibility.ts";
import { effectiveFootprints } from "../helpers/effective-footprints.ts";
import { previewFootprints, previewZones } from "../helpers/zone-preview.ts";
import { nodeShapeFor, nodeStyleFor } from "../helpers/theme-schema.ts";
import { NodePanels } from "./node-panel.tsx";
import type { ViewSnapshot, ViewStore } from "./view-store.ts";
import { Walls } from "./wall.tsx";
import { ZoneFloors } from "./zone-floor.tsx";
import { ZoneHandles } from "./zone-handles.tsx";

/** Skips a redraw of the floors unless an input they use changed (a walk tick or an orbit move changes none). */
function zoneLayerUnchanged(
  a: { snapshot: ViewSnapshot; store: ViewStore },
  b: { snapshot: ViewSnapshot; store: ViewStore },
): boolean {
  return (
    a.store === b.store &&
    a.snapshot.history.present === b.snapshot.history.present &&
    a.snapshot.settings === b.snapshot.settings &&
    a.snapshot.theme === b.snapshot.theme &&
    a.snapshot.view.shownPresetId === b.snapshot.view.shownPresetId &&
    a.snapshot.zonePreview === b.snapshot.zonePreview &&
    a.snapshot.view.selection === b.snapshot.view.selection
  );
}

/** Floors, labels, and Walls of the visible Zones, rebuilt from the current Scenario. */
const ZoneLayer = memo(function ZoneLayer({
  snapshot,
  store,
}: {
  snapshot: ViewSnapshot;
  store: ViewStore;
}): React.JSX.Element {
  const { history, settings, theme, view, zonePreview } = snapshot;
  const scenario = history.present;
  const preset = settings.presets.find((p) => p.id === view.shownPresetId) ?? settings.presets[0];
  const visibleZones = useMemo(() => {
    const visible = new Set(computeVisibleSet(scenario, preset.filter).zones);
    return scenario.zones.filter((z) => visible.has(z.id));
  }, [scenario, preset]);
  // Zone Gesture preview: the footprint and elevation of the Zone being moved, raised, or resized (FV11).
  const footprints = useMemo(
    () => previewFootprints(effectiveFootprints(scenario, settings), zonePreview),
    [scenario, settings, zonePreview],
  );
  const zones = useMemo(() => previewZones(visibleZones, zonePreview), [visibleZones, zonePreview]);
  return (
    <>
      <ZoneFloors zones={zones} footprints={footprints} theme={theme} store={store} />
      <Walls
        zones={zones}
        footprints={footprints}
        wallHeight={settings.wallHeight}
        theme={theme}
        store={store}
      />
    </>
  );
}, zoneLayerUnchanged);

/** The 3D view. The camera starts at the first preset pose (R-VIEW-08.8). */
export function ViewRoot({ store, images }: { store: ViewStore; images: ImageCache }): React.JSX.Element {
  const snap = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const pose = snap.settings.presets[0].pose;
  const sel = snap.view.selection;
  const selectedNode =
    sel?.kind === "node" ? snap.history.present.nodes.find((n) => n.id === sel.id) : undefined;
  const selectedShape = selectedNode === undefined ? "panel" : nodeShapeFor(nodeStyleFor(snap.theme, selectedNode.type));
  const lineRef = useRef<SVGLineElement>(null);
  const pointerRef = useRef<{ x: number; y: number } | null>(null);
  return (
    <div
      style={{ position: "relative", width: "100%", height: "100%" }}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        pointerRef.current = { x: e.clientX - r.left, y: e.clientY - r.top };
      }}
    >
      <Canvas
        dpr={[1, 1.5]}
        shadows={false}
        gl={{ powerPreference: "high-performance" }}
        onPointerMissed={() => {
          // Empty space arrives here; floors, Walls, and Edges call the same method (R-VIEW-12.3, 23.1).
          store.emptyClick();
        }}
        camera={{ position: [pose.position.x, pose.position.y, pose.position.z], fov: 50, near: 0.05, far: 500 }}
      >
        <color attach="background" args={[snap.theme.background]} />
        <ambientLight intensity={1.2} />
        <directionalLight position={[5, 10, 7]} intensity={1.5} />
        <ZoneLayer snapshot={snap} store={store} />
        <NodePanels snapshot={snap} images={images} store={store} />
        <EdgeLines snapshot={snap} poses={snap.preview} store={store} />
        <FogVolumes snapshot={snap} poses={snap.preview} />
        <Gizmo store={store} snapshot={snap} shape={selectedShape} />
        <ZoneHandles snapshot={snap} store={store} />
        <CameraRig store={store} />
        <ConnectProjector store={store} lineRef={lineRef} pointerRef={pointerRef} />
        <FrameDriver store={store} />
      </Canvas>
      <ConnectOverlay lineRef={lineRef} />
    </div>
  );
}
