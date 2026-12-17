import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Robbie & Co. Front Desk",
    short_name: "Front Desk",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f3ec",
    theme_color: "#13203a",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
