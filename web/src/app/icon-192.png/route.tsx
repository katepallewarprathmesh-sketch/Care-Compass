import { ImageResponse } from "next/og";

export const runtime = "edge";

export function GET() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0b6b5d", borderRadius: 0 }}>
        <div style={{ display: "flex", position: "relative", width: 118, height: 118 }}>
          <div style={{ position: "absolute", left: 44, top: 0, width: 30, height: 118, background: "#fff", borderRadius: 14 }} />
          <div style={{ position: "absolute", top: 44, left: 0, width: 118, height: 30, background: "#fff", borderRadius: 14 }} />
        </div>
      </div>
    ),
    { width: 192, height: 192 },
  );
}
