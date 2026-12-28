import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { formatDateTime } from "@/lib/dates";
import { listDiscountIdsForStaff } from "@/modules/customers";

import { AdminSkeleton, StaffGate } from "../staff-gate";
import { KIND, STATUS } from "./labels";

export const metadata: Metadata = { title: "Discount IDs" };

type Props = PageProps<"/admin/discount-ids">;

export default function DiscountIdsPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <StaffGate next="/admin/discount-ids" area="claims">
        <DiscountIds searchParams={searchParams} />
      </StaffGate>
    </Suspense>
  );
}

/** Discount IDs waiting, oldest first; or the latest decided (ADR 0026). */
async function DiscountIds({
  searchParams,
}: {
  searchParams: Props["searchParams"];
}) {
  const decided = (await searchParams).show === "decided";
  const ids = await listDiscountIdsForStaff(decided ? "decided" : "pending");
  const tab = (on: boolean) =>
    `inline-flex min-h-11 items-center border-b-2 px-3 font-semibold ${on ? "border-ink" : "text-muted-foreground border-transparent"}`;
  return (
    <section className="grid gap-5">
      <h1 className="type-h2">Discount IDs</h1>
      <nav aria-label="Which IDs" className="border-border flex gap-1 border-b">
        <Link
          href="/admin/discount-ids"
          aria-current={decided ? undefined : "page"}
          className={tab(!decided)}
        >
          To check
        </Link>
        <Link
          href="/admin/discount-ids?show=decided"
          aria-current={decided ? "page" : undefined}
          className={tab(decided)}
        >
          Decided
        </Link>
      </nav>
      {ids.length === 0 ? (
        <p className="text-muted-foreground">
          {decided ? "No IDs decided yet." : "Nothing to check. Good."}
        </p>
      ) : (
        <ul className="divide-border grid divide-y">
          {ids.map((d) => (
            <li key={d.id}>
              <Link
                href={`/admin/discount-ids/${d.id}`}
                className="hover:bg-muted/60 flex flex-wrap items-center justify-between gap-3 px-1 py-3"
              >
                <span className="grid gap-0.5">
                  <b>
                    {d.nameOnId}: {KIND[d.kind]}
                  </b>
                  <span className="text-muted-foreground text-sm">
                    {d.customer.name}, sent {formatDateTime(d.updatedAt)}
                  </span>
                </span>
                <span className="text-muted-foreground text-sm">
                  {STATUS[d.status]}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
