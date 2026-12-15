import { ImageResponse } from "next/og";

export const runtime = "edge";

export function GET() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0b6b5d" }}>
        <div style={{ display: "flex", position: "relative", width: 112, height: 112 }}>
          <div style={{ position: "absolute", left: 42, top: 0, width: 28, height: 112, background: "#fff", borderRadius: 13 }} />
          <div style={{ position: "absolute", top: 42, left: 0, width: 112, height: 28, background: "#fff", borderRadius: 13 }} />
        </div>
      </div>
    ),
    { width: 180, height: 180 },
  );
}
