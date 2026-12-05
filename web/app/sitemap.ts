import type { MetadataRoute } from "next";
import { postSlugs } from "@/content/blog";
import { serviceSlugs } from "@/content/services";
import { cookiesRoute, privacyRoute } from "@/content/legal";
import { siteUrl } from "@/content/site";
import { getCrmEntries } from "@/lib/blog-crm";
import { getCategories, getProducts, pickIndexable } from "@/lib/catalog";

/** URLs canónicas (con .html en servicios). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // La tienda es opcional: si el CRM no responde, el sitemap sigue saliendo sin esas URLs.
  const [categories, products, crmPosts] = await Promise.all([getCategories().catch(() => []), getProducts().catch(() => []), getCrmEntries()]);
  const store: MetadataRoute.Sitemap = categories.length
    ? [
        { url: `${siteUrl}/tienda`, changeFrequency: "weekly", priority: 0.7 },
        // Solo categorías con productos: las vacías no se piden a Google (siguen existiendo en la tienda).
        ...categories.filter((c) => products.length === 0 || products.some((p) => p.category.slug === c.slug)).map((c) => ({ url: `${siteUrl}/tienda/${c.slug}`, changeFrequency: "weekly" as const, priority: 0.6 })),
        ...pickIndexable(products).map((p) => ({ url: `${siteUrl}/tienda/producto/${p.slug}`, changeFrequency: "weekly" as const, priority: 0.5 })),
      ]
    : [];
  return [
    { url: siteUrl, changeFrequency: "weekly", priority: 1 },
    { url: `${siteUrl}/nosotros`, changeFrequency: "yearly", priority: 0.7 },
    { url: `${siteUrl}/preguntas-frecuentes`, changeFrequency: "monthly", priority: 0.7 },
    ...serviceSlugs.map((s) => ({ url: `${siteUrl}/subpages/${s}.html`, changeFrequency: "monthly" as const, priority: 0.8 })),
    { url: `${siteUrl}/blog.html`, changeFrequency: "weekly", priority: 0.7 },
    ...postSlugs.map((s) => ({ url: `${siteUrl}/blog/${s}.html`, changeFrequency: "monthly" as const, priority: 0.6 })),
    ...crmPosts.map((p) => ({ url: `${siteUrl}/blog/${p.slug}.html`, lastModified: p.updatedAt, changeFrequency: "monthly" as const, priority: 0.6 })),
    ...store,
    { url: `${siteUrl}${privacyRoute}`, changeFrequency: "yearly" as const, priority: 0.2 },
    { url: `${siteUrl}${cookiesRoute}`, changeFrequency: "yearly" as const, priority: 0.2 },
  ];
}
