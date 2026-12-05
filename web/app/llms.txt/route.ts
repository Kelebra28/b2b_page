import { llmsHead, llmsTail } from "@/content/llms";
import { siteUrl } from "@/content/site";
import { getCrmEntries } from "@/lib/blog-crm";

export async function GET() {
  const crm = (await getCrmEntries()).map((p) => `\n- [${p.title.replace(/[\[\]\n]/g, " ")}](${siteUrl}/blog/${p.slug}.html)`).join("");
  return new Response(`${llmsHead}${crm}\n${llmsTail}`, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
