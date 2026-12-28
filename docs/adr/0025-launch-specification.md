---
status: accepted
---

# Launch specification

Before the PRD was rewritten as v1.0, the owner settled every open product and launch question on 2026-12-28, in two rounds of questions (28 in all, Claude's recommendation accepted on each). This ADR keeps them in one place. A point marked _to confirm_ is the owner's plan until the accountant or the lawyer answers; if they answer differently, a later ADR changes that point. This ADR amends [ADR 0016](0016-freshness-claims.md) point 4. It answers items 1, 3 and 4 of [ADR 0007](0007-pricing-rules-ahead-and-tax-to-confirm.md) on the owner's side and replaces that ADR's "Decided ahead" point 4.

## Decision

**Scope**

1. Metro Manila; English and Filipino; prices in PHP with VAT included; one Hub at launch on a model built for many; cash on delivery, GCash and card. Not at launch: third-party sellers, a native app, alcohol, tobacco and prescription items (alcohol needs age checks at the door and a liquor permit), scheduled repeat Orders, other currencies.

**Business and tax**

2. The business registers as a One Person Corporation (SEC), _to confirm with the accountant_. Its registration numbers go in `src/config/legal.ts` once they exist.
3. VAT-registered from launch, _to confirm_. At the PRD goal of 200 Orders a day (about ₱300,000 at ₱1,500 a basket) the ₱3M yearly threshold passes in about 10 days, and prices are already VAT-inclusive with the VAT split on every receipt. The accountant still confirms the Tax Class per Category (ADR 0007 item 2).

**Hub and delivery**

4. One Hub in Pasig, around Ortigas Avenue Extension; the site is not chosen yet. Three Zones, as seeded: Pasig and Mandaluyong; Makati and Taguig; Quezon City South (Ugong Norte, Bagumbayan, Libis, Blue Ridge A).
5. Each Zone keeps its own Delivery Fee, Free-Delivery Threshold and Order Minimum; the PRD's flat ₱59 is dropped. The seeded amounts are the starting values (fees ₱49, ₱69, ₱79; free from ₱1,500, ₱2,000, ₱2,500; minimums ₱500, ₱700, ₱800), reviewed after the first 4 weeks of Orders. A farther Zone carries a higher minimum so one trip pays for itself.
6. Slots every day from 8 AM to 8 PM Manila time, six 2-hour windows, bookable 7 days ahead and the same day until the Slot Cutoff. 8 Orders per Slot for the soft launch (2 or 3 Riders, about 4 to 5 drops each per window). The goal of 200 a day needs about 35 per Slot and 7 or 8 Riders. Staff set capacity in the admin.
7. Our own contracted Riders, not a delivery partner app: a partner cannot use the Delivery PIN or the per-Rider cash count ([ADR 0011](0011-dispatch-pin-and-cash.md)). Partners stay an option for overflow later.
8. The limits in the code are policy: Slot Hold 10 minutes; Slot Cutoff 90 minutes; Payment Window 15 minutes; Substitution Window 10 minutes, silence counting as a yes; cash on delivery at most 3 open Orders and ₱20,000 an Order; Freshness Claims within 24 hours; one Cart Reminder 3 hours after the last change, with consent; Referral ₱100 for each side, ₱500 minimum, 60 days; Stock Alerts end after 30 days.

**Money**

9. An Admin can send a Refund from the Order page for any reason, with a written reason, never more than is left of the payment. It replaces refunding in PayMongo's dashboard and recording it by hand (runbook, "Things the app cannot do yet", item 4). Built 28 Dec on `feat/admin-refund`: a refund reason `admin`, any number per payment; GCash and card only (cash goes back by hand with the ADR 0023 tool); the reason stays in an Order Note and the audit log, and the Customer gets the usual refund message.
10. A Customer is never charged more after Checkout: one payment per Order, and Hoshimono absorbs any shortfall. This is the promise of [ADR 0008](0008-weighed-items-online-and-refunds.md).
11. An Order never moves to another Hub while there is one Hub: staff cancel it and the Customer orders again. A second payment on one Order stays manual: staff refund it in PayMongo's dashboard and keep an Order Note.
12. **Amends ADR 0016 point 4.** An approved Freshness Claim on a cash Order is paid back the way the Customer chose when filing: a Voucher, as today, or a GCash or bank transfer to the number they typed. Staff send a transfer within 2 working days, record it with the tool of [ADR 0023](0023-money-given-back-outside-the-app.md), and the Customer is told. A Voucher-only rule risks trouble under RA 7394. Not built yet.

**Senior and PWD Discount**

13. In launch scope, built ahead of the answers as ADR 0007's rules were, _to confirm with the accountant and the lawyer_: 5% off Qualifying Products, the basic necessities and prime commodities of JAO 24-02. The roadmap's earlier "20% and VAT exemption" is, as we read the law, the rule for medicines and restaurants, not groceries.
14. Only a signed-in Customer with an approved Discount ID gets it, never a guest. The Customer saves the ID once (name on the ID, ID number, a photo); staff approve it. The Rider asks to see the ID at the door. If it does not match, the price does not change at the door (point 10); staff get an Order Note and review the account.
15. Merchandisers mark Qualifying Products per Category, with a per-Product override. The weekly cap is set in the admin; its default is the JAO 24-02 figure as we read it, ₱125 off ₱2,500 of purchases a week, counted per Customer from Monday to Sunday, Manila time.
16. On each qualifying line the Customer gets the Promotion or the 5%, whichever saves more, never both. A Voucher on the Order still applies.

**Providers**

17. Semaphore for SMS (Philippine sender ID, cheaper per text); Google Maps Platform for the Address pin (Places autocomplete, the best barangay coverage in Metro Manila); Cloudflare R2 for photos (`MediaStore` is shaped for it); Resend for email. The domain is `hoshimono.ph`, with `hoshimono.com` redirecting to it, if both are free.

**Support and launch**

18. Support by phone (calls and texts) and email, daily from 7 AM to 9 PM, an hour either side of the Slots; Messenger once the Facebook page exists, Viber later.
19. PayMongo business verification and business registration start the week of 28 December 2026. Target: soft launch in March 2027 in Pasig and Mandaluyong, two weeks with friends and family; public launch in April 2027 to every Zone. If a business track slips, the launch slips with it (roadmap section 11).
20. The PRD's success targets stand and are re-baselined after 4 weeks of real traffic. The current "h" mark serves the soft launch; a designer makes the real logo before the public launch.
21. Before launch, no new feature besides points 9, 12 and 13 to 16. Right after launch: QR Ph and Maya (they need only the PayMongo account), then pickup at the Hub. Changing an Order after placing it and a delivery membership come later; both are large.

## Considered options

- **One flat Delivery Fee everywhere** (the PRD's ₱59): simpler to explain, but the far Zones would lose money on small baskets.
- **A delivery partner app instead of our own Riders**: no hiring, but no Delivery PIN, no cash count per Rider and no control over handling chilled goods.
- **Waiting for the accountant before building the Senior and PWD Discount**: it would likely arrive as a launch blocker, late.

## Consequences

- Three build items join roadmap section 0: the Senior and PWD Discount, the Admin Refund, and the payback choice for cash-Order Claims. Each gets its own ADR when built if it settles something left open here.
- The glossary gains Senior and PWD Discount, Discount ID and Qualifying Product; Refund and Freshness Claim follow points 9 and 12.
- `src/config/legal.ts` keeps its "[to confirm]" values until registration; `smsProvider` can say Semaphore.
