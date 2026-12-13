import { monogramToSvgPath } from "@/brand/monogram";

export interface BrandSealProps {
  color: string;
  letterColor?: string;
  size?: number;
  title?: string;
  className?: string;
}

// Wax disc: a fixed ring of 36 points around (50,50) with a gentle radial
// wobble, joined by quadratic curves through the edge midpoints so the edge
// stays smooth. It looks hand-pressed but renders identically every time.
const DISC_PATH = (() => {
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

const LETTER_PATH = monogramToSvgPath();
// The glyph is centered in its 0..100 box; 0.46 scale around the disc center.
const LETTER_SCALE = 0.46;
const LETTER_TRANSFORM = `translate(${50 - 50 * LETTER_SCALE} ${50 - 50 * LETTER_SCALE}) scale(${LETTER_SCALE})`;

export function BrandSeal({
  color,
  letterColor = "rgba(255,255,255,0.88)",
  size = 24,
  title,
  className,
}: BrandSealProps) {
  const a11y = title ? { role: "img" } : { "aria-hidden": true as const };
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={className}
      {...a11y}
    >
      {title ? <title>{title}</title> : null}
      <path data-testid="brand-seal-disc" d={DISC_PATH} fill={color} />
      <circle cx={50} cy={50} r={39} fill="none" stroke={letterColor} strokeOpacity={0.35} strokeWidth={1.5} />
      <path d={LETTER_PATH} transform={LETTER_TRANSFORM} fill={letterColor} fillRule="evenodd" />
    </svg>
  );
}
