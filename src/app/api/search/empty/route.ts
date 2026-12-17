import { countEmptySearch } from "@/lib/empty-searches";
import { clientIp, takeToken } from "@/lib/rate-limit";
import { searchProducts } from "@/modules/catalog";

// Beacon from the search page when it found nothing (ADR 0024). The body is
// the words and nothing else. Counted from the browser because the server
// renders a search page more than once per request.

// Nobody searches in vain this often; this only stops floods.
const PER_MINUTE = 30;

export async function POST(request: Request) {
  const words = (await request.text()).trim().slice(0, 100);
  if (!words) return new Response(null, { status: 400 });
  const token = await takeToken(
    `empty-search:ip:${clientIp(request.headers)}`,
    PER_MINUTE,
    60
  );
  if (!token.ok) return new Response(null, { status: 429 });
  // Only words that really find nothing: a beacon cannot list a Product we sell.
  if ((await searchProducts(words, { limit: 1 })).total === 0) {
    await countEmptySearch(words);
  }
  return new Response(null, { status: 204 });
}
