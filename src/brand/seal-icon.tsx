import { monogramToSvgPath } from "@/brand/monogram";
import { DISC_PATH, LETTER_TRANSFORM } from "@/brand/seal-disc";

const WAX = "#8B2635";
const LETTER = "#F3EDE3";

// Seal (wax disc + R) for ImageResponse icons: transparent background,
// full-size, same composition as BrandSeal. The inner ring is intentionally
// omitted at icon sizes (it would turn to noise).
export function SealIconElement({ size }: { size: number }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width={size} height={size}>
      <path d={DISC_PATH} fill={WAX} />
      <path d={monogramToSvgPath()} transform={LETTER_TRANSFORM} fill={LETTER} fillRule="evenodd" />
    </svg>
  );
}
