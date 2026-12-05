import { cacheLife } from "next/cache";
import type { Article, ArticleBlock, BlogPost, PostCard } from "@/content/blog";
import { articleLd, postSlugs } from "@/content/blog";
import type { RichText } from "@/content/home";
import { siteUrl, wa } from "@/content/site";

/**
 * Artículos del blog gestionados en el CRM (API pública de solo lectura, servidor a servidor, misma llave del catálogo).
 * Los artículos que son archivos (content/blog) conservan su URL y, si un slug se repite, ganan sobre el del CRM.
 * Se cachea 10 min. Un error del CRM se lanza dentro de la caché (así se conserva la última copia buena)
 * y se atrapa fuera: nunca se guarda una lista vacía por culpa de una falla.
 */

type CrmCard = { slug: string; title: string; excerpt?: string; badge?: string; publishedAt: string; updatedAt?: string; image?: { src: string; alt?: string } | null };
type CrmPost = CrmCard & {
  dek?: string; author?: string;
  seo?: { title?: string; description?: string } | null;
  sections?: { id: string; heading?: string; body?: ArticleBlock[] }[];
  faqs?: { q: string; a: string }[];
  related?: { label: string; href: string }[];
  cta?: { title: string; text?: string; whatsappMessage?: string } | null;
};

async function get<T>(path: string): Promise<T | null> {
  const base = process.env.CATALOG_API_URL;
  const key = process.env.CATALOG_API_KEY;
  if (!base || !key) return null;
  const res = await fetch(`${base.replace(/\/$/, "")}/api/public/v1${path}`, {
    headers: { Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(10_000),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Blog del CRM: ${res.status}`);
  return res.json() as Promise<T>;
}

const validSlug = (s: unknown): s is string => typeof s === "string" && /^[a-z0-9-]{1,120}$/.test(s);
const validDate = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}/.test(s);
/** Solo rutas del sitio o URLs http(s): nada de `javascript:` ni `//otro-dominio`. */
const safeHref = (h: unknown): h is string => typeof h === "string" && /^(\/(?![/\\])|https?:\/\/)/.test(h);
/** Las imágenes solo desde los dominios permitidos en next.config.js (otro dominio rompería la página). */
const safeImage = (i: CrmCard["image"], title: string) => {
  try {
    if (!i?.src) return null;
    const u = new URL(i.src);
    const ok = u.protocol === "https:" && (u.hostname === "img.laserinova.com" || u.hostname.endsWith(".public.blob.vercel-storage.com"));
    return ok ? { src: u.href, alt: i.alt || title } : null;
  } catch {
    return null;
  }
};

const dateLabel = (iso: string) =>
  new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso.slice(0, 10)}T00:00:00Z`));

async function listRaw(): Promise<CrmCard[]> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 600, expire: 604800 });
  const all: CrmCard[] = [];
  for (let page = 1; page <= 20; page++) {
    const data = await get<{ posts: CrmCard[]; total: number }>(`/posts?page=${page}&limit=100`);
    if (!data) break;
    all.push(...data.posts);
    if (!data.posts.length || all.length >= data.total) break;
  }
  return all.filter((p) => validSlug(p.slug) && validDate(p.publishedAt) && p.title && !postSlugs.includes(p.slug));
}

/** Vida corta: si el CRM falló, la página que se generó sin sus artículos se vuelve a intentar en 1 min. */
async function retrySoon() {
  "use cache";
  cacheLife({ stale: 60, revalidate: 60, expire: 3600 });
  return true;
}

async function list(): Promise<CrmCard[]> {
  try {
    return await listRaw();
  } catch (e) {
    console.error(e);
    await retrySoon();
    return [];
  }
}

export async function getCrmCards(): Promise<PostCard[]> {
  return (await list()).map((p) => ({
    slug: p.slug, title: p.title, excerpt: p.excerpt ?? "", badge: p.badge ?? "",
    date: p.publishedAt.slice(0, 10), dateLabel: dateLabel(p.publishedAt),
    image: safeImage(p.image, p.title), linkLabel: "Leer artículo completo",
  }));
}

/** Slugs publicados en el CRM, con su última fecha de cambio (sitemap). */
export async function getCrmEntries(): Promise<{ slug: string; title: string; updatedAt: string }[]> {
  return (await list()).map((p) => ({ slug: p.slug, title: p.title, updatedAt: (validDate(p.updatedAt) ? p.updatedAt : p.publishedAt).slice(0, 10) }));
}

async function postRaw(slug: string): Promise<CrmPost | null> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 600, expire: 604800 });
  return (await get<{ post: CrmPost }>(`/posts/${slug}`))?.post ?? null;
}

const cleanText = (t: string | RichText): string | RichText =>
  typeof t === "string" ? t : t.map((p) => (typeof p === "object" && "link" in p && !safeHref(p.href) ? p.link : p));
const cleanBlock = (b: ArticleBlock): ArticleBlock | null => {
  switch (b.type) {
    case "p": return { type: "p", text: cleanText(b.text) };
    case "h3": return b;
    case "ul":
    case "ol": return { type: b.type, items: b.items.map(cleanText) };
    case "table": return { type: "table", head: b.head, rows: b.rows.map((r) => r.map(cleanText)) };
    default: return null; // bloque que el sitio todavía no sabe pintar
  }
};
const plain = (t: string | RichText): string => (typeof t === "string" ? t : t.map((p) => (typeof p === "string" ? p : "strong" in p ? p.strong : "em" in p ? p.em : p.link)).join(""));
const wordCount = (sections: Article["sections"]) =>
  sections
    .flatMap((s) => [s.heading, ...s.body.flatMap((b) => ("items" in b ? b.items.map(plain) : b.type === "table" ? [...b.head, ...b.rows.flat().map(plain)] : [plain(b.text)]))])
    .join(" ")
    .split(/\s+/)
    .filter(Boolean).length;

/** Artículo del CRM con la misma forma que los de archivo. `null` = no existe o no está publicado. */
export async function getCrmPost(slug: string): Promise<BlogPost | null> {
  // Primero la lista: así una URL inventada no genera una petición al CRM.
  if (!validSlug(slug) || postSlugs.includes(slug) || !(await listRaw()).some((p) => p.slug === slug)) return null;
  const p = await postRaw(slug);
  if (!p) return null;

  const path = `/blog/${slug}.html`;
  const date = p.publishedAt.slice(0, 10);
  const updated = validDate(p.updatedAt) && p.updatedAt.slice(0, 10) > date ? p.updatedAt.slice(0, 10) : undefined;
  const sections = (p.sections ?? []).map((s) => ({ id: s.id, heading: s.heading ?? "", body: (s.body ?? []).map(cleanBlock).filter((b): b is ArticleBlock => b !== null) }));
  const article: Article = {
    title: p.title, dek: p.dek ?? "", author: p.author || "Laser Inova",
    date, dateLabel: dateLabel(date), updated, updatedLabel: updated && dateLabel(updated),
    readingMinutes: Math.max(1, Math.round(wordCount(sections) / 200)),
    image: safeImage(p.image, p.title), sections,
    related: (p.related ?? []).filter((r) => safeHref(r.href)),
  };
  const title = p.seo?.title || p.title;
  const description = p.seo?.description || p.excerpt || p.dek || "";
  const message = p.cta?.whatsappMessage || `Hola, leí «${p.title}» y quiero cotizar`;
  const post: BlogPost = {
    slug, path, article, sections: [], ld: null,
    meta: { title, description, keywords: "", canonical: `${siteUrl}${path}`, ogTitle: title, ogDescription: description, ogType: "article", twitterTitle: title, twitterDescription: description },
    faqs: p.faqs?.length ? { eyebrow: "Preguntas frecuentes", title: "Dudas frecuentes", items: p.faqs } : undefined,
    cta: p.cta ? { eyebrow: "Cotización", title: p.cta.title, text: p.cta.text ?? "", primary: { label: "Escribir por WhatsApp", href: wa(encodeURIComponent(message)) }, secondary: null } : undefined,
  };
  return { ...post, ld: articleLd(post) };
}
