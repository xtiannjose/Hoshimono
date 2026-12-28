-- One notice per template, channel and Order, except those named by a ref
-- too: a staff record (ADR 0023) or an Admin Refund (ADR 0025) is told
-- once per refund, and an Order can have several. Before, the second one's
-- log failed after the message went, so each retry sent it again.
DROP INDEX "notifications_template_channel_order_id_key";

CREATE INDEX "notifications_template_channel_order_id_idx" ON "notifications"("template", "channel", "order_id");

-- A partial unique index, which Prisma cannot express.
CREATE UNIQUE INDEX "notifications_template_channel_order_id_key" ON "notifications"("template", "channel", "order_id") WHERE "ref" IS NULL;
