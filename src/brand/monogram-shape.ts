import * as THREE from "three";
import { MONOGRAM_R, type PathCmd } from "./monogram";

function outlineBounds(cmds: PathCmd[]) {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const c of cmds) {
    if (c.op === "Z") continue;
    xs.push(c.x);
    ys.push(c.y);
    if (c.op === "C") {
      xs.push(c.x1, c.x2);
      ys.push(c.y1, c.y2);
    }
  }
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  };
}

function tracePath(path: THREE.Path, cmds: PathCmd[], tx: (x: number) => number, ty: (y: number) => number) {
  for (const c of cmds) {
    if (c.op === "M") path.moveTo(tx(c.x), ty(c.y));
    else if (c.op === "L") path.lineTo(tx(c.x), ty(c.y));
    else if (c.op === "C")
      path.bezierCurveTo(tx(c.x1), ty(c.y1), tx(c.x2), ty(c.y2), tx(c.x), ty(c.y));
    else path.closePath();
  }
}

/**
 * The monogram as a THREE.Shape: centered on the origin, y up, `scale` units
 * wide, with the bowl counter in `shape.holes`.
 */
export function monogramToShape(scale: number, m: typeof MONOGRAM_R = MONOGRAM_R): THREE.Shape {
  const b = outlineBounds(m.outline);
  const k = scale / (b.maxX - b.minX);
  const cx = (b.minX + b.maxX) / 2;
  const cy = (b.minY + b.maxY) / 2;
  const tx = (x: number) => (x - cx) * k;
  const ty = (y: number) => (cy - y) * k;

  const shape = new THREE.Shape();
  tracePath(shape, m.outline, tx, ty);
  for (const hole of m.holes) {
    const path = new THREE.Path();
    tracePath(path, hole, tx, ty);
    shape.holes.push(path);
  }
  return shape;
}
