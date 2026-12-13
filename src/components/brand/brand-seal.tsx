import { monogramToSvgPath } from "@/brand/monogram";
import { DISC_PATH, LETTER_TRANSFORM } from "@/brand/seal-disc";

export interface BrandSealProps {
  color: string;
  letterColor?: string;
  size?: number;
  title?: string;
  className?: string;
}

const LETTER_PATH = monogramToSvgPath();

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
