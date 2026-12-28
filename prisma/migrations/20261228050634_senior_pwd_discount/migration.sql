-- Senior and PWD Discount (ADR 0026): Discount IDs, Qualifying Products, the weekly cap,
-- and the discount kept on Orders and Order Lines. CHECK constraints added by hand.

-- CreateEnum
CREATE TYPE "DiscountIdKind" AS ENUM ('senior', 'pwd');

-- CreateEnum
CREATE TYPE "DiscountIdStatus" AS ENUM ('pending', 'approved', 'rejected');

-- AlterTable
ALTER TABLE "categories" ADD COLUMN     "qualifying" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "order_lines" ADD COLUMN     "senior_pwd_discount_cents" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "discount_id_kind" "DiscountIdKind",
ADD COLUMN     "discount_id_name" TEXT,
ADD COLUMN     "discount_id_number" TEXT,
ADD COLUMN     "senior_pwd_discount_cents" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "products" ADD COLUMN     "qualifying" BOOLEAN;

-- CreateTable
CREATE TABLE "discount_settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "weekly_senior_pwd_cap_cents" INTEGER NOT NULL DEFAULT 12500,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "discount_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "discount_ids" (
    "id" UUID NOT NULL,
    "customer_id" UUID NOT NULL,
    "kind" "DiscountIdKind" NOT NULL,
    "name_on_id" TEXT NOT NULL,
    "id_number" TEXT NOT NULL,
    "photo_key" TEXT NOT NULL,
    "status" "DiscountIdStatus" NOT NULL DEFAULT 'pending',
    "decision_note" TEXT NOT NULL DEFAULT '',
    "decided_by_id" UUID,
    "decided_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "discount_ids_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "discount_ids_customer_id_key" ON "discount_ids"("customer_id");

-- CreateIndex
CREATE INDEX "discount_ids_status_updated_at_idx" ON "discount_ids"("status", "updated_at");

-- AddForeignKey
ALTER TABLE "discount_ids" ADD CONSTRAINT "discount_ids_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discount_ids" ADD CONSTRAINT "discount_ids_decided_by_id_fkey" FOREIGN KEY ("decided_by_id") REFERENCES "staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Hand-added
ALTER TABLE "discount_settings"
  ADD CONSTRAINT "discount_settings_one_row_check" CHECK ("id" = 1),
  ADD CONSTRAINT "discount_settings_cap_check" CHECK ("weekly_senior_pwd_cap_cents" >= 0);
ALTER TABLE "orders"
  ADD CONSTRAINT "orders_senior_pwd_discount_check" CHECK ("senior_pwd_discount_cents" >= 0);
ALTER TABLE "order_lines"
  ADD CONSTRAINT "order_lines_senior_pwd_discount_check" CHECK ("senior_pwd_discount_cents" >= 0);
