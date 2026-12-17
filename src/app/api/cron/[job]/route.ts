import { createHash, timingSafeEqual } from "node:crypto";

import { connection } from "next/server";

import { purgeEmptySearches } from "@/lib/empty-searches";
import { purgeRateLimits } from "@/lib/rate-limit";
import {
  ensureSlots,
  getDefaultHubId,
  purgeExpiredHolds,
} from "@/modules/delivery";
import { purgeIdleCarts, queueCartReminders } from "@/modules/cart";
import { purgeEndedSignIns } from "@/modules/identity";
import { queueStockAlerts } from "@/modules/inventory";
import {
  CRON_TICK,
  purgeDoneJobs,
  recordHeartbeat,
  runDueJobs,
} from "@/modules/jobs";
import { expireUnpaidOrders } from "@/modules/orders";
import { paymentProvider } from "@/modules/payments";

import { jobHandlers } from "@/server/job-handlers";

const digest = (text: string) => createHash("sha256").update(text).digest();

// Same-length digests, so any header compares in constant time and never throws.
function authorised(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const sent = digest(request.headers.get("authorization") ?? "");
  return timingSafeEqual(sent, digest(`Bearer ${secret}`));
}

/**
 * Called every minute by the host (docs/03-ARCHITECTURE.md section 11):
 * drops lapsed Slot holds, keeps 7 days of Slots made, cancels online Orders unpaid after 15 minutes,
 * queues Cart Reminders and Stock Alerts, runs due jobs, clears ended rate-limit windows and purges idle Carts,
 * finished jobs, ended sign-ins and searches that found nothing older than 90 days.
 * Everything it does is idempotent, so an extra call is harmless.
 */
export async function GET(
  request: Request,
  { params }: RouteContext<"/api/cron/[job]">
) {
  await connection();
  const { job } = await params;
  if (job !== "tick" || !authorised(request)) {
    return new Response("Not found", { status: 404 });
  }
  const now = new Date();
  const results: Record<string, unknown> = {};
  const errors: Record<string, string> = {};
  // Each step on its own: one failing never stops the others (notices
  // keep going out even if, say, the Slot hold purge fails).
  const steps: [string, () => Promise<unknown>][] = [
    ["holds", () => purgeExpiredHolds(now)],
    // Keep 7 days of Slots made from the weekly schedule (ADR 0012).
    ["slots", () => ensureSlots(now)],
    [
      "unpaid",
      async () => {
        const provider = paymentProvider();
        return provider ? expireUnpaidOrders(provider, now) : 0;
      },
    ],
    // Queued before the jobs run, so they go out on this same tick (ADR 0014).
    ["reminders", () => queueCartReminders(now)],
    [
      "stockAlerts",
      async () => {
        const hubId = await getDefaultHubId();
        return hubId ? queueStockAlerts(hubId, now) : 0;
      },
    ],
    ["jobs", () => runDueJobs(jobHandlers, { now })],
    ["rateLimits", () => purgeRateLimits(now)],
    ["carts", () => purgeIdleCarts(now)],
    ["doneJobs", () => purgeDoneJobs(now)],
    ["signIns", () => purgeEndedSignIns(now)],
    ["emptySearches", () => purgeEmptySearches(now)],
    // For staff to see the cron still runs (/admin/system).
    ["heartbeat", () => recordHeartbeat(CRON_TICK, now)],
  ];
  for (const [name, step] of steps) {
    try {
      results[name] = await step();
    } catch (error) {
      console.error(`[cron] ${name} failed:`, error);
      errors[name] = String(error).slice(0, 300);
    }
  }
  const failed = Object.keys(errors).length > 0;
  return Response.json(
    { ...results, ...(failed ? { errors } : {}) },
    { status: failed ? 500 : 200 }
  );
}
