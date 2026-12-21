import type { MetadataRoute } from "next";
import { SITE_CONFIG } from "@/config/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${SITE_CONFIG.fullName} — ${SITE_CONFIG.brand}`,
    short_name: SITE_CONFIG.brand,
    description: SITE_CONFIG.tagline.tr,
    start_url: "/",
    display: "standalone",
    background_color: "#141518",
    theme_color: "#141518",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
