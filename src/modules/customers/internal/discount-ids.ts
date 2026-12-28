import { randomUUID } from "node:crypto";

import { z } from "zod";

import type { Prisma } from "@/generated/prisma/client";
import type {
  DiscountIdKind,
  DiscountIdStatus,
} from "@/generated/prisma/enums";
import { db, type Client } from "@/lib/db";
import { privateStore } from "@/lib/media";
import { photoProblem, toWebp, type PhotoProblem } from "@/lib/photos";
import { isUuid } from "@/lib/uuid";

// Discount IDs (ADR 0026): one per Customer, approved by staff before the
// Senior and PWD Discount applies. The photo is in the private store.

export type DiscountIdView = {
  id: string;
  kind: DiscountIdKind;
  nameOnId: string;
  idNumber: string;
  status: DiscountIdStatus;
  /** Why it was rejected or withdrawn, for the Customer. */
  decisionNote: string;
  /** The version a staff decision is made on. */
  updatedAt: Date;
};

export type DiscountIdField = "kind" | "nameOnId" | "idNumber" | "photo";

/** What is wrong with a field; the shop words it in its language (ADR 0019). */
export type DiscountIdProblem =
  | "invalid"
  | "no_name"
  | "no_number"
  | "too_long"
  | "photo_needed"
  | PhotoProblem;

export type SaveDiscountIdResult =
  | { ok: true }
  | {
      ok: false;
      errors: Partial<Record<DiscountIdField, DiscountIdProblem>>;
    };

const fields = z.object(
  {
    kind: z.enum(["senior", "pwd"], "invalid"),
    nameOnId: z.string("no_name").trim().min(2, "no_name").max(80, "too_long"),
    idNumber: z
      .string("no_number")
      .trim()
      .min(3, "no_number")
      .max(40, "too_long"),
  },
  "invalid"
);

const view = {
  id: true,
  kind: true,
  nameOnId: true,
  idNumber: true,
  status: true,
  decisionNote: true,
  updatedAt: true,
} satisfies Prisma.DiscountIdSelect;

export async function getDiscountId(
  customerId: string
): Promise<DiscountIdView | null> {
  return db.discountId.findUnique({ where: { customerId }, select: view });
}

/** The approved Discount ID, for pricing and the Order's snapshot. */
export async function approvedDiscountId(
  customerId: string,
  client: Client = db
): Promise<Pick<DiscountIdView, "kind" | "nameOnId" | "idNumber"> | null> {
  return client.discountId.findFirst({
    where: { customerId, status: "approved" },
    select: { kind: true, nameOnId: true, idNumber: true },
  });
}

/**
 * Save the Customer's Discount ID. A change sends it back to staff
 * (pending); the first save needs a photo, a later one keeps the old photo
 * unless a new one comes.
 */
export async function saveDiscountId(
  customerId: string,
  input: {
    kind: unknown;
    nameOnId: unknown;
    idNumber: unknown;
    photo: Buffer | null;
  }
): Promise<SaveDiscountIdResult> {
  const parsed = fields.safeParse(input);
  const errors: Partial<Record<DiscountIdField, DiscountIdProblem>> = {};
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = (issue.path[0] ?? "kind") as DiscountIdField;
      errors[field] ??= issue.message as DiscountIdProblem;
    }
  }
  const current = await db.discountId.findUnique({
    where: { customerId },
    select: { photoKey: true, kind: true, nameOnId: true, idNumber: true },
  });
  if (input.photo) {
    const problem = await photoProblem(input.photo);
    if (problem) errors.photo = problem;
  } else if (!current) {
    errors.photo = "photo_needed";
  }
  if (!parsed.success || Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  const data = parsed.data;
  const unchanged =
    current &&
    !input.photo &&
    current.kind === data.kind &&
    current.nameOnId === data.nameOnId &&
    current.idNumber === data.idNumber;
  if (unchanged) return { ok: true };

  let photoKey = current?.photoKey;
  if (input.photo) {
    photoKey = `discount-ids/${customerId}/${randomUUID()}.webp`;
    await privateStore().put(photoKey, await toWebp(input.photo));
  }
  const fresh = {
    ...data,
    photoKey: photoKey!,
    status: "pending" as const,
    decisionNote: "",
    decidedById: null,
    decidedAt: null,
  };
  await db.discountId.upsert({
    where: { customerId },
    create: { customerId, ...fresh },
    update: fresh,
  });
  if (input.photo && current) await privateStore().remove(current.photoKey);
  return { ok: true };
}

// ---------- staff ----------

export type DiscountIdForStaff = DiscountIdView & {
  customer: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
  };
  decidedBy: string | null;
  decidedAt: Date | null;
  createdAt: Date;
};

const staffSelect = {
  ...view,
  customer: { select: { id: true, name: true, email: true, phone: true } },
  decidedBy: { select: { name: true } },
  decidedAt: true,
  createdAt: true,
} satisfies Prisma.DiscountIdSelect;

const forStaff = (
  row: Prisma.DiscountIdGetPayload<{ select: typeof staffSelect }>
): DiscountIdForStaff => ({ ...row, decidedBy: row.decidedBy?.name ?? null });

/** Waiting for staff, oldest first; or the 100 decided last. */
export async function listDiscountIdsForStaff(
  show: "pending" | "decided"
): Promise<DiscountIdForStaff[]> {
  const rows = await db.discountId.findMany({
    where:
      show === "pending"
        ? { status: "pending" }
        : { status: { in: ["approved", "rejected"] } },
    orderBy: show === "pending" ? { updatedAt: "asc" } : { decidedAt: "desc" },
    take: 100,
    select: staffSelect,
  });
  return rows.map(forStaff);
}

export async function getDiscountIdForStaff(
  id: string
): Promise<DiscountIdForStaff | null> {
  if (!isUuid(id)) return null;
  const row = await db.discountId.findUnique({
    where: { id },
    select: staffSelect,
  });
  return row && forStaff(row);
}

export type DecideDiscountIdResult =
  | { ok: true }
  /** The Customer changed it after staff opened it: look again. */
  | { ok: false; reason: "changed" }
  | { ok: false; errors: { note: string } };

/**
 * Approve a Discount ID, or reject it (also to withdraw an approval) with a
 * note the Customer sees. Made on the version staff looked at.
 */
export async function decideDiscountId(
  id: string,
  input: { staffId: string; approve: boolean; note: string; version: Date },
  now = new Date()
): Promise<DecideDiscountIdResult> {
  const note = input.note.trim();
  if (!input.approve && !note) {
    return { ok: false, errors: { note: "Say why, for the Customer." } };
  }
  if (note.length > 300) {
    return { ok: false, errors: { note: "Keep it under 300 letters." } };
  }
  if (!isUuid(id) || Number.isNaN(input.version.getTime())) {
    return { ok: false, reason: "changed" };
  }
  const { count } = await db.discountId.updateMany({
    where: { id, updatedAt: input.version },
    data: {
      status: input.approve ? "approved" : "rejected",
      decisionNote: input.approve ? "" : note,
      decidedById: input.staffId,
      decidedAt: now,
    },
  });
  return count > 0 ? { ok: true } : { ok: false, reason: "changed" };
}

/** The photo, with whose ID it is, for the route that checks who asks. */
export async function discountIdPhoto(
  id: string
): Promise<{ customerId: string; bytes: Buffer } | null> {
  if (!isUuid(id)) return null;
  const row = await db.discountId.findUnique({
    where: { id },
    select: { customerId: true, photoKey: true },
  });
  if (!row) return null;
  const bytes = await privateStore().get(row.photoKey);
  return bytes && { customerId: row.customerId, bytes };
}
