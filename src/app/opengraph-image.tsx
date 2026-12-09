import { ImageResponse } from "next/og";

export const alt = "Recordarme — Presente digital personalizado";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #FAF6F0 0%, #E5D9C8 100%)",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 80,
            height: 80,
            borderRadius: 20,
            background: "#8B2635",
            marginBottom: 24,
          }}
        >
          <span style={{ fontSize: 48, color: "#FFFFFF", fontWeight: 700 }}>R</span>
        </div>
        <h1
          style={{
            fontSize: 56,
            fontWeight: 800,
            color: "#231B15",
            margin: 0,
            lineHeight: 1.2,
            textAlign: "center",
            maxWidth: 800,
          }}
        >
          Recordarme
        </h1>
        <p
          style={{
            fontSize: 24,
            color: "#5C4D42",
            margin: "16px 0 0",
            textAlign: "center",
            maxWidth: 600,
          }}
        >
          Transforme suas lembranças em uma história emocionante de presente
        </p>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            marginTop: 32,
            padding: "10px 24px",
            borderRadius: 12,
            background: "#8B2635",
            color: "#FFFFFF",
            fontSize: 18,
            fontWeight: 600,
          }}
        >
          Criar grátis — pagamento único via Pix
        </div>
      </div>
    ),
    { ...size }
  );
}
