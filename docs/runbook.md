# Operations runbook

What to do when something goes wrong at Hoshimono. Written for three people:

- **The owner.**
- **The Dispatcher or Admin at the Hub.**
- **The technical person on call.** Only they touch the database, the hosting dashboard or the provider settings.

Every scenario has the same five parts: how you notice, what to check first, the steps, what to tell the Customer, and when to call the technical person.

Status: written 27 Oct 2026 against the code on the latest local branch (Batch 5.5, the checkup and the design pass), and updated 29 Oct for the staff tools of 28 and 29 Oct (ADR 0022 and ADR 0023). Real accounts do not exist yet for PayMongo, the SMS sender, Resend, Vercel, Neon or Sentry. Steps that happen in one of their dashboards are marked **(dashboard only)**. Check them during the PayMongo test-mode run and the go-live setup (Batch 6.3), and fix this page where the real screens differ.

> **Today, the app sends no real email or SMS.** It only has console senders, which write `[email]` and `[sms]` lines to the server log, and a production build refuses to send without a real provider. Everything below about texts and emails assumes Resend and the SMS sender are connected before launch.

## Contents

| If this happens                                                                    | Go to                                                                                                    |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Customer paid but the Order says "Waiting for payment", or they were charged twice | [1. A stuck payment](#1-a-stuck-payment)                                                                 |
| A refund is too much, too little, or stuck in "Refunds to check"                   | [2. A wrong refund](#2-a-wrong-refund)                                                                   |
| Power cut, flood, typhoon, or no Riders                                            | [3. A Hub shutdown](#3-a-hub-shutdown)                                                                   |
| GCash or card down, texts or emails not arriving, the site down                    | [4. A provider outage](#4-a-provider-outage)                                                             |
| Unpaid Orders not cancelling, no new delivery days, no reminders                   | [5. Cron not running](#5-cron-not-running)                                                               |
| A Rider's cash does not match                                                      | [6. A Rider's cash does not match](#6-a-riders-cash-does-not-match)                                      |
| The Customer cannot give the Delivery PIN, or nobody is home                       | [7. Delivery PIN or failed delivery](#7-the-customer-cannot-give-the-delivery-pin-or-the-delivery-fails) |
| Sold something that is not on the shelf, or the count is off                       | [8. Stock is wrong](#8-stock-is-wrong)                                                                   |
| A Customer disputes a Freshness Claim decision                                     | [9. A Freshness Claim dispute](#9-a-freshness-claim-dispute)                                             |
| The database is lost or damaged                                                    | [10. Restoring the database](#10-restoring-the-database)                                                 |

## Before anything goes wrong

Fill this in before launch and keep a printed copy at the Hub.

| Who                                          | Name | Mobile |
| -------------------------------------------- | ---- | ------ |
| Owner                                        |      |        |
| Technical person on call                     |      |        |
| Backup technical person                      |      |        |
| Holds the PayMongo dashboard login           |      |        |
| Holds the Vercel, Neon and SMS sender logins |      |        |
| Hub phone (for texting Customers by hand)    |      |        |

### Who can open which screen

Staff sign in at `/sign-in` and land on `/admin`. The left menu shows only what their role may open.

| Role         | Screens                                                                                                                                                            |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Admin        | Everything, including **Zones and Slots** and the Senior and PWD weekly cap (`/admin/setup`), **Refunds to check** (`/admin/refunds`), **Staff** and **Audit log** |
| Dispatcher   | **Orders**, **Dispatch**, **Cash**, **Stock**, **Daily report**, **Freshness Claims**, **Discount IDs**                                                            |
| Picker       | **Picking**                                                                                                                                                        |
| Rider        | **My deliveries**                                                                                                                                                  |
| Merchandiser | **Products**, **Categories**, **Import and export**, **Promotions**, **Vouchers**                                                                                  |

Only an Admin can close Slots or settle a refund. If no Admin is reachable, call the owner.

### Texting a Customer by hand

Text from the Hub phone when you want the Customer's reply to reach you. The ready-made texts below start with "Hoshimono:" like the app's own texts. Fill in the parts in `<angle brackets>`.

Find the Customer's mobile number on the Order page: open **Orders** (`/admin/orders`), search the Order Number, name, email or mobile, then open the Order. The **Customer** box shows it.

The Order page can also send a text: under **Customer contact**, type it in "Text the Customer" and press **Send the text**. It goes to the number on the Order and is added to the Order's notes.

### Words on screen

**Order status:**

| Status in the code | On screen           |
| ------------------ | ------------------- |
| `pending_payment`  | Waiting for payment |
| `confirmed`        | Confirmed           |
| `picking`          | Picking             |
| `picked`           | Ready for the Rider |
| `out_for_delivery` | On the way          |
| `delivered`        | Delivered           |
| `delivery_failed`  | Delivery failed     |
| `cancelled`        | Cancelled           |

**Payment status:**

| Status in the code   | On screen        |
| -------------------- | ---------------- |
| `unpaid`, `failed`   | Not paid         |
| `paid`               | Paid             |
| `partially_refunded` | Partly refunded  |
| `refunded`           | Refunded         |
| `cod_pending`        | Cash on delivery |
| `cod_collected`      | Cash collected   |

**Refund status** (the **Refunds** box on the Order page):

| Status in the code | On screen       |
| ------------------ | --------------- |
| `pending`          | Waiting to send |
| `sending`          | Sending         |
| `sent`             | Sent            |
| `needs_review`     | Needs a check   |

A refund paid back another way (recorded by staff, or cleared at **Refunds to check**) shows "Paid back: <how>" instead of its status.

### Where the technical person looks

- **Health check:** `GET https://<domain>/api/health` answers `{"ok":true}`. It answers `{"ok":false}` with HTTP 503 when the app cannot reach the database. Point the uptime monitor here.
- **Alerting check:** `GET https://<domain>/api/health?deep=1` also answers 503 when something needs a person, and names it in `problems`: `jobs_behind` (a job due over 10 minutes ago never ran: the cron is not ticking, [section 5](#5-cron-not-running)), `jobs_failed` (a job gave up after 5 tries today), `payment_events_unmatched` (a provider event matched no Payment, [section 1](#1-a-stuck-payment)), `refunds_to_check` (**Refunds to check** has something, [section 2c](#2c-a-refund-in-refunds-to-check)) and `no_open_slot` (no Slot in the next day takes Orders). Point a second monitor here that alerts the technical person.
- **Host logs (dashboard only):** in the Vercel logs, the app's own lines start with:
  - `[payments]`: webhooks and refunds;
  - `[jobs]`: a notice or refund job failed;
  - `[cron]`: a cron step failed;
  - `[checkout]`: a hosted checkout could not open;
  - `[health]`: the database is unreachable.
- **Sentry is not wired in yet.** Errors reach only the host logs.
- **System** (`/admin/system`, Admins): when the cron last ran, every job not done with its last error, a **Try again** button on each job that gave up, and the newest payment events.
- **The database:** use read-only queries first. Useful queries are under each scenario.

---

## 1. A stuck payment

Background (docs/03 section 8, ADR 0003):

- **How an online Order is confirmed:**
  - Checkout places it as "Waiting for payment" and holds its stock and Slot place.
  - The Customer pays on PayMongo's hosted checkout.
  - Only a signed `checkout_session.payment.paid` webhook to `/api/webhooks/paymongo` confirms it. The page the Customer returns to never confirms anything.
- **The Payment Window:**
  - An online Order waits 15 minutes from when it was placed.
  - On the first cron tick after that, the app asks PayMongo to close the checkout, then cancels the Order. Stock and the Slot place go back, and the Order's lines return to the Customer's Cart.
  - If PayMongo refuses to close the checkout because it is paid or a payment is still going through, the app leaves the Order alone and waits for the webhook. **The app never cancels an Order that PayMongo says is paid.**
- **Money after cancellation:** if money arrives after the Order was cancelled, the app refunds all of it on its own (the **Refunds** box shows "Paid after cancellation").

### How you notice

- A Customer says "I paid, but my order still says waiting for payment", or "I paid and my order disappeared and my items are back in my cart."
- A Customer says they were charged twice.
- In **Orders**, an Order shows **Waiting for payment** long after it was placed.
- The technical person sees `[payments] ... paid X, Payment Y expects Z` or `... after its Order closed: refunding it` in the logs.

### Check first

1. Open **Orders** (`/admin/orders`). Search the Order Number or the Customer's mobile, and open the Order.
2. Read the status line at the top, then **History**. The first line shows when the Order was placed.
3. Use this table:

| What you see                                                                                                                    | What it means                                                   | Go to                                                        |
| ------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------ |
| **Confirmed**, Payment: **Paid**                                                                                                | It worked. The Customer may be looking at an old page           | Tell them it is confirmed                                    |
| **Waiting for payment**, under 15 minutes old                                                                                   | Normal. The webhook usually lands in seconds                    | Ask them to wait a few minutes                               |
| **Waiting for payment**, over 20 minutes old                                                                                    | The webhook did not arrive or was refused                       | [1a](#1a-paid-but-still-waiting-for-payment)                 |
| **Cancelled**, History says "Not paid within 15 minutes" or "Payment not finished", **Refunds** shows "Paid after cancellation" | Money arrived after the cancel and is being refunded on its own | [1b](#1b-paid-after-the-payment-window-closed)               |
| **Cancelled**, no refund, Customer says they paid                                                                               | PayMongo may have taken money the app never matched             | [1c](#1c-charged-twice-or-money-the-app-does-not-know-about) |
| Two Orders for the same Customer, both **Paid**                                                                                 | They checked out twice                                          | [1c](#1c-charged-twice-or-money-the-app-does-not-know-about) |

### 1a. Paid, but still "Waiting for payment"

Steps (Dispatcher or Admin):

1. Do not cancel the Order and do not ask the Customer to pay again. **Next step** cannot move or cancel an Order that is "Waiting for payment". The Order page says: "Waiting for the Customer to pay. The payment, or the 15-minute Payment Window, moves it on." The only way to close it by hand is step 4, when PayMongo took a different amount.
2. **(dashboard only)** In the PayMongo dashboard, find the payment by the Order Number, the Customer's email or the amount. We send the Order Number as the checkout's reference and "Hoshimono order SW-..." as its description. An Admin also sees the checkout id on the Order page, under the status line: "In PayMongo: checkout `<id>`". Note whether it is paid and for how much.
3. If PayMongo shows it paid for the Order's amount, an Admin records it on the Order page:
   1. Under **Paid in PayMongo?**, paste the payment id (`pay_...`) into "PayMongo payment id".
   2. Tick "PayMongo shows ₱... paid", then press **Record the payment**. The page says "Recorded."
   3. The Order is confirmed and the Customer gets the confirmation text, as if the webhook had arrived. If the Order had closed meanwhile, the money goes back as a refund instead.
4. If PayMongo shows a different amount, do not record it. The app will never confirm it, so an Admin closes the Order:
   1. **(dashboard only)** Refund that payment in full in the PayMongo dashboard.
   2. On the Order page, under **PayMongo took a different amount?**, type "What happened (for the History)", such as "PayMongo took ₱500.00, refunded in its dashboard".
   3. Tick "I refunded it in PayMongo's dashboard", then press **Cancel the Order**. The page says "Cancelled. The Customer is told, and the items are back in their Cart."
   4. Stock and the Slot place go back. If the right amount arrives later, the app refunds it on its own.
   5. The app's cancel notice says money paid online comes back, but no refund text follows for a dashboard refund. Text the Customer yourself (the second text below).
5. Add an Order Note on the Order page so the next person knows: under **Notes**, type in "Add a note for the team", then press **Add note**.
6. If several Orders are stuck at once, call the technical person too: the webhook is probably failing for everyone.

What the technical person does:

1. Look up the Payment and its Payment Events:

   ```sql
   SELECT p.id, p.method, p.status, p.provider_ref, p.payment_ref,
          p.amount_cents, p.captured_cents, p.refunded_cents
   FROM payments p JOIN orders o ON o.id = p.order_id
   WHERE o.order_no = 'SW-......';

   SELECT provider_event_id, type, received_at, processed_at
   FROM payment_events WHERE payment_id = '<payments.id>'
   ORDER BY received_at;
   ```

2. **No paid event at all.** The webhook never got in.
   - Check the webhook endpoint in the PayMongo dashboard **(dashboard only)**. It should be `https://<domain>/api/webhooks/paymongo` and subscribe to `checkout_session.payment.paid`.
   - Check what the endpoint answers in the host logs. The route returns:

     | Answer                  | Meaning                                                                                                                                                 |
     | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
     | `401 Invalid signature` | `PAYMONGO_WEBHOOK_SECRET` is wrong, or test and live are mixed. An `sk_test_` key only accepts test-mode webhooks, and an `sk_live_` key only live ones |
     | `404`                   | `PAYMENT_PROVIDER` is fine, but `PAYMONGO_SECRET_KEY` or `PAYMONGO_WEBHOOK_SECRET` is missing in this deployment                                        |
     | `500`                   | The app or the database failed. PayMongo should retry                                                                                                   |

   - Fix the setting in the hosting dashboard and redeploy **(dashboard only)**. Then get PayMongo to deliver the event again, if its dashboard can resend events (to confirm in test mode). Once it is delivered, the Order confirms on its own and the Customer gets the confirmation text.
3. **A paid event with `processed_at` empty.** This is a mismatch: PayMongo reported a different amount from the Payment's `amount_cents`, so the app refused to confirm. The log line says `paid X, Payment Y expects Z`.
   - Do not confirm it by hand. An Admin refunds it in the PayMongo dashboard and cancels the Order from the Order page (step 4 above).
4. **The Order cannot be confirmed for another reason.** Use the same two steps: refund in the dashboard, then **Cancel the Order** under **PayMongo took a different amount?**. Tell the Customer to order again.

**Tell the Customer** (while it is being sorted out):

```text
Hoshimono: Hi! We can see your payment for order <Order Number> and we're confirming it on our side now. No need to pay again. We'll text you once it's confirmed. Salamat sa pasensya!
```

If it ends with a refund and a cancel:

```text
Hoshimono: Hi! Sorry po, we couldn't confirm your payment for order <Order Number>, so we cancelled it and are refunding the full <amount> to your <GCash / card>. GCash refunds usually show within a day, cards in a few banking days. Your items are back in your cart if you'd like to order again.
```

### 1b. Paid after the Payment Window closed

The app handles this on its own:

- The Order stays **Cancelled**.
- **Refunds** on the Order page shows "Paid after cancellation" for the full amount.
- The refund job sends it, and the Customer gets the app's text: "Your payment for order ... arrived after the order was cancelled, so we refunded all ₱... to your GCash."

Steps:

1. Open the Order. Check that **Refunds** shows "Paid after cancellation" with **Sent**.
2. If it says **Waiting to send** for more than a few minutes, see [5. Cron not running](#5-cron-not-running).
3. If it says **Needs a check**, see [2c](#2c-a-refund-in-refunds-to-check).
4. The Order's lines went back to the Customer's Cart when it was cancelled, so they can check out again.

**Tell the Customer** (only if they ask before the app's text arrives):

```text
Hoshimono: Hi! Your payment for order <Order Number> came in after the 15 minutes we hold an order, so that order closed. Your <amount> is on its way back to your <GCash / card>. Your items are still in your cart, so you can check out again anytime. Salamat!
```

### 1c. Charged twice, or money the app does not know about

There are two ways this happens:

- **Two Orders.** The Customer checked out twice. Both Orders are real in the app and both are paid.
- **One Order, two PayMongo payments.** The app keeps one hosted checkout per Order. If two open at the same moment, it closes the second at once. If closing it failed and the Customer paid it anyway, that payment's webhook matches no Payment. It is kept as an unmatched Payment Event and is **not refunded on its own**.

Steps:

1. Search **Orders** by the Customer's mobile number. Look for two Orders close together.
2. **Two Orders:** ask the Customer which one to keep. Cancel the other:
   1. Open it, find **Next step**, and choose "Cancel the Order (refunds a paid Order in full)".
   2. Type the reason, such as "Customer checked out twice", then press **Save**.
   3. The full refund is queued and sent on its own, and the Customer gets the refund text.
   4. This works until the Order is delivered: **Confirmed**, **Picking**, **Ready for the Rider**, **On the way** (call the Rider first) or **Delivery failed**.
3. **One Order, but PayMongo shows two payments (dashboard only):** an Admin sees the payment the app knows on the Order page, under the status line: "In PayMongo: checkout `<id>`, payment `<id>`". The other one is the extra, and it is not in the app. Refund it in the PayMongo dashboard. Then add an Order Note with its PayMongo payment id and the amount.

> **Do not use "Record money given back" for this extra payment.** That form counts the refund against the payment the app knows, so the Order would show as refunded while it is still paid. The Order Note is the record.

**Tell the Customer:**

```text
Hoshimono: Hi! You're right, we got two payments for order <Order Number>. We're refunding the extra <amount> to your <GCash / card> today. GCash refunds usually show within a day, cards in a few banking days. Pasensya na po sa abala!
```

### When to call the technical person

- Any Order "Waiting for payment" for more than 20 minutes that PayMongo shows as paid.
- More than one Customer at a time saying they paid but are not confirmed. The webhook is probably failing for everyone: check `PAYMONGO_WEBHOOK_SECRET` and the endpoint first.
- Payment money PayMongo shows that no Order explains. The technical person lists unmatched events:

  ```sql
  SELECT provider_event_id, type, received_at,
         payload->'data'->'attributes'->'data'->>'id' AS checkout_id
  FROM payment_events
  WHERE payment_id IS NULL AND received_at > now() - interval '2 days'
  ORDER BY received_at DESC;
  ```

---

## 2. A wrong refund

Background (ADR 0008, docs/03 section 8):

- **When the app refunds a GCash or card Payment on its own:**

  | Reason (as shown on the Order page) | When                                                             | How much                        |
  | ----------------------------------- | ---------------------------------------------------------------- | ------------------------------- |
  | Paid Order cancelled                | A paid Order is cancelled                                        | All that is left of the payment |
  | Packed less than paid               | Picking finishes and the Final Total is lower than what was paid | The difference                  |
  | Paid after cancellation             | Money arrives after the Order was cancelled                      | All of it                       |
  | Freshness Claim                     | An approved Freshness Claim                                      | The approved amount             |

- **Money given back outside the app:** an Admin records it on the Order page as "Recorded by staff" ([2a](#2a-too-little-was-refunded)). The app sends no money for it. It keeps the record, and texts the Customer only when it was a PayMongo refund.

- **The Final Total follows what was packed.** It is never above the checkout amount: a heavier pack is on Hoshimono.
- **The ledger:**
  - Each refund is recorded first, then sent by a job.
  - There is one refund per Payment and reason, or one per Freshness Claim. Refunds recorded by staff can be as many as were paid back.
  - The database never lets refunds add up to more than was paid.
- **A refund is sent at most once:**
  - If PayMongo clearly says no (a 4xx answer), the job tries again later.
  - If there is no clear answer, the refund becomes `needs_review` and is never resent on its own. A person checks it at **Refunds to check**.
- **PayMongo cannot undo a refund.** It keeps its fee on refunded payments. Refund windows: cards 60 days, GCash 180 days.

### How you notice

- The Customer says the refund was too much, too little, or never came.
- The **Refunds** box on the Order page shows **Needs a check**, or **Waiting to send** for a long time.
- **Refunds to check** (`/admin/refunds`, Admin only) lists something. It is empty when it says "Nothing to check. Every refund went through."

### Check first

1. Open the Order at `/admin/orders/<Order Number>`. Compare:
   - the estimated total and the "Final total, as packed" in the Order details;
   - the **Refunds** box: reason, amount and status.
2. For what each line was charged, open "Delivery receipt to print" (`/admin/print/receipt/<Order Number>`).
3. Most wrong refunds come from picking:
   - **Refund too big:** a typo in "Packed weight (g)", or a line marked **Short** that was really packed.
   - **Refund too small:** **Found all** pressed when items were missing.

### 2a. Too little was refunded

Once the Order is **Delivered**, file a Freshness Claim for the Customer. It works any time after delivery and needs no photo.

1. On the Order page, find **Freshness Claims**.
2. Choose the "Item", set "What was wrong" to Missing, and fill in "How many" and "What the Customer said".
3. Press **File the claim**. The claim's page opens.
4. Approve it there (see [section 9](#9-a-freshness-claim-dispute)). Paid with GCash or card, the money goes back by refund through the normal ledger. Paid in cash, it becomes a Voucher.
5. If that item already has a claim, an Admin gives the difference as a Voucher from the Order page instead (see [section 9](#9-a-freshness-claim-dispute), "Goodwill Voucher"). Paid with GCash or card, an Admin can send it as a refund instead (below, "Send a refund").

**Send a refund** (Admins, GCash or card). Use it for any reason the other tools do not cover: a late delivery, an item missing after its claim, a goodwill gesture.

1. On the Order page, under **Refunds**, open "Send a refund". It shows only while some of an online payment is left to refund.
2. Type "Amount to refund (₱)". The label says how much is left.
3. Fill in "Reason for the refund". It goes in the Order's notes and the audit log, never to the Customer.
4. Tick "A refund cannot be undone" and press **Send the refund**. The page says "Sent to PayMongo. The Customer is told once it goes through."
5. **Refunds** lists it as "Sent by an Admin". An Order Note says "Refunded ₱...: <reason>". The payment shows "Partly refunded", or "Refunded" once nothing is left.
6. When PayMongo confirms, the Customer gets a text and an email: "We refunded ₱... to your GCash for order SW-...". If PayMongo gives no clear answer, the refund waits in **Refunds to check** ([2c](#2c-a-refund-in-refunds-to-check)).
7. It cannot go past what is left: "Up to ₱... is left to refund." A cash Order cannot use it: give the cash back by hand and record it (below).

**Record money given back outside the app** (Admins). Use it after the money went back: a refund made in the PayMongo dashboard, or cash or a GCash transfer by hand.

1. On the Order page, under **Refunds**, open "Record money given back outside the app".
2. Type "Amount given back (₱)".
3. Say how it went back:
   - **Paid with GCash or card:** paste the refund id into "PayMongo refund id, if refunded in its dashboard". Or, if it went back another way, fill in "Or how it was paid back", such as "GCash sent by hand, ref 1234". Fill in only one: with both, the app sends no text.
   - **Cash on delivery:** fill in "How the cash was given back", such as "Cash with the next delivery".
4. Press **Record it**.
   - **A PayMongo refund id:** the page says "Recorded. A PayMongo refund is texted to the Customer; for another way, text them yourself." The Customer gets the app's refund text.
   - **Another way, or a cash Order:** the app sends nothing, so text the Customer yourself. For a cash Order the page says "Recorded. Text the Customer yourself."
5. **Refunds** lists it as "Recorded by staff", with "Paid back: <how>" or the PayMongo refund id. An Order Note says "Recorded ₱... given back: <how>."
   - A GCash or card Order's payment shows "Partly refunded" or "Refunded".
   - A cash Order stays "Cash collected", and the Rider's cash day does not change.
6. It cannot go past what is left: "Up to ₱... is left to give back." Like any refund, it cannot be undone in the app, so record it only after the money went.

**Tell the Customer:**

```text
Hoshimono: Hi! You're right, we refunded <amount> less than we should have for order <Order Number>. We're sending the missing <amount> to your <GCash / card> today. Salamat for telling us!
```

### 2b. Too much was refunded

1. A refund cannot be undone, and **the app cannot charge the Customer again.**
2. The owner decides whether to let it go or to ask the Customer. Letting it go is usual for small amounts.
3. Add an Order Note with the amount and the cause.
4. Tell the Picker what went wrong, such as checking the weight before **Finish picking**.

**Tell the Customer** (only if the owner decides to ask):

```text
Hoshimono: Hi! Small favor po: for order <Order Number> we refunded <amount> more than we should have because of a mistake on our side. If it's okay with you, could you send it back to <GCash number>? No pressure at all, just reply here. Salamat!
```

### 2c. A refund in "Refunds to check"

Each row shows:

- the amount and where it goes ("to GCash" or "to card");
- why, such as "Paid Order cancelled", "Packed less than paid", "Paid after cancellation" or "Freshness Claim";
- the Order Number;
- "PayMongo payment `<id>`";
- either "No clear answer from PayMongo" or "PayMongo keeps refusing it", with the error;
- when it was asked.

Steps (Admin):

1. **(dashboard only)** In the PayMongo dashboard, open that payment id. Look for a refund of that amount made around the "Asked" time.
2. **The refund is there:**
   1. Copy its refund id into "PayMongo refund id (optional)".
   2. Press **It went through**.
   3. The app marks it sent and texts and emails the Customer. Freshness Claim refunds send no second text, because the claim decision already told them.
3. **The refund is not there:** press **It did not: send again**. The job sends it straight away.
4. **"PayMongo keeps refusing it":** read the error.
   - **The payout balance cannot cover it:** wait for the balance to fill, then press **It did not: send again**.
   - **The refund window has passed:** cards allow 60 days, GCash 180 days. It will never go through.
     1. Pay the Customer another way, such as a bank or GCash transfer, or a Voucher from the Order page ([section 9](#9-a-freshness-claim-dispute), "Goodwill Voucher").
     2. Type how you paid into "Or paid back another way: how?", such as "GCash sent by hand, ref 1234". It is required: "Say how it was paid back."
     3. Press **Paid back another way**. It leaves the list. The page says: "Paid back another way, the app sends no refund message: text the Customer from the Order page."
     4. Text the Customer how you paid them.
5. If the screen says "This refund was already settled. Reload.", someone else already answered it.

> **Never press "It did not: send again" without checking the PayMongo dashboard first.** If the first try did go through, a second send refunds the Customer twice.

**Tell the Customer** (while you check):

```text
Hoshimono: Hi! Your <amount> refund for order <Order Number> is taking longer than usual. We're checking it with our payment partner and will text you once it's sent. Salamat sa pasensya!
```

### When to call the technical person

- Several refunds land in **Refunds to check** at once. PayMongo is probably down or the key is wrong: see [4a](#4a-paymongo-gcash-and-card-is-down).
- A refund stays **Waiting to send** or **Sending** for more than 15 minutes. The jobs may not be running: see [5](#5-cron-not-running).
- An Order that is not cancelled shows a "Paid after cancellation" refund. That should not happen: the technical person checks the Order's Payment Events.

---

## 3. A Hub shutdown

Power cut, flood, typhoon, or no Riders. Three things to do, in this order:

1. Stop new Orders.
2. Decide what happens to the Orders already booked.
3. Tell every affected Customer.

### How you notice

- **No power or water at the Hub:** chillers off, roads flooded, or a PAGASA signal for Metro Manila.
- **No Riders:** Riders do not turn up, or **Dispatch** shows "No Riders yet. An admin adds them under Staff, with their mobile number."

### Check first

1. **How long?** Hours, the rest of today, or days.
2. **Which Orders?** Open **Orders**, set "Delivery day" to the day and press **Show**. Do the same for each day affected. Note how many are at each status.
3. **Chilled and frozen stock:** without power, take it off the shelf count as Shrink once you know it is lost (see [8](#8-stock-is-wrong)).

### Steps

**Step 1: stop new Orders (Admin only).**

1. Open **Zones and Slots** (`/admin/setup`) and find **Hub status**.
2. Tell shoppers: type a short notice into "Notice across the shop (blank for none)", such as "Closed Thursday for the typhoon. Orders resume Friday." Set "Show it until", or leave it blank to keep it until you remove it. Press **Save**. Every shop page shows it.
3. **Whole days:** under **Close whole days**, choose "From" and "To", and press **Close these days**. Every Slot on those days takes no more Orders; Orders already booked keep their place.
4. **Part of a day:** scroll to **The next 7 days**. The page says: "Set a Slot to its booked number to close it to new Orders." For each Slot you cannot serve, type the "N booked" number into its box and press **Save**.
   - The Slot then shows as full to every Customer, including one who is holding a place in it at Checkout.
   - It cannot go below what is booked ("N are booked: at least N.").
5. Both ways close only Slots already made, which is today and the next 6 days.
   - For a closure further out, close those days once they are made.
   - Or set that window's capacity to `0` under **Weekly Slot schedule** and press **Save**. That changes **every** future week's Slots made while it stays at 0, so put it back afterwards.
   - Do not press **Remove** on a window for a one-off closure.
6. Reopen a Slot later by typing the old capacity back and pressing **Save**. Clear the notice and press **Save** when you are open again.

Post on the shop's social pages too, if you have them.

**Step 2: decide what happens to booked Orders.** First choose between moving and cancelling:

- **Move it to another Slot.** This is kinder for paid Orders, because a cancel costs the PayMongo fee and makes the Customer pay again.
  1. Agree a new time with the Customer by text or call.
  2. On the Order page, under **Delivery**, choose it in "Deliver in another Slot" and press **Move it**. Only Slots with room are listed.
  3. The page says "Moved, and the Customer is told." The Customer gets a text with the new time.
  4. This works while the Order is still at the Hub: **Confirmed**, **Picking**, **Ready for the Rider** or **Delivery failed**.
- **Cancel, and the Customer orders again.** They can use "Reorder these items" on their order page once Slots reopen. Prices will be today's.

If no Slot has room yet, agree a time and keep the Order as it is, with an Order Note such as "Customer agreed: deliver Sat 10 AM to 12 PM". Nothing in the app cancels a Confirmed Order whose Slot has passed. The Daily report will count it as a late delivery.

Then act on each Order by its status. To cancel, open the Order, choose "Cancel the Order (refunds a paid Order in full)" under **Next step**, type the reason (it goes in the History), and press **Save**.

| Status                       | What you can do                                                                                                                                                                                                                                                                                                                                                              |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Waiting for payment**      | Nothing. If the Customer pays, it becomes Confirmed and you treat it like the next row. If not, it cancels itself after 15 minutes                                                                                                                                                                                                                                           |
| **Confirmed** or **Picking** | Move it to another Slot, or cancel it. For a Picking Order, put the picked items back on the shelf                                                                                                                                                                                                                                                                           |
| **Ready for the Rider**      | Keep it chilled and move it to another Slot, or cancel it. What was picked goes back on the shelf count; put the items back                                                                                                                                                                                                                                                  |
| **On the way**               | The Rider delivers it if safe. If not, call the Rider first: they bring it back to the Hub. Then cancel it from the Order page (the page says "To cancel it, call the Rider first"). What was packed goes back on the shelf count. To deliver it later instead, the Rider presses **Could not deliver**, then **Bring it back** (the Customer gets the "we missed you" text) |
| **Delivery failed**          | Under **Missed: send again or cancel** on **Dispatch**: send it out again later, or move it to another Slot or cancel it from the Order page                                                                                                                                                                                                                                 |

A Rider cannot mark an Order delivered once it is cancelled, so always call them before you cancel an Order On the way.

**Cash on delivery vs paid online, when you cancel:**

|                               | Cash on delivery                                                                                  | Paid with GCash or card                                                                                                                                                   |
| ----------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Money                         | Nothing was taken. The Payment becomes "Not paid"                                                 | The full amount still held is refunded on its own, by the refund job                                                                                                      |
| Customer message from the app | The cancel notice: "We're sorry, we had to cancel order ..." It gives no reason, so text them why | The cancel notice, then the refund: "We refunded ₱... to your GCash for your cancelled order ..."                                                                         |
| Watch for                     | Nothing                                                                                           | If PayMongo is also down, these refunds land in **Refunds to check** ([2c](#2c-a-refund-in-refunds-to-check)). If you can wait, cancel paid Orders after PayMongo is back |

**No Riders:**

1. An Admin can add a stand-in Rider at **Staff** (`/admin/staff`):
   1. Fill in Name, "Email they sign in with", "Mobile (Riders: shown to Customers)", and set Role to Rider.
   2. Press **Add to staff**.
   3. They sign in with that email.
2. The app has no partner delivery (Lalamove, Grab).
3. A Rider who goes off mid-route keeps the Orders they carry until you hand them on:
   1. On **Dispatch**, find the Order under **Out now** and open "Hand to another Rider".
   2. Choose the "New Rider" and press **Hand over**.
   3. The other Rider sees it on **My deliveries**. The PIN stays the same, and the Customer is told who is coming.

### Tell the Customer

Moving the delivery:

```text
Hoshimono: Hi! Sorry po, our Hub can't deliver today because of <the typhoon / a power outage>. Can we bring order <Order Number> on <day> between <time> instead? Reply OK, or tell us a time that works. If you'd rather cancel, reply CANCEL and we'll refund any payment in full. Ingat po!
```

Cancelled, cash on delivery:

```text
Hoshimono: Hi! Sorry po, we had to cancel order <Order Number> because <the typhoon closed our Hub>. You weren't charged anything. Once we're back, you can order the same items in one tap from your order page. Ingat po!
```

Cancelled, paid online (the app sends its own refund text too):

```text
Hoshimono: Hi! Sorry po, we had to cancel order <Order Number> because <the typhoon closed our Hub>. We're refunding the full <amount> to your <GCash / card>, and you'll get a text once it's sent. Ingat po!
```

### When to call the technical person

- You need to close many Slots or days and no Admin is free. Closing Slots is Admin only, and the technical person can do it from the database.
- Paid Orders were cancelled while PayMongo was down. Check **Refunds to check** together afterwards.
- The Hub's internet is down but the site is up. Staff can work from mobile data on their phones; nothing needs the technical person unless the site itself is down ([4d](#4d-the-database-or-hosting-is-down)).

---

## 4. A provider outage

### 4a. PayMongo (GCash and card) is down

**How you notice:**

- Customers see "We couldn't open the payment page. Please try again in a moment." on the pay page.
- **Refunds to check** fills with "No clear answer from PayMongo".
- The PayMongo status page or dashboard reports a problem **(dashboard only)**.

**Can cash on delivery keep going? Yes.** Cash on delivery never calls PayMongo, so Checkout, picking, dispatch and cash all keep working. Cash on delivery limits still apply:

- up to ₱20,000 per Order;
- up to 3 open cash Orders per Customer.

**What happens to online Orders meanwhile:**

- An Order whose checkout never opened cancels itself after 15 minutes, as long as the cron runs. Its lines go back to the Cart.
- Webhooks that PayMongo cannot send now should arrive when it recovers. Those Orders then confirm, or refund themselves if they were already cancelled.
- Refunds sent during the outage get no clear answer, so they become **Needs a check**. Settle each one at **Refunds to check** after PayMongo is back ([2c](#2c-a-refund-in-refunds-to-check)), checking the dashboard first.

**Steps:**

1. Avoid cancelling paid Orders until PayMongo is back, unless you must.
2. For a long outage (an hour or more), an Admin pauses GCash and card:
   1. Open **Zones and Slots** and find **Hub status**.
   2. Tick "Pause GCash and card: cash on delivery only" and press **Save**.
   3. Checkout then offers only cash on delivery. Online Orders already waiting still cancel themselves after 15 minutes, as usual.
   4. Untick it and press **Save** as soon as PayMongo works.

If no Admin can sign in, the technical person can switch online payment off in the hosting dashboard **(dashboard only)**: `PAYMENT_PROVIDER` empty, then redeploy. That also stops the 15-minute job for unpaid Orders, so use it only as a last resort and switch it back soon.

**Tell the Customer** (one who could not pay):

```text
Hoshimono: Hi! Sorry po, GCash and card payments are down on our side right now. Your order <Order Number> isn't paid, so you weren't charged, and it will clear by itself in a few minutes. You can order again with cash on delivery, or try GCash later. Salamat sa pasensya!
```

### 4b. SMS is down

**How you notice:**

- Customers say they did not get their sign-in code, their Delivery PIN or a substitute question.
- The technical person sees `[jobs] order.... failed` with an SMS error in the logs.

**Texts from the Hub phone still work.** They do not go through the SMS sender.

**What stops, and what to do:**

| What                                                  | What happens                                                                                                             | What to do                                                                                                                                                                  |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Sign-in by text code**                              | Codes do not arrive. Each number can ask for 3 codes per 15 minutes                                                      | Tell Customers to sign in with their email link, or Google if it is switched on. Staff sign in by email or Google anyway                                                    |
| **Substitution texts** ("pick a similar item")        | The Customer never hears about the swap. Their 10-minute Substitution Window still runs, and **silence counts as a yes** | Pickers: press **Offer substitute**, then call the Customer from the Hub phone. Under "They answered by phone?" on the line, press **Yes, pack it** or **No, leave it out** |
| **Delivery PIN texts**                                | The Customer may not have the PIN. It is also in their email and on their order page while the Order is "On the way"     | See below                                                                                                                                                                   |
| **Order confirmed, refund and "we missed you" texts** | They retry 4 more times over about 30 minutes, then stop                                                                 | An Admin retries them from **System** once SMS is back (see below)                                                                                                          |

**Delivery PIN when SMS is down:**

1. The Rider asks the Customer to open their order page: `/orders/<Order Number>`, signed in. It shows "Give the Rider this PIN at the door:".
2. If they cannot sign in or find it, the Rider calls the Dispatcher.
3. The Dispatcher checks it is the right person, by name and address on the Order, and uses **Delivered without the PIN** ([section 7](#7-the-customer-cannot-give-the-delivery-pin-or-the-delivery-fails)).

A yes or no given by phone counts the same as the Customer's answer by link.

**Tell the Customer:**

Before a substitute (send or say it, then wait for the answer):

```text
Hoshimono: Hi! We're out of <Product> for order <Order Number>. Is <substitute> at <price> each okay instead? You won't pay more than the original. Reply YES or NO, salamat!
```

At the door, no PIN:

```text
Hoshimono: Hi! Our Rider is at your door with order <Order Number>. Your 4-digit Delivery PIN is on your order page, <tracking link>. Please give it to the Rider. Salamat!
```

### 4c. Email is down

**How you notice:**

- Customers do not get sign-in links or order emails.
- The logs show `[jobs]` failures with an email error.

Order notices still go out by text: the app tries every channel, and the job tries the email again later on its own.

**What stops, and what to do:**

| What                                                                           | What to do                                                                                                                                                                          |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Customer sign-in by email link**                                             | Tell Customers to sign in with a text code                                                                                                                                          |
| **Staff sign-in**                                                              | Staff are linked by email: they sign in with the email link or Google. Staff already signed in stay signed in. Do not sign out until email is back, unless Google sign-in is set up |
| **Order notices**                                                              | Texts still go out. Nothing to do unless SMS is down too ([4b](#4b-sms-is-down))                                                                                                    |
| **Freshness Claim decisions, Cart Reminders, Stock Alerts, Referral Vouchers** | They wait. An Admin retries them from **System** once email is back                                                                                                                 |

### 4d. The database or hosting is down

**How you notice:**

- The site and `/admin` show errors or do not load.
- `/api/health` answers 503 (the database) or nothing (the hosting).
- The uptime monitor alerts.

**What stops:** everything. No Checkout, no staff screens, no webhooks, no cron. PayMongo should keep retrying webhooks and deliver them later (to confirm in test mode).

**Steps at the Hub:**

1. **Picking:** if you printed the day's Pick Sheets (`/admin/print/pick/<Order Number>`), keep picking on paper. Record what was found in the app when it is back.
2. **Riders:** at each door, write down the Order Number, the PIN the Customer says and the cash taken. When the app is back, the Rider enters them at **My deliveries**. The Order is still "On the way" and assigned to them, and the PIN still works.
3. Do not cancel or re-place Orders from memory. Wait for the app.

**What the technical person does:**

1. Check the Vercel and Neon status pages and dashboards **(dashboard only)**.
2. Check `DATABASE_URL` in the hosting settings and the Neon project. A paused or deleted branch looks like an outage.
3. If data is lost or damaged, go to [section 10](#10-restoring-the-database).
4. When it is back:
   1. Run the cron tick by hand once ([section 5](#5-cron-not-running)).
   2. Check **Refunds to check**.
   3. Check for Orders "Waiting for payment" older than 20 minutes ([1a](#1a-paid-but-still-waiting-for-payment)).

**Tell the Customer** (one who asks while it is down):

```text
Hoshimono: Hi! Sorry po, our website is down for a bit and we're fixing it now. Your order <Order Number> is safe and we'll text you an update soon. Salamat sa pasensya!
```

### When to call the technical person

Always, for 4a to 4d. Staff can only work around an outage; the fix is theirs.

Once a provider is back, an Admin retries the notices that gave up: **Try again** on **System** (see [section 5](#5-cron-not-running), "Retry jobs that gave up").

---

## 5. Cron not running

The host calls `GET /api/cron/tick` every minute with the header `Authorization: Bearer <CRON_SECRET>`. Vercel sends it from `vercel.json` once `CRON_SECRET` is set. A missing or wrong secret gets a plain `404 Not found`, so a broken cron looks like nothing at all.

Each tick runs these steps. Each step runs on its own, so one failing does not stop the others:

| Step (name in the reply)          | What it does                                                                       | If the cron stops                                                                                                                         |
| --------------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `holds`                           | Deletes lapsed 10-minute Slot Holds                                                | Harmless: lapsed holds are already ignored when counting places. The table just grows                                                     |
| `slots`                           | Makes Slots from the **Weekly Slot schedule** for today and the next 6 days        | **No new delivery days appear.** Customers see one day fewer each day, and after a week there is nothing to book                          |
| `unpaid`                          | Cancels online Orders unpaid after 15 minutes (the Payment Window)                 | Unpaid Orders stay "Waiting for payment" and keep holding stock and Slot places. The Customer can still pay late, or press "Back to cart" |
| `reminders`                       | Queues Cart Reminders (Cart idle 3 hours to 2 days, Customer agreed to reminders)  | No Cart Reminders                                                                                                                         |
| `stockAlerts`                     | Queues Stock Alerts for Products back in stock, and ends alerts older than 30 days | No Stock Alerts                                                                                                                           |
| `jobs`                            | Runs the jobs outbox: notices and refunds                                          | See below                                                                                                                                 |
| `rateLimits`, `carts`, `doneJobs` | Housekeeping                                                                       | Tables grow                                                                                                                               |

**The jobs outbox when the cron stops:**

- **What still goes out:** most notices and refunds, because the action that queues them also runs due jobs straight away. That covers placing an Order, a webhook, moving an Order, Picking, Dispatch, a claim decision, and settling a refund.
- **What waits for the cron:**
  - retries of anything that failed;
  - Cart Reminders and Stock Alerts;
  - anything queued when no staff action follows, such as a Referral reward after a delivery marked "without the PIN".

### How you notice

- **System** (Admins) says, in red: "It should run every minute: see section 5 of the runbook." **Jobs not done** lists what is waiting, with each job's tries and last error.
- **Orders** with Status "Waiting for payment" shows Orders older than 20 minutes.
- **Zones and Slots**, under **The next 7 days**, ends before 7 days from today.
- Refunds sit at **Waiting to send**.
- Notices arrive late on quiet days.

### Check first

The technical person runs the tick by hand:

```sh
curl -sS -i -H "Authorization: Bearer $CRON_SECRET" https://<domain>/api/cron/tick
```

| Answer                                                                                                              | Meaning                                                                                                             |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `200` with `{"holds":..,"slots":..,"unpaid":..,"reminders":..,"stockAlerts":..,"jobs":{"done":..,"failed":..},...}` | The tick works. The scheduler is not calling it                                                                     |
| `500` with an `errors` object                                                                                       | A step fails. The step name and the start of the error are in the reply, and `[cron] <step> failed:` is in the logs |
| `404 Not found`                                                                                                     | `CRON_SECRET` is missing in the deployment, or differs from the one you sent                                        |

### Steps

The technical person does steps 1 to 4. An Admin can do step 5.

1. **The scheduler is not calling.** In the Vercel project's Cron Jobs page **(dashboard only)**, check:
   - the cron is listed and enabled;
   - the plan allows per-minute crons. docs/03 section 11 says per-minute crons need a paid Vercel plan;
   - it runs on the production deployment.
2. **`404`:** set `CRON_SECRET` in the hosting dashboard and redeploy **(dashboard only)**.
3. **A step fails:** fix the cause from the error. The other steps keep running meanwhile.
4. **Until it is fixed:** call the tick by hand, or from any scheduler that can send the header, at least every few minutes. Every step is safe to repeat.
5. **Retry jobs that gave up.** A job tries 5 times in all, 1, 4, 9 and 16 minutes apart, then stops with its last error. After the cause is fixed:
   1. Open **System** (Admins). Under **Jobs not done**, a job that gave up has a **Try again** button.
   2. Press **Try again** on each one. It runs again from the next cron tick, with all its tries. Its last error stays until it runs.
   3. If the cron is still not running, call the tick by hand once (step 4).

   For many jobs at once, the technical person can use the database instead:

   ```sql
   -- Jobs not done yet, oldest first
   SELECT id, kind, attempts, run_at, left(last_error, 120) AS error
   FROM jobs WHERE done_at IS NULL ORDER BY run_at LIMIT 50;

   -- Let the ones that gave up try again
   UPDATE jobs SET attempts = 0, run_at = now()
   WHERE done_at IS NULL AND attempts >= 5;
   ```

   Then run the tick. Either way, this is safe:
   - each message is logged once sent, so only what is missing goes out;
   - a refund job sends only a refund still waiting to send;
   - a substitute question whose 10 minutes have passed is skipped.

### Tell the Customer

Nothing in general. A Customer whose unpaid Order is still "Waiting for payment" can finish paying or press "Back to cart" on their pay page.

### When to call the technical person

As soon as any of the signs above show. Delivery days run out within a week.

---

## 6. A Rider's cash does not match

How cash works (ADR 0011):

1. **At the door:** the Rider records the cash for each cash on delivery Order at **My deliveries**. The amount is pre-filled with the Final Total. A different amount needs a reason in "If the cash is different, why?".
2. **At day's end:** the Dispatcher counts each Rider's cash at **Cash** (`/admin/cash`) and records the Cash Handover against what the Rider recorded.

### How you notice

- On **Cash**, the count comes out short. After **Record count**, the line reads "Counted ₱... by <name>: ₱... short." instead of ": matches.".
- Or the count comes out over: ": ₱... over."
- Before counting, an Order line on **Cash** shows "(due ₱...: <reason>)". The Rider recorded a different amount from what was due.

### Check first

1. Open **Cash** and pick the "Day", then press **Show**.
   - Each Rider shows "<name>: ₱<recorded> from N Orders" and each Order's cash.
   - The day is the day the Order was **delivered**, Manila time. An Order delivered after midnight is on the next day.
2. Look for Orders with "(due ...)". The Rider already explained those at the door.
3. Weighed Products:
   - The Final Total can be lower than the estimate the Customer was told to prepare.
   - A Customer may have handed over the estimate, and the Rider kept the change by mistake. That shows as **over**.
4. Open the Delivery Receipt for any Order in doubt: `/admin/print/receipt/<Order Number>`, linked from the Order page as "Delivery receipt to print".

### Steps

1. **Count again**, with the Rider present.
2. Ask the Rider about each Order. Common causes:
   - change not given;
   - a Customer short of cash;
   - money kept apart for fuel;
   - a wrong amount typed at the door.
3. **A wrong amount typed at the door:** fix it, before or after you count.
   1. Open "Correct one Order's cash", choose the "Order", and type the right "Cash taken (₱)" and "Why it changes".
   2. Press **Save the correction**.
   3. If the day is already counted, the count's recorded total follows, so the short or over line updates on its own.
   4. It cannot go below cash already given back to the Customer: "₱... was given back: enter at least that."
4. **Record the count.**
   1. Type "Cash counted (₱)".
   2. If cash is missing, the note is required: "₱... is missing. Say what happened." Write what you found.
   3. Press **Record count**.
5. **The count was wrong:** open "Correct the count" under the Rider's count. Type the right "Cash counted (₱)" and "Why it changes", then press **Save the correction**.
6. **A Customer underpaid:** contact them (text below). If they pay later, add an Order Note.
7. **A Customer overpaid**, such as handing over the estimate: return the difference on the next delivery or by GCash transfer, or an Admin gives a Voucher from the Order page ([section 9](#9-a-freshness-claim-dispute), "Goodwill Voucher").
8. **Once the money is given back** (not a Voucher), an Admin records it on the Order page:
   1. Under **Refunds**, open "Record money given back outside the app".
   2. Type "Amount given back (₱)" and "How the cash was given back", such as "Cash with the next delivery".
   3. Press **Record it**. The page says "Recorded. Text the Customer yourself."
   4. It adds an Order Note. The Order stays "Cash collected", and the Rider's cash day and its count do not change.

### Tell the Customer

Underpaid:

```text
Hoshimono: Hi! Quick check po on order <Order Number>: our count shows we received <amount received> but the total was <amount due>. Could we have missed something at the door? Just reply here and we'll sort it out. Salamat!
```

Overpaid:

```text
Hoshimono: Hi! We owe you <amount> from order <Order Number>: you paid a bit more than your final total. We'll <give it back with your next delivery / send it to your GCash>. Salamat for your patience!
```

### When to call the technical person

- The same Rider is short several days in a row. That is the owner's call, not a technical one.

---

## 7. The Customer cannot give the Delivery PIN, or the delivery fails

How the Delivery PIN works (ADR 0011):

- **When the Order leaves the Hub:** the Customer gets a 4-digit Delivery PIN by text and email. It is also on their order page, `/orders/<Order Number>`, while the Order is "On the way".
- **A new PIN each time:** every time an Order goes out, it gets a new PIN and a new text.
- **Who sees the PIN:** the Rider cannot see it, and staff screens do not show it.
- **Wrong PINs:** after 5 wrong PINs the Rider sees "Too many tries. Call the Dispatcher."

### How you notice

- The Rider calls from the door.
- **My deliveries** shows "That PIN is not right. N tries left." or "Too many tries. Call the Dispatcher."
- Nobody answers the door.

### Check first

1. Ask the Rider to press **Call <first name>** on **My deliveries** to reach the Customer.
2. Ask the Customer to check the latest text from Hoshimono, their email, or their order page. If the Order went out twice, only the newest PIN works.

### Steps

**The PIN cannot be used** (the Customer cannot find it, or the Rider is locked out). The Dispatcher does this:

1. On the phone, check it is the right person: their name and the address on the Order.
2. Open **Dispatch** (`/admin/dispatch`) and find the Order under **Out now**.
3. Open **Delivered without the PIN**. Fill in "Why was the PIN not used?", such as "Customer's phone dead, ID checked by Rider".
4. For a cash Order, check "Cash received (₱)" with the Rider.
5. Press **Mark delivered**. The reason goes in the Order's History and the audit log.

If the cash is different from what was due, say why in "If the cash is different, why?" on the same form.

**Nobody home, or the delivery cannot be made:**

1. The Rider, on **My deliveries**, opens **Could not deliver**.
2. Under "What happened?", they choose:
   - No one home;
   - Could not reach by phone;
   - Wrong or unclear address;
   - Customer refused.
3. They add "More detail (optional)" and press **Bring it back**.
4. The Order becomes "Delivery failed". The app texts and emails the Customer: "Sorry, we could not deliver order ... We will call you to arrange another try." **So someone must call them.**
5. The Dispatcher, on **Dispatch** under **Missed: send again or cancel**, does one of these:
   - **Send it again:** choose a Rider and press **Send out again**. The Customer gets a new PIN.
   - **Cancel it:** follow "Cancel it from the Order page", choose "Cancel the Order (refunds a paid Order in full)", type the reason and press **Save**.
     - A paid Order is refunded all that is left.
     - A cash Order owes nothing.
     - The items go back on the shelf count.
6. **Wrong address:** call the Customer before sending it out again.
   - **Another of their saved addresses:** on the Order page, under **Delivery**, choose it in "Deliver to another of their addresses" and press **Change the address**. It works for any address the same Hub delivers to, in any of its Zones. The page says "Changed. The Delivery Fee stays as placed."
   - **An address they have not saved** (Dispatchers and Admins): type it in for them.
     1. Under **Delivery**, open "Or type a new address they give you".
     2. Fill in "House or unit number and street", "City", "Barangay" and "Landmark". "City" lists only the cities a Zone delivers to.
     3. "Name for it" starts as "Other". Change it if the Customer names it, such as "Office".
     4. Press **Save and deliver there**. The page says "Saved to their addresses. The Delivery Fee stays as placed." The Customer finds it among their addresses next time.
     5. If the page says "The Customer has 10 addresses: change to one of them.", choose one of their saved addresses as above.
   - **Only another Hub delivers there:** the page says "Another Hub delivers there: cancel, and the Customer orders again." For a typed address: "Saved to their addresses, but another Hub delivers there: cancel, and the Customer orders again."
   - **The same address, a better landmark:** add an Order Note. The Rider sees it on **My deliveries**, under "From the Hub".
   - The address can change only while the Order is at the Hub: **Confirmed**, **Picking**, **Ready for the Rider** or **Delivery failed**.

### Tell the Customer

At the door, no PIN:

```text
Hoshimono: Hi! Our Rider is at your door with order <Order Number>. Your 4-digit Delivery PIN is in our last text, your email, or your order page: <tracking link>. Please give it to the Rider. Salamat!
```

After a missed delivery (after you call, or if they do not pick up):

```text
Hoshimono: Hi! Sorry we missed you today. Can we bring order <Order Number> on <day> between <time>? Reply OK or tell us a time that works. You'll get a new Delivery PIN by text when it leaves our Hub.
```

### When to call the technical person

- Never for a normal missed delivery.
- Only if **Mark delivered** or **Delivered** keeps failing with "This Order is not out for delivery." while the Order page says "On the way". Someone else may have moved it; reload first.

---

## 8. Stock is wrong

How stock works (ADR 0012, docs/03 section 9):

- **The numbers:** the shelf count (`on_hand`) minus what Orders reserved is what can be sold ("Free").
- **Checkout** reserves stock.
- **Finish picking** takes what was packed off the shelf count.
- **Cancelling after picking** puts it back.
- **Stock screens** are for Admins and Dispatchers: **Stock** (`/admin/stock`).

### How you notice

- The Picker cannot find a Product the app sold.
- A Product shows "Free" stock that is not on the shelf, or shows sold out while the shelf is full.
- **Stock** with "Only what is low" ticked shows unexpected Products.
- **Stock** shows a red "N short" tag: Orders reserved more than is on the shelf.

### Check first

1. Open **Stock**, search "Product or brand", and press **Show**. Read "On the shelf", "Reserved", "Free" and "Low at".
2. Open the Product. **Latest movements** shows every change:
   - Received;
   - Reserved for an Order;
   - Reservation released;
   - Picked;
   - Shrink;
   - Count;
   - Back from a cancelled Order.

### Steps

**Sold something not on the shelf:**

1. **Picker:** at the line, press **Short**, type "How many found?" (0 if none) and press **Save**. Then follow the line's Substitution Preference:
   - "If missing: a similar item (they can say no)": choose under "Offer instead (they have 10 minutes to say no)" and press **Offer substitute**.
   - "If missing: only <their choice>": press **Use their choice: <name>**.
   - "If missing: no substitute": nothing more to do.
   - Weighed Products are never substituted: press **None left: short**.
2. The Customer is not charged for what is missing. The Final Total leaves it out. If they paid online, the difference is refunded when picking finishes.
3. **Dispatcher:** fix the count on the Product's page (below), so it stops selling.

**Fix the count after a physical count:**

1. Open the Product from **Stock**.
2. Under **After a physical count**, type "How many are on the shelf", add a "Note (optional)", and press **Set the count**. Type what is really there, even if it is fewer than Orders have reserved.
3. If the shelf has fewer than what is reserved:
   1. "Free" becomes 0 and the Product stops selling.
   2. **Stock** shows a red "N short" tag on the Product, and its page says "N more reserved than on the shelf: some Orders will come up short. Pickers mark them Short."
   3. When the Pickers pick those Orders, they mark the missing lines **Short**. The count settles as they pick, and never goes below 0.

**Other fixes:**

| What happened                       | Where                        | Fill in                                                  | Press              |
| ----------------------------------- | ---------------------------- | -------------------------------------------------------- | ------------------ |
| A supplier delivered                | **Received from a supplier** | "How many came in", "Delivery receipt number (optional)" | **Add to stock**   |
| Spoiled, broken or missing (Shrink) | **Spoiled, damaged or lost** | "How many to take off", "What happened"                  | **Take off stock** |

Shrink cannot take reserved stock: "Only N are not reserved for Orders."

**To hide a Product completely:** an Admin or Merchandiser opens **Products**, sets its Status to "Draft" and presses **Save changes**. "In the shop" brings it back.

### Tell the Customer

The app does not text about short lines. The Final Total on their order page shows it. For a big short, text them:

```text
Hoshimono: Hi! Sorry po, we ran out of <Product> for order <Order Number>, so we left it out and you won't pay for it. <If paid online: The difference goes back to your GCash / card once we finish packing.> Salamat for understanding!
```

### When to call the technical person

- Stock numbers that the movements do not explain, or an error when saving a count. The database has a check that `reserved` never goes below 0, and an accounting bug surfaces as an error.

---

## 9. A Freshness Claim dispute

How Freshness Claims work (ADR 0016):

- **Filing:** a Customer reports a delivered Order Line within 24 hours of delivery, from their order page.
  - One claim per line.
  - A photo is required for "Spoiled or not fresh" and "Damaged".
  - Admins and Dispatchers can also file one for a Customer who called or wrote in, from the Order page, any time after delivery and with no photo (ADR 0022).
- **The value:** the server works out what the claim is worth. The Customer never types an amount.
- **Review:** Admins and Dispatchers review every claim at **Freshness Claims** (`/admin/claims`).
- **Paying back:**
  - Paid with GCash or card: a refund, through the refund ledger.
  - Paid in cash, or nothing left to refund: a personal Voucher ("CREDIT..."), no minimum spend, for 90 days.
- **The decision message:** the Customer gets it by email, or by text if they have no email.

### How you notice

- A claim waits under **To review**.
- Or a Customer disputes a decision: "you rejected it", "you approved too little", or "I couldn't report it in time".

### Check first

1. Open **Freshness Claims**:
   - **To review** shows open claims, oldest first.
   - **Decided** shows past ones, with who decided and any note.
2. On the claim, read:
   - the Product and the reason ("Spoiled or not fresh", "Damaged", "Missing" or "Wrong item");
   - **Claimed**: how many, or "The whole pack" for a Weighed Product;
   - **Worth**;
   - **Status**: "Waiting for review", "Approved" or "Not approved";
   - the Customer's note and photos.
3. Open the Order from the link. Check what was packed, any Substitution, and the History.

### Steps

**Deciding a claim:**

- **Approve:**
  1. Keep "Amount (₱)" as it is, or lower it. It can be at most what it is worth: "Approve up to ₱...".
  2. If you lower it, say why in "Note to the Customer (optional)".
  3. Press **Approve and pay back**. The box above the button says how the money goes back.
- **Reject:**
  1. Write "Why, for the Customer". It is required.
  2. Press **Reject**.
- **A claim is decided once.** A second reviewer sees "Someone already decided this claim." A rejected claim can be reopened (below); an approved one is paid and final.
- An approved refund then follows the refund ledger. If it lands in **Refunds to check**, settle it there ([2c](#2c-a-refund-in-refunds-to-check)).

**The Customer disputes a decision, or missed the 24 hours:**

1. Listen, and ask for photos by text if there are none.
2. The owner, or whoever they name, decides whether to give more.
3. **They missed the 24 hours, or called or wrote in instead:** file the claim for them.
   1. Open the Order (it must be **Delivered**) and find **Freshness Claims**. It lists the Order's claims, each linked to its page.
   2. Choose the "Item". Each shows "up to N, ₱amount".
   3. Choose "What was wrong": Spoiled or not fresh, Damaged, Missing or Wrong item.
   4. Fill in "How many" (a weighed item is claimed whole) and "What the Customer said".
   5. Press **File the claim**. The claim's page opens. Approve or reject it as above.
4. **It was rejected, and they showed more:** open the claim from **Freshness Claims** (under **Decided**) and press **Reopen for another look**. It goes back to "Waiting for review". Approve it as above. The Customer gets the new decision's message too.
5. **It was approved, but for too little:** an approved claim cannot be reopened, because it is already paid. Give the rest as a goodwill Voucher (below).
6. **Keep the rejection:** reply kindly with the reason. The claim stays as decided.

**Goodwill Voucher** (Admins):

1. On the Order page, under **Customer contact**, type the "Voucher amount (₱)", up to ₱2,000, and "Why".
2. Press **Give the Voucher**. The page says "Given, and the Customer is told."
3. The Customer gets the code by text and email. It is for them only, with no minimum spend, for 90 days. The reason goes in the Order's notes.

> **Not possible in the app yet:** changing an approved claim. To give more to GCash or the card than the claim gave, an Admin sends a refund from the Order page ([2a](#2a-too-little-was-refunded), "Send a refund").

### Tell the Customer

Giving a goodwill Voucher:

```text
Hoshimono: Hi <name>! We looked at your report on <Product> from order <Order Number> again. Pasensya na po. Here's <amount> off your next order: use code <CODE> until <date>, no minimum spend. Salamat for telling us, it helps us pick better.
```

Keeping a rejection:

```text
Hoshimono: Hi <name>! We looked at your report on <Product> from order <Order Number> again. <Reason, such as: the photo shows the pack sealed and within its date>. We can't approve this one, but we've told our Pickers to double-check this item. Salamat for understanding.
```

### When to call the technical person

- A claim's photos do not load.
- An approved claim has no refund and no Voucher.

---

## 10. Restoring the database

How to back up and restore the database, and how often to rehearse it, is in [backup-restore.md](backup-restore.md). Only the technical person restores, and only after the owner agrees.

After a restore, data written since the backup is gone. Before reopening:

1. Run the cron tick by hand ([section 5](#5-cron-not-running)).
2. Check **Refunds to check**.
3. Check Orders "Waiting for payment" older than 20 minutes ([1a](#1a-paid-but-still-waiting-for-payment)).
4. Compare recent PayMongo payments **(dashboard only)** with the Orders in the app.

---

## Tools added on 28 and 29 Oct 2026

The steps above use these tools. This is the quick list.

| Situation                                                                                                                                                            | Where                                                                                                                | What it does                                                                                                                                                                                                                                                                          |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PayMongo shows an Order paid, but it still waits ([1a](#1a-paid-but-still-waiting-for-payment))                                                                      | Order page, **Paid in PayMongo?** (Admins)                                                                           | Records the payment the way a verified webhook would: the Order is confirmed, or, if it had closed, the money goes back as a refund                                                                                                                                                   |
| Make up for a bad Order                                                                                                                                              | Order page, **Customer contact**, Voucher (Admins)                                                                   | A personal Voucher up to ₱2,000, and a text and email with the code                                                                                                                                                                                                                   |
| Tell the Customer something                                                                                                                                          | Order page, **Text the Customer**                                                                                    | Texts their number on the Order; the text goes in the notes                                                                                                                                                                                                                           |
| Cancel an Order packed and ready                                                                                                                                     | Order page, **Next step**, Cancel                                                                                    | What was picked goes back on the shelf; the Customer is told; a paid Order is refunded                                                                                                                                                                                                |
| Deliver later, or to another address                                                                                                                                 | Order page, **Delivery**                                                                                             | Moves it to another Slot with room (the Customer gets the new time), or to another saved address (in another Zone since 29 Oct)                                                                                                                                                       |
| A Rider cannot finish the round                                                                                                                                      | **Dispatch**, **Out now**, "Hand to another Rider"                                                                   | The other Rider takes it; the PIN stays; the Customer is told who is coming                                                                                                                                                                                                           |
| The Customer answered a substitute by phone                                                                                                                          | **Picking**, the line's "They answered by phone?"                                                                    | Same as their answer by link                                                                                                                                                                                                                                                          |
| Cash recorded wrong                                                                                                                                                  | **Cash**: "Correct one Order's cash", and "Correct the count" once counted                                           | Saves the right amount and why                                                                                                                                                                                                                                                        |
| Close the Hub, or take cash only                                                                                                                                     | **Zones and Slots**, **Hub status** (Admins)                                                                         | A notice on every shop page until a time you choose; GCash and card off (unpaid Orders still expire); whole days closed to new Orders                                                                                                                                                 |
| Is the cron running? What failed?                                                                                                                                    | **System** (Admins)                                                                                                  | When the cron last ran, every job not done with its last error, and the newest payment events                                                                                                                                                                                         |
| Cancel an Order On the way (29 Oct) ([3](#3-a-hub-shutdown))                                                                                                         | Order page, **Next step**, "Cancel the Order (refunds a paid Order in full)", with a Reason                          | Call the Rider first: they bring it back. What was picked goes back on the shelf; cash becomes "Not paid", a paid Order is refunded in full; the Customer gets the cancel notice. The Rider can no longer mark it delivered                                                           |
| A Customer called or wrote in about a delivered item (29 Oct) ([9](#9-a-freshness-claim-dispute))                                                                    | Order page of a Delivered Order, **Freshness Claims**, **File the claim** (Admins and Dispatchers)                   | Files a claim any time after delivery, no photo; it opens on its own page to approve or reject. Audited as `file_for_customer`                                                                                                                                                        |
| A rejected claim deserves another look (29 Oct) ([9](#9-a-freshness-claim-dispute))                                                                                  | The claim's page, **Reopen for another look**                                                                        | Back to "Waiting for review", to approve; the Customer gets the new decision too. An approved claim cannot be reopened                                                                                                                                                                |
| The shelf has fewer than Orders reserved (29 Oct) ([8](#8-stock-is-wrong))                                                                                           | **Stock**, the Product, **After a physical count**                                                                   | Takes any number. The Product stops selling, **Stock** shows "N short", and the count settles as Pickers mark those lines Short                                                                                                                                                       |
| Deliver to an address in another Zone (29 Oct) ([7](#7-the-customer-cannot-give-the-delivery-pin-or-the-delivery-fails))                                             | Order page, **Delivery**, **Change the address**                                                                     | Any saved address the same Hub delivers to; the Delivery Fee stays as placed. Another Hub is refused                                                                                                                                                                                  |
| Find an Order's payment in PayMongo (29 Oct) ([1c](#1c-charged-twice-or-money-the-app-does-not-know-about))                                                          | Order page, under the status line, and **Refunds** (Admins)                                                          | "In PayMongo: checkout `<id>`, payment `<id>`", and each sent refund's PayMongo refund id                                                                                                                                                                                             |
| Money given back outside the app: a PayMongo dashboard refund, cash or a transfer (29 Oct) ([2a](#2a-too-little-was-refunded), [6](#6-a-riders-cash-does-not-match)) | Order page, **Refunds**, "Record money given back outside the app", **Record it** (Admins)                           | Records it as "Recorded by staff", never past what is left, with an Order Note. A PayMongo refund id gets the app's refund text; another way gets none, so text the Customer. A cash Order stays "Cash collected" and the Rider's cash day is unchanged. Audited as `refund_recorded` |
| Give money back to GCash or the card for any reason (28 Dec) ([2a](#2a-too-little-was-refunded))                                                                     | Order page, **Refunds**, "Send a refund", **Send the refund** (Admins)                                               | Sends it through PayMongo, up to what is left; the reason goes in the notes. The Customer is told once PayMongo confirms                                                                                                                                                              |
| A refund to check was paid back another way (29 Oct) ([2c](#2c-a-refund-in-refunds-to-check))                                                                        | **Refunds to check**, "Or paid back another way: how?", **Paid back another way**                                    | Clears it with how it was paid, and the app sends no refund message: text the Customer. **It went through** and **It did not: send again** work as before. Audited as `refund_paid_elsewhere`                                                                                         |
| Fix one Order's cash after the day is counted (29 Oct) ([6](#6-a-riders-cash-does-not-match))                                                                        | **Cash**, "Correct one Order's cash"                                                                                 | The count's recorded total follows, so the short or over line updates. Never below what was given back                                                                                                                                                                                |
| PayMongo took a different amount (29 Oct) ([1a](#1a-paid-but-still-waiting-for-payment))                                                                             | Order page of an Order "Waiting for payment", **PayMongo took a different amount?**, **Cancel the Order** (Admins)   | After you refund it in the PayMongo dashboard: cancels it, with what happened in the History. The Customer is told and the items go back to their Cart. The right amount arriving later is refunded on its own                                                                        |
| A new address given by phone (29 Oct) ([7](#7-the-customer-cannot-give-the-delivery-pin-or-the-delivery-fails))                                                      | Order page, **Delivery**, "Or type a new address they give you", **Save and deliver there** (Dispatchers and Admins) | Saves it to the Customer's addresses and delivers there; the Delivery Fee stays as placed. Another Hub's area is saved but refused                                                                                                                                                    |
| A job gave up (29 Oct) ([5](#5-cron-not-running))                                                                                                                    | **System**, **Try again** (Admins)                                                                                   | Runs it again from the next cron tick, with all its tries. Audited as `retry`                                                                                                                                                                                                         |

## Things the app cannot do yet

Listed where they come up above. Collected here for the backlog:

1. Error alerts: Sentry is not wired in. Until it is, the alerting check (`/api/health?deep=1`, see "Where the technical person looks") names failed jobs, a stopped cron, unmatched payment events, refunds to check and full Slots.
2. Charge a Customer more after checkout, or take back a refund ([2b](#2b-too-much-was-refunded)).
3. Change an Order's Hub (cancel, and the Customer orders again) ([7](#7-the-customer-cannot-give-the-delivery-pin-or-the-delivery-fails)).
4. Record a second PayMongo payment for one Order, or its refund. The app knows one payment per Order, so the extra one stays in an Order Note ([1c](#1c-charged-twice-or-money-the-app-does-not-know-about)).
