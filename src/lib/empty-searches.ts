import { addDays, manilaDate } from "@/lib/dates";
import { db } from "@/lib/db";

// Searches that found nothing (ADR 0024): what shoppers typed that matched no
// Product, counted per Manila day so staff see what to start selling. Nothing
// about who searched; the words are kept 90 days (the privacy page says so).

export const EMPTY_SEARCH_DAYS = 90;

/** "  Ube   Halaya " and "ube halaya" are one search. */
const fold = (query: string) =>
  query.toLowerCase().replace(/\s+/g, " ").trim().slice(0, 100);

/** One more search for these words today in Manila: a single atomic upsert. */
export async function countEmptySearch(query: string, now = new Date()) {
  const words = fold(query);
  if (!words) return;
  await db.$executeRaw`
    INSERT INTO empty_searches (day, words, count)
    VALUES (${manilaDate(now)}::date, ${words}, 1)
    ON CONFLICT (day, words) DO UPDATE SET count = empty_searches.count + 1`;
}

/** The most searched words from one Manila date to another, both included. */
export async function topEmptySearches(from: string, to: string, limit = 20) {
  const rows = await db.emptySearch.groupBy({
    by: ["words"],
    where: { day: { gte: new Date(from), lte: new Date(to) } },
    _sum: { count: true },
    orderBy: [{ _sum: { count: "desc" } }, { words: "asc" }],
    take: limit,
  });
  return rows.map((r) => ({ words: r.words, count: r._sum.count ?? 0 }));
}

/** Deletes the days older than 90 (the cron tick). */
export async function purgeEmptySearches(now = new Date()): Promise<number> {
  const oldest = manilaDate(addDays(now, -EMPTY_SEARCH_DAYS));
  const { count } = await db.emptySearch.deleteMany({
    where: { day: { lt: new Date(oldest) } },
  });
  return count;
}
