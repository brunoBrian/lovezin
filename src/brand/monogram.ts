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
