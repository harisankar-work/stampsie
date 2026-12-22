import { useRef, type PointerEvent } from 'react';

/** One finger moves, two fingers move and pinch. `move` gets the distance since the last call and how much the fingers spread; `end` runs once, when the last finger lifts. */
export function useDrag(move: (dx: number, dy: number, grow: number) => void, end?: () => void) {
  const points = useRef(new Map<number, { x: number; y: number }>());
  const spread = () => { const [a, b] = [...points.current.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };
  const up = (e: PointerEvent) => { if (points.current.delete(e.pointerId) && !points.current.size) end?.(); };
  return {
    onPointerDown: (e: PointerEvent) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); points.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); },
    onPointerMove: (e: PointerEvent) => {
      const last = points.current.get(e.pointerId);
      if (!last) return;
      const before = spread(), n = points.current.size, dx = (e.clientX - last.x) / n, dy = (e.clientY - last.y) / n;
      points.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const after = spread();
      move(dx, dy, before && after ? after / before : 1);
    },
    onPointerUp: up, onPointerCancel: up,
  };
}
export const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] };
