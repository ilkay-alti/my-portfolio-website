import { ImageResponse } from "next/og";

export const alt =
  "İlkay Altınışık — Full-Stack · AI · Sistem & 3D Geliştirici | ILKAY.DEV";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const BADGES = ["Next.js", "TypeScript", "Python", "Docker", "Dokploy", "3D"];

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
          backgroundColor: "#141518",
          color: "#ECEEF2",
          padding: "64px",
          fontFamily: "sans-serif",
          border: "1px solid #2C303A",
          position: "relative",
        }}
      >
        {/* Top Signal Accent Bar */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: "6px",
            backgroundColor: "#FF5500",
          }}
        />

        {/* Header Row */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
            <div
              style={{
                width: "64px",
                height: "64px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: "#1A1C21",
                border: "2px solid #FF5500",
                color: "#FF5500",
                fontSize: "26px",
                fontWeight: 700,
                letterSpacing: "0.08em",
              }}
            >
              İA
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span
                style={{
                  fontSize: "18px",
                  fontWeight: 700,
                  letterSpacing: "0.18em",
                  color: "#FF5500",
                }}
              >
                ILKAY.DEV
              </span>
              <span style={{ fontSize: "15px", color: "#8C94A3", marginTop: "4px" }}>
                ilkayaltinisik.com
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              padding: "8px 16px",
              border: "1px solid #FF5500",
              backgroundColor: "rgba(255, 85, 0, 0.14)",
              color: "#FF5500",
              fontSize: "15px",
              fontWeight: 600,
              letterSpacing: "0.08em",
            }}
          >
            <div
              style={{
                width: "10px",
                height: "10px",
                backgroundColor: "#FF5500",
                borderRadius: "2px",
              }}
            />
            <span>ANKARA, TR · REMOTE</span>
          </div>
        </div>

        {/* Center Identity */}
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div
            style={{
              fontSize: "68px",
              fontWeight: 700,
              lineHeight: 1.05,
              letterSpacing: "-0.02em",
              color: "#ECEEF2",
            }}
          >
            İlkay Altınışık
          </div>
          <div
            style={{
              fontSize: "28px",
              fontWeight: 600,
              color: "#FF5500",
              letterSpacing: "0.02em",
            }}
          >
            Full-Stack · AI · Sistem &amp; 3D Geliştirici
          </div>
          <div
            style={{
              fontSize: "22px",
              color: "#9AA2B1",
              lineHeight: 1.4,
              maxWidth: "960px",
            }}
          >
            Modern web uygulamaları, yapay zeka destekli otomasyon botları ve self-hosted sunucu mimarileri.
          </div>
        </div>

        {/* Bottom Badges */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid #2C303A",
            paddingTop: "24px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            {BADGES.map((badge) => (
              <div
                key={badge}
                style={{
                  display: "flex",
                  padding: "8px 16px",
                  backgroundColor: "#1A1C21",
                  border: "1px solid #2C303A",
                  color: "#ECEEF2",
                  fontSize: "16px",
                  fontWeight: 600,
                }}
              >
                {badge}
              </div>
            ))}
          </div>
          <span style={{ fontSize: "16px", color: "#8C94A3", letterSpacing: "0.1em" }}>
            @ilkay-alti
          </span>
        </div>
      </div>
    ),
    { ...size }
  );
}
