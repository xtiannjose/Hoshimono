"use server";

import { refresh } from "next/cache";

import { langOf } from "@/i18n/lang";
import { MESSAGES } from "@/i18n/messages";
import {
  saveDiscountId,
  setCustomerLang,
  type DiscountIdField,
} from "@/modules/customers";
import { requireCustomer } from "@/modules/identity";

export type DiscountIdFormState = {
  errors: Partial<Record<DiscountIdField, string>>;
  saved?: boolean;
  /** What was typed, so the form refills after React resets it. */
  values?: { kind: string; nameOnId: string; idNumber: string };
};

const text = (fd: FormData, key: string) => String(fd.get(key) ?? "");

/**
 * Save the Customer's Discount ID (ADR 0026). The form sends the page's
 * language, so problems come back in its words (ADR 0019).
 */
export async function saveDiscountIdAction(
  _prev: DiscountIdFormState,
  fd: FormData
): Promise<DiscountIdFormState> {
  const customer = await requireCustomer("/account/discount-id");
  const lang = langOf(fd.get("lang"));
  await setCustomerLang(customer.id, lang);
  const values = {
    kind: text(fd, "kind"),
    nameOnId: text(fd, "nameOnId"),
    idNumber: text(fd, "idNumber"),
  };
  const file = fd.get("photo");
  const photo =
    file instanceof File && file.size > 0
      ? Buffer.from(await file.arrayBuffer())
      : null;
  const result = await saveDiscountId(customer.id, { ...values, photo });
  if (!result.ok) {
    const t = MESSAGES[lang].discountId.problems;
    return {
      errors: Object.fromEntries(
        Object.entries(result.errors).map(([field, problem]) => [
          field,
          t[problem],
        ])
      ),
      values,
    };
  }
  refresh();
  return { errors: {}, saved: true };
}
