import type { ThreeEvent } from "@react-three/fiber";
import { useThree } from "@react-three/fiber";
import { useRef } from "react";
import { effectiveFootprints } from "../helpers/effective-footprints.ts";
import { finishGesture, stepGesture, type ZoneGesture } from "./zone-gesture.ts";
import type { ViewStore } from "./view-store.ts";

/** The pointer-capture method of a DOM element (the event target). */
type Capturable = { setPointerCapture(pointerId: number): void };

/**
 * The pointer handlers of one Zone Gesture (move or height), shared by the floor and the height handle.
 * `begin` returns the Gesture for a press, or `null` when the press is not allowed; the press then does nothing,
 * so orbit stays on. Orbit goes off and the Gesture flag is set only for an allowed press (R-VIEW-08.9).
 * A release commits the last value as one Edit_Command (R-VIEW-27.8). Pointer cancel and lost capture clean
 * up without a command (R-VIEW-27.7).
 */
export function useZoneGesture(store: ViewStore, begin: (e: ThreeEvent<PointerEvent>) => ZoneGesture | null) {
  const press = useRef<ZoneGesture | null>(null);
  const controls = useThree((s) => s.controls);
  const setOrbit = (enabled: boolean): void => {
    if (controls !== null) (controls as unknown as { enabled: boolean }).enabled = enabled;
  };
  const end = (commit: boolean): void => {
    const g = press.current;
    press.current = null;
    if (g === null) return;
    if (commit && store.gestureActive && g.dragging) {
      const snap = store.getSnapshot();
      const footprints = effectiveFootprints(snap.history.present, snap.settings);
      const command = finishGesture(g, snap.history.present, footprints);
      if (command !== null) store.execute(command);
    }
    store.setZoneGesturePreview(null, null);
    store.setGestureActive(false);
    setOrbit(true);
  };
  return {
    onPointerDown: (e: ThreeEvent<PointerEvent>) => {
      const g = begin(e);
      if (g === null) return;
      press.current = g;
      setOrbit(false);
      store.setGestureActive(true);
      (e.target as unknown as Capturable).setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      const g = press.current;
      if (g === null) return;
      if (!store.gestureActive) {
        press.current = null;
        return;
      }
      const snap = store.getSnapshot();
      const footprints = effectiveFootprints(snap.history.present, snap.settings);
      const now = { x: e.nativeEvent.clientX, y: e.nativeEvent.clientY };
      const step = stepGesture(g, now, e.ray, snap.history.present, footprints, snap.settings.snapStep);
      if (step === null) return;
      press.current = step.gesture;
      store.setZoneGesturePreview(step.preview?.zone ?? null, step.preview?.nodes ?? null);
    },
    onPointerUp: () => {
      end(true);
    },
    onPointerCancel: () => {
      end(false);
    },
    onLostPointerCapture: () => {
      end(false);
    },
  };
}