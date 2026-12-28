import { connection } from "next/server";

import { discountIdPhoto } from "@/modules/customers";
import { currentCustomer, getStaff } from "@/modules/identity";

// A Discount ID photo (ADR 0026): sensitive, never at a public URL. Only
// staff who decide Discount IDs and the Customer who sent it may see it.
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/discount-ids/[id]/photo">
) {
  await connection();
  const { id } = await params;
  const notFound = () => new Response("Not found.", { status: 404 });
  const [staff, customer] = await Promise.all([
    getStaff("claims"),
    currentCustomer(),
  ]);
  if (!staff && !customer) return notFound();
  const photo = await discountIdPhoto(id);
  // The same answer for "no such photo" and "not yours", so ids cannot be probed.
  if (!photo || (!staff && customer?.id !== photo.customerId)) {
    return notFound();
  }
  return new Response(new Uint8Array(photo.bytes), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
