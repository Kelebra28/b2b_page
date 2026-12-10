import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ServicePage } from "@/components/templates/ServicePage";
import { getService, serviceSlugs } from "@/content/services";
import { siteUrl } from "@/content/site";

type Props = { params: Promise<{ slug: string }> };

/**
 * Todas las URLs se generan en el build con generateStaticParams y el HTML sale completo (prerenderizado).
 * Se desactiva la validación "instant" porque envolver `params` en <Suspense> haría que una URL inexistente
 * respondiera 200 en lugar de 404 (soft-404, malo para SEO).
 */
export const instant = false;

/** Las URLs públicas conservan el `.html`: /subpages/corte_laser_metal.html */
export function generateStaticParams() {
  return serviceSlugs.map((s) => ({ slug: `${s}.html` }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const s = getService(slug);
  if (!s) return {};
  const url = `${siteUrl}${s.path}`;
  // Imagen para compartir: la de la página si es apta (meta.ogImage); si no, la genérica del sitio.
  const og = s.meta.ogImage;
  const ext = og?.src.split(".").pop()?.toLowerCase();
  const image = og
    ? { url: `${siteUrl}${og.src}`, width: og.width, height: og.height, type: ext === "jpg" || ext === "jpeg" ? "image/jpeg" : `image/${ext}` }
    : { url: `${siteUrl}/og-laser-inova.png`, width: 1200, height: 630, type: "image/png" };
  const alt = og ? s.meta.ogImageAlt || s.hero.image?.alt || s.meta.title : "Laser Inova: corte láser, grabado e impresión en CDMX";
  const ogTitle = s.meta.ogTitle || s.meta.title;
  const ogDescription = s.meta.ogDescription || s.meta.description;
  return {
    title: s.meta.title,
    description: s.meta.description,
    keywords: s.meta.keywords,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      locale: "es_MX",
      siteName: "Laser Inova",
      url,
      title: ogTitle,
      description: ogDescription,
      images: [{ ...image, alt }],
    },
    twitter: {
      card: "summary_large_image",
      title: s.meta.twitterTitle || ogTitle,
      description: s.meta.twitterDescription || ogDescription,
      images: [{ url: image.url, alt }],
    },
  };
}

export default async function ServiceRoute({ params }: Props) {
  const { slug } = await params;
  const service = getService(slug);
  if (!service || !slug.endsWith(".html")) notFound();
  return <ServicePage service={service} />;
}
