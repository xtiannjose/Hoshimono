# Product Requirements: Hoshimono

Status: v1.0, 2026-12-28. Owner: project lead. This replaces draft v0.1 (2026-10-16). It describes the app as built on `main` and the owner's launch decisions ([ADR 0025](adr/0025-launch-specification.md)). Update this document before changing scope.

How to read it: section 2 lists the facts the shop runs on, section 4 says what is built and what is still to come, section 5 lists every requirement with its status, and section 10 walks through the shop as each person uses it. Sections 1 to 9 keep the numbers of v0.1, which other documents cite. The [owner study guide](study-guide/README.md) explains the same app in depth; the [roadmap](07-ROADMAP.md) holds the task list.

## 1. Summary

Hoshimono is an online supermarket for Metro Manila. Customers browse a full grocery range in English or Filipino, fill a Cart, choose a 2-hour delivery Slot and pay by cash on delivery, GCash or card. Staff pick each Order at a Hub we run ourselves, and our own Riders deliver it the same day or on the day the Customer chose, against a 4-digit Delivery PIN.

**Goals**

1. A Customer places a grocery Order in under four minutes on a mid-range phone over a mediocre connection.
2. The Hub picks, hands off and delivers 200 Orders a day with one Picker shift lead and no spreadsheets.
3. The owner adds and prices Products, sets delivery rules and promotions, and sees the day's Orders without a developer.

**Not in scope**: third-party sellers, a native mobile app, alcohol, tobacco and prescription items, scheduled repeat Orders, more than one currency.

## 2. Launch facts

Decided by the owner on 2026-12-28 unless marked otherwise. "To confirm" means the owner's plan until the accountant or the lawyer answers ([ADR 0025](adr/0025-launch-specification.md)).

| Topic            | Decision                                                                                                                                  | Status                        |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| Brand            | Hoshimono (replaced the working name "Sariwa"). The "h" mark for the soft launch; a designer makes the real logo before the public launch | Decided                       |
| Market           | Metro Manila, Philippines                                                                                                                 | Decided                       |
| Languages        | English and Filipino, on every Customer page and in every email and SMS, in the Customer's language                                       | Decided; Filipino to review   |
| Currency and VAT | PHP; prices include VAT; shown as `₱1,249.00`                                                                                             | Decided                       |
| Business         | One Person Corporation (SEC)                                                                                                              | To confirm (accountant)       |
| VAT registration | VAT-registered from launch                                                                                                                | To confirm (accountant)       |
| Tax Class        | Per Category, as seeded                                                                                                                   | Open (accountant)             |
| Hub              | One Hub in Pasig, around Ortigas Avenue Extension; site not chosen yet. The data model supports many Hubs                                 | Decided                       |
| Zones            | Pasig and Mandaluyong; Makati and Taguig; Quezon City South (Ugong Norte, Bagumbayan, Libis, Blue Ridge A)                                | Decided                       |
| Delivery Fee     | Per Zone: ₱49, ₱69, ₱79                                                                                                                   | Decided, review at 4 weeks    |
| Free delivery    | Per Zone: from ₱1,500, ₱2,000, ₱2,500                                                                                                     | Decided, review at 4 weeks    |
| Order Minimum    | Per Zone: ₱500, ₱700, ₱800                                                                                                                | Decided, review at 4 weeks    |
| Slots            | Every day, 8 AM to 8 PM Manila time, six 2-hour windows, bookable 7 days ahead, same day until 90 minutes before the Slot                 | Decided                       |
| Slot capacity    | 8 Orders per Slot for the soft launch; about 35 per Slot for 200 Orders a day                                                             | Decided                       |
| Riders           | Our own contracted Riders: 2 or 3 for the soft launch, 7 or 8 for 200 Orders a day. Partner apps only for overflow, later                 | Decided                       |
| Payments         | Cash on delivery, GCash and card through PayMongo's hosted checkout. QR Ph and Maya right after launch                                    | Decided                       |
| Range at launch  | About 800 to 1,500 Products from 2 or 3 suppliers for the soft launch; more than 2,000 by the public launch                               | Decided                       |
| Photos           | The first 200 hero Products shot in-house on one plain background; supplier photos for the rest where we have permission                  | Decided                       |
| Providers        | SMS: Semaphore. Email: Resend. Maps: Google Maps Platform. Photos: Cloudflare R2. Hosting: Vercel (Singapore). Database: Neon Postgres    | Decided                       |
| Domain           | `hoshimono.ph`, with `hoshimono.com` redirecting to it, if both are free                                                                  | Decided                       |
| Support          | Phone (calls and texts) and email, daily 7 AM to 9 PM; Messenger once the Facebook page exists; Viber later                               | Decided                       |
| Launch           | Soft launch in March 2027 in Pasig and Mandaluyong, two weeks with friends and family; public launch in April 2027 to every Zone          | Target; moves with section 12 |

### Rules the shop keeps

These are policy, not just settings in the code ([ADR 0025](adr/0025-launch-specification.md) point 8).

| Rule                    | Value                                                                                               |
| ----------------------- | --------------------------------------------------------------------------------------------------- |
| Slot Hold               | 10 minutes while the Customer checks out                                                            |
| Slot Cutoff             | 90 minutes before the Slot starts                                                                   |
| Payment Window          | 15 minutes for an online payment, then the Order is cancelled and its lines go back to the Cart     |
| Substitution Window     | 10 minutes to refuse a substitute the Picker chose; silence is a yes                                |
| Cash on delivery limits | At most 3 open Orders per Customer and ₱20,000 per Order                                            |
| Freshness Claims        | Within 24 hours of delivery; staff can file one later for a Customer who calls                      |
| Cart Reminder           | One email 3 hours after the last change, only with the Customer's consent                           |
| Referral                | ₱100 Voucher for each side after the friend's first delivered Order; ₱500 minimum spend; 60 days    |
| Stock Alert             | Ends when the message is sent, or after 30 days                                                     |
| Weighed Products        | Charged the estimate at Checkout; the Final Total follows what was packed, never above the estimate |
| Charging more           | Never after Checkout: one payment per Order, and Hoshimono absorbs any shortfall                    |
| Cancelling              | Free until Picking starts                                                                           |

## 3. Personas

**Marites, 38, household buyer (primary).** Works hybrid in Pasig, orders weekly for a family of four, cares about fresh produce, hates surprise substitutions, pays by GCash. Orders on her phone during lunch.

**Paolo, 29, condo dweller.** Orders small, frequent baskets (milk, eggs, ready-to-cook). Wants delivery soon and a clear running total. Pays by card.

**Ate Nida, 52, office pantry buyer.** Orders in bulk for a small office on Fridays. Needs Reorder, Shopping Lists, receipts and cash on delivery.

**Lola Remy, 67, Senior Citizen.** Orders basics for herself with help from her grandson. Expects the Senior and PWD Discount online, as in the store.

**Jun, Hub Picker.** Works on a phone, wants the Pick List in walking order with Substitutions decided by the Customer in advance.

**Arnel, Rider.** Carries Orders from the Hub, needs the address, landmark, Customer's number and the amount to collect, and closes each delivery with the Delivery PIN.

**Rhea, owner and Merchandiser.** Sets prices, imports supplier lists, runs Promotions and Vouchers, and watches the day's Orders and report. Non-technical.

## 4. Scope

| Release                        | Contents                                                                                                                                                                                                                                                                                                                                         | Status                                                    |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------- |
| **MVP** (Phases 0 to 4)        | Catalogue browse and search, Cart, Checkout with Slots, cash on delivery and online payment, Orders and tracking, accounts, admin for Products, Orders, Zones and Slots, stock, Picker view with Substitutions, dispatch with Riders and the Delivery PIN, cash count, daily report, print pages, email and SMS notices                          | Built; Hub dry run with people still owed                 |
| **V1** (Phase 5)               | Recipes and Articles, Reorder, Shopping Lists, Cart Reminders, Stock Alerts, Promotions, Vouchers, Referrals, Freshness Claims, installable app (PWA), Filipino, the shopping Funnel                                                                                                                                                             | Built                                                     |
| **Launch hardening** (Phase 6) | Security review, accessibility sweep, load test, restore drill, alerting health check, staff tools for the runbook, data download and account deletion, draft policy pages, the Empty Search report                                                                                                                                              | Built; items needing accounts or people open (section 12) |
| **Before launch**              | Senior and PWD Discount with Discount IDs (built, ADR 0026); Admin Refund from the Order page (built); payback choice for cash-Order Claims; real providers in place of the stand-ins (section 11)                                                                                                                                               | To build                                                  |
| **Right after launch**         | QR Ph and Maya payments; pickup at the Hub                                                                                                                                                                                                                                                                                                       | Planned                                                   |
| **Later**                      | Changing an Order after placing it; a delivery membership; more Hubs with their own stock; other ideas in [roadmap section 10](07-ROADMAP.md) (bundles, loyalty points, live Order progress, Rider arrival time, Viber and Messenger); a native app only if the triggers in [concepts/flutter-mobile](concepts/flutter-mobile/README.md) are met | Not scheduled                                             |

## 5. Functional requirements

Priority: **M** MVP, **S** V1, **L** launch addition. Status: **Built**, **Launch** (to build before launch), **After** (after launch). IDs are stable; use them in commits and tests.

### 5.1 Browse and discover

| ID    | Requirement                                                                                                                                                                            | Pri | Status |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- | ------ |
| CAT-1 | Home shows delivery coverage, Categories, Promotions, a featured Recipe and a "Buy again" rail for signed-in Customers                                                                 | M   | Built  |
| CAT-2 | Category pages list Products with filters (brand, price range, dietary tags) and sort (relevance, price, Unit Price)                                                                   | M   | Built  |
| CAT-3 | Search with Filipino and English Search Synonyms, one-typo tolerance, suggestions and guidance when nothing is found                                                                   | M   | Built  |
| CAT-4 | Product page shows photos, price, Unit Price, pack size, description, allergens, storage, dietary tags, stock state and related Products. Ingredients, nutrition and origin come later | M   | Built  |
| CAT-5 | Sold-out Products stay visible, marked, with a Stock Alert and a similar Product                                                                                                       | S   | Built  |
| CAT-6 | Every Product and Category has a stable, readable address with structured data for search engines; English and Filipino addresses (`/fil`)                                             | M   | Built  |
| CAT-7 | Recipe pages list Ingredients mapped to Products, scale by servings, skip what is "usually at home" and add the rest to the Cart in one action                                         | S   | Built  |
| CAT-8 | Articles ("Tips and guides") with Products linked from them                                                                                                                            | S   | Built  |

### 5.2 Cart and Checkout

| ID    | Requirement                                                                                                                                                                                              | Pri | Status                             |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- | ---------------------------------- |
| CRT-1 | The Cart works for guests, persists across sessions and merges into the account on sign-in                                                                                                               | M   | Built                              |
| CRT-2 | Quantity stepper on every Product card and in the Cart, with instant update and server reconciliation                                                                                                    | M   | Built                              |
| CRT-3 | Each Cart Line carries a Substitution Preference (any similar item, a chosen Product, none) and an optional Picker Note                                                                                  | M   | Built                              |
| CRT-4 | Weighed Products show an approximate weight and say the charge follows the weight we pack, never above the estimate                                                                                      | M   | Built                              |
| CRT-5 | The Cart shows subtotal, Delivery Fee, Voucher discount and a running total, and flags lines whose price or stock changed                                                                                | M   | Built                              |
| CHK-1 | Checkout collects Address (landmark, Rider note), Slot, contact number and payment method on one page                                                                                                    | M   | Built                              |
| CHK-2 | Only Slots with room left at the Address's Hub are offered; a chosen Slot is held for 10 minutes                                                                                                         | M   | Built                              |
| CHK-3 | Cash on delivery, GCash and card; a failed or abandoned payment returns the Customer with the Cart intact                                                                                                | M   | Built; PayMongo test-mode run owed |
| CHK-4 | Confirmation page, email and SMS with the Order Number and a tracking link                                                                                                                               | M   | Built                              |
| CHK-5 | Order Minimum and Zone coverage are checked on the server and explained in plain words                                                                                                                   | M   | Built                              |
| CHK-6 | A Customer with an approved Discount ID gets the Senior and PWD Discount on Qualifying Products, up to the weekly cap; on a line it replaces a Promotion when it saves more, and a Voucher still applies | L   | Built                              |
| CHK-7 | QR Ph and Maya as payment methods                                                                                                                                                                        | L   | After                              |
| CHK-8 | Pickup at the Hub: a Slot kind with no Delivery Fee, handed over at a counter with the Delivery PIN                                                                                                      | L   | After                              |

### 5.3 Accounts and Orders

| ID     | Requirement                                                                                                                                         | Pri | Status                               |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------- | --- | ------------------------------------ |
| ACC-1  | Sign up and sign in with a mobile number code, an email link or Google, with rate limits                                                            | M   | Built; real SMS and Google keys owed |
| ACC-2  | Saved Addresses with a default, landmark and delivery notes; Zone found by city and barangay. A map pin (Google Maps) before launch                 | M   | Built; map pin Launch                |
| ACC-3  | Order history with status timeline and Reorder at today's prices                                                                                    | M   | Built                                |
| ACC-4  | Order tracking: confirmed, picking, picked, on the way, delivered, with the Rider's name, number and the Delivery PIN once dispatched               | M   | Built                                |
| ACC-5  | Cancel an Order free of charge until Picking starts                                                                                                 | M   | Built                                |
| ACC-6  | Freshness Claim on an Order Line within 24 hours of delivery, with photos; online payments refunded                                                 | S   | Built                                |
| ACC-7  | Referral Code, rewards and invite sharing                                                                                                           | S   | Built                                |
| ACC-8  | Shopping Lists, saved from a Product or the whole Cart and added to the Cart in one tap                                                             | S   | Built                                |
| ACC-9  | Cart Reminders and offers only with consent, with a stop link that needs no sign-in; Stock Alerts by email and SMS                                  | S   | Built                                |
| ACC-10 | Download my data and delete my account from the account page                                                                                        | M   | Built                                |
| ACC-11 | Every email and SMS in the Customer's language                                                                                                      | S   | Built                                |
| ACC-12 | A Freshness Claim on a cash Order is paid back as the Customer chose when filing: a Voucher, or a GCash or bank transfer sent within 2 working days | L   | Launch                               |
| ACC-13 | A Customer saves a Discount ID (name, ID number, photo) once for staff to approve                                                                   | L   | Built                                |
| ACC-14 | Change an Order after placing it, until Picking starts                                                                                              | L   | Later                                |

### 5.4 Admin and operations

| ID     | Requirement                                                                                                                                                                               | Pri | Status                    |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- | ------------------------- |
| ADM-1  | Product create and edit with photos, pricing, Tax Class, tags and status; CSV import and export with a validation report                                                                  | M   | Built                     |
| ADM-2  | Category tree and the words a Category is also found by                                                                                                                                   | M   | Built                     |
| ADM-3  | Stock per Product per Hub: receipts, Shrink with a reason, counts, low-stock list and movements                                                                                           | M   | Built                     |
| ADM-4  | Zone fees, thresholds and minimums; weekly Slot Schedule; capacity per Slot                                                                                                               | M   | Built                     |
| ADM-5  | Order queue with filters, search, status changes, Order Notes, refunds to check, and the runbook's staff tools (another Slot or address, another Rider, money given back outside the app) | M   | Built                     |
| ADM-6  | Pick List in walking order (by Category until the Hub has aisle codes): tick, mark short, offer a Substitution, enter the weight                                                          | M   | Built                     |
| ADM-7  | Dispatch: send out with a Rider, deliver with the Delivery PIN, failed deliveries, cash per Order and a blind cash count per Rider. Photo proof later                                     | M   | Built                     |
| ADM-8  | Promotions and Vouchers with eligibility rules and usage caps                                                                                                                             | S   | Built                     |
| ADM-9  | Recipe and Article editor for Content Editors                                                                                                                                             | S   | Built                     |
| ADM-10 | Daily report: Orders, revenue, average basket, fill rate, Substitution rate, late deliveries, Claims per 100 Orders, the Funnel, Empty Searches                                           | S   | Built                     |
| ADM-11 | Staff roles with least privilege: Admin, Merchandiser, Content Editor, Picker, Dispatcher, Rider; every admin change in the audit log                                                     | M   | Built                     |
| ADM-12 | Freshness Claim review: approve in full or less, or reject with a reason                                                                                                                  | S   | Built                     |
| ADM-13 | Hub status: Shop Notice, pause GCash and card, closed days; System page for jobs and cron                                                                                                 | M   | Built                     |
| ADM-14 | Printable Pick Sheets and Delivery Receipts with the VAT breakdown; BIR-compliant receipts after registration                                                                             | M   | Built; BIR wording Launch |
| ADM-15 | An Admin sends a Refund from the Order page for any reason, with a written reason, never more than is left of the payment                                                                 | L   | Built                     |
| ADM-16 | Staff approve Discount IDs; Merchandisers mark Qualifying Products per Category with a per-Product override; Admins set the weekly cap                                                    | L   | Built                     |

## 6. What makes Hoshimono different

Each is visible to a Customer, cheap on our stack, and absent or unclear in the reference site ([02-RESEARCH-BUILTAMART.md](02-RESEARCH-BUILTAMART.md)).

1. **Substitution control per line.** The Customer decides in advance what happens if a Product is missing, and has 10 minutes to refuse a substitute.
2. **Weighed-item honesty.** Charged the weight we pack, never more than the estimate, with both figures shown. Paid online, the estimate is charged and the difference refunded in one go once picked; no card holds ([ADR 0008](adr/0008-weighed-items-online-and-refunds.md)).
3. **Recipe to Cart.** One tap fills the Cart with every Ingredient, scaled by servings, skipping what is usually at home.
4. **Unit Price everywhere.** Compare a 400 g and a 1 kg pack at a glance.
5. **Live Slot capacity.** Real 2-hour windows, not a vague "same day".
6. **Light on data, in Filipino too.** Mobile-first, installable, usable on a weak connection, in the Customer's language.

## 7. Non-functional requirements

| Area            | Requirement                                                                                                                                                                      |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Performance     | Largest Contentful Paint under 2.5 s and Interaction to Next Paint under 200 ms on a mid-range Android over 4G for Home, Category and Product; Lighthouse 90+ in CI              |
| Accessibility   | WCAG 2.2 AA; full keyboard use; visible focus; 44 px touch targets; respects reduced motion                                                                                      |
| Security        | OWASP ASVS L1 baseline; prices, stock and totals always recomputed on the server; rate limits on sign-in codes, login and checkout; signed webhooks; no card data on our servers |
| Privacy         | Philippine Data Privacy Act of 2012; consent for marketing messages; data download and account deletion by the Customer; privacy policy and terms published before launch        |
| Compliance      | Receipts and tax details meet BIR rules for the registered business; Senior and PWD Discount per JAO 24-02; confirmed with the accountant and the lawyer before launch           |
| Reliability     | Checkout and payment messages never double-charge or lose an Order; 99.5% monthly availability; a tested restore                                                                 |
| SEO             | Server-rendered catalogue pages, sitemaps, canonical addresses, Product structured data, `hreflang` for English and Filipino                                                     |
| Observability   | Error tracking, structured logs with Order ids, a payment event ledger, an alerting health check for an uptime monitor                                                           |
| Browser support | Last two versions of Chrome, Safari, Edge, Samsung Internet; Android 9+ and iOS 15+                                                                                              |

## 8. Success metrics

Starting targets, re-baselined after four weeks of real traffic.

| Metric                                                                       | Starting target                               |
| ---------------------------------------------------------------------------- | --------------------------------------------- |
| Checkout completion (Cart to paid or confirmed cash-on-delivery Order)       | 55% or better of sessions that reach Checkout |
| Median time from first add-to-cart to placed Order                           | Under 4 minutes                               |
| Item fill rate (lines delivered as ordered or with an accepted Substitution) | 95% or better                                 |
| On-time delivery within the chosen Slot                                      | 90% or better                                 |
| Freshness Claims per 100 Orders                                              | Under 3                                       |
| Repeat purchase within 30 days                                               | 40% or better                                 |

## 9. Risks and open questions

| Risk or question                                                                                         | Mitigation or next step                                                                                    |
| -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| PayMongo verification takes weeks                                                                        | Start now; cash on delivery works without it                                                               |
| Hub site and fit-out (chillers, shelving, totes) is the longest step                                     | Start the search now; the launch month moves with it                                                       |
| Product data: photos, descriptions, barcodes for thousands of Products                                   | CSV import; 200 hero photos first; supplier photos with permission                                         |
| Cold chain and freshness cannot be solved by software                                                    | Hub process and Picker checklist; Freshness Claims; fewer than 3 per 100 Orders to launch                  |
| Informal addresses                                                                                       | Required landmark, Google Maps pin, Rider call button                                                      |
| Tax Class per Category, VAT and receipt wording                                                          | Accountant: [ADR 0007](adr/0007-pricing-rules-ahead-and-tax-to-confirm.md) item 2, ADR 0025 points 2 and 3 |
| Senior and PWD Discount: rate, cap, proof online                                                         | Build to ADR 0025 points 13 to 16; the accountant and the lawyer confirm before launch                     |
| Legal: refunds as Vouchers (RA 7394), business details (RA 11967), invoices (RA 11976), NPC registration | Lawyer's review of the draft policy pages (roadmap Batch 6.3)                                              |
| Selling through aggregators (Grab, Lazada)                                                               | Later; stock and Orders are channel-agnostic                                                               |

## 10. How the shop works

### A Customer's Order

1. **Find.** Home opens on the delivery strip, the Categories, "Buy again" for a returning Customer, "On sale this week" and a featured Recipe. Search understands Filipino and English ("gatas" finds milk) and forgives one typo. Every Product shows its Unit Price; a sold-out one stays visible with "Tell me when it is back" and a similar Product.
2. **Fill the Cart.** The Cart works before signing in and merges into the account at sign-in. Each line carries a Substitution Preference: any similar item, a Product the Customer chose, or no substitute. Weighed Products say "about" and that the charge follows the weight we pack.
3. **Check out.** One page: Address with landmark and Rider note, a Slot from those with room left (held 10 minutes), contact number, payment method, an optional Voucher. The server re-prices everything and explains in plain words when an Address is outside the Zones or the Cart is under the Order Minimum.
4. **Pay.** Cash on delivery confirms at once. GCash or card goes to PayMongo's hosted checkout; the Order confirms only when PayMongo's signed message arrives, and goes back to the Cart if 15 minutes pass unpaid.
5. **Wait.** The Order page and texts follow it: confirmed, picking, picked, on the way (with the Rider's name, number and the Delivery PIN), delivered. The Customer cancels free until Picking starts. If the Picker offers a substitute, a text asks for a yes or no within 10 minutes.
6. **Receive.** The Customer gives the Rider the Delivery PIN, and pays cash if that was the method. Weighed lines that came in lighter are refunded in one go once the Order is picked.
7. **After.** Reorder in one tap, save Shopping Lists, invite friends for a ₱100 Voucher each, and report a spoiled, damaged, missing or wrong item within 24 hours as a Freshness Claim.

### A Hub day

1. Staff see the day's Orders by Slot in the queue, with notes and every status change.
2. A Picker opens the Pick List, ticks what is found, marks shorts, offers substitutes for "any similar item" lines, and types the weight of each weighed line. Finishing sets the Final Total and refunds any difference.
3. A Dispatcher sends picked Orders out with a Rider. The Rider delivers with the Customer's PIN and records the cash at each door, or marks a failed delivery with a reason.
4. At day's end the Dispatcher counts each Rider's cash blind against what was recorded; a shortfall needs a note.
5. The daily report shows Orders, revenue, average basket, fill rate, Substitution rate, late deliveries, Claims per 100 Orders, the shopping Funnel and the searches that found nothing.

### The owner and the office

- Merchandisers edit Products and Categories, import and export them by CSV, and run Promotions and Vouchers, all without code.
- Content Editors write Recipes and Articles.
- Admins set Zones, fees and the weekly Slot Schedule, manage Staff and roles, read the audit log, review Claims and refunds to check, post a Shop Notice, pause GCash and card, close days, and see the System page.
- The [runbook](runbook.md) tells staff what to do when a payment is stuck, a refund is wrong, the Hub must close or a provider is down.

## 11. Stand-ins to replace before launch

The app runs today on these stand-ins; each needs an account or a fact from section 2.

| Stand-in                                                      | Replaced by                                                 |
| ------------------------------------------------------------- | ----------------------------------------------------------- |
| Email and SMS printed to the server log                       | Resend; Semaphore with a registered sender ID               |
| Stand-in payment provider for development                     | PayMongo, after its test-mode run                           |
| Photos on local disk                                          | Cloudflare R2                                               |
| Zones matched by city and barangay names, no map pin          | Google Maps Platform pin                                    |
| Seed prices (invented, must never go public)                  | Supplier price lists                                        |
| "This is not an official receipt"                             | BIR-compliant receipts after registration                   |
| Business facts marked "[to confirm]" in `src/config/legal.ts` | Registration numbers, support line, Data Protection Officer |
| Daily cron on Vercel Hobby                                    | Every minute on Vercel Pro                                  |
| Filipino drafted by Claude                                    | Checked by a native speaker                                 |

## 12. Launch plan

1. **Now:** start PayMongo business verification and business registration (SEC, BIR, Mayor's permit); find the Hub site; talk to suppliers; hire Riders.
2. **Before the soft launch:** build the three launch additions (section 4); connect the providers (section 11); the Hub dry run with real staff; the lawyer's review of the policy pages; a native speaker's review; the TalkBack and VoiceOver pass; Sentry and an uptime monitor; the load test on a Vercel preview with Neon.
3. **Soft launch, target March 2027:** Pasig and Mandaluyong, two weeks, friends and family, 8 Orders per Slot, a daily fix list.
4. **Public launch, target April 2027:** every Zone, after the owner signs off with fewer than 3 Freshness Claims per 100 Orders.

If a business track slips, the launch slips with it; payments, receipts and the dry run never go live on placeholders ([roadmap section 11](07-ROADMAP.md)).
