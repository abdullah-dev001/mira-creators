import { SITE_URL } from "@/lib/constants";
import { ALL_SERVICES, findService, type ServiceSlug } from "./content";
import { DEFAULT_DESCRIPTION, DEFAULT_TITLE } from "./seo";
import { SERVICE_PAGES } from "./services-content";
import { STATIC_PAGES } from "./static-pages";

export type PageMeta = { title: string; description: string; url: string };

export function serviceMeta(slug: ServiceSlug): PageMeta {
  const service = findService(slug)!;
  return {
    title: `${service.title} for lawn & skincare brands — Mira Creators`,
    description: SERVICE_PAGES[slug].metaDescription,
    url: `${SITE_URL}/services/${slug}`,
  };
}

export function pageMeta(path: string): PageMeta {
  const clean = path.replace(/\/+$/, "") || "/";
  const page = STATIC_PAGES[clean];
  if (page) return { ...page, url: `${SITE_URL}${clean}` };
  const slug = path.match(/^\/services\/([^/]+)\/?$/)?.[1];
  if (slug && findService(slug)) return serviceMeta(slug as ServiceSlug);
  return { title: DEFAULT_TITLE, description: DEFAULT_DESCRIPTION, url: `${SITE_URL}/` };
}

/** Every URL written to static HTML and listed in sitemap.xml. */
export const prerenderPaths = [
  "/",
  ...ALL_SERVICES.map((s) => `/services/${s.slug}`),
  ...Object.keys(STATIC_PAGES),
];
