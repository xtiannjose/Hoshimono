import type {
  DiscountIdKind,
  DiscountIdStatus,
} from "@/generated/prisma/enums";

export const KIND: Record<DiscountIdKind, string> = {
  senior: "Senior Citizen ID",
  pwd: "PWD ID",
};

export const STATUS: Record<DiscountIdStatus, string> = {
  pending: "Waiting",
  approved: "Approved",
  rejected: "Rejected",
};
