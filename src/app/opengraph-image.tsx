import { ImageResponse } from "next/og";
import { STATION_CONFIG } from "../../config/station.ts";

export const alt = `${STATION_CONFIG.name} — Live Holi Songs on Indian Standard Time`;
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#FAF3E8",
          color: "#231713",
          padding: "56px",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            flex: 1,
            backgroundColor: "#F3E7D4",
            border: "2px solid #DECBB0",
            borderRadius: "24px",
            padding: "48px 56px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "16px",
                height: "16px",
                borderRadius: "9999px",
                backgroundColor: "#B91C5C",
              }}
            />
            <span
              style={{
                fontSize: "22px",
                fontWeight: 600,
                color: "#5B463C",
              }}
            >
              Indian Standard Time · Courtyard Radio
            </span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
            <div
              style={{
                fontSize: "84px",
                fontWeight: 700,
                lineHeight: 1.05,
                letterSpacing: "-0.02em",
                color: "#231713",
              }}
            >
              {STATION_CONFIG.name}
            </div>
            <div
              style={{
                fontSize: "30px",
                lineHeight: 1.35,
                color: "#5B463C",
                maxWidth: "820px",
              }}
            >
              Everyone who tunes in hears the same Holi song at the same
              second.
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              borderTop: "2px solid #DECBB0",
              paddingTop: "24px",
              fontSize: "22px",
              color: "#5B463C",
            }}
          >
            <span>
              Holika Dahan Raat · Subah ka Dhamaal · Dopahar ki Masti ·
              Shaam-e-Gulaal · Phagua
            </span>
            <span style={{ color: "#B91C5C", fontWeight: 600 }}>Live</span>
          </div>
        </div>
      </div>
    ),
    size
  );
}
