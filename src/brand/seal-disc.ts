// Wax disc: a fixed ring of 36 points around (50,50) with a gentle radial
// wobble, joined by quadratic curves through the edge midpoints so the edge
// stays smooth. It looks hand-pressed but renders identically every time.
export const DISC_PATH = (() => {
  const n = 36;
  const point = (i: number): [number, number] => {
    const a = (i / n) * Math.PI * 2;
    const r = 47 + 1.1 * Math.sin(a * 3 + 0.6) + 0.6 * Math.sin(a * 7 + 1.9) + 0.3 * Math.cos(a * 11);
    return [50 + r * Math.cos(a), 50 + r * Math.sin(a)];
  };
  const f = (v: number) => v.toFixed(2);
  const mid = (i: number) => {
    const [ax, ay] = point(i);
    const [bx, by] = point(i + 1);
    return `${f((ax + bx) / 2)} ${f((ay + by) / 2)}`;
  };
  let d = `M${mid(0)}`;
  for (let i = 1; i <= n; i++) {
    const [x, y] = point(i);
    d += `Q${f(x)} ${f(y)} ${mid(i)}`;
  }
  return `${d}Z`;
})();
