import * as THREE from "three";

export type PathCmd =
  | { op: "M" | "L"; x: number; y: number }
  | { op: "C"; x1: number; y1: number; x2: number; y2: number; x: number; y: number }
  | { op: "Z" };

const M = (x: number, y: number): PathCmd => ({ op: "M", x, y });
const L = (x: number, y: number): PathCmd => ({ op: "L", x, y });
const C = (x1: number, y1: number, x2: number, y2: number, x: number, y: number): PathCmd => ({
  op: "C",
  x1,
  y1,
  x2,
  y2,
  x,
  y,
});
const Z: PathCmd = { op: "Z" };

/**
 * Serif capital "R" of the brand, drawn in a 0..100 box (y down, as in SVG)
 * and centered in it. Proportions follow Newsreader at a semibold weight:
 * 15-unit stem with bracketed serifs, thin bowl strokes, a diagonal leg with
 * a foot serif. The outline runs clockwise on screen; the bowl counter (the
 * only hole) runs the opposite way, so both nonzero and evenodd fills work.
 */
export const MONOGRAM_R: { outline: PathCmd[]; holes: PathCmd[][] } = {
  outline: [
    M(7.5, 10),
    L(53.5, 10),
    // bowl
    C(72.5, 10, 84.5, 19, 84.5, 32),
    C(84.5, 44, 76.5, 51, 63.5, 53),
    // leg, right edge, into the foot serif
    L(83.5, 84.5),
    C(85, 86.5, 88, 87.2, 92.5, 87.5),
    L(92.5, 90),
    L(62, 90),
    L(62, 87.5),
    C(65, 87.3, 67, 86.8, 68, 86),
    // leg, left edge, up to the stem
    L(48.5, 56),
    L(32.5, 56),
    // stem, right edge, into the bottom serif
    L(32.5, 82),
    C(32.5, 85.5, 35, 87, 41.5, 87.5),
    L(41.5, 90),
    L(7.5, 90),
    L(7.5, 87.5),
    C(14, 87, 17.5, 85.5, 17.5, 82),
    // stem, left edge, into the top serif
    L(17.5, 18),
    C(17.5, 14.5, 14, 13, 7.5, 12.5),
    Z,
  ],
  holes: [
    [
      M(32.5, 17),
      L(32.5, 47),
      L(51.5, 47),
      C(64, 47, 70, 41, 70, 32),
      C(70, 23, 64, 17, 51.5, 17),
      Z,
    ],
  ],
};

function contourToSvg(cmds: PathCmd[]): string {
  return cmds
    .map((c) => {
      if (c.op === "Z") return "Z";
      if (c.op === "C") return `C${c.x1} ${c.y1} ${c.x2} ${c.y2} ${c.x} ${c.y}`;
      return `${c.op}${c.x} ${c.y}`;
    })
    .join("");
}

/** One SVG `d` string (outline, then holes); use with fillRule="evenodd". */
export function monogramToSvgPath(m: typeof MONOGRAM_R = MONOGRAM_R): string {
  return [m.outline, ...m.holes].map(contourToSvg).join("");
}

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
