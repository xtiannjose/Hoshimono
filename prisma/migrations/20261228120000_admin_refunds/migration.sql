-- Refunds an Admin sends from the Order page for any reason (ADR 0025
-- point 9). The new reason's index is the next migration: a value added
-- to an enum can be used only once it is committed.
ALTER TYPE "RefundReason" ADD VALUE 'admin';

DROP INDEX "refunds_payment_id_reason_not_claim_key";
