# 14. What is not built yet, and what is blocked

Phases 0 to 5 are built, and so is everything in Phase 6 that needs no outside account. This chapter lists what is left before launch, what is blocked and on whom, and which parts of the running app are still stand-ins. It follows sections 0, 9, 10 and 11 of the [roadmap](../07-ROADMAP.md) and the [PRD](../01-PRD.md) v1.0 as of 28 December 2026. When the roadmap changes, the roadmap wins.

## 14.1 Where the code lives

The code is on GitHub (`origin`). Each piece of work is one branch and one pull request into `main`; the owner reviews and merges. CI (chapter 12) runs the checks, the end-to-end tests on a production build and Lighthouse on every pull request, and Vercel builds a preview of each one. A second copy goes to Google Drive as one file, `hoshimono.bundle` (`npm run backup`, [06-SETUP.md](../06-SETUP.md) section 11).

## 14.2 Next, in order

From roadmap section 0, as of 28 December:

1. **Three launch additions** the owner decided on 28 December ([ADR 0025](../adr/0025-launch-specification.md)), built test-first:
   - the **Senior and PWD Discount**: 5% on Qualifying Products, up to a weekly cap, for a Customer whose Discount ID staff approved; on a line, the better of it or a Promotion;
   - an **Admin Refund** from the Order page, for any reason, with a written reason;
   - a **choice for cash-Order Claims**: a Voucher, or a GCash or bank transfer staff send within 2 working days.
2. **The Phase 4 dry run with people.** The screens have been through a full simulated day of 20 Orders (`npm run db:dry-run`, `e2e/dry-run.spec.ts`). The exit criterion still needs one Picker and one Rider working 20 Orders with **no developer help**. [`docs/dry-run.md`](../dry-run.md) is their checklist.
3. **A native speaker checks the Filipino** in `src/i18n/fil.ts` and the message words in `src/modules/notifications/internal/words.ts`. Only sign-in codes, the Substitution answer page and the stop page are still English.
4. **A lawyer reviews the policy pages** (`/privacy`, `/terms`, `/refunds`, `/business-info`), and the owner fills in the business facts in `src/config/legal.ts` once the business is registered.
5. **The manual TalkBack and VoiceOver pass** on real phones.
6. **The accounts, as they arrive** (section 14.3): PayMongo first, because its test-mode run is the last check on online payments. Until then the PayMongo adapter has never talked to PayMongo; the address it uses to expire a checkout is taken from PayMongo's documents and marked unconfirmed in the code (`src/modules/payments/internal/paymongo.ts`).
7. **The soft launch** in Pasig and Mandaluyong (target March 2027), then the public launch (target April 2027).
8. **After launch**: QR Ph and Maya, then pickup at the Hub (section 14.8).

## 14.3 Phase 6: what is done and what is left

**Done:**

- Load test on a laptop: 200 checkouts at 5 times an assumed peak, and races for the last Slot places and last units, with nothing overbooked or oversold ([`docs/load-test.md`](../load-test.md)).
- Backups: a restore drill script and a first drill, every table's rows matching ([`docs/backup-restore.md`](../backup-restore.md)).
- An alerting health check, `/api/health?deep=1`, for an uptime monitor ([runbook](../runbook.md)).
- The security review and its fixes, abuse tests included ([`docs/security-review.md`](../security-review.md), chapter 11.8), and the dependency upgrades since (Next.js 16.5.2 on 17 December).
- An automated accessibility sweep of every page a guest, a Customer and an Admin can open, light and dark (`e2e/a11y-sweep.spec.ts`).
- Draft policy pages, the runbook, and this study guide.
- Staff tools for what the runbook said the app could not do (chapter 8, [ADR 0022](../adr/0022-staff-tools-for-the-last-runbook-gaps.md) and [ADR 0023](../adr/0023-money-given-back-outside-the-app.md)).
- The report of searches that found nothing ([ADR 0024](../adr/0024-searches-that-found-nothing.md)).
- The launch specification and the PRD v1.0 ([ADR 0025](../adr/0025-launch-specification.md)).

**Still not possible in the app**, and why (the runbook's last section, "Things the app cannot do yet", keeps the list):

- Charging a Customer more after checkout, or taking back a refund: one payment per Order, and the owner confirmed on 28 December that a Customer is never charged more.
- A refund for anything but a cancel, a pick or a Freshness Claim: decided on 28 December (an Admin Refund from the Order page), not built yet. Until then, staff refund in PayMongo's dashboard and record it.
- Changing an Order's Hub: staff cancel it and the Customer orders again. Not needed while there is one Hub.
- Recording a second PayMongo payment for one Order (rare: two checkouts paid at once): staff refund the extra in PayMongo's dashboard and keep it in an Order Note. The owner kept this manual.
- Sentry error alerts: they need the Sentry account.

**Left:**

- The same load test on a Vercel preview with Neon, from outside.
- Sentry for errors, and an uptime monitor on `/api/health` and `/api/health?deep=1`.
- A restore drill on Neon itself, point-in-time restore and a daily copy off Neon.
- A manual accessibility pass with TalkBack (Android) and VoiceOver (iPhone).
- The lawyer's review of the policies.
- The PayMongo test-mode run.
- Cloudflare R2 for photos; Resend, Semaphore, Google sign-in keys and the Google Maps pin.
- The production domain (`hoshimono.ph`), email DNS records (SPF, DKIM, DMARC, which let mail services trust our emails) and the Semaphore sender ID.
- The Vercel Pro plan, with the cron back to every minute.

**Soft launch and public launch**

- Two weeks with friends and family in Pasig and Mandaluyong, 8 Orders per Slot, with a daily fix list; then every Zone.
- Exit criteria: every non-functional target in PRD section 7 measured and met; a restore drill done; the owner signs off after the soft launch with fewer than 3 Freshness Claims per 100 Orders.

## 14.4 Still open from earlier phases

From roadmap section 9:

| Item                                                                                                           | Why it is open                                                                                                                                                              |
| -------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A missing Product or Category answers with status 200 (a "not found" page, marked not to index) instead of 404 | Next.js 16 cannot call `notFound()` in the page shell for pages made on demand; rechecked on 16.5.2, to recheck on each Next upgrade                                        |
| Uploaded photos show only in development                                                                       | Photos are saved to the server's disk (`public/media`), which a production server does not serve after start and Vercel does not allow. Waits for the Cloudflare R2 account |
| JavaScript over the 170 KB budget: Home 208, Category 205, Product 210 KB (every script tag counted)           | Most of it is React and the Next.js runtime. Next: send Client Components only the dictionary sections they use                                                             |
| The `effect` advisory inside Prisma's config loader                                                            | No Prisma release has a fix yet (8.0.1 still pins `effect 3.20.0` on 28 December); recheck on each Prisma upgrade                                                           |
| A rare development-only test flake ("Unexpected end of JSON input")                                            | Seen only on `next dev` with the whole suite; CI tests a production build                                                                                                   |
| Two workarounds kept on purpose: `CartSync` and `formKey`                                                      | Judged simpler than the alternatives; revisit if they cause trouble                                                                                                         |
| Phase 0: Sentry                                                                                                | Account not created yet                                                                                                                                                     |

## 14.5 Waiting on the owner

From roadmap section 0:

- **This week**: start PayMongo business verification and the business registration (One Person Corporation with the SEC, then BIR and the Mayor's permit). Both take weeks and set the launch month.
- **PayMongo**: a test account, with `PAYMONGO_SECRET_KEY` and the webhook endpoint's `PAYMONGO_WEBHOOK_SECRET`. ("Hold then Capture" is not needed: [ADR 0008](../adr/0008-weighed-items-online-and-refunds.md) charges the estimate.)
- **The accountant**: the Tax Class per Category ([ADR 0007](../adr/0007-pricing-rules-ahead-and-tax-to-confirm.md) item 2), and confirming [ADR 0025](../adr/0025-launch-specification.md): the One Person Corporation, VAT registration from launch, and the Senior and PWD Discount's rate, weekly cap, stacking and receipt lines.
- **The lawyer**: the policy pages, and how a Discount ID may be checked for online sales.
- **The business tracks** below.
- **Before launch**: the Vercel Pro plan, and the cron in `vercel.json` back to `* * * * *`.
- **Delete two stale branches**, `phase-1/close-out` and `phase-2/pricing-core` (the AI assistant may not delete branches).
- **At the end of each work session**: push the branch to GitHub and run `npm run backup`.
- **Developer machine**: install `@playwright/cli` and `ui-ux-pro-max-cli` globally.

## 14.6 Business tracks

These run beside the code and can block it. On 17 October the owner decided to start them after most of the app was built; on 28 December the owner set what each must deliver ([ADR 0025](../adr/0025-launch-specification.md)). Until each is done, the app is built against seed data, sandboxes and console messages, and the dependent items stay blocked.

| Track                                             | What it must deliver                                                      | Blocks                                       |
| ------------------------------------------------- | ------------------------------------------------------------------------- | -------------------------------------------- |
| Payment provider business verification (PayMongo) | A verified account and live keys                                          | Live online payments; can take weeks         |
| Business registration, BIR, VAT                   | One Person Corporation, TIN, BIR 2303, Mayor's permit, VAT status         | Official receipts, `src/config/legal.ts`     |
| Hub lease and fit-out                             | A site around Ortigas Avenue Extension, Pasig; chillers, shelving, totes  | The Phase 4 dry run, the soft launch         |
| Supplier agreements and price lists               | 2 or 3 suppliers; 800 to 1,500 Products for the soft launch               | Real prices (seed prices must not go public) |
| Product photography                               | 200 hero Products in-house; supplier photos with permission               | Real photos                                  |
| Rider hiring                                      | 2 or 3 contracted Riders for the soft launch, 7 or 8 for 200 Orders a day | The Phase 4 dry run, Slot capacity           |
| SMS sender ID registration (Semaphore)            | A registered sender name                                                  | Real sign-in codes and Order texts           |
| Support                                           | A phone line (calls and texts), a support email, later a Facebook page    | Policy pages, the soft launch                |
| Legal review of terms, privacy, refunds           | The lawyer's sign-off                                                     | Launch                                       |

The roadmap's rule: if a track slips, the launch slips with it. Do not launch payments, receipts or the dry run on placeholders.

## 14.7 Stand-ins in the running app

Parts of the app work, but on a stand-in that must be replaced or confirmed before launch. Each is marked in the code with a `shortcut:` or `ponytail:` comment.

| Stand-in                                             | What is real later                                   | Where                                                                               |
| ---------------------------------------------------- | ---------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Email and SMS printed to the server log              | Resend for email, Semaphore for SMS                  | `src/modules/notifications/internal/providers.ts`                                   |
| Stand-in payment provider (`PAYMENT_PROVIDER=fake`)  | PayMongo with real keys                              | `src/modules/payments/internal/fake.ts`                                             |
| Photos on local disk                                 | Cloudflare R2 behind the same `MediaStore` interface | `src/lib/media.ts`                                                                  |
| Zones matched by city and barangay names; no map pin | A Google Maps pin for the Address                    | `src/modules/delivery/internal/zones.ts`, `src/components/address/address-form.tsx` |
| One Hub                                              | Per-Hub stock and Slots are already modelled         | `src/modules/delivery/internal/hubs.ts`                                             |
| Search Synonyms as a fixed list in code              | A table Merchandisers can edit                       | `src/modules/catalog/internal/search/synonyms.ts`                                   |
| "Related Products" from the same Category            | "Often bought together" once there is purchase data  | `src/modules/catalog/internal/related.ts`                                           |
| Seed prices                                          | Supplier price lists                                 | `prisma/seed-data.ts`                                                               |
| Pick List in Category order                          | Aisle codes when the Hub has them                    | `src/modules/orders/internal/picking.ts`                                            |
| "Not an official receipt"                            | BIR-compliant receipts after registration            | `src/app/admin/print/receipt/`                                                      |
| The Customer's Order page does not refresh by itself | Polling or live updates, if wanted                   | `src/app/[lang]/orders/[orderNo]/page.tsx`                                          |

No longer stand-ins since 28 December: the seeded Zone fees, thresholds and minimums are the real starting values, and the Slot Cutoff (90 minutes) and the cash-on-delivery limits (3 open Orders, ₱20,000) are policy ([ADR 0025](../adr/0025-launch-specification.md)).

Also in the code but unused: the payment status `authorised`, the Order column `authorised_cents` and the provider function `capture`, all from the card-hold plan that [ADR 0008](../adr/0008-weighed-items-online-and-refunds.md) replaced.

## 14.8 Left out on purpose, and what comes after launch

Each ADR lists what it chose not to build "now". In one place:

- **Recipes and Articles**: Recipes in search, ratings and comments, nutrition, video, rich text, scheduled publishing, more than one photo.
- **Retention**: SMS Cart Reminders, more than one reminder, offers in reminders, shared Shopping Lists, price-drop alerts.
- **Offers**: buy-X-get-Y, store credit beyond claims, Vouchers for guests, two Vouchers on one Order, a cap on Referral rewards per Customer.
- **Claims**: a Customer filing after 24 hours on their own (staff can file it for them, [ADR 0022](../adr/0022-staff-tools-for-the-last-runbook-gaps.md)), automatic approval, returning items, claims on substitutes separately from their line.
- **Filipino and the app**: Filipino for sign-in codes and the message link pages, push notifications, offline Cart changes, Vercel Analytics, per-visitor journeys.
- **Dispatch**: photo proof of delivery, partner delivery apps (overflow only, later).
- **Design**: real photos; the real logo comes before the public launch.
- **Not planned at all** (PRD): a marketplace of other sellers, a native app (a Flutter plan is frozen in `docs/concepts/flutter-mobile`), alcohol, tobacco or prescription items, scheduled repeat Orders, multiple currencies.

**After launch**, as the owner picked on 28 December: QR Ph and Maya first (they need only the PayMongo account), then pickup at the Hub. Changing an Order before Picking and a delivery membership come later.

**Other feature ideas** from other grocers (roadmap section 10), not scheduled; a picked idea becomes a batch with its own ADR: multi-buy and bundles ("Buy 1 Take 1", sinigang sets), loyalty points, payday and seasonal campaigns, repeat Orders from a Shopping List, live Order progress, the Rider's arrival time and photo proof, Viber or Messenger messages, fuller Product pages, buy now pay later, pasting a shopping list, barcode scanning for Pickers, grouping deliveries into Rider routes.

## 14.9 Keeping this guide true

This guide describes the code as of 29 October 2026, with this chapter refreshed on 28 December (see the [README](README.md)). When a batch lands, the chapters it touches should be updated on the same branch, the same way the roadmap and the glossary are. The quickest check is to open each chapter's "Where to look in the code" table and confirm the files and function names still exist.

## Check yourself

<details>
<summary>What must happen before Phase 4 can be called done?</summary>

The dry run: 20 real-looking Orders handled by one Picker and one Rider with no developer help, including three shorts, two Substitutions and one weighed adjustment, with every status change in the Order history. It needs the Hub and a Rider (business tracks).
</details>

<details>
<summary>Why can the shop not take real GCash payments today, even though the code is written?</summary>

There is no PayMongo account, so no keys, and the adapter has never been run against PayMongo's test mode. Live payments also need PayMongo's business verification, which takes weeks.
</details>

<details>
<summary>A photo uploaded in the admin shows in development but not on a production build. Is that a bug?</summary>

It is a known stand-in: photos are saved to the server's disk until the Cloudflare R2 store exists, and a production server does not serve files added after it started.
</details>

<details>
<summary>A Senior Citizen's ID does not match at the door. Does the Rider collect the full price?</summary>

No. A Customer is never charged more after Checkout ([ADR 0025](../adr/0025-launch-specification.md) points 10 and 14). The Rider delivers at the Checkout price, staff get an Order Note, and the account is reviewed.
</details>
