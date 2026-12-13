import { monogramToSvgPath } from "@/brand/monogram";
import type { ThemeId } from "@/themes";
import { getEnvelopePalette } from "./envelope-palette";

/**
 * Crisp vector envelope. Used as the story's fallback when WebGL is
 * unavailable and as the static envelope on the homepage. Must stay free of
 * `three` so it never pulls the 3D bundle.
 */
export function EnvelopeArt({
  themeId,
  isOpening = false,
  className,
}: {
  themeId: ThemeId;
  isOpening?: boolean;
  className?: string;
}) {
  const palette = getEnvelopePalette(themeId);
  return (
    <svg
      viewBox="0 0 320 210"
      className={`${
        className ?? "h-full w-full max-w-[280px]"
      } drop-shadow-md transition-transform duration-700 motion-reduce:transition-none ${
        isOpening ? "-translate-y-2 scale-105" : ""
      }`}
      aria-hidden="true"
    >
      {/* Envelope body */}
      <rect
        x="16"
        y="24"
        width="288"
        height="172"
        rx="8"
        fill={palette.paper}
        stroke={palette.paperShadow}
        strokeWidth="2"
      />
      {/* Bottom & side fold seams */}
      <path
        d="M18 194 L160 106 L302 194"
        fill={palette.paperShadow}
        fillOpacity="0.45"
        stroke={palette.paperShadow}
        strokeWidth="1.5"
      />
      <path
        d="M18 28 L160 116 L302 28"
        fill={palette.paper}
        stroke={palette.paperShadow}
        strokeWidth="1.5"
        style={{
          transformOrigin: "160px 28px",
          transition: "transform 0.6s ease-out",
          transform: isOpening ? "scaleY(-0.65)" : "scaleY(1)",
        }}
      />
      {/* Wax seal */}
      <g
        style={{
          transformOrigin: "160px 116px",
          transition: "opacity 0.35s ease-out, transform 0.35s ease-out",
          opacity: isOpening ? 0 : 1,
          transform: isOpening ? "scale(1.2)" : "scale(1)",
        }}
      >
        <circle cx="160" cy="116" r="24" fill={palette.wax} />
        <circle
          cx="160"
          cy="116"
          r="17"
          fill="none"
          stroke={palette.waxHighlight}
          strokeWidth="2.5"
        />
        <path
          data-testid="envelope-seal-monogram"
          d={monogramToSvgPath()}
          fillRule="evenodd"
          fill={palette.waxHighlight}
          transform="translate(147.5 103.5) scale(0.25)"
        />
      </g>
    </svg>
  );
}
