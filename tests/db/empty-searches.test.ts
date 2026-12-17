import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { POST } from "@/app/api/search/empty/route";
import {
  countEmptySearch,
  purgeEmptySearches,
  topEmptySearches,
} from "@/lib/empty-searches";

import { seedDatabase } from "../../prisma/seed-data";
import { createTestDb, resetDb } from "./helpers";

const db = createTestDb();

// The seed's Products, so the beacon has something to match.
beforeAll(async () => {
  await resetDb(db);
  await seedDatabase(db, new Date("2026-10-18T20:00:00Z"));
});
beforeEach(async () => {
  await db.emptySearch.deleteMany();
  await db.rateLimit.deleteMany();
});
afterAll(() => db.$disconnect());

describe("searches that found nothing (ADR 0024)", () => {
  it("counts the words per Manila day, with nothing about who", async () => {
    // 23:30 on 21 Oct in Manila is still 21 Oct; 00:30 on 22 Oct is not.
    await countEmptySearch("Ube Halaya", new Date("2026-10-21T15:30:00Z"));
    await countEmptySearch("  ube   halaya ", new Date("2026-10-21T15:30:00Z"));
    await countEmptySearch("ube halaya", new Date("2026-10-21T16:30:00Z"));
    await countEmptySearch("   ", new Date("2026-10-21T16:30:00Z"));

    const rows = await db.emptySearch.findMany({ orderBy: { day: "asc" } });
    expect(
      rows.map((r) => [r.day.toISOString().slice(0, 10), r.words, r.count])
    ).toEqual([
      ["2026-10-21", "ube halaya", 2],
      ["2026-10-22", "ube halaya", 1],
    ]);
    expect(Object.keys(rows[0]).sort()).toEqual(["count", "day", "words"]);
  });

  it("lists the most searched words in a range, most first", async () => {
    const day = (d: string) => new Date(`${d}T04:00:00Z`);
    for (const [words, d] of [
      ["ube halaya", "2026-10-20"],
      ["ube halaya", "2026-10-21"],
      ["ube halaya", "2026-10-21"],
      ["bagoong", "2026-10-21"],
      ["atsara", "2026-10-21"],
      ["kesong puti", "2026-10-19"],
    ]) {
      await countEmptySearch(words, day(d));
    }

    expect(await topEmptySearches("2026-10-20", "2026-10-21")).toEqual([
      { words: "ube halaya", count: 3 },
      // Ties read in the alphabet's order.
      { words: "atsara", count: 1 },
      { words: "bagoong", count: 1 },
    ]);
    expect(await topEmptySearches("2026-10-20", "2026-10-21", 1)).toEqual([
      { words: "ube halaya", count: 3 },
    ]);
  });

  it("takes beacons only for words that find nothing", async () => {
    const beacon = (body: string) =>
      POST(
        new Request("http://shop.test/api/search/empty", {
          method: "POST",
          body,
          headers: { "x-forwarded-for": "203.0.113.9" },
        })
      );
    expect((await beacon("  Walang Ganito ")).status).toBe(204);
    // "milk" finds the seed's milk, so it is not counted.
    expect((await beacon("milk")).status).toBe(204);
    expect((await beacon("   ")).status).toBe(400);
    const rows = await db.emptySearch.findMany();
    expect(rows.map((r) => [r.words, r.count])).toEqual([["walang ganito", 1]]);
  });

  it("deletes days older than 90", async () => {
    await countEmptySearch("ube halaya", new Date("2026-07-22T04:00:00Z"));
    await countEmptySearch("bagoong", new Date("2026-07-23T04:00:00Z"));

    // 90 days after 23 Jul is 21 Oct: 22 Jul goes, 23 Jul stays.
    expect(await purgeEmptySearches(new Date("2026-10-21T04:00:00Z"))).toBe(1);
    const left = await db.emptySearch.findMany();
    expect(left.map((r) => r.words)).toEqual(["bagoong"]);
  });
});
