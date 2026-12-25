import { ImageResponse } from "next/og";
import { BrandMark } from "./brand-mark";
export const alt = "GoBase — Build the website. We handle the backend.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export default function ShareImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        padding: 80,
        background: "linear-gradient(135deg, #0a111b, #102638 60%, #392568)",
        color: "#fff",
        fontWeight: 700,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          fontSize: 54,
          letterSpacing: -2,
          gap: 20,
        }}
      >
        <div style={{ display: "flex", width: 78, height: 78 }}>
          <BrandMark />
        </div>
        gobase.
      </div>
      <div
        style={{
          display: "flex",
          marginTop: 90,
          fontSize: 87,
          letterSpacing: -4,
        }}
      >
        Build the website.
      </div>
      <div
        style={{
          display: "flex",
          color: "#cfc2ff",
          fontSize: 87,
          letterSpacing: -4,
        }}
      >
        We handle the backend.
      </div>
      <div
        style={{
          display: "flex",
          marginTop: 48,
          color: "#85eaca",
          fontSize: 28,
        }}
      >
        One workspace. All your websites.
      </div>
    </div>,
    size,
  );
}
