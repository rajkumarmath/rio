import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "REVA AlumniSphere",
    short_name: "REVA Alumni",
    description:
      "Official alumni network of REVA University, Bengaluru. Discover REVA University graduate profiles, placement analytics, alumni mentorship, and career referrals.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#e85d04",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-144.png",
        sizes: "144x144",
        type: "image/png",
      },
      {
        src: "/reva-icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/apple-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
