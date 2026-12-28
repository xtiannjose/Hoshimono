import type { Metadata } from "next";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { getMessages } from "@/i18n/server";
import { formatMoney } from "@/lib/money";
import { getDiscountId } from "@/modules/customers";
import { requireCustomer } from "@/modules/identity";
import { getSeniorPwdCap } from "@/modules/pricing";

import { DiscountIdForm } from "./discount-id-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).discountId.title };
}

export default async function DiscountIdPage() {
  const t = (await getMessages()).discountId;
  return (
    <section className="wrap py-10 md:py-14">
      <h1 className="type-h1">{t.title}</h1>
      <Suspense
        fallback={<Skeleton className="rounded-card mt-6 h-96 max-w-xl" />}
      >
        <DiscountId />
      </Suspense>
    </section>
  );
}

const STATUS = {
  pending: "bg-muted",
  approved: "bg-accent-soft",
  rejected: "bg-warn-soft text-warn",
} as const;

async function DiscountId() {
  const customer = await requireCustomer("/account/discount-id");
  const [saved, cap, messages] = await Promise.all([
    getDiscountId(customer.id),
    getSeniorPwdCap(),
    getMessages(),
  ]);
  const t = messages.discountId;
  return (
    <div className="mt-6 grid max-w-xl gap-6">
      <p className="text-muted-foreground max-w-[65ch]">
        {t.intro(formatMoney(cap))}
      </p>
      {saved && (
        <p
          role="status"
          className={`rounded-field px-4 py-3 text-sm font-semibold ${STATUS[saved.status]}`}
        >
          {saved.status === "rejected"
            ? t.status.rejected(saved.decisionNote)
            : t.status[saved.status]}
        </p>
      )}
      <DiscountIdForm
        saved={
          saved && {
            id: saved.id,
            kind: saved.kind,
            nameOnId: saved.nameOnId,
            idNumber: saved.idNumber,
            approved: saved.status === "approved",
          }
        }
      />
    </div>
  );
}
