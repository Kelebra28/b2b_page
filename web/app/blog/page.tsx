import type { Metadata } from "next";
import { BlogIndexPage } from "@/components/templates/BlogIndexPage";
import { blogIndex } from "@/content/blog";
import { siteUrl } from "@/content/site";
import { getCrmCards } from "@/lib/blog-crm";

const m = blogIndex.meta;
/** Google tiene indexada /blog.html: esa es la URL canónica (/blog responde lo mismo, con canonical a /blog.html). */
const url = `${siteUrl}/blog.html`;

export const metadata: Metadata = {
  title: m.title,
  description: m.description,
  keywords: m.keywords,
  alternates: { canonical: url },
  openGraph: {
    type: "website",
    locale: "es_MX",
    siteName: "Laser Inova",
    url,
    title: m.ogTitle,
    description: m.ogDescription,
    images: [{ url: `${siteUrl}/og-laser-inova.png`, width: 1200, height: 630 }],
  },
  twitter: { card: "summary_large_image", title: m.twitterTitle || m.ogTitle, description: m.twitterDescription || m.ogDescription, images: [`${siteUrl}/og-laser-inova.png`] },
};

export default async function BlogRoute() {
  const crm = await getCrmCards();
  return <BlogIndexPage blog={blogIndex} posts={[...blogIndex.posts, ...crm]} />;
}
