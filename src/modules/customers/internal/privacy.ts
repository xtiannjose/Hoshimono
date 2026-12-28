import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";

// A Customer's data on request (ADR 0020): what this module keeps, and
// how it forgets the person.

export async function customerProfileData(customerId: string) {
  const [profile, addresses, discountId] = await Promise.all([
    db.customer.findUnique({
      where: { id: customerId },
      select: {
        name: true,
        email: true,
        phone: true,
        marketingOptIn: true,
        lang: true,
        referralCode: true,
        createdAt: true,
      },
    }),
    db.address.findMany({
      where: { customerId },
      orderBy: { createdAt: "asc" },
      select: {
        label: true,
        line1: true,
        barangay: true,
        city: true,
        landmark: true,
        notes: true,
        isDefault: true,
      },
    }),
    db.discountId.findUnique({
      where: { customerId },
      select: {
        id: true,
        kind: true,
        nameOnId: true,
        idNumber: true,
        status: true,
        decisionNote: true,
        createdAt: true,
      },
    }),
  ]);
  return {
    profile,
    addresses,
    // The photo is never at a public URL: it opens while signed in (ADR 0026).
    discountId: discountId && {
      ...discountId,
      photo: `/api/discount-ids/${discountId.id}/photo`,
    },
  };
}

/**
 * Empties the Customer row and deletes the addresses. The row stays,
 * because Orders keep pointing at it. Returns how the person was reached
 * and their sign-in, for the other modules to forget too.
 */
export async function eraseCustomerProfile(
  tx: Prisma.TransactionClient,
  customerId: string
) {
  const before = await tx.customer.findUniqueOrThrow({
    where: { id: customerId },
    select: { email: true, phone: true, authUserId: true },
  });
  await tx.address.deleteMany({ where: { customerId } });
  await tx.customer.update({
    where: { id: customerId },
    data: {
      name: "Deleted customer",
      email: null,
      phone: null,
      authUserId: null,
      marketingOptIn: false,
      referralCode: null,
    },
  });
  return before;
}

/** Deletes the Discount ID; returns its photo's key, removed after commit. */
export async function eraseDiscountId(
  tx: Prisma.TransactionClient,
  customerId: string
): Promise<string | null> {
  const row = await tx.discountId.findUnique({
    where: { customerId },
    select: { photoKey: true },
  });
  if (!row) return null;
  await tx.discountId.delete({ where: { customerId } });
  return row.photoKey;
}
