import { ImageResponse } from "next/og";
import { SealIconElement } from "@/brand/seal-icon";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(<SealIconElement size={size.width} />, { ...size });
}
