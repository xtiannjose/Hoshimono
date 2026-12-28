import { randomUUID } from "node:crypto";

import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { getCart, setLineQuantity, type CartOwner } from "@/modules/cart";
import {
  getProductSummaries,
  setProductQualifying,
  updateCategory,
} from "@/modules/catalog";
import {
  decideDiscountId,
  getDiscountId,
  getDefaultAddress,
  saveDiscountId,
} from "@/modules/customers";
import { resolveZone } from "@/modules/delivery";
import {
  cancelOrder,
  getReceipt,
  placeOrder,
  reportDiscountIdMismatch,
} from "@/modules/orders";

import { seedDatabase, seedId } from "../../prisma/seed-data";
import { createTestDb, resetDb } from "./helpers";

// The Senior and PWD Discount (ADR 0026).

const db = createTestDb();
const NOW = new Date("2026-12-29T20:00:00Z"); // Wednesday 30 Dec, 04:00 Manila
const MILK = seedId("product:magnolia-fresh-milk"); // 115.00, Dairy and eggs > Milk
const SOY = seedId("product:silver-swan-soy-sauce"); // 65.00, not qualifying
const MILK_CATEGORY = seedId("category:milk");
const PANTRY = seedId("category:pantry"); // Soy sauce is in Pantry > Sauces
const ADMIN = seedId("staff:admin");
const RIDER = seedId("staff:rider");

let ligaya: string;
let paolo: string;
const owner = (customerId: string): CartOwner => ({ customerId });
const photo = () =>
  sharp({
    create: { width: 600, height: 400, channels: 3, background: "#ccd" },
  })
    .jpeg()
    .toBuffer();

beforeAll(async () => {
  await resetDb(db);
  await seedDatabase(db, NOW);
  const id = async (email: string) =>
    (await db.customer.findUniqueOrThrow({ where: { email } })).id;
  ligaya = await id("ligaya@example.com");
  paolo = await id("paolo@example.com");
  expect(await updateCategory(MILK_CATEGORY, { qualifying: true })).toEqual({
    ok: true,
  });
}, 60_000);
afterAll(() => db.$disconnect());

beforeEach(async () => {
  await db.$executeRawUnsafe(
    "TRUNCATE jobs, notifications, order_notes, order_status_events, payments, stock_movements, order_lines, orders, slot_holds, cart_lines, carts, discount_ids, discount_settings CASCADE"
  );
  await db.slot.updateMany({ data: { booked: 0, capacity: 20 } });
  await db.stockLevel.updateMany({
    where: { productId: { in: [MILK, SOY] } },
    data: { onHand: 50, reserved: 0 },
  });
  await db.zone.updateMany({ data: { minOrderCents: 0 } });
});

async function approve(customerId: string) {
  expect(
    await saveDiscountId(customerId, {
      kind: "senior",
      nameOnId: "Ligaya Santos",
      idNumber: "OSCA-PSG-01234",
      photo: await photo(),
    })
  ).toEqual({ ok: true });
  const saved = (await getDiscountId(customerId))!;
  expect(
    await decideDiscountId(saved.id, {
      staffId: ADMIN,
      approve: true,
      note: "",
      version: saved.updatedAt,
    })
  ).toEqual({ ok: true });
}

async function cartOf(customerId: string, now = NOW) {
  const address = (await getDefaultAddress(customerId))!;
  const zone = (await resolveZone(address))!;
  return getCart(owner(customerId), {
    hubId: zone.hubId,
    zone: zone.fees,
    now,
  });
}

async function place(customerId: string, now = NOW) {
  const address = (await getDefaultAddress(customerId))!;
  const cart = await cartOf(customerId, now);
  const slot = await db.slot.findFirstOrThrow({ orderBy: { startsAt: "asc" } });
  return placeOrder({
    customerId,
    addressId: address.id,
    slotId: slot.id,
    contactPhone: "+639171234567",
    riderNotes: "",
    paymentMethod: "cod",
    expectedTotalCents: cart.priced.totalCents,
    idempotencyKey: randomUUID(),
    now,
  });
}

async function fill(customerId: string) {
  const hubId = (await resolveZone((await getDefaultAddress(customerId))!))!
    .hubId;
  await setLineQuantity(owner(customerId), MILK, 2, hubId);
  await setLineQuantity(owner(customerId), SOY, 1, hubId);
}

describe("Qualifying Products", () => {
  it("follow their Category or its parent, unless their own setting says", async () => {
    const qualifying = async () =>
      Object.fromEntries(
        (await getProductSummaries([MILK, SOY])).map((p) => [
          p.id,
          p.qualifying,
        ])
      );
    expect(await qualifying()).toEqual({ [MILK]: true, [SOY]: false });

    await updateCategory(PANTRY, { qualifying: true });
    await setProductQualifying(MILK, false);
    expect(await qualifying()).toEqual({ [MILK]: false, [SOY]: true });

    await updateCategory(PANTRY, { qualifying: false });
    await setProductQualifying(MILK, null);
    await setProductQualifying(SOY, true);
    expect(await qualifying()).toEqual({ [MILK]: true, [SOY]: true });
    await setProductQualifying(SOY, null);
  });
});

describe("the Senior and PWD Discount in the Cart", () => {
  it("takes 5% off Qualifying Products for an approved Discount ID", async () => {
    await approve(ligaya);
    await fill(ligaya);
    const cart = await cartOf(ligaya);
    // 2 x 115.00 = 230.00; 5% is 11.50. Soy sauce is not qualifying.
    expect(cart.seniorPwd).toEqual({ capLeftCents: 12500 });
    expect(cart.priced.seniorPwdDiscountCents).toBe(1150);
    expect(
      cart.priced.lines.map((l) => [l.productId, l.seniorPwdDiscountCents])
    ).toEqual([
      [MILK, 1150],
      [SOY, 0],
    ]);
  });

  it("gives nothing to a guest, or for an ID staff have not approved", async () => {
    const hubId = (await resolveZone((await getDefaultAddress(paolo))!))!.hubId;
    const guest: CartOwner = { guestToken: "g".repeat(43) };
    await setLineQuantity(guest, MILK, 2, hubId);
    const zone = (await resolveZone((await getDefaultAddress(paolo))!))!;
    const guestCart = await getCart(guest, {
      hubId,
      zone: zone.fees,
      now: NOW,
    });
    expect(guestCart.seniorPwd).toBeNull();
    expect(guestCart.priced.seniorPwdDiscountCents).toBe(0);

    await fill(paolo);
    expect(
      await saveDiscountId(paolo, {
        kind: "pwd",
        nameOnId: "Paolo Reyes",
        idNumber: "PWD-0001",
        photo: await photo(),
      })
    ).toEqual({ ok: true });
    expect((await cartOf(paolo)).priced.seniorPwdDiscountCents).toBe(0);

    const saved = (await getDiscountId(paolo))!;
    expect(
      await decideDiscountId(saved.id, {
        staffId: ADMIN,
        approve: false,
        note: "",
        version: saved.updatedAt,
      })
    ).toEqual({ ok: false, errors: { note: "Say why, for the Customer." } });
    await decideDiscountId(saved.id, {
      staffId: ADMIN,
      approve: false,
      note: "The photo is too blurry to read.",
      version: saved.updatedAt,
    });
    expect(await getDiscountId(paolo)).toMatchObject({
      status: "rejected",
      decisionNote: "The photo is too blurry to read.",
    });
    expect((await cartOf(paolo)).seniorPwd).toBeNull();
  });
});

describe("the Senior and PWD Discount on an Order", () => {
  it("keeps the 5% on the Order and its lines, with the Discount ID", async () => {
    await approve(ligaya);
    await fill(ligaya);
    const placed = await place(ligaya);
    if (!placed.ok) throw new Error(placed.reason);

    const order = await db.order.findUniqueOrThrow({
      where: { id: placed.orderId },
      include: { lines: { orderBy: { nameSnapshot: "asc" } } },
    });
    expect(order).toMatchObject({
      seniorPwdDiscountCents: 1150,
      discountIdKind: "senior",
      discountIdName: "Ligaya Santos",
      discountIdNumber: "OSCA-PSG-01234",
      // 230.00 less 11.50, and 65.00
      subtotalCents: 21850 + 6500,
    });
    expect(
      order.lines.map((l) => [
        l.productId,
        l.unitPriceCents,
        l.seniorPwdDiscountCents,
        l.lineTotalCents,
      ])
    ).toEqual([
      [MILK, 11500, 1150, 21850],
      [SOY, 6500, 0, 6500],
    ]);
  });

  it("counts the week's 5% from Monday in Manila, cancelled Orders left out", async () => {
    await approve(ligaya);
    await fill(ligaya);
    const placed = await place(ligaya);
    if (!placed.ok) throw new Error(placed.reason);

    await fill(ligaya);
    expect((await cartOf(ligaya)).seniorPwd).toEqual({ capLeftCents: 11350 });
    // Sunday 3 Jan, 23:59 Manila is the same week; Monday 00:00 is not.
    expect(
      (await cartOf(ligaya, new Date("2027-01-03T15:59:00Z"))).seniorPwd
    ).toEqual({ capLeftCents: 11350 });
    expect(
      (await cartOf(ligaya, new Date("2027-01-03T16:00:00Z"))).seniorPwd
    ).toEqual({ capLeftCents: 12500 });

    expect(await cancelOrder(ligaya, placed.orderId)).toBe(true);
    expect((await cartOf(ligaya)).seniorPwd).toEqual({ capLeftCents: 12500 });
  });

  it("takes the 5% only from the Orders of the person whose ID it is", async () => {
    await approve(ligaya);
    await fill(ligaya);
    await place(ligaya);
    await approve(paolo);
    await fill(paolo);
    expect((await cartOf(paolo)).seniorPwd).toEqual({ capLeftCents: 12500 });
  });

  it("shows on the receipt, and shrinks with a line packed short", async () => {
    await approve(ligaya);
    await fill(ligaya);
    const placed = await place(ligaya);
    if (!placed.ok) throw new Error(placed.reason);

    const receipt = (await getReceipt(placed.orderNo))!;
    expect(receipt.seniorPwd).toEqual({
      kind: "senior",
      name: "Ligaya Santos",
      number: "OSCA-PSG-01234",
      cents: 1150,
    });
    expect(receipt.lines[0]).toMatchObject({
      amountCents: 21850,
      seniorPwdCents: 1150,
    });

    // One of the two milks was packed: half the line, half its 5%.
    await db.orderLine.updateMany({
      where: { orderId: placed.orderId, productId: MILK },
      data: { fulfilledQty: 1 },
    });
    const short = (await getReceipt(placed.orderNo))!;
    expect(short.lines[0]).toMatchObject({
      amountCents: 10925,
      seniorPwdCents: 575,
    });
    expect(short.seniorPwd?.cents).toBe(575);
    expect(short.totalCents).toBe(10925 + 6500 + receipt.deliveryFeeCents);
  });

  it("lets the Rider carrying it tell staff the ID did not match", async () => {
    await approve(ligaya);
    await fill(ligaya);
    const placed = await place(ligaya);
    if (!placed.ok) throw new Error(placed.reason);

    // Not out with this Rider yet: nothing to report.
    expect(await reportDiscountIdMismatch(placed.orderId, RIDER)).toBe(false);
    await db.order.update({
      where: { id: placed.orderId },
      data: { status: "out_for_delivery", riderId: RIDER },
    });
    expect(await reportDiscountIdMismatch(placed.orderId, RIDER)).toBe(true);
    const notes = await db.orderNote.findMany({
      where: { orderId: placed.orderId },
    });
    expect(notes).toEqual([
      expect.objectContaining({
        staffId: RIDER,
        text: expect.stringContaining("did not match"),
      }),
    ]);
  });
});
