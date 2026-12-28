"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";

import { FieldError, Labeled, TEXTAREA } from "../content/editor-parts";
import { decideDiscountIdAction, type DecisionState } from "./actions";

const initial: DecisionState = { errors: {} };
const BOX = "rounded-card border-border bg-card grid gap-3 border p-4";

export function ApproveForm({ id, version }: { id: string; version: string }) {
  const [state, action, pending] = useActionState(
    decideDiscountIdAction.bind(null, id, true),
    initial
  );
  return (
    <form action={action} aria-label="Approve" className={BOX}>
      <input type="hidden" name="version" value={version} />
      <h2 className="type-h3">Approve</h2>
      <p className="text-muted-foreground text-sm">
        The name and number match the photo, and the ID looks real. The 5%
        starts on their next Cart.
      </p>
      <FieldError message={state.errors.form} />
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Approving..." : "Approve"}
        </Button>
      </div>
    </form>
  );
}

/** Reject a waiting ID, or withdraw an approved one. */
export function RejectForm({
  id,
  version,
  withdraw,
}: {
  id: string;
  version: string;
  withdraw: boolean;
}) {
  const [state, action, pending] = useActionState(
    decideDiscountIdAction.bind(null, id, false),
    initial
  );
  const title = withdraw ? "Withdraw the approval" : "Reject";
  return (
    <form action={action} aria-label={title} className={BOX}>
      <input type="hidden" name="version" value={version} />
      <h2 className="type-h3">{title}</h2>
      <Labeled
        label="Why, for the Customer"
        htmlFor="reject-note"
        error={state.errors.note}
        hint="Such as: The photo is too blurry to read the number."
      >
        <textarea
          id="reject-note"
          name="note"
          rows={3}
          maxLength={300}
          className={TEXTAREA}
        />
      </Labeled>
      <FieldError message={state.errors.form} />
      <div>
        <Button type="submit" variant="secondary" disabled={pending}>
          {pending ? "Saving..." : title}
        </Button>
      </div>
    </form>
  );
}
