import { ImageResponse } from "next/og";
import { SealIconElement } from "@/brand/seal-icon";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(<SealIconElement size={size.width} />, { ...size });
}
