import { NextResponse } from "next/server";
import { getProducts } from "@/lib/catalog";
import { interleave, toSearchItem } from "@/lib/search-index";

/** Índice ligero de todo el catálogo para el buscador. La respuesta se cachea 10 min; el catálogo del que sale, 1 hora. */
export async function GET() {
  const products = await getProducts().catch(() => []);
  return NextResponse.json(interleave(products).map(toSearchItem), {
    headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600" },
  });
}
