-- One Refund per Payment and reason, except claims (one each), staff
-- records (ADR 0023) and Admin Refunds (ADR 0025): as many as needed.
CREATE UNIQUE INDEX "refunds_payment_id_reason_not_claim_key" ON "refunds"("payment_id", "reason") WHERE "claim_id" IS NULL AND "reason" NOT IN ('staff', 'admin');
