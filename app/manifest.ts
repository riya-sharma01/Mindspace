import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mindspace", short_name: "Mindspace",
    description: "A responsible digital memory and knowledge workspace.",
    start_url: "/", scope: "/", display: "standalone",
    background_color: "#FAF8FD", theme_color: "#5B3FA8",
    share_target: { action: "/api/share", method: "POST", enctype: "application/x-www-form-urlencoded", params: { title: "title", text: "text", url: "url" } },
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  } as MetadataRoute.Manifest;
}
