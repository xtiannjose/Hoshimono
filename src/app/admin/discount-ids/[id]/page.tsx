import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { displayPhone } from "@/lib/phone";
import { formatDateTime } from "@/lib/dates";
import { getDiscountIdForStaff } from "@/modules/customers";

import { AdminSkeleton, StaffGate } from "../../staff-gate";
import { ApproveForm, RejectForm } from "../decision-forms";
import { KIND, STATUS } from "../labels";

export const metadata: Metadata = { title: "Discount ID" };

type Props = PageProps<"/admin/discount-ids/[id]">;

export default function DiscountIdPage({ params }: Props) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <StaffGate next="/admin/discount-ids" area="claims">
        <DiscountId params={params} />
      </StaffGate>
    </Suspense>
  );
}

/** One Discount ID: the photo against what the Customer typed (ADR 0026). */
async function DiscountId({ params }: { params: Props["params"] }) {
  const id = await getDiscountIdForStaff((await params).id);
  if (!id) notFound();
  const version = id.updatedAt.toISOString();
  const photo = `/api/discount-ids/${id.id}/photo`;
  const contact =
    id.customer.email ?? (id.customer.phone && displayPhone(id.customer.phone));
  return (
    <section className="grid max-w-3xl gap-6">
      <div className="grid gap-1">
        <Link
          href="/admin/discount-ids"
          className="text-muted-foreground text-sm hover:underline"
        >
          All Discount IDs
        </Link>
        <h1 className="type-h2">
          {id.nameOnId}: {KIND[id.kind]}
        </h1>
        <p>
          {id.customer.name}
          {contact && `, ${contact}`}.{" "}
          <span className="text-muted-foreground">
            Sent {formatDateTime(id.updatedAt)}.
          </span>
        </p>
      </div>

      <dl className="grid gap-3 sm:grid-cols-3">
        <div className="grid">
          <dt className="text-muted-foreground text-sm">Name on the ID</dt>
          <dd className="font-semibold">{id.nameOnId}</dd>
        </div>
        <div className="grid">
          <dt className="text-muted-foreground text-sm">ID number</dt>
          <dd className="font-mono font-semibold">{id.idNumber}</dd>
        </div>
        <div className="grid">
          <dt className="text-muted-foreground text-sm">Status</dt>
          <dd className="font-semibold">{STATUS[id.status]}</dd>
        </div>
      </dl>

      {/* Private: served only to staff and the Customer, never cached. */}
      <a href={photo} target="_blank" rel="noreferrer" className="max-w-xl">
        {/* eslint-disable-next-line @next/next/no-img-element -- next/image would cache a private photo */}
        <img
          src={photo}
          alt={`The ${KIND[id.kind]} of ${id.nameOnId}`}
          className="rounded-field border-border w-full border"
        />
      </a>

      {id.status !== "pending" && (
        <p className="rounded-card bg-muted p-4">
          {STATUS[id.status]} by {id.decidedBy}
          {id.decidedAt && `, ${formatDateTime(id.decidedAt)}`}.
          {id.decisionNote && ` Note: ${id.decisionNote}`}
        </p>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {id.status !== "approved" && (
          <ApproveForm id={id.id} version={version} />
        )}
        {id.status !== "rejected" && (
          <RejectForm
            id={id.id}
            version={version}
            withdraw={id.status === "approved"}
          />
        )}
      </div>
    </section>
  );
}
