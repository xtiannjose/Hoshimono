"use server";

import { refresh } from "next/cache";

import { decideDiscountId } from "@/modules/customers";
import { recordAudits, requireStaff } from "@/modules/identity";

export type DecisionState = { errors: Record<string, string> };

/**
 * Approve a Discount ID, or reject or withdraw it with a note the Customer
 * sees (ADR 0026), audited. Made on the version staff looked at.
 */
export async function decideDiscountIdAction(
  id: string,
  approve: boolean,
  _prev: DecisionState,
  fd: FormData
): Promise<DecisionState> {
  const staff = await requireStaff("claims", `/admin/discount-ids/${id}`);
  const note = String(fd.get("note") ?? "");
  const result = await decideDiscountId(id, {
    staffId: staff.id,
    approve,
    note,
    version: new Date(String(fd.get("version") ?? "")),
  });
  if (!result.ok) {
    return "errors" in result
      ? { errors: result.errors }
      : {
          errors: {
            form: "The Customer changed this ID, or someone else decided it. Look again.",
          },
        };
  }
  await recordAudits([
    {
      staffId: staff.id,
      action: approve ? "approve" : "reject",
      entity: "discount_id",
      entityId: id,
      after: { approve, note },
    },
  ]);
  refresh();
  return { errors: {} };
}
