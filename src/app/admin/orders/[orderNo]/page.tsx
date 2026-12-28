import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { CLAIM_STATUS } from "@/components/order/claim-labels";
import { OrderDetails } from "@/components/order/order-details";
import { Button } from "@/components/ui/button";
import {
  ORDER_STATUS_LABEL,
  PAYMENT_STATUS_LABEL,
  REFUND_REASON_LABEL,
} from "@/components/order/status-labels";
import type { OrderStatus } from "@/generated/prisma/enums";
import { formatDateTime, formatSlot } from "@/lib/dates";
import { claimableLines, listOrderClaims } from "@/modules/claims";
import { listAddresses } from "@/modules/customers";
import { listServiceAreas, listSlots } from "@/modules/delivery";
import { formatMoney } from "@/lib/money";
import { currentStaff, staffAreas } from "@/modules/identity";
import {
  getOrderForStaff,
  MAX_ORDER_NOTE_LENGTH,
  staffMoves,
} from "@/modules/orders";

import { FileClaimForm } from "../../claims/decision-forms";
import { AdminSkeleton, StaffGate } from "../../staff-gate";
import { blockCustomerAction } from "../actions";
import {
  ChangeAddressForm,
  MoveForm,
  MoveSlotForm,
  NewAddressForm,
  NoteForm,
  CancelUnpaidForm,
  RecordPaymentForm,
  RecordRefundForm,
  SendRefundForm,
  TextCustomerForm,
  VoucherForm,
} from "./order-forms";

export const metadata: Metadata = { title: "Order" };

type Props = PageProps<"/admin/orders/[orderNo]">;

// What the move does, in the words staff use at the Hub.
const MOVE_LABEL: Record<OrderStatus, string> = {
  pending_payment: "Waiting for payment",
  confirmed: "Confirmed",
  picking: "Start picking",
  picked: "Picked: ready for the Rider (sets the final total)",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  delivery_failed: "Delivery failed",
  cancelled: "Cancel the Order (refunds a paid Order in full)",
};
const REFUND_STATUS = {
  pending: "Waiting to send",
  sending: "Sending",
  sent: "Sent",
  needs_review: "Needs a check",
} as const;
const PANEL = "rounded-card border-border bg-card grid gap-4 border p-5";

export default function AdminOrder({ params }: Props) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <StaffGate next="/admin/orders" area="orders">
        <Order params={params} />
      </StaffGate>
    </Suspense>
  );
}

async function Order({ params }: { params: Props["params"] }) {
  const { orderNo } = await params;
  const [order, staff] = await Promise.all([
    getOrderForStaff(orderNo),
    currentStaff(),
  ]);
  if (!order) notFound();
  // Money tools for those who handle refunds (docs/runbook.md).
  const money = !!staff && staffAreas(staff.role).includes("refunds");
  // Claims for a Customer who called in (ADR 0022).
  const claims =
    !!staff &&
    staffAreas(staff.role).includes("claims") &&
    order.status === "delivered"
      ? await Promise.all([
          claimableLines(order.orderNo, order.customerId),
          listOrderClaims(order.id, order.customerId),
        ])
      : null;
  // Still at the Hub: its Slot and address can change (docs/runbook.md).
  const atHub = ["confirmed", "picking", "picked", "delivery_failed"].includes(
    order.status
  );
  const [slots, addresses, areas] = atHub
    ? await Promise.all([
        listSlots(order.hubId),
        listAddresses(order.customerId),
        listServiceAreas(),
      ])
    : [[], [], []];
  // Money taken that staff may have given back outside the app (ADR 0023).
  const canRecordRefund =
    money &&
    !!order.payment &&
    ["paid", "partially_refunded", "cod_collected"].includes(
      order.payment.status
    );
  // Paid online with money left: an Admin Refund (ADR 0025 point 9).
  const canSendRefund =
    money &&
    !!order.payment &&
    order.payment.method !== "cod" &&
    order.payment.leftCents > 0 &&
    ["paid", "partially_refunded"].includes(order.payment.status);
  const unpaidOnline =
    order.payment &&
    order.payment.method !== "cod" &&
    (order.payment.status === "unpaid" || order.payment.status === "failed");
  const moves = staffMoves(order.status).map((to) => ({
    to,
    label: MOVE_LABEL[to],
  }));

  return (
    <section className="grid gap-6">
      <div className="grid gap-1">
        <Link
          href="/admin/orders"
          className="text-muted-foreground text-sm hover:underline"
        >
          All Orders
        </Link>
        <h1 className="type-h2 font-mono">{order.orderNo}</h1>
        <Link
          href={`/admin/print/receipt/${order.orderNo}`}
          className="text-sm font-semibold hover:underline"
        >
          Delivery receipt to print
        </Link>
        <p>
          <b>{ORDER_STATUS_LABEL[order.status]}</b>
          <span className="text-muted-foreground">
            {" "}
            Payment: {PAYMENT_STATUS_LABEL[order.paymentStatus]}
          </span>
        </p>
        {money && (order.payment?.providerRef || order.payment?.paymentRef) && (
          <p className="text-muted-foreground text-sm">
            In PayMongo:{" "}
            {order.payment.providerRef && (
              <>
                checkout{" "}
                <span className="font-mono select-all">
                  {order.payment.providerRef}
                </span>
              </>
            )}
            {order.payment.providerRef && order.payment.paymentRef && ", "}
            {order.payment.paymentRef && (
              <>
                payment{" "}
                <span className="font-mono select-all">
                  {order.payment.paymentRef}
                </span>
              </>
            )}
          </p>
        )}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid gap-6">
          <section aria-labelledby="h-customer" className={PANEL}>
            <h2 id="h-customer" className="type-h3">
              Customer
            </h2>
            <p>
              <b>{order.customer.name}</b>
              <span className="text-muted-foreground block">
                {order.customer.email ?? "No email"}, mobile{" "}
                <span className="tabular-nums">{order.contactPhone}</span>
              </span>
            </p>
            {order.riderNotes && <p>Note for the Rider: {order.riderNotes}</p>}
            {order.customer.blocked && (
              <p className="text-err font-semibold">
                Blocked: this account can place no Orders.
              </p>
            )}
            {money && (
              <form>
                <Button
                  formAction={blockCustomerAction.bind(
                    null,
                    order.id,
                    order.orderNo,
                    !order.customer.blocked
                  )}
                  variant="secondary"
                  size="sm"
                >
                  {order.customer.blocked
                    ? "Unblock this Customer"
                    : "Block this Customer from ordering"}
                </Button>
              </form>
            )}
          </section>
          <OrderDetails order={order} />
          <section aria-labelledby="h-history" className={PANEL}>
            <h2 id="h-history" className="type-h3">
              History
            </h2>
            <ol className="grid gap-2">
              {order.history.map((e, i) => (
                <li key={i} className="grid gap-0.5">
                  <span>
                    <b>{ORDER_STATUS_LABEL[e.to]}</b> by {e.actor}
                    {e.reason && <span>: {e.reason}</span>}
                  </span>
                  <span className="text-muted-foreground text-sm tabular-nums">
                    {formatDateTime(e.at)}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="grid gap-6">
          <section aria-labelledby="h-move" className={PANEL}>
            <h2 id="h-move" className="type-h3">
              Next step
            </h2>
            {(order.status === "picked" ||
              order.status === "out_for_delivery") && (
              <p className="text-muted-foreground">
                It goes out and is delivered through{" "}
                <Link
                  href="/admin/dispatch"
                  className="font-semibold underline underline-offset-4"
                >
                  Dispatch
                </Link>
                , with a Rider and the Customer&apos;s PIN.
              </p>
            )}
            {order.status === "out_for_delivery" && (
              <p className="text-muted-foreground">
                To cancel it, call the Rider first: they bring it back to the
                Hub, and what was packed goes back on the shelf.
              </p>
            )}
            {moves.length > 0 ? (
              <MoveForm
                orderId={order.id}
                orderNo={order.orderNo}
                status={order.status}
                moves={moves}
              />
            ) : order.status === "pending_payment" ? (
              <p className="text-muted-foreground">
                Waiting for the Customer to pay. The payment, or the 15-minute
                Payment Window, moves it on.
              </p>
            ) : order.status !== "out_for_delivery" ? (
              <p className="text-muted-foreground">
                Nothing more to do: this Order is closed.
              </p>
            ) : null}
          </section>
          {(order.refunds.length > 0 || canRecordRefund || canSendRefund) && (
            <section aria-labelledby="h-refunds" className={PANEL}>
              <h2 id="h-refunds" className="type-h3">
                Refunds
              </h2>
              {order.refunds.length > 0 && (
                <ul className="grid gap-2">
                  {order.refunds.map((r, i) => (
                    <li key={i} className="flex justify-between gap-3">
                      <span>
                        {REFUND_REASON_LABEL[r.reason]}
                        <span className="text-muted-foreground block text-sm">
                          {r.paidBackBy
                            ? `Paid back: ${r.paidBackBy}`
                            : REFUND_STATUS[r.status]}
                          {r.providerRef && (
                            <span className="font-mono select-all">
                              {" "}
                              {r.providerRef}
                            </span>
                          )}
                        </span>
                      </span>
                      <span className="tabular-nums">
                        {formatMoney(r.amountCents)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {canSendRefund && (
                <details>
                  <summary className="cursor-pointer text-sm font-semibold">
                    Send a refund
                  </summary>
                  <div className="mt-3">
                    <SendRefundForm
                      orderId={order.id}
                      orderNo={order.orderNo}
                      left={formatMoney(order.payment!.leftCents)}
                    />
                  </div>
                </details>
              )}
              {canRecordRefund && (
                <details>
                  <summary className="cursor-pointer text-sm font-semibold">
                    Record money given back outside the app
                  </summary>
                  <div className="mt-3">
                    <RecordRefundForm
                      orderId={order.id}
                      orderNo={order.orderNo}
                      online={order.payment!.method !== "cod"}
                    />
                  </div>
                </details>
              )}
            </section>
          )}
          {claims && (
            <section aria-labelledby="h-claims" className={PANEL}>
              <h2 id="h-claims" className="type-h3">
                Freshness Claims
              </h2>
              {claims[1].length > 0 && (
                <ul className="grid gap-2">
                  {claims[1].map((c) => (
                    <li key={c.id} className="flex justify-between gap-3">
                      <Link
                        href={`/admin/claims/${c.id}`}
                        className="font-semibold hover:underline"
                      >
                        {c.orderLine.nameSnapshot}
                      </Link>
                      <span className="text-muted-foreground text-sm">
                        {CLAIM_STATUS[c.status]}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {claims[0]?.lines.some((l) => !l.claim && l.units > 0) ? (
                <>
                  <p className="text-muted-foreground text-sm">
                    The Customer called or wrote in? File it for them, any time
                    after delivery. You decide it next.
                  </p>
                  <FileClaimForm
                    orderNo={order.orderNo}
                    lines={claims[0].lines
                      .filter((l) => !l.claim && l.units > 0)
                      .map((l) => ({
                        id: l.id,
                        label: `${l.name} (up to ${l.units}, ${formatMoney(l.amountCents)})`,
                      }))}
                  />
                </>
              ) : (
                <p className="text-muted-foreground text-sm">
                  Every item already has a claim.
                </p>
              )}
            </section>
          )}
          {money && unpaidOnline && (
            <section aria-labelledby="h-paid" className={PANEL}>
              <h2 id="h-paid" className="type-h3">
                Paid in PayMongo?
              </h2>
              <p className="text-muted-foreground text-sm">
                If PayMongo shows this Order paid but it still waits here,
                record it. An Order that closed meanwhile gets the money back as
                a refund.
              </p>
              <RecordPaymentForm
                orderId={order.id}
                orderNo={order.orderNo}
                amount={formatMoney(order.payment!.amountCents)}
              />
            </section>
          )}
          {money && order.status === "pending_payment" && (
            <section aria-labelledby="h-wrong-amount" className={PANEL}>
              <h2 id="h-wrong-amount" className="type-h3">
                PayMongo took a different amount?
              </h2>
              <p className="text-muted-foreground text-sm">
                The app will not confirm it. Refund it in PayMongo&apos;s
                dashboard, then cancel the Order here. If the right amount
                arrives later, it is refunded on its own.
              </p>
              <CancelUnpaidForm orderId={order.id} orderNo={order.orderNo} />
            </section>
          )}
          {atHub && (
            <section aria-labelledby="h-delivery" className={PANEL}>
              <h2 id="h-delivery" className="type-h3">
                Delivery
              </h2>
              <MoveSlotForm
                orderId={order.id}
                orderNo={order.orderNo}
                slots={slots
                  .filter(
                    (s) =>
                      s.state !== "full" &&
                      s.startsAt.getTime() !== order.slot.startsAt.getTime()
                  )
                  .map((s) => ({
                    id: s.id,
                    label: formatSlot(s.startsAt, s.endsAt),
                  }))}
              />
              <ChangeAddressForm
                orderId={order.id}
                orderNo={order.orderNo}
                addresses={addresses.map((a) => ({
                  id: a.id,
                  label: `${a.label}: ${a.line1}, ${a.barangay}`,
                }))}
              />
              <NewAddressForm
                orderId={order.id}
                orderNo={order.orderNo}
                cities={areas.map((a) => a.city)}
              />
            </section>
          )}
          <section aria-labelledby="h-contact" className={PANEL}>
            <h2 id="h-contact" className="type-h3">
              Customer contact
            </h2>
            <TextCustomerForm orderId={order.id} orderNo={order.orderNo} />
            {money && (
              <VoucherForm orderId={order.id} orderNo={order.orderNo} />
            )}
          </section>
          <section aria-labelledby="h-notes" className={PANEL}>
            <h2 id="h-notes" className="type-h3">
              Notes
            </h2>
            {order.notes.length === 0 ? (
              <p className="text-muted-foreground">No notes yet.</p>
            ) : (
              <ul className="grid gap-3">
                {order.notes.map((n, i) => (
                  <li key={i}>
                    {n.text}
                    <span className="text-muted-foreground block text-sm">
                      {n.staffName},{" "}
                      <span className="tabular-nums">
                        {formatDateTime(n.at)}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <NoteForm
              orderId={order.id}
              orderNo={order.orderNo}
              maxLength={MAX_ORDER_NOTE_LENGTH}
            />
          </section>
        </aside>
      </div>
    </section>
  );
}
