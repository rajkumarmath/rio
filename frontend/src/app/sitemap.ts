import type { MetadataRoute } from "next";
import { getAlumni, getAnnouncements } from "@/lib/api";

const BASE_URL = "https://revagrads.vercel.app";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticPublicRoutes: Array<{
    path: string;
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
    priority: number;
  }> = [
    { path: "/", changeFrequency: "daily", priority: 1.0 },
    { path: "/alumni", changeFrequency: "daily", priority: 0.9 },
    { path: "/analytics", changeFrequency: "daily", priority: 0.85 },
    { path: "/referrals", changeFrequency: "daily", priority: 0.85 },
    { path: "/mentorship", changeFrequency: "weekly", priority: 0.8 },
    { path: "/announcements", changeFrequency: "weekly", priority: 0.8 },
    { path: "/about", changeFrequency: "monthly", priority: 0.7 },
    { path: "/association", changeFrequency: "monthly", priority: 0.7 },
    { path: "/services", changeFrequency: "monthly", priority: 0.7 },
    { path: "/contact", changeFrequency: "monthly", priority: 0.6 },
    { path: "/health", changeFrequency: "daily", priority: 0.5 },
    { path: "/privacy", changeFrequency: "yearly", priority: 0.4 },
    { path: "/terms", changeFrequency: "yearly", priority: 0.4 },
  ];

  const entries: MetadataRoute.Sitemap = staticPublicRoutes.map((route) => ({
    url: route.path === "/" ? BASE_URL : `${BASE_URL}${route.path}`,
    lastModified: now,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  try {
    const firstPage = await getAlumni({ page: 1, limit: 100 });
    const seenIds = new Set<number>();
    for (const item of firstPage.items || []) {
      if (!seenIds.has(item.id)) {
        seenIds.add(item.id);
        entries.push({
          url: `${BASE_URL}/alumni/${item.id}`,
          lastModified: now,
          changeFrequency: "weekly",
          priority: 0.7,
        });
      }
    }
    const totalPages = Math.min(firstPage.total_pages || firstPage.pages || 1, 5);
    for (let page = 2; page <= totalPages; page++) {
      const nextPage = await getAlumni({ page, limit: 100 });
      for (const item of nextPage.items || []) {
        if (!seenIds.has(item.id)) {
          seenIds.add(item.id);
          entries.push({
            url: `${BASE_URL}/alumni/${item.id}`,
            lastModified: now,
            changeFrequency: "weekly",
            priority: 0.7,
          });
        }
      }
    }
  } catch {
    // Fallback gracefully to static public routes if backend is cold/unreachable during build
  }

  try {
    const announcements = await getAnnouncements(1, 50);
    for (const item of announcements.items || []) {
      entries.push({
        url: `${BASE_URL}/announcements/${item.id}`,
        lastModified: item.posted_at ? new Date(item.posted_at) : now,
        changeFrequency: "weekly",
        priority: 0.65,
      });
    }
  } catch {
    // Ignore backend cold-start timeout
  }

  return entries;
}
