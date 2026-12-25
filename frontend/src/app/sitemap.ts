import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://rioweb-one.vercel.app";
  const now = new Date();

  const publicRoutes = ["/", "/alumni", "/announcements"];

  return publicRoutes.map((route) => ({
    url: route === "/" ? baseUrl : `${baseUrl}${route}`,
    lastModified: now,
    changeFrequency: route === "/" || route === "/alumni" ? "daily" : "weekly",
    priority: route === "/" ? 1.0 : route === "/alumni" ? 0.9 : 0.8,
  }));
}
