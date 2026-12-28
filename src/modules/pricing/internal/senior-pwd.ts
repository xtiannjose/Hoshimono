import { addDays, manilaWeekStart } from "@/lib/dates";
import { db, type Client } from "@/lib/db";

// The Senior and PWD Discount's weekly cap (ADR 0026). shortcut: what a
// Customer used this week is read from their Orders, as Vouchers count
// Orders; a table of its own would copy what the Order holds.

/** JAO 24-02 as we read it: 5% of ₱2,500 of purchases a week, to confirm. */
export const DEFAULT_SENIOR_PWD_CAP_CENTS = 12_500;
/** Far above any cap the law sets; stops a typo of an extra zero or two. */
const MAX_CAP_CENTS = 100_000;

export async function getSeniorPwdCap(client: Client = db): Promise<number> {
  const row = await client.discountSettings.findUnique({
    where: { id: 1 },
    select: { weeklySeniorPwdCapCents: true },
  });
  return row?.weeklySeniorPwdCapCents ?? DEFAULT_SENIOR_PWD_CAP_CENTS;
}

/** Set by an Admin; a staff form, so the message is English (ADR 0019). */
export async function setSeniorPwdCap(
  cents: number
): Promise<{ ok: true } | { ok: false; errors: { cap: string } }> {
  if (!Number.isInteger(cents) || cents < 0 || cents > MAX_CAP_CENTS) {
    return {
      ok: false,
      errors: { cap: `Enter 0 to ${MAX_CAP_CENTS / 100} pesos.` },
    };
  }
  await db.discountSettings.upsert({
    where: { id: 1 },
    create: { id: 1, weeklySeniorPwdCapCents: cents },
    update: { weeklySeniorPwdCapCents: cents },
  });
  return { ok: true };
}

/**
 * What is left of this week's cap for the Customer: the Senior and PWD
 * Discount on their Orders placed since Monday 00:00 Manila, cancelled
 * ones left out.
 */
export async function seniorPwdCapLeft(
  customerId: string,
  now: Date,
  client: Client = db
): Promise<number> {
  const since = manilaWeekStart(now);
  const [cap, used] = await Promise.all([
    getSeniorPwdCap(client),
    client.order.aggregate({
      _sum: { seniorPwdDiscountCents: true },
      where: {
        customerId,
        status: { not: "cancelled" },
        placedAt: { gte: since, lt: addDays(since, 7) },
      },
    }),
  ]);
  return Math.max(0, cap - (used._sum.seniorPwdDiscountCents ?? 0));
}
