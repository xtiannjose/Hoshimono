import type { TaxClass } from "@/generated/prisma/enums";
import { MAX_LINE_QUANTITY } from "@/lib/cart-limits";
import { addMoney, prorate } from "@/lib/money";

import {
  spreadDiscount,
  voucherDiscount,
  type VoucherTerms,
} from "./discounts";

export { MAX_LINE_QUANTITY };

/**
 * One Cart line at the current price. For a Weighed Product the price is
 * for its estimated pack weight, so quantity times price is the estimate;
 * the final amount comes from the weight entered at pick.
 */
export type PriceLine = {
  productId: string;
  quantity: number;
  unitPriceCents: number;
  taxClass: TaxClass;
  isWeighed: boolean;
  /** The price before any Promotion; unitPriceCents when left out. */
  regularUnitCents?: number;
  /** A Qualifying Product, for the Senior and PWD Discount (ADR 0026). */
  qualifying?: boolean;
};

/** A Zone's fee rules (docs/04-DATA-MODEL.md, zones). */
export type ZoneFees = {
  deliveryFeeCents: number;
  freeDeliveryOverCents: number | null;
  minOrderCents: number;
};

export type PriceContext = {
  /** null until the Customer gives an Address, so delivery is not known yet. */
  zone: ZoneFees | null;
  /** The Cart's Voucher, once the Customer may use it (ADR 0015). */
  voucher?: VoucherTerms | null;
  /**
   * Set for a Customer with an approved Discount ID: how much Senior and
   * PWD Discount is left of this week's cap (ADR 0026).
   */
  seniorPwd?: { capLeftCents: number } | null;
};

/** How the Cart's Voucher came out. */
export type AppliedVoucher = {
  code: string;
  /** False while the goods are under its minimum spend. */
  applied: boolean;
  discountCents: number;
  freeDelivery: boolean;
  /** How much more to spend for it to apply. */
  shortByCents: number;
};

export type PricedLine = {
  productId: string;
  quantity: number;
  unitPriceCents: number;
  /** What the line costs before the Voucher, after the Senior and PWD Discount. */
  lineTotalCents: number;
  /** Off this line for the Senior and PWD Discount (ADR 0026). */
  seniorPwdDiscountCents: number;
  /** This line's share of the Voucher discount (ADR 0007). */
  discountCents: number;
  /** VAT inside what is paid for the line, after its discount. */
  vatCents: number;
};

export type PricedCart = {
  lines: PricedLine[];
  /** The line totals: after the Senior and PWD Discount, before the Voucher. */
  subtotalCents: number;
  /** Already out of the subtotal; shown as its own row (ADR 0026). */
  seniorPwdDiscountCents: number;
  discountCents: number;
  /** null while the Zone is unknown. */
  deliveryFeeCents: number | null;
  /** VAT already inside the prices and the fee, for receipts; never added on top. */
  vatCents: number;
  /**
   * Sales by tax class for a Philippine receipt (VATable, VAT-exempt and
   * zero-rated). The delivery fee counts as VATable. They sum to the total.
   */
  vatableSalesCents: number;
  vatExemptSalesCents: number;
  zeroRatedSalesCents: number;
  totalCents: number;
  /** Estimate of the Weighed Products, for the weight note. */
  weighedSubtotalCents: number;
  /** 0 once the Zone minimum is met; also 0 while the Zone is unknown. */
  belowMinimumByCents: number;
  /** null when the Zone is unknown or never delivers free. */
  freeDeliveryRemainingCents: number | null;
  /** null without a Voucher. */
  voucher: AppliedVoucher | null;
};

// Prices include 12% VAT, so the VAT inside a vatable amount is 12/112 of it.
function vatIn(cents: number, taxClass: TaxClass): number {
  return taxClass === "vatable" ? prorate(cents, 12, 112) : 0;
}

function assertLine(line: PriceLine): void {
  const { quantity, unitPriceCents } = line;
  if (
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > MAX_LINE_QUANTITY
  ) {
    throw new RangeError(
      `Quantity must be 1 to ${MAX_LINE_QUANTITY}: ${quantity}`
    );
  }
  if (!Number.isSafeInteger(unitPriceCents) || unitPriceCents < 0) {
    throw new RangeError(`Not a price in centavos: ${unitPriceCents}`);
  }
}

/**
 * The Promotion or the Senior and PWD Discount, line by line in Cart order
 * (ADR 0026): the 5% is on the regular price, never more than is left of
 * the week's cap, and the line keeps whichever saves more.
 */
function seniorPwdChoices(
  lines: PriceLine[],
  context: PriceContext
): { unitPriceCents: number; offCents: number }[] {
  let capLeft = context.seniorPwd?.capLeftCents ?? 0;
  return lines.map((line) => {
    const kept = { unitPriceCents: line.unitPriceCents, offCents: 0 };
    if (!context.seniorPwd || !line.qualifying || capLeft <= 0) return kept;
    const regularUnit = line.regularUnitCents ?? line.unitPriceCents;
    const regular = regularUnit * line.quantity;
    const off = Math.min(prorate(regular, 5, 100), capLeft);
    if (regular - off >= line.unitPriceCents * line.quantity) return kept;
    capLeft -= off;
    return { unitPriceCents: regularUnit, offCents: off };
  });
}

/**
 * The one place a total is computed (docs/03-ARCHITECTURE.md section 5).
 * Pure: the caller loads current prices (Promotions are already in them),
 * the Zone and a Voucher the Customer may use. VAT is rounded half up per
 * line, on what is paid after the Voucher, then summed (ADR 0002, 0007).
 */
export function priceCart(
  lines: PriceLine[],
  context: PriceContext
): PricedCart {
  for (const line of lines) assertLine(line);
  const chosen = seniorPwdChoices(lines, context);
  const seniorPwd = chosen.map((c) => c.offCents);
  const totals = lines.map(
    (line, i) => chosen[i].unitPriceCents * line.quantity - seniorPwd[i]
  );
  const subtotalCents = addMoney(0, ...totals);
  // The Order Minimum and free delivery are judged before the Voucher.
  const goodsCents = subtotalCents;

  const voucher = context.voucher ?? null;
  const shortByCents = voucher
    ? Math.max(0, voucher.minSpendCents - goodsCents)
    : 0;
  const applied = voucher !== null && shortByCents === 0 && lines.length > 0;
  const discountCents = applied ? voucherDiscount(voucher, goodsCents) : 0;
  const shares = spreadDiscount(totals, discountCents);
  const priced = lines.map((line, i): PricedLine => ({
    productId: line.productId,
    quantity: line.quantity,
    unitPriceCents: chosen[i].unitPriceCents,
    lineTotalCents: totals[i],
    seniorPwdDiscountCents: seniorPwd[i],
    discountCents: shares[i],
    vatCents: vatIn(totals[i] - shares[i], line.taxClass),
  }));
  const weighedSubtotalCents = addMoney(
    0,
    ...priced.filter((_, i) => lines[i].isWeighed).map((l) => l.lineTotalCents)
  );

  const zone = context.zone;
  const freeOver = zone?.freeDeliveryOverCents ?? null;
  const freeByVoucher = applied && voucher.kind === "free_delivery";
  const freeDelivery =
    (freeOver !== null && goodsCents >= freeOver) || freeByVoucher;
  // Nothing to deliver (every line sold out) means nothing to charge.
  const deliveryFeeCents = zone
    ? freeDelivery || priced.length === 0
      ? 0
      : zone.deliveryFeeCents
    : null;
  const salesOf = (taxClass: TaxClass) =>
    addMoney(
      0,
      ...priced
        .filter((_, i) => lines[i].taxClass === taxClass)
        .map((l) => l.lineTotalCents - l.discountCents)
    );
  // Delivery is a service sold by a VAT-registered seller, so the fee is vatable.
  const deliveryVat = deliveryFeeCents ? vatIn(deliveryFeeCents, "vatable") : 0;

  return {
    lines: priced,
    subtotalCents,
    seniorPwdDiscountCents: addMoney(0, ...seniorPwd),
    discountCents,
    deliveryFeeCents,
    vatCents: addMoney(deliveryVat, ...priced.map((l) => l.vatCents)),
    vatableSalesCents: addMoney(salesOf("vatable"), deliveryFeeCents ?? 0),
    vatExemptSalesCents: salesOf("vat_exempt"),
    zeroRatedSalesCents: salesOf("zero_rated"),
    totalCents: addMoney(goodsCents - discountCents, deliveryFeeCents ?? 0),
    weighedSubtotalCents,
    belowMinimumByCents: zone
      ? Math.max(0, zone.minOrderCents - goodsCents)
      : 0,
    freeDeliveryRemainingCents:
      freeOver === null ? null : Math.max(0, freeOver - goodsCents),
    voucher: voucher && {
      code: voucher.code,
      applied,
      discountCents,
      freeDelivery: freeByVoucher,
      shortByCents,
    },
  };
}
