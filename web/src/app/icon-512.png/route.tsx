import { ImageResponse } from "next/og";

export const runtime = "edge";

export function GET() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0b6b5d" }}>
        <div style={{ display: "flex", position: "relative", width: 320, height: 320 }}>
          <div style={{ position: "absolute", left: 120, top: 0, width: 80, height: 320, background: "#fff", borderRadius: 38 }} />
          <div style={{ position: "absolute", top: 120, left: 0, width: 320, height: 80, background: "#fff", borderRadius: 38 }} />
        </div>
      </div>
    ),
    { width: 512, height: 512 },
  );
}
