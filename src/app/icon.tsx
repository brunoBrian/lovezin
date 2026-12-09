import { ImageResponse } from "next/og";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#8B2635",
          borderRadius: "6px",
        }}
      >
        <span style={{ fontSize: 20, color: "#FFFFFF", fontWeight: 700 }}>R</span>
      </div>
    ),
    { ...size }
  );
}
