import { monogramToSvgPath } from "@/brand/monogram";
import { DISC_PATH } from "@/brand/seal-disc";

const WAX = "#8B2635";
const LETTER = "#F3EDE3";
const LETTER_SCALE = 0.46;
const LETTER_TRANSFORM = `translate(${50 - 50 * LETTER_SCALE} ${50 - 50 * LETTER_SCALE}) scale(${LETTER_SCALE})`;

// Seal (wax disc + R) for ImageResponse icons: transparent background,
// full-size, same composition as BrandSeal.
export function SealIconElement({ size }: { size: number }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width={size} height={size}>
      <path d={DISC_PATH} fill={WAX} />
      <path d={monogramToSvgPath()} transform={LETTER_TRANSFORM} fill={LETTER} fillRule="evenodd" />
    </svg>
  );
}
