# Roadmap and build plan

Status: v0.3, 2026-10-19. This is the build plan: what we build, in which order, in which batch, with which tools. Tick items as they are finished. A phase is **done only when every exit criterion is observably met** (run the app and exercise the flow; passing tests alone are not enough).

Estimates assume **one full-time developer working with Claude Code**, starting **Monday 19 October 2026**. Dates are indicative and show order and size, not promises. A batch is 2 to 5 working days and should land as **one branch**.

## 0. Where we are (updated 2026-12-28)

Resume here: read this section, then the batch named first under Next.

**Done**

- 28 Dec, PR #34 (`feat/admin-refund`, [ADR 0025](adr/0025-launch-specification.md) point 9): the Admin Refund. On the Order page, under **Refunds**, an Admin sends part of a GCash or card payment back through PayMongo for any reason, never past what is left. The reason goes in an Order Note and the audit log (`refund_sent`), not to the Customer, who is told once PayMongo confirms. A new refund reason, `admin`, allows any number per payment; cash still goes back by hand with the ADR 0023 tool. Also fixed: a second message about one Order's refunds (two staff records, or two Admin Refunds) failed to log after it was sent, so every retry texted the Customer again; such messages are now unique per refund. The runbook no longer lists sending a refund from the app as impossible.
- 28 Dec, PR #33 (`feat/senior-pwd-discount`, [ADR 0026](adr/0026-senior-and-pwd-discount.md)): the Senior and PWD Discount. A Customer saves one Discount ID (kind, name, number, photo kept private); staff with the Claims area approve or reject it under Discount IDs. A Category is Qualifying (its child Categories follow) and a Product can override it. With an approved ID the Cart and Checkout take 5% off each Qualifying line at its regular price, the better of the Promotion or the 5% per line, in Cart order up to the weekly cap (PHP 125 by default, set in Setup; Monday to Sunday, Manila); a Voucher still applies. The 5% sits on each Order Line, so short picks, Claims and refunds follow it. The Order keeps the ID's kind, name and number; the receipt shows the 5% and the ID; the Rider sees the ID and can report one that did not match as an Order Note. Data download includes the Discount ID; account deletion erases it and its photo.
- 28 Dec, with PR #33: every Vercel build runs `prisma migrate deploy` before `next build`. The Neon integration gives each preview its own database branch, copied from production, so a preview migrates its own copy and a production deploy migrates production first ([06-SETUP.md](06-SETUP.md) section 8). Until then no migration had reached the hosted database since 17 Dec.
- 28 Dec, `docs/prd-v1` ([ADR 0025](adr/0025-launch-specification.md)): the owner settled every open product and launch question (business, tax, Hub and Zones, fees, Slots, Riders, providers, support, the Senior and PWD Discount, launch months). The PRD is v1.0: the app as built plus those decisions, with a status on every requirement. Three build items came out of it: the Senior and PWD Discount and the Admin Refund (both built, above), then Next item 1.
- 17 Dec, PR #30 (`chore/next-16.5.2`, merged as `2ff95ff`): Next.js and `eslint-config-next` 16.4.6 to 16.5.2, a security release (five high and three moderate advisories, among them an authorization bypass in the proxy through repeated query parameters, credentials leaked through Server Action redirects, and denial of service through HEAD requests to streaming Route Handlers and through image optimisation). `sharp` moves to 0.35.6 and Next.js adds `@next/safe-image-optimization`. A missing Product or Category still answers 200.
- 17 Dec, PR #29 (`feat/searches-found-nothing`, [ADR 0024](adr/0024-searches-that-found-nothing.md)): the first feature idea picked. When a search finds nothing, the search page counts its words per Manila day, with nothing about who (`empty_searches`, `src/lib/empty-searches.ts`); the cron tick deletes days older than 90; the daily report lists the 20 most searched over its 7 days; the privacy page says so. The report starts empty and fills from the day this ships.
- 17 Dec, PR #28 (`chore/vite-8.3.7`): `vite` 8.3.4 to 8.4.4 for a critical Dependabot alert (GHSA-p4f5-76q4-ffq7: a Vite dev server reachable from the network allows remote code execution). Vite is a dev tool here, pulled in by Vitest and `@vitejs/plugin-react`; the shop itself builds with Next.js. Its bundler `rolldown` moves from 1.2.14 to 1.5.1.
- 16 Dec, PR #27 (`chore/security-upgrades`): Next.js and `eslint-config-next` 16.4.2 to 16.4.6 for 13 Dependabot alerts (cache disclosure and poisoning with `use cache`, response injection, an HttpOnly cookie exposed through an internal header, an SVG bypass in image optimisation); `shadcn` 4.24.1 and `typescript-eslint` 8.76.0 bring `minimatch` 11.0.13, and `cross-spawn` goes to 7.1.2 (four alerts, dev tools only); `npm audit fix` moved `sharp`'s `semver` to 7.8.6. One advisory is left, `effect` inside Prisma's CLI, with no fix yet (Next, item 2).
- 6 to 14 Nov, three pull requests on `main`:
  - PR #23 (6 Nov): `phase-6/staff-gaps-2` ([ADR 0023](adr/0023-money-given-back-outside-the-app.md)), described below.
  - PR #24 (7 Nov, `fix/header-narrow-phones`): the phone header fits at 360 and 390 px. The top row needed 383 px and scrolled sideways; on phones the wordmark drops to 22 px and the language button leaves the header (the footer keeps the link); buttons are 8 px apart on every width. A test in `e2e/home.spec.ts` guards it.
  - PR #25 (14 Nov, `chore/vercel-hobby-cron`): the cron tick runs once a day (`0 18 * * *`, 2 AM Manila) because the Vercel Hobby plan refuses a cron that runs more often. Expired Slot holds are already ignored when read, so the demo works; queued jobs and clean-up wait for the daily run, and the System page and `/api/health?deep=1` report the cron as stopped. Put it back to `* * * * *` on Pro before launch.
- 29 Oct, after `phase-5/filipino-messages`, the runbook's last gaps that need no account ([ADR 0022](adr/0022-staff-tools-for-the-last-runbook-gaps.md)):
  - `phase-6/staff-gaps-2` ([ADR 0023](adr/0023-money-given-back-outside-the-app.md)): staff record money given back outside the app (a PayMongo dashboard refund, cash or a transfer); clear a refund to check as paid another way, without the GCash or card text; correct one Order's cash after the day is counted; close an Order PayMongo charged a different amount; type a new address the Customer gives by phone; send a job that gave up back to the queue from System. A cash Order's money given back reads "Given back to you".
  - `phase-6/staff-gaps`: cancel an Order On the way (the Rider brings it back); staff file a Freshness Claim for a Customer who called, and reopen a rejected one; a shelf count below what is reserved (the Product stops selling, the Stock screens show how many are short); an address in another Zone of the same Hub at the placed fee; PayMongo checkout, payment and refund ids on the Order page. The runbook's stale "not possible yet" notes now point to the tools.
- 28 and 29 Oct, the development backlog besides feature ideas, on eight more branches after `phase-5/filipino-rest`, each built on the one before (merged into `main` with PR #22 on 1 Nov):
  - `phase-6/privacy`: a Customer downloads their data or deletes their account ([ADR 0020](adr/0020-customer-data-export-and-deletion.md)).
  - `phase-6/hub-money-tools`: record a payment PayMongo shows but no webhook applied; a second "paid" event no longer refunds; cancel a packed Order; text a Customer; give a Voucher; staff cancels tell the Customer.
  - `phase-6/hub-schedule-tools`: another Slot or address for an Order, hand an Order to another Rider, a Substitution answered by phone, cash corrections, Riders see Order Notes, Hub status (a Shop Notice, GCash and card paused, days closed) and a System page; status changes retry a lost deadlock.
  - `phase-6/correctness`: claims paid back partly by refund and partly by Voucher say both; the card-hold leftovers removed.
  - `phase-6/security-2`: block an account from ordering; Order notices before marketing in the jobs queue; ended sign-ins purged.
  - `phase-6/page-weight`: English pages no longer carry the Filipino dictionary (7 KB less each).
  - `phase-6/stop-links`: stop links carry their purpose and expire.
  - `phase-5/filipino-messages`: emails and texts in the Customer's language; sign-in, delivery areas and the referral link in Filipino ([ADR 0021](adr/0021-messages-in-the-customers-language.md)).
- 27 and 28 Oct, on five branches after `design/pass`, each built on the one before (merged into `main` with PR #22 on 1 Nov):
  - `phase-4/dry-run`: a simulated Hub day (`npm run db:dry-run`, `e2e/dry-run.spec.ts`, the owner's checklist in [docs/dry-run.md](dry-run.md)). 20 Orders picked, sent out, delivered with each PIN and the cash counted, with three shorts, two Substitutions and a weighed line; every status in every history. It found and fixed: the pick list showed no Customer or item count, "1 pcs" and "1000 g", weighed lines that claimed a substitute was possible, a cash count field pre-filled with the expected amount (now blind), and "Delivered without the PIN" that could not save a different cash amount.
  - `phase-6/load-and-backup`: the load test ([docs/load-test.md](load-test.md)), a restore drill ([docs/backup-restore.md](backup-restore.md)) and an alerting health check (`/api/health?deep=1`).
  - `phase-6/security-a11y`: the security review and its fixes, with abuse tests ([docs/security-review.md](security-review.md)); every channel of a notice is tried even when the email fails; an axe sweep of every page (`e2e/a11y-sweep.spec.ts`).
  - `phase-6/policies-and-docs`: draft policy pages for a lawyer (privacy, terms, refunds, business information; facts to fill in `src/config/legal.ts`), the [runbook](runbook.md), the [owner study guide](study-guide/README.md), and docs corrected where they disagreed with the code.
  - `phase-5/filipino-rest`: the rest of the shop in Filipino ([ADR 0019](adr/0019-filipino-for-the-rest-of-the-shop.md)).
- Phases 0 to 4 and Batches 5.1 to 5.3 are on `main`: the owner merged PRs #14 to #21 in order on 21 Oct (23:48 UTC). Phase 2 had reached `main` through PR #6: the stacked PRs #4 and #5 had merged into their base branches, not `main`.
- Phase 1 close-out and Phase 2 follow-ups (PR #7): one-typo search, Lighthouse CI job, pricing rules ahead of their phase ([ADR 0007](adr/0007-pricing-rules-ahead-and-tax-to-confirm.md)).
- Carry-over code health (PR #8): 11 of 12 items; the result convention for module errors waits on an owner decision.
- Storefront performance (PR #9): Motion out of the first load, one header SearchBox and CategoryNav, a held stepper saves once, Category page under one Suspense boundary, structured Slot and money parts, Lighthouse fails CI below 90. CI scores: Home 87/98/98, Category 93/95/98, Product 98/98/98; JavaScript 157 to 164 KB per page.
- Batch 3.1 (PR #10): PayMongo chosen ([ADR 0003](adr/0003-payment-provider-interface.md)), adapter and idempotent webhook ledger at `/api/webhooks/[provider]`. Security review: no findings.
- Batch 3.2 (PR #12): online Checkout through the hosted checkout, a return page that waits for the webhook, the 15-minute Payment Window, Back to cart with the Cart restored, and a stand-in provider (`PAYMENT_PROVIDER=fake`) for development and e2e.
- Batch 3.3 (PR #13): weighed items and refunds ([ADR 0008](adr/0008-weighed-items-online-and-refunds.md)). Sandbox tests wait for the PayMongo keys.
- Carry-over (PR #14): the cart drawer names the held or next Slot (vaul stays, no Motion spring or detents); Category search words are data set in the admin; the accessibility remainder (one Skeleton, 44 px filters, the current aisle marked); one rule for how a module says no ([ADR 0009](adr/0009-module-results-and-errors.md)).
- Test accounts (Admin, Technical, Client) and one-click `/dev/sign-in`; Phase 3 closed on the stand-in provider; Batch 4.1 staff areas, order queue with notes, refunds to check, staff management and audit log (PR #15).
- Batch 4.2 (PR #16): the Picker view, Substitutions with the Customer's yes or no by SMS link ([ADR 0010](adr/0010-picking-and-substitutions.md)), and the Final Total from what was picked.
- Batch 4.3 (PR #17): dispatch with Riders, the Delivery PIN, failed deliveries, cash per Order and per Rider ([ADR 0011](adr/0011-dispatch-pin-and-cash.md)).
- General checkup and design pass (branches `checkup/general` and `design/pass`, merged with PR #22): roadmap section 9 and [ADR 0018](adr/0018-design-pass.md).
- Batch 5.5 (branch `phase-5/pwa-language-analytics`, merged with PR #22): Filipino pages at `/fil`, the installable app with offline basics, and a privacy-first shopping funnel in the daily report ([ADR 0017](adr/0017-filipino-pwa-and-funnel.md)). Every Phase 5 batch is built.
- Batch 5.4 (branch `phase-5/claims`, merged with PR #22): Freshness Claims, reviewed by staff and paid back by refund or Voucher ([ADR 0016](adr/0016-freshness-claims.md)).
- Batch 5.3 (PR #21): Promotions, Vouchers and Referrals ([ADR 0015](adr/0015-promotions-vouchers-referrals.md)); Merchandisers run them without code.
- Batch 5.2 (PR #20): Reorder, Shopping Lists, "Buy again", Cart Reminders with consent and Stock Alerts ([ADR 0014](adr/0014-reorder-lists-reminders-stock-alerts.md)).
- Batch 5.1 (PR #19): Recipes and Articles, written by a new Content Editor role without code ([ADR 0013](adr/0013-recipes-articles-and-content-editors.md)). Also fixes a first-sign-in race that could leave the admin menu empty.
- Batch 4.4 (PR #18): stock taken at `picked` and returned on a late cancel, the stock screens, the weekly Slot schedule and Zone fees, the daily report, the pick sheet and delivery receipt ([ADR 0012](adr/0012-stock-slots-reports-receipts.md)). Every Phase 4 batch is built.

**Where the code lives:** GitHub again (`origin`, github.com/xtiannjose/Hoshimono). On 1 Nov the owner merged the stacked branches through PR #22 (`phase-6/staff-gaps`), then PRs #23 to #25 by 14 Nov, PRs #26 and #27 on 16 Dec, PRs #28 and #29 on 17 Dec and PR #30 after it, so `main` (`2ff95ff`) holds every branch listed above except `docs/prd-v1`. The Google Drive bundle (`npm run backup`, [06-SETUP.md](06-SETUP.md) section 11) stays as a second copy.

**Current phase:** 6, Launch hardening: everything that needs no outside account is done. Phase 5 is done. Phase 4 waits on the dry run with people (the simulated one passed). Phase 3 closed on 21 Oct against the stand-in provider; its PayMongo test-mode run moved to Batch 6.3.

**Next, in order**

Every open task, 28 Dec. The business tracks and the owner's to-dos are under "Waiting on the owner" below. The launch targets and the facts the shop runs on are in [01-PRD.md](01-PRD.md) sections 2 and 12.

Development, no account needed (launch additions from [ADR 0025](adr/0025-launch-specification.md), test-first):

1. Payback choice for cash-Order Claims (PRD ACC-12; ADR 0025 point 12): Voucher, GCash or bank transfer chosen when filing; staff record the transfer with the ADR 0023 tool within 2 working days; the Customer told.
2. Watch: the `effect` advisory (GHSA-7589-6fvf-x4pw, high, a ReDoS in `Schema.TemplateLiteral`) inside Prisma's config loader. No Prisma release has a fix yet (28 Dec: `@prisma/config` 8.0.1, now npm `latest`, still pins `effect 3.20.0`), and npm's suggested fix is a downgrade to Prisma 6. Recheck on each Prisma upgrade.
3. Watch: a missing Product or Category still answers 200, rechecked on Next.js 16.5.2 on 17 Dec (section 9). Next.js 16.5.3 is out (28 Dec): recheck on it.

Needs people:

4. The Phase 4 dry run with people ([docs/dry-run.md](dry-run.md)): 20 Orders, one Picker, one Rider, no developer help. This closes Phase 4.
5. A native speaker checks the Filipino in `src/i18n/fil.ts` (ADR 0017, ADR 0019).
6. A lawyer reviews the draft policy pages; the owner fills in `src/config/legal.ts`. The lawyer's questions are in the Batch 6.3 notes (section 10).
7. The manual TalkBack and VoiceOver pass on real phones (Batch 6.2).

Needs accounts, as they arrive:

8. The PayMongo test-mode run (Batch 6.3) when the keys exist.
9. Sentry and an uptime monitor on `/api/health?deep=1`.
10. Neon: the dev database, its restore drill, point-in-time restore and a daily copy off Neon.
11. Vercel: the load test on a preview, from outside; the Pro plan before launch, with the cron back to every minute.
12. Cloudflare R2, so uploaded photos show under `next start`, and a private bucket for Discount ID photos (today they sit on the server's disk under `PRIVATE_MEDIA_DIR`, which a Vercel deployment does not keep; ADR 0026).
13. Resend for email, Semaphore for codes and Order texts, Google sign-in keys and a Google Maps pin for addresses (Batch 0.4; ADR 0025 point 17).
14. The production domain (`hoshimono.ph`, `hoshimono.com` redirecting) and email DNS (SPF, DKIM, DMARC).

Launch:

15. The soft launch to friends and family in Pasig and Mandaluyong for two weeks (target March 2027, 8 Orders per Slot), then the public launch to all Zones (target April 2027). See PRD section 12.

After launch:

16. QR Ph and Maya (PRD CHK-7, needs the PayMongo account only), then pickup at the Hub (PRD CHK-8). Changing an Order after it is placed and a delivery membership come later; the other feature ideas stay unscheduled (section 10). The report of searches that found nothing is built. The runbook's "Things the app cannot do yet" now lists only what needs an account or a rule change ([docs/runbook.md](runbook.md)).

**Waiting on the owner**

- At the end of each work session: commit and push the branch to GitHub; `npm run backup` keeps the Google Drive copy current (upload `hoshimono.bundle` by hand if Google Drive for desktop is not installed, [06-SETUP.md](06-SETUP.md) section 11).
- This week (ADR 0025 point 19): start PayMongo business verification and the business registration (One Person Corporation with the SEC, then BIR and the Mayor's permit). Both take weeks and set the launch month.
- PayMongo test account: `PAYMONGO_SECRET_KEY` and the webhook endpoint's secret as `PAYMONGO_WEBHOOK_SECRET` (no "Hold then Capture" needed: ADR 0008 charges the estimate).
- Before launch, on the Vercel Pro plan: set the cron in `vercel.json` back to `* * * * *` (PR #25 made it daily for Hobby).
- Delete the stale branches `phase-1/close-out` and `phase-2/pricing-core` (agents may not delete branches).
- The accountant: the Tax Class per Category (ADR 0007 item 2), and confirm ADR 0025 points 2, 3 and 13 to 16 (One Person Corporation, VAT-registered from launch, the Senior and PWD Discount's rate, cap, stacking and receipt lines). The lawyer: the Discount ID check online (ADR 0025 point 14) with the Batch 6.3 questions.
- Business tracks in section 11: the Hub site in Pasig, 2 or 3 suppliers, 200 hero photos, 2 or 3 contracted Riders for the soft launch, the Semaphore sender ID, the support phone line and email, the Facebook page.
- Dev machine: `npm i -g @playwright/cli ui-ux-pro-max-cli`; Motion+ sign-in through `/mcp` only if the paid plan is wanted.

**Local setup when resuming**

- Docker container `hoshimono-db` holds `hoshimono`, `hoshimono_test`, `hoshimono_e2e` and `hoshimono_load` (load test). After pulling: `npm install`, `npm run db:deploy`, `npm run db:seed`.
- `.env.local` needs `CRON_SECRET`, and the PayMongo keys once they exist.
- Stop the dev server before `npx playwright test`: both use `.next`.
- Run Vitest from the project folder spelled with a capital drive letter (`C:\...`). From `c:\...`, as Git Bash in VS Code starts, Vitest 5.0.5 loads its runner twice and every file fails with "Cannot read properties of undefined (reading 'config')" or "failed to find the runner". PowerShell, or `cd "C:/Users/..."` in Git Bash, avoids it.
- Local Lighthouse swings by about 10 points on the same code; the CI `lighthouse` job is the measurement to trust.
- Commit with the laptop quiet. The pre-commit hook runs every Vitest file, and at full CPU each database test's setup (`resetDb` plus the seed) passes Vitest's 10-second hook limit; a reset that timed out then deadlocks the next file (`40P01`). On 16 Dec the laptop sat at 90 to 100% CPU, so PRs #26 and #27 went in with `--no-verify` at the owner's OK, and CI ran the checks.

## 1. Timeline at a glance

The plan as written on 19 October; the build ran well ahead of it, and the accounts and business tracks behind it (section 11). The current targets are a soft launch in March 2027 and the public launch in April 2027 ([01-PRD.md](01-PRD.md) section 12, [ADR 0025](adr/0025-launch-specification.md)).

| Weeks      | Dates (2026 to 2027) | Phase                        | Milestone at the end                                                  |
| ---------- | -------------------- | ---------------------------- | --------------------------------------------------------------------- |
| W1         | 19 to 23 Oct         | Phase 0: Foundation          | Empty app deployed with tokens, database, sign-in shell and CI        |
| W2 to W4   | 26 Oct to 13 Nov     | Phase 1: Catalogue           | **M1** Storefront browsable and searchable; admin can import Products |
| W5 to W7   | 16 Nov to 4 Dec      | Phase 2: Cart, checkout, COD | **M2** First cash-on-delivery Order placed and tracked on a phone     |
| W8 to W9   | 7 to 18 Dec          | Phase 3: Online payments     | **M3** GCash and card payments working in sandbox                     |
| W10 to W11 | 21 Dec to 1 Jan      | Holiday buffer               | Catch-up, fixes, docs; no new features                                |
| W12 to W14 | 4 to 22 Jan          | Phase 4: Operations          | **M4** Hub dry run with 20 Orders, no developer help                  |
| W15 to W17 | 25 Jan to 12 Feb     | Phase 5: Growth (V1)         | **M5** Recipes, Vouchers, Claims, PWA, Filipino                       |
| W18 to W19 | 15 to 26 Feb         | Phase 6: Launch hardening    | **M6** Security, accessibility, load and legal sign-off               |
| W20 to W21 | 1 to 12 Mar          | Soft launch                  | One Zone, friends and family, fix list                                |
| W22        | from 15 Mar          | Public launch                | **M7** Open to all Zones                                              |

The MVP (PRD scope) is Phases 0 to 4. Phase 5 is V1. Business tracks run alongside and can block technical phases: see section 11.

## 2. Tech stack and where it is used

Versions are not pinned here; Phase 0 installs the latest stable releases and the lockfile becomes the record.

Checked against `package.json` and the code on 2026-10-28. "Now" is what the code uses today; "Planned" waits for an account or a later batch.

| Layer           | Choice                                                                                                                                                                             | What it does for us                                                                                                                            | First used                                      |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Language        | TypeScript                                                                                                                                                                         | One language across UI, server logic and tests                                                                                                 | Phase 0                                         |
| Framework       | Next.js (App Router), React                                                                                                                                                        | Storefront, account, checkout, admin and API in one deployable ([ADR 0001](adr/0001-modular-monolith-nextjs.md)); Server Components by default | Phase 0                                         |
| Styling         | Tailwind CSS v4 with the v2 tokens                                                                                                                                                 | Colours, type, radii from [05-DESIGN-SYSTEM.md](05-DESIGN-SYSTEM.md) as semantic utilities                                                     | Phase 0                                         |
| Components      | Own small components in `components/ui` (Button, Input, Label, Skeleton); `vaul` for the Cart drawer. No Radix, cva or class-merging library ([ADR 0018](adr/0018-design-pass.md)) | One button and one field style; the Cart drawer                                                                                                | Phase 0 install, Phase 1 onward                 |
| Animation       | Motion (`motion/react`)                                                                                                                                                            | Add-to-stepper morph, count bump, cart sheet springs; leaf client components only                                                              | Phase 1 and 2                                   |
| Icons and fonts | Phosphor; Epilogue, Plus Jakarta Sans, Geist Mono via `next/font`                                                                                                                  | One icon family; fonts include the peso sign                                                                                                   | Phase 0                                         |
| Forms           | Plain forms with Server Actions and `useActionState`; Zod in Server Actions and modules. React Hook Form is not used                                                               | The server checks every form and returns field errors ([ADR 0009](adr/0009-module-results-and-errors.md))                                      | Phase 1 admin, Phase 2 checkout                 |
| Server logic    | Server Actions + route handlers                                                                                                                                                    | Mutations call module interfaces; route handlers for webhooks, cron and health                                                                 | Phase 0 onward                                  |
| Database        | PostgreSQL. Now: local Postgres in Docker. Planned: Neon ([ADR 0005](adr/0005-neon-postgres-host.md)), one branch per environment, when the account exists                         | Catalogue, carts, stock, Orders, payments                                                                                                      | Phase 0                                         |
| ORM             | Prisma                                                                                                                                                                             | Schema, migrations, typed queries; raw SQL for guarded atomic updates ([ADR 0004](adr/0004-postgres-prisma.md))                                | Phase 0                                         |
| Search          | Postgres full-text + `pg_trgm` + `unaccent` behind `SearchIndex`                                                                                                                   | Typo-tolerant search for "gatas", "milk" and misspellings                                                                                      | Phase 1                                         |
| Money           | Integer centavos, `lib/money.ts`                                                                                                                                                   | No floating-point money anywhere ([ADR 0002](adr/0002-money-as-integer-centavos.md))                                                           | Phase 0                                         |
| Auth            | Better Auth                                                                                                                                                                        | Customer OTP, email magic link, Google; staff roles                                                                                            | Phase 0 shell, Phase 2 Customers, Phase 4 staff |
| Payments        | PayMongo behind `PaymentProvider`; a `fake` provider for development and e2e                                                                                                       | GCash, cards, refunds via hosted checkout ([ADR 0003](adr/0003-payment-provider-interface.md))                                                 | Phase 3                                         |
| Email           | Now: a console provider behind `notifications`. Planned: Resend, when the account exists. React Email is not used                                                                  | Order confirmations and updates as plain-text templates                                                                                        | Phase 2                                         |
| SMS             | Now: a console provider behind `notifications`. Planned: Semaphore (ADR 0025)                                                                                                      | OTP, order and Substitution messages                                                                                                           | Phase 2                                         |
| Media           | `MediaStore` and `next/image`. Now: local disk (development only). Planned: Cloudflare R2 and a CDN (ADR 0025)                                                                     | Product photos converted to WebP/AVIF at the right sizes                                                                                       | Phase 1                                         |
| Maps            | Planned: Google Maps Platform for the Address pin (ADR 0025)                                                                                                                       | Address pin. For now Zones match by city and barangay name                                                                                     | Phase 2                                         |
| Jobs            | `jobs` table + Vercel Cron calling `/api/cron/[job]`                                                                                                                               | Expire holds and unpaid Orders, retry notices, reminders                                                                                       | Phase 2                                         |
| Rate limits     | Postgres table (ADR 0006)                                                                                                                                                          | OTP, login and checkout limits                                                                                                                 | Phase 2                                         |
| Admin tables    | Plain HTML tables. TanStack Table is not used                                                                                                                                      | Admin lists                                                                                                                                    | Phase 1                                         |
| i18n            | Our own dictionaries, `src/i18n/en.ts` and `fil.ts` ([ADR 0017](adr/0017-filipino-pwa-and-funnel.md)). `next-intl` is not used                                                     | Filipino language pass                                                                                                                         | Phase 5                                         |
| PWA             | Web manifest + service worker                                                                                                                                                      | Installable app, offline-friendly cart and browse shell                                                                                        | Phase 5                                         |
| Tests           | Vitest, Testing Library, Playwright, axe-core, Lighthouse CI                                                                                                                       | Unit, integration on a real test DB, E2E journeys, accessibility, performance budgets                                                          | Phase 0 onward                                  |
| Code quality    | ESLint, Prettier, Husky, lint-staged, `tsc`                                                                                                                                        | Formatting, linting and type checks before every commit and in CI                                                                              | Phase 0                                         |
| Hosting         | Planned: Vercel (Singapore, `sin1`) with preview deployments. `vercel.json` sets the region and the cron (daily on Hobby since PR #25; per minute on Pro before launch)            | Every pull request gets its own preview and DB branch                                                                                          | Phase 0                                         |
| Monitoring      | Now: our own Funnel counts (`funnel_counts`, ADR 0017). Planned: Sentry (not installed yet), an uptime monitor, Vercel Analytics once hosting exists                               | Errors, uptime, funnel                                                                                                                         | Phase 0 (Sentry), Phase 5 and 6                 |
| Mobile          | PWA now; native Flutter app is a frozen concept                                                                                                                                    | See [concepts/flutter-mobile](concepts/flutter-mobile/README.md)                                                                               | After launch, only if triggered                 |

## 3. How every batch is worked

1. **Plan:** read the batch, the PRD requirement IDs and the module map; shape interfaces with `codebase-design` (or the `Plan` agent for bigger batches).
2. **Test first** for pricing, cart, inventory, orders, payments and webhooks (`tdd`), against the real test database.
3. **Build** the slice end to end; UI work starts with `design-taste-frontend` and the v2 mockup; animation with `motion` and `apple-design`.
4. **See it run:** `run` skill or `playwright-cli` screenshots at 1440 and 390 px, light and dark; axe check on new pages.
5. **Review:** `code-review` and `simplify`; `security-review` for anything touching auth, payments or personal data.
6. **Ship:** one branch, pushed to GitHub with a pull request (`pr` skill); CI (`.github/workflows/ci.yml`) runs on it, and the same checks run by hand (`npm run check`, `npm run build`, `E2E_PROD=1 npx playwright test`); tick the items here; `npm run backup`.

## 4. Decisions due along the way

| Decision                                                        | Options                                                                                                                                                                | Decide in     |
| --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| Postgres host                                                   | **Decided: Neon**, see [ADR 0005](adr/0005-neon-postgres-host.md)                                                                                                      | Done          |
| Object storage and CDN                                          | **Decided: Cloudflare R2**, see [ADR 0025](adr/0025-launch-specification.md)                                                                                           | Done          |
| Maps and geocoding                                              | **Decided: Google Maps Platform**, see [ADR 0025](adr/0025-launch-specification.md)                                                                                    | Done          |
| SMS provider                                                    | **Decided: Semaphore**, see [ADR 0025](adr/0025-launch-specification.md)                                                                                               | Done          |
| Rate-limit store                                                | Postgres-based, decided in [ADR 0006](adr/0006-postgres-rate-limit-store.md)                                                                                           | Batch 2.6     |
| Payment provider                                                | **Decided: PayMongo**, see [ADR 0003](adr/0003-payment-provider-interface.md)                                                                                          | Done          |
| Weighed-item charging                                           | Card hold plus capture; wallet charge plus refund                                                                                                                      | Batch 3.3     |
| Discounts, free-delivery Vouchers, thresholds after Picking     | **Decided ahead**, see [ADR 0007](adr/0007-pricing-rules-ahead-and-tax-to-confirm.md)                                                                                  | Done          |
| VAT registration and Tax Class per Category                     | VAT-registered from launch (ADR 0025, to confirm); Tax Class per Category waits on the accountant (ADR 0007 item 2)                                                    | Before launch |
| Real Delivery Fees, Free-Delivery Thresholds and Order Minimums | **Decided**: the seeded amounts, reviewed after 4 weeks ([ADR 0025](adr/0025-launch-specification.md))                                                                 | Done          |
| Senior Citizen and PWD discount                                 | **Decided**: in launch scope at 5%, to confirm ([ADR 0025](adr/0025-launch-specification.md) points 13 to 16); built ([ADR 0026](adr/0026-senior-and-pwd-discount.md)) | Done          |
| PWA tooling and push                                            | **Decided**: our own small service worker, no web push yet ([ADR 0017](adr/0017-filipino-pwa-and-funnel.md))                                                           | Done          |
| Load-test tool                                                  | **Decided**: our own Node scripts for now (`scripts/load-*`, [docs/load-test.md](load-test.md)); k6 once a preview deployment exists                                   | Done          |

Record each hard-to-reverse choice as an ADR with `domain-modeling`.

## 5. Phase 0: Foundation (W1, 19 to 23 Oct)

**Goal:** an empty but real app: deployed, styled with our tokens, connected to a database, with sign-in and quality gates in place.

**Batch 0.1 Scaffold and quality gates** (days 1 and 2). Stack: Next.js, TypeScript, ESLint, Prettier, Husky, lint-staged. Skills: `setup-pre-commit`, `git-guardrails-claude-code`.

- Deferred, not a task: accounts and business tracks, by owner decision (2026-10-17, see [section 11](#11-business-tracks-run-alongside)). Until the Neon, Vercel, Sentry and Google accounts exist: local Postgres in Docker ([06-SETUP.md](06-SETUP.md) section 6), CI on GitHub Actions only
- [x] Repo-local `git config core.autocrlf input` set; `.gitattributes` committed
- [x] Scaffold Next.js app and merge into repo ([06-SETUP.md](06-SETUP.md) section 3)
- [x] Husky, lint-staged, Prettier; git guardrails
- [x] ESLint rule restricting imports into `modules/*/internal`
- [x] Vitest and Playwright configured with one passing test each

**Batch 0.2 Design foundation** (days 2 and 3). Stack: Tailwind v4, shadcn/ui, Motion, Phosphor, `next/font`. Skills: `design-taste-frontend`.

- [x] Install Phase 0 libraries (react-hook-form, zod and `@hookform/resolvers` deferred to Batch 1.4, see [06-SETUP.md](06-SETUP.md) section 4); configure Tailwind v4 with design tokens (light and dark) copied from `mockup-v2/hoshimono.css`
- [x] Epilogue and Plus Jakarta Sans via `next/font` (`latin` + `latin-ext` for the peso sign), Geist Mono for codes; Phosphor icons; Motion installed
- [x] `src/config/brand.ts`, `z.ts`, layout shell: header, footer, `DeliveryButton` placeholder, theme toggle

**Batch 0.3 Data and money** (days 3 and 4). Stack: Postgres, Prisma. Skills: `tdd`, `codebase-design`.

- [x] Prisma schema v0 from [04-DATA-MODEL.md](04-DATA-MODEL.md); first migration with `pg_trgm`, `unaccent`
- [x] Seed script (deterministic): 1 Hub, 3 Zones, ~40 categories, ~150 Products, staff and test Customers
- [x] `lib/money.ts` with tests (parse, format, add, percentage) per [ADR 0002](adr/0002-money-as-integer-centavos.md)

**Batch 0.4 Identity, health and deploy** (days 4 and 5). Stack: Better Auth, Vercel, Sentry, GitHub Actions. Skills: `run`, `playwright-cli`.

- [x] Identity shell: sign-in page (email magic link; links go to the dev server log until Batch 2.5), `requireCustomer`, `requireStaff(role)`
- [x] `/api/health` with DB check
- [x] CI workflow (`.github/workflows/ci.yml`), green on its first run in PR #2
- [ ] Vercel project with preview deployments; Sentry connected (blocked: accounts deferred)

**Exit criteria:** the six checks in [06-SETUP.md](06-SETUP.md) section 9 pass.

## 6. Phase 1: Catalogue (W2 to W4, 26 Oct to 13 Nov)

**Goal:** Customers can browse, search and read every Product; staff can load and edit the catalogue without a developer. The Add button is built with all its states here and wired to the Cart in Phase 2.

**Batch 1.1 Catalogue core and search** (W2). Stack: Prisma, Postgres full-text, `pg_trgm`, `unaccent`. Skills: `codebase-design`, `tdd`.

- [x] `catalog` module: `getProduct`, `listProducts`, `searchProducts`, `getCategoryTree`
- [x] Search: full-text plus trigram, suggestions, zero-result state (backend and `SearchIndex` interface); Filipino synonyms and typo correction, see [03-ARCHITECTURE.md](03-ARCHITECTURE.md) section 10

**Batch 1.2 Storefront shell and Home** (W2 to W3). Stack: Server Components, Tailwind, shadcn/ui, Motion, `next/image`. Skills: `design-taste-frontend`, `motion`.

- [x] Home page v1 following [mockup v2](mockup-v2/README.md): hero, service strip, category mosaic, product grid, delivery button
- [x] `ProductCard`, `PriceTag`, `QuantityStepper`, `StockBadge` with every state (default, hover, focus, loading, out of stock); Add keeps a local quantity until Batch 2.2
- [x] Skeletons, empty and error states on every list

**Batch 1.3 Category, Product and Search pages** (W3). Stack: Server Components, structured data. Skills: `design-taste-frontend`.

- [x] Category page with filters and sort; Unit Price computed and shown
- [x] Product page with images, details, allergens, related Products, structured data
- [x] Search page with suggestions and zero-result guidance

**Batch 1.4 Admin catalogue** (W3 to W4). Stack: TanStack Table, React Hook Form + Zod, object storage + CDN. Skills: `anthropic-skills:xlsx` for the import template, `tdd` for CSV validation.

- [x] Admin: Product list, create/edit, image upload, status, bulk CSV import/export with validation report (plain server-rendered table instead of TanStack Table; react-hook-form not needed)
- [x] Admin: Category tree editor
- [x] Image pipeline: upload, convert to WebP/AVIF, sizes, CDN (1200 px WebP master, next/image serves AVIF/WebP sizes; storage is local disk behind `MediaStore` until the R2 account exists)

**Batch 1.5 SEO and performance** (W4). Stack: Next.js metadata, sitemaps, Lighthouse CI, axe-core. Skills: `playwright-cli`, `run`.

- [x] Sitemaps (static, products), `robots.txt`, canonical URLs, Open Graph images
- [x] Tag-based revalidation so admin edits reach the storefront within a minute (`updateTag` in every admin action: immediate)
- [x] Lighthouse budget met on Home, Category, Product. Not yet: mobile performance 85 to 87 (Home), 81 to 87 (Category), 85 to 88 (Product) against `next start` on localhost; accessibility, best practices and SEO 100 on all three. The Product and Category headings now render in the page shell instead of a streamed Suspense segment (Product was 79), so first paint is the LCP. The rest is a localhost effect: scripts arrive at once and run before Chrome's first paint, so the simulated LCP counts all JavaScript. JavaScript cut from 203 to 189 KB (LazyMotion, no Radix or cn on storefront client code). Next: measure on a clean CI runner or Vercel preview, then self-host fonts subset to Latin plus U+20B1 with `next/font/local` (docs/05 section 11). Met 19 Oct on the CI runner, see the carry-over list in section 9

**Exit criteria:** a non-developer imports a 500-row CSV, edits a Product in admin, and sees the change on the storefront within a minute; search finds "gatas" and "milk" and tolerates one typo; Lighthouse performance 90+ on mobile profile for the three key pages.

## 7. Phase 2: Cart, checkout and cash on delivery (W5 to W7, 16 Nov to 4 Dec)

**Goal:** a Customer can fill a Cart, choose a Slot, place a cash-on-delivery Order and track it, with no overselling under load.

**Batch 2.1 Pricing core** (W5). Stack: pure TypeScript, Vitest. Skills: `tdd`, `grilling` for VAT and rounding rules.

- [x] `pricing.priceCart` built test-first, covering rounding, VAT split, Promotions stub, minimums, free-delivery threshold

**Batch 2.2 Cart** (W5). Stack: Server Actions, a hashed random cookie token, Motion. Skills: `tdd`, `apple-design`, `motion`.

- [x] `cart` module: guest cart cookie, merge on sign-in, quantity limits, price/stock change flags
- [x] Cart UI: drawer, full page, `QuantityStepper`, `SubstitutionSelect`, Weighed Product notes (optimistic updates, server reconciliation)

**Batch 2.3 Delivery and addresses** (W6). Stack: atomic SQL updates, maps and geocoding. Skills: `tdd`, `codebase-design`.

- [x] `delivery` module: Zone resolution, Slot listing, 10-minute holds, atomic booking
- [x] Address book with landmark and Zone coverage check (`customers` module, `/account/addresses`). Map pin deferred until a maps provider is chosen; Zones match by city and barangay name

**Batch 2.4 Inventory and orders** (W6). Stack: Postgres transactions, guarded `UPDATE ... WHERE`. Skills: `tdd`.

- [x] `inventory` module: availability, atomic reserve/release, movements log
- [x] `orders` module: `placeOrder` (idempotent), status machine, history events
- [x] Concurrency tests: two checkouts competing for the last unit and the last Slot

**Batch 2.5 Checkout, confirmation and notices** (W7). Stack: React Hook Form + Zod, Resend + React Email, SMS provider, Vercel Cron. Skills: `design-taste-frontend`.

- [x] Checkout page: Address, Slot, contact, COD, summary, server re-pricing (forms use `useActionState`; React Hook Form stays deferred, see 06-SETUP)
- [x] Order confirmation page and tracking page (`/checkout/confirmed/[orderNo]`, `/orders/[orderNo]`, cancel before picking)
- [x] `notifications`: order confirmed email and SMS through console providers and a delivery log. Resend and the SMS sender plug in when those accounts exist (business tracks)
- [x] Jobs table and cron: `/api/cron/tick` purges Slot holds, cancels unpaid online Orders and runs the jobs outbox (`vercel.json`, `CRON_SECRET`)

**Batch 2.6 Accounts and the full journey** (W7). Stack: Better Auth, rate-limit store, Playwright. Skills: `security-review`, `playwright-cli`.

- [x] Customer sign-in: mobile OTP, email magic link, Google, with rate limits (PRD ACC-1). OTP texts go through the console SMS provider and Google shows once its OAuth keys are set (business tracks); limits in Postgres ([ADR 0006](adr/0006-postgres-rate-limit-store.md))
- [x] Account area: profile, addresses, order history, cancel before picking
- [x] Playwright journey: browse, add, checkout as guest then sign in, place COD order, see tracking (`e2e/checkout.spec.ts`, phone viewport; CI `e2e` job)

**Exit criteria:** a Customer places and tracks a COD order on a phone; two simultaneous buyers of the last item result in exactly one Order; the total on the confirmation page equals the total computed by `priceCart` to the centavo; the E2E journey is green in CI.

**Checkpoint and cut order.** This is the heaviest phase (six batches in three weeks). At the end of W6, Batches 2.1 to 2.4 must be green, including the concurrency tests. If they are not, cut in this order. Every cut item moves to the holiday buffer (section 9), so MVP scope and the Phase 3 and 4 dates do not change; anything still unfinished at the end of W11 is an owner decision on MVP scope, not a silent drop.

1. Account area polish: order history timeline, receipt and Reorder (PRD ACC-3).
2. Sign-in methods beyond the first working one (PRD ACC-1). If the SMS sender ID is late, ship email magic link and Google first and move mobile OTP.

Never cut: server re-pricing, atomic stock reservation, atomic Slot booking, the concurrency tests, cancel before picking (PRD ACC-5).

**Review of Phases 1 and 2** (18 Oct, PR #5). Reviewers checked both phases. Every confirmed finding that needs no outside account is fixed:

- [x] Security: open redirect after sign-in closed (`safeNext`); cron secret compared in constant time; text-message codes limited per number and IP, per number (10 an hour) and on verify; new Guest Carts limited to 60 per IP an hour; console senders and the dev mailbox can never run on a real domain (`src/lib/test-mode.ts`)
- [x] Admin: CSV import keeps columns missing from the file, matches by slug, brand and name, or name alone, skips blank rows and checks barcodes; audit entries carry before and after values; saving keeps the Unit Price basis; price capped at PHP 100,000; photo uploads up to 10 MB, padded to square instead of cropped; forms keep a select's value after an error
- [x] Orders: `placeOrder` re-checks the Cart version inside its transaction and retries deadlocks; COD limited to 3 open Orders and PHP 20,000 an Order; Slot holds and bookings check the Hub and a 7-day window; cancelling releases the Slot, the stock and the COD Payment (new `payments` module); no delivery fee when nothing is priced; the VAT split includes the fee; weighed items say "about" and show an estimated total
- [x] Cart and Checkout: writes lock the open Cart; archived lines can be removed; an older Cart view never overwrites a newer one; a late Slot answer cannot replace a newer choice; "Held for you until" with expiry; inline address step; an address in another Zone re-prices the Order
- [x] Ops: cron steps run in isolation with logged errors; purge of idle Guest Carts, old checked-out Carts and finished jobs (partial indexes); Vercel region `sin1`
- [x] Storefront: filters and sort keep each other; pages past the end redirect; 44 px Cart controls and 16 px fields; long-press stepper; search keeps text typed before hydration; Cart drawer as a sheet with a delivery row; `/delivery` coverage page; copy says cash on delivery only
- [x] Performance: Product and Category headings render in the page shell (Lighthouse Product 79 to 85-88). Both pages set `instant = false`, so a Product or Category added after the build renders on its first visit without a skeleton
- [x] Tests: CI runs e2e against a production build (`E2E_PROD=1`); 220 Vitest tests and 41 Playwright tests green on the dev server and the production build
- [x] Docs: Glossary adds Guest Cart, Picker Note, Order Number, Slot Hold and Slot Cutoff; docs 03, 04 and 05 match the code

Refuted during verification, so not changed: weighed items sold per piece (unreachable), the Order text to an unverified number, `x-forwarded-for` spoofing. What is still open is in the carry-over list in section 9.

## 8. Phase 3: Online payments (W8 to W9, 7 to 18 Dec)

**Goal:** GCash and card payments that can never double-charge or lose an Order.

**Batch 3.1 Provider and ledger** (W8). Stack: Xendit or PayMongo SDK, route handlers. Skills: `research`, `tdd`, `domain-modeling`.

- [x] Provider chosen; [ADR 0003](adr/0003-payment-provider-interface.md) updated. PayMongo, chosen 19 Oct on fees, signed webhooks and GCash partial refunds; the test-mode trial still checks payouts, verification time, card hold length and refund fees
- [x] `PaymentProvider` adapter: create checkout, verify webhook, parse event, capture, refund. PayMongo adapter, requests checked against a fake HTTP layer; PayMongo test mode confirms them in Batch 3.2
- [x] `payment_events` ledger with unique provider event id; duplicate-webhook tests. `handleWebhook` verifies the HMAC signature first, records each event once (`ON CONFLICT DO NOTHING`), refuses a paid amount that differs from the Payment; route `/api/webhooks/[provider]`

**Batch 3.2 Checkout integration** (W8 to W9). Stack: hosted checkout, cron. Skills: `tdd`, `playwright-cli`.

- [x] Hosted checkout redirect and return page that waits for the webhook, never trusting the redirect. GCash and card at Checkout when a provider is set; one hosted checkout per Order, reused; `/checkout/pay/[orderNo]` reads the Order and refreshes; a paid webhook confirms the Order in its own transaction and sends the notice. Checked against the stand-in provider (`PAYMENT_PROVIDER=fake`, `e2e/online-payment.spec.ts`); PayMongo test mode waits for the keys
- [x] 15-minute unpaid-order expiry job. Closes the checkout first and skips an Order PayMongo will not expire (paid or processing); cancels, frees stock and the Slot, and returns the lines to the Cart
- [x] Failure UX: declined card, abandoned wallet, expired session; cart preserved. Back from the provider shows Pay now and Back to cart; Back to cart cancels and restores the Cart at once, and the Payment Window does the same after 15 minutes

**Batch 3.3 Weighed items and refunds** (W9). Skills: `grilling`, `security-review`.

- [x] Weighed-item handling per [03-ARCHITECTURE.md](03-ARCHITECTURE.md) section 8 (decision closed and documented). [ADR 0008](adr/0008-weighed-items-online-and-refunds.md): every online method charges the estimate, no card holds; on `picked` the Final Total follows what was packed, never above the estimate, and the difference is refunded in one go. The Picker screen that enters weights is Batch 4.2
- [x] Refund flow (full, partial) with Customer notification. `refunds` ledger, one per Payment and reason; sent at most once (`needs_review` when the outcome is unknown); email and SMS per refund. Triggers: cancel of a paid Order, money after cancellation, `picked`. Checked with the stand-in provider in `e2e/online-payment.spec.ts` (cancel a paid Order, refund shown and texted)
- [x] Sandbox end-to-end tests for GCash and card. Moved to Batch 6.3 on 21 Oct: the owner cannot reach PayMongo yet and chose to go on. The same journeys pass against the stand-in provider (`e2e/online-payment.spec.ts`); the PayMongo run still confirms the expire and refund paths and the event shapes the adapter reads

**Phase 3 closed on 21 Oct against the stand-in provider** (owner's call, no PayMongo access yet). Met: an Order confirms only on a verified, signed webhook (`e2e/online-payment.spec.ts`, `tests/db/payments.test.ts`); the same webhook delivered ten times is applied once (`payments.test.ts`); a failed payment returns the Customer with the Cart intact (e2e); a partial refund updates the ledger and the Order (`tests/db/orders.test.ts`, "final total and refunds"). Still owed: the same in PayMongo test mode (Batch 6.3).

**Exit criteria:** in sandbox, a paid order moves to confirmed only after a verified webhook; replaying the same webhook ten times changes nothing; a declined payment returns the Customer to Checkout with the Cart intact; a partial refund updates the ledger and the Order.

## 9. Holiday buffer (W10 to W11, 21 Dec to 1 Jan)

No new features over Christmas and New Year. Use the time for bugs from Phases 0 to 3, test gaps, docs and the business tracks (Hub fit-out, Rider hiring, BIR registration). This is also where items cut from Phase 2 land (see the cut order in section 7).

**Carried over from the Phase 1 and 2 review** (18 Oct):

- [x] Lighthouse 90+ on mobile for Home, Category and Product (Batch 1.5). No longer blocked: the CI `lighthouse` job measures a production build on a clean runner (`lighthouserc.json`; performance warns until it passes). First clean-runner run (19 Oct, PR #8): Category 93, 98, 98 and Product 94, 94, 98 meet the budget; Home 72, 74, 98 does not, with about 1.1 s of total blocking time. Local laptop medians were 79, 81 and 85; accessibility, best practices and SEO 100. Cause, measured on Phase 1: about 190 KB of JavaScript runs before the first paint and the simulated phone charges it to LCP; with JavaScript blocked the pages score 96 to 99, with fonts blocked only a few points better, so subset fonts alone cannot reach 90. Fix, Home first: the Add button arrives as server HTML and loads the stepper and Motion on first tap; header search loads on first use. Then switch the CI assertion from warn to error. 19 Oct: Motion moved out of the first load and the header renders one SearchBox; JavaScript fell from 192 to 157 KB (Home), 200 to 164 KB (Category, under the 170 KB budget) and 192 to 157 KB (Product). Open: confirm Home 90+ on the CI runner, then switch the assertion to error. Met on the CI runner 19 Oct (PR #9): Home 81, 98, 98; Category 97, 98, 98; Product 94, 95, 98. The CI assertion now fails below 90
- [ ] Flaky locally, not in CI: with the whole e2e suite on `next dev` (4 workers), a page now and then shows Next's "Runtime SyntaxError: Unexpected end of JSON input" overlay (stack in Next's own code) and the test times out; it passes alone. Seen 20 and 21 Oct (catalog, staff). CI tests a production build, which has no dev overlay. Investigate if it reaches CI or real browsing
- [ ] Real 404 status for a missing Product or Category. Today the page streams a noindex not-found page with status 200, because Next 16 cannot call `notFound()` in the shell for on-demand params; recheck on each Next upgrade. 16 Dec: still 200 on 16.4.6 (`/p/no-such-product`, `/c/no-such-category`; an unknown address answers 404). 17 Dec: still 200 on 16.5.2, English and Filipino, with `noindex`
- [ ] R2 `MediaStore`: uploaded photos show only in development, because `next start` serves `public/` as it was at start. Blocked: Cloudflare account
- [x] Cart drawer spring and detents with Motion, as docs/05 specifies (vaul's own transition for now). Decided 20 Oct: vaul stays. The Cart has one height, so detents have nothing to snap to, and vaul already follows the finger, closes on a fling and handles focus; docs/05 records it
- [x] Cart drawer delivery row shows the held Slot, not a generic line. The held Slot and when the hold ends, else the next open Slot for the address, with Change; fetched when the drawer opens
- [x] Unit test for the Order attempt rate-limit keys (10 an hour per account, 20 per IP)
- [x] Frontend and design review of the Phase 1 and 2 screens (that reviewer did not run in the review round) Covered by the design pass of 22 Oct.
- [ ] Real providers: Resend email, SMS sender for codes and Order texts, Google sign-in keys, a maps pin for addresses, Vercel preview, Neon and Sentry (Batch 0.4). Blocked: accounts (section 11)

**General checkup** (22 Oct, branch `checkup/general`). The main flows were walked on a production build (phone and desktop, light and dark, English and Filipino, Customer and Admin), the full test suites run, and the code and dependencies swept.

- [x] Phase 5 exit criteria, on the running app through the e2e suite (71 of 71 on a production build): a Recipe goes into the Cart with one button after unticking; a Voucher's rules and last use hold (Vitest and e2e); a Claim is filed, approved and refunded end to end
- [x] JavaScript per page was over the 170 KB budget after Phase 5. The not-found page had become a Client Component and shipped on every page (13 KB), and the servings stepper of Home's Recipe brought Motion (15 KB); now a Server Component and a CSS count bump. Measured on a production build, gzipped, without the polyfills modern browsers skip: Home 182, Category 166, Product 181, Search 166 KB. Still over on Home and Product: both dictionaries ship to every page (8 KB; only the page's language would need words without functions), and the Product page's list and alert buttons bring `tailwind-merge` through `Button` (the one-button-system item below). 29 Oct: the dictionaries had grown with the Filipino pass (10.7 KB each, gzipped) and the date helpers pulled both into the browser; English pages now carry English only and Filipino loads on Filipino pages (`src/i18n/client.tsx`), 7 KB less on every English page. Counted with every script tag (a stricter count than above): Home 215 to 208, Category 212 to 205, Product 217 to 210 KB, most of it React and the Next.js runtime. Still over the budget; the next lever is sending Client Components only the dictionary sections they use
- [x] Lighthouse on the CI runner once there is a git host again: laptop runs swing from 66 to 82 on the same build, so they settle nothing. 16 Dec: the CI `lighthouse` job runs on every pull request and on `main` again; green on PRs #23 to #25 and their merges
- [x] Stored phone numbers showed as `+639171234504` in Checkout, the Order and the account; now `0917 123 4504`
- [x] On phones the floating "View cart" bar covered the footer's last row; the footer makes room while the bar shows
- [x] `next dev` reloaded pages in a loop ("HMR hash mismatch") after a production build in the same folder. Delete `.next/dev` after building; a likely cause of the dev-only e2e flakes above
- [x] Dependencies: runtime audit clean. Nine "high" advisories are one `braces` issue inside lint and the shadcn CLI (dev only, our own patterns); no fixed version exists, npm's suggestion is a downgrade
- [ ] Still open from before: a missing Product or Category answers 200 (Next 16; still 200 on Next.js 16.5.2 on 17 Dec, while an unknown address answers 404); uploaded photos under `next start` (R2) (the admin shell was done in the design pass)

**Review: what reads as AI-made** (18 Oct). Senior engineer, senior frontend and UI/UX reviewers looked at the running app (desktop, phone, dark mode, admin) and the code for signs a human expert would not leave. The core is senior-grade: stock and Slot races, idempotent `placeOrder`, money in centavos, enforced module boundaries, forms that work without JavaScript. The tells are on the surface: build-process comments, near-duplicate copies, fixes layered on fixes, and a placeholder-heavy template look.

UI and UX:

- [x] Placeholders: every Product, the hero and the category tiles show one striped box with a mismatched line icon (cheese and yogurt get a basket; avocado, calamansi and mango share one icon). Until real photos arrive (business track), drop the empty hero box and make cards text-first with quieter placeholders Design pass, 22 Oct ([ADR 0018](adr/0018-design-pass.md)): a plain tint with one icon per top-level Category; the hero box is gone.
- [x] Home follows the stock AI landing formula: highlighted last word, one pill button, image on the right, three equal feature tiles, mostly empty category tiles. Rework with `design-taste-frontend` Design pass, 22 Oct ([ADR 0018](adr/0018-design-pass.md)): Home opens on a delivery strip, one row of Categories, then Products (the owner chose shop-first).
- [x] Product page: quantity stepper and a large "Add to cart" as in `mockup-v2/product.html`, the next Slot and delivery fee, the substitution choice; "Ingredients and allergens" shows only allergens Design pass, 22 Oct ([ADR 0018](adr/0018-design-pass.md)): a stepper beside a big "Add to cart", "View cart" and the Substitution choice once in the Cart, the delivery line under it; "Allergens" for what exists today.
- [x] Checkout without an address shows no order summary or total: show it from the start; do not pre-tick "Use this address by default" on the first address; put the coverage note next to City Design pass, 22 Oct ([ADR 0018](adr/0018-design-pass.md)): the summary shows beside the first address; the default box is hidden for a first address (it always becomes the default); the coverage note sits under City.
- [x] Phone Category page: header, chips, heading, sort and filters push the first Product below the fold Design pass, 22 Oct ([ADR 0018](adr/0018-design-pass.md)): count and sort share a row, a smaller heading on phones, a tighter breadcrumb and Filters bar.
- [x] Admin: its own shell without the shopper header (cart, "Deliver to"); status badges in words, not raw values like `active` Design pass, 22 Oct ([ADR 0018](adr/0018-design-pass.md)): its own root layout with a sidebar grouped by job (a menu button on phones); roles, Product status, tax and storage in words.
- [x] Small tells: straight quotes in `Results for "gatas"`; "Showing 1 to 6 of 6" on a single page; the name pre-filled from the email; a footer with no help, terms or contact; the lime banner at full brightness in dark mode; a generic letter-in-a-circle logo Design pass, 22 Oct ([ADR 0018](adr/0018-design-pass.md)): typographic quotes; no count line on a single page; no name made from the email; a Help page in the footer (terms wait for Batch 6.3); the lime band is gone; the owner kept the logo for now.

Engineering:

- [x] Strip build-process comments: about 100 cite a Batch, Phase, PRD, ADR or "review finding"; also a migration named for review fixes and a test group "confirmed by a skeptic". Keep only the why
- [x] Search: category topics guessed from `LIKE '% and %'` on names, a four-stage fallback and a JS edit distance beside `pg_trgm`. Store topics as data and lean on `pg_trgm` and `unaccent`. Topics are data now: `categories.search_words`, edited in the admin ("Also found by"), seeded to give the same results. Kept on purpose: the edit-distance correction (`pg_trgm` similarity misses a swapped pair in a short word: "mlik" scores 0.11 against milk) and the fallbacks, each pinned by a test
- [x] One guard per risk: `createProduct` pre-checks, catches P2002 and string-matches the error; `GREATEST(reserved - q, 0)` and `booked > 0` silently hide stock and Slot accounting bugs, so make them fail loudly
- [x] One helper each: UUID checks (five versions), audit writes (two that treat `null` differently), the e2e mailbox (two), brand plus name (five), the test `TRUNCATE` (two); `addMinutes` and `addDays` in `lib/dates`
- [x] Limits in one place: the cart action accepts `.max(999)` while `MAX_LINE_QUANTITY` is 99; `days ?? 7` beside `BOOKING_DAYS`; the 30-day retention written three times; "5 minutes" in the code text beside `expiresIn: 300`
- [x] One result convention for module errors (six today); log every caught error (sign-in turns a database outage into "wrong code"). Logging done 19 Oct: sign-in tells an outage from a wrong code, and the health check and sign-in actions log what they catch. The result convention is still open. 20 Oct: the owner chose to write the rule and fix the outliers ([ADR 0009](adr/0009-module-results-and-errors.md)); the catalogue admin and the profile now return field errors as a map
- [x] Code ahead of its feature: the cron step expiring `pending_payment` Orders that nothing creates, `PAYMENT_WINDOW_MINUTES`, `percentOf`, `getZone`. Delete until Phase 3
- [x] `modules/identity/index.ts` holds logic: move it to `internal/`, keep the index as re-exports, rename one of the two `sendSignInCode`
- [x] Admin writes and their audit row in one transaction (one `adminWrite` helper instead of seven copies)
- [x] Cron job handlers imported from `app/api/cron` by checkout and tests: move them to a server composition file; derive open statuses from the status machine
- [x] Tests: group search tests by behaviour, not review round, and drop seed counts; drop the e2e warm-up and `networkidle` waits now that CI tests a production build; the not-found test pins status 200; move `tests/guardrail.test.ts` (the agent's git hook) out of the app suite; delete the scaffold comment in `next.config.ts`. Done 19 Oct, except the `networkidle` waits: they hold clicks until React has hydrated, which auto-waiting does not cover; the warm-up now runs only against `next dev`

Frontend:

- [x] Mockup pixels pasted as arbitrary classes (`text-[13px]` 30 times, `gap-[22px]`, `top-[136px]`) while the type tokens go unused: use the tokens, a `--header-h` variable for sticky offsets, and lint arbitrary values outside `ui/` Design pass, 22 Oct ([ADR 0018](adr/0018-design-pass.md)): `text-fine` (13/18), `text-label` (15/20) and `top-sticky` replace the pasted values; no lint rule (no Tailwind lint plugin installed).
- [x] One button system (`PRIMARY_BUTTON` copies Button; `secondary` equals `outline`) and one field (a 44 px `FIELD` string pasted about 14 times beside the 48 px `Input`); a RadioCard instead of the `border-2` with `px-[15px]` hack Design pass, 22 Oct ([ADR 0018](adr/0018-design-pass.md)): `button-classes.ts` and `field-classes.ts` are the one source; `RADIO_CARD` draws the chosen edge inside; cva, cn and radix-ui are uninstalled.
- [x] Delete the 13 shadcn files in `components/ui/` that nothing imports (still in default style); remove the dark tokens pasted twice in `globals.css`
- [x] Long-press stepper sends a server action and a screen-reader announcement every 100 ms: count locally while held, send once on release
- [x] One SearchBox, one CategoryNav and one Filters form laid out with CSS, not rendered twice for phone and desktop. Done 19 Oct for SearchBox (it hydrated twice) and CategoryNav (one nav, sticky from md up). The Filters form stays twice on purpose: it is server-only, so the copy costs bytes, not hydration, and one form would need `::details-content`, which iOS before 18.4 lacks
- [x] Return structured parts instead of parsing formatted text (`size.replace("approx. ", "")`, the Slot label split at ", ", `splitMoney`); needed before the Filipino pass
- [ ] Replace workarounds: the `CartSync` effect, the hidden `data-no-cart-bar` div (use a route-group layout), the WeakMap `formKey`. 19 Oct: the hidden `data-no-cart-bar` div is gone (the bar reads the path). `CartSync` and `formKey` stay: the header's Cart must reach Product cards outside its tree, which an effect into the shared store does plainly, and `formKey` is a 10-line helper where the alternative threads a counter through four actions
- [x] Accessibility by design: screen readers read "Photo to come"; three skeleton patterns; the stepper's `<output>` and `announce()` both speak; filter rows and chips under 44 px; no `aria-current` on the active category. 19 Oct: the stepper `<output>` no longer speaks over the Cart announcement. 20 Oct: the rest is done. Placeholders are hidden from screen readers; one `Skeleton` (aria-hidden, 1.2 s pulse, still under reduced motion) replaces the hand-made pulse divs; filter rows and Category chips are 44 px; the header marks the current aisle with `aria-current`
- [x] Category page: one Suspense boundary instead of three with filler fallbacks; no skeleton on the redirect and not-found branches (both added in the Lighthouse fix)
- [x] Copy: the sold-by-weight note is worded six ways; the voice avoids contractions and reads stiff Design pass, 22 Oct ([ADR 0018](adr/0018-design-pass.md)): one wording ("charged for the weight we pack") in both languages; contractions throughout the dictionaries.

## 10. Phases 4 to 6 and launch

### Phase 4: Operations (W12 to W14, 4 to 22 Jan)

**Goal:** the Hub can pick, substitute, dispatch and reconcile a day of Orders without spreadsheets or developer help.

**Batch 4.1 Staff and order queue** (W12). Stack: Better Auth roles, TanStack Table. Skills: `security-review`.

- [x] Staff roles and permissions (admin, merchandiser, picker, dispatcher); audit log. Each role opens only its areas (docs/03 section 12); admins manage Staff (add, change role, switch off; never their own) and read the audit log at `/admin/audit`
- [x] Order queue with filters, search, status changes, notes. `/admin/orders`: by Slot time, filtered by status and day, searched by number, name, email or mobile; each Order shows its history with who and why, refunds and Order Notes; staff move it along the lifecycle, with a reason to cancel or fail a delivery
- [x] Refunds that need review (ADR 0008, `refunds.status = needs_review`) listed for staff, with the PayMongo refund lookup and a way to mark them settled. `/admin/refunds` lists them with the PayMongo payment id to look up in the dashboard; "It went through" marks it sent and tells the Customer, "send again" queues it once more

**Batch 4.2 Picking and Substitutions** (W12 to W13). Stack: mobile-first web views, SMS. Skills: `design-taste-frontend` (Picker rules in [05-DESIGN-SYSTEM.md](05-DESIGN-SYSTEM.md) section 9), `tdd`.

- [x] Picker view (mobile-first): aisle-ordered list, tick, mark short, propose Substitution, enter final weight. Saving `fulfilled_qty` and `final_weight_grams`, then moving the Order to `picked`, sets the Final Total and refunds the difference (ADR 0008); Substitution price differences are not in it yet. 21 Oct: `/admin/pick` and `/admin/pick/[orderNo]` for Pickers and Admins: Category order until the Hub has aisle codes; Found all, Short, grams within 10% over, Offer substitute ([ADR 0010](adr/0010-picking-and-substitutions.md)); weighed lines are never substituted
- [x] Customer-side Substitution response (SMS link or app notice) with auto-accept on timeout. SMS and email with a link to `/s/[token]` for "pick a similar item" lines; 10-minute Substitution Window, silence is a yes; their own chosen Product needs no answer
- [x] Final amount recalculation and payment adjustment after picking. `finishPicking` sets the Final Total (an accepted substitute at the lower price, a refused one free) and ADR 0008 refunds the difference. Stock for picked and substituted items leaves the shelf at `picked` (Batch 4.4)

**Batch 4.3 Dispatch and cash on delivery** (W13). Stack: object storage for proof photos. Skills: `tdd`.

- [x] Dispatch view: assign Rider, out for delivery, proof of delivery (photo or PIN), failed delivery. 21 Oct ([ADR 0011](adr/0011-dispatch-pin-and-cash.md)): `/admin/dispatch` sends picked Orders out with a Rider (new `rider` role and phone); proof is the Customer's 4-digit Delivery PIN (photo waits for R2); the Rider's `/admin/deliveries` delivers with the PIN or marks it failed with a reason; missed Orders go out again or are cancelled
- [x] COD collection and per-Rider reconciliation. The Rider records the cash per Order at the door (a different amount needs a note); `/admin/cash` counts each Rider's day, a shortfall needs a note

**Batch 4.4 Stock, Zones and reports** (W14). Stack: TanStack Table, print stylesheets or PDF. Skills: `dataviz`, `anthropic-skills:pdf`.

- [x] Stock: receipts, adjustments, shrink, low-stock list. 21 Oct ([ADR 0012](adr/0012-stock-slots-reports-receipts.md)): `/admin/stock` for admins and Dispatchers, searchable, "only what is low"; per Product: received, shrink (with a reason), physical count, low-stock threshold, and the latest movements. Picked stock leaves `on_hand` at `picked`; a cancel after that returns it
- [x] Zone, fee and Slot management UI. `/admin/setup` (admins): each Zone's Delivery Fee, free-delivery threshold and minimum; a weekly Slot schedule the cron turns into the next 7 days' Slots; each upcoming Slot's capacity (set it to its booked number to close it). Zone areas (cities, barangays) stay in the seed until a Hub opens a new one
- [x] Minimal daily report: orders, revenue, fill rate, late deliveries. `/admin/report`: a Manila day's placed, delivered, cancelled, revenue, average basket, fill rate, Substitution rate and late deliveries, and the 7 days before it; no chart yet
- [x] Printable pick sheets and delivery receipts (VAT breakdown). Print pages, not PDF: `/admin/print/pick/[orderNo]` and `/admin/print/receipt/[orderNo]`, linked from the Pick List and the Order. The receipt says "This is not an official receipt" until BIR registration (ADR 0007)

**Exit criteria:** a Hub dry run with 20 real-looking Orders, one Picker and one Rider completes with no developer help, including three shorts, two Substitutions and one weighed adjustment; every status change appears in the order history.

**Simulated, 27 and 28 Oct:** the full day passes as a test (`DRY_RUN=1 E2E_PROD=1 npx playwright test e2e/dry-run.spec.ts`, about 15 minutes with the build), and the screens were fixed where a Picker or Dispatcher would trip. The criterion itself needs people: [docs/dry-run.md](dry-run.md) is their checklist.

### Phase 5: Growth, V1 (W15 to W17, 25 Jan to 12 Feb)

**Goal:** the features that make Customers come back: recipes, reorder, savings, Claims, an installable app and Filipino.

**Batch 5.1 Recipes** (W15). Stack: `content` module, `cart`. Skills: `design-taste-frontend`, `motion`.

- [x] Recipes: admin editor, public pages, servings scaler, "Add all to cart". 21 Oct ([ADR 0013](adr/0013-recipes-articles-and-content-editors.md)): a Content Editor role writes Recipes and Articles at `/admin/recipes` and `/admin/articles` with no code (one box per step, ingredients picked from the catalogue, one photo, Draft or Published, featured on Home); `/recipes`, `/recipes/[slug]`, `/articles`, `/articles/[slug]`; servings rescale the counts, "usually at home" starts unticked, a sold-out ingredient offers a similar Product, one button adds the rest to the Cart. Articles came forward from ADM-9 at the owner's request

**Batch 5.2 Retention** (W15 to W16). Stack: jobs, email and SMS with consent.

- [x] Reorder from history; saved shopping lists; "Buy again" rail. 21 Oct ([ADR 0014](adr/0014-reorder-lists-reminders-stock-alerts.md)): "Reorder these items" on an Order adds it on top of the Cart at today's prices; named Shopping Lists at `/account/lists`, saved from a Product page or the whole Cart, added to the Cart in one tap; "Buy again" on Home from delivered Orders
- [x] Abandoned-cart reminder (email/SMS with consent). One email, 3 hours after the last change, only with "reminders and offers" turned on in the account (off by default); a signed stop link that needs no sign-in. SMS reminders left out at the owner's choice
- [x] Back-in-stock notifications. "Tell me when it is back" on a sold-out Product; one email and, with a mobile, one SMS when the Hub has it again; alerts end after 30 days

**Batch 5.3 Promotions, Vouchers and Referrals** (W16). Stack: `pricing`. Skills: `tdd`, `grilling`.

- [x] Promotions and Vouchers with eligibility rules and usage caps. 21 Oct ([ADR 0015](adr/0015-promotions-vouchers-referrals.md)): Promotions (percent or pesos off Products and Categories, for set dates) are the shelf price; Vouchers (percent with a cap, pesos off, or free delivery; minimum spend, total and per-Customer uses, first orders only) are one per Order on top, re-checked on every pricing and recorded under a lock at Checkout. Staff screens at `/admin/promotions` and `/admin/vouchers` for Merchandisers and Admins; "On sale this week" on Home
- [x] Referral codes and rewards ledger. `/account/invite`: a share link and code; a friend's first delivered Order gives each a personal ₱100 Voucher (minimum ₱500, 60 days); the page lists friends and Vouchers

**Batch 5.4 Freshness Claims** (W16 to W17). Stack: object storage for photos, `payments.refund`. Skills: `tdd`.

- [x] Freshness Claims with photo upload and resolution workflow. 22 Oct ([ADR 0016](adr/0016-freshness-claims.md)): Customers report a delivered item within 24 hours (reason, how many, up to 3 photos, required for spoiled or damaged); Admins and Dispatchers approve in full or less, or reject with a reason, at `/admin/claims`; online payments are refunded, cash Orders get a Voucher; the Customer is told by email or SMS; the daily report counts claims per 100 delivered Orders

**Batch 5.5 PWA, Filipino and analytics** (W17). Stack: web manifest, service worker, `next-intl`, Vercel Analytics. Skills: `dataviz`.

- [x] PWA: manifest, install prompt, offline-friendly cart and browse shell. 22 Oct ([ADR 0017](adr/0017-filipino-pwa-and-funnel.md)): a web manifest and the lime "h" icon; "Install the app" in the footer when Android offers it; our own service worker (`public/sw.js`) keeps shop pages and pictures already seen for a weak or no connection, with an offline page and a note that prices may have changed; Cart, Checkout, payments, Orders, account and staff screens always use the network
- [x] Filipino translation pass. Our own two dictionaries (`src/i18n/en.ts`, `fil.ts`, same keys checked by TypeScript) rather than `next-intl`; Filipino pages at `/fil/...`, English addresses unchanged; the shell, Cart, Home, Categories, search, Product pages, Checkout and the Order pages are translated; a switch in the header and footer, and `hreflang` in a `Link` header. 27 Oct ([ADR 0019](adr/0019-filipino-for-the-rest-of-the-shop.md)): the account pages, addresses and the address form, invite friends, Shopping Lists, Recipes, the page around Articles and Freshness Claims too; shop forms get problems from their modules as codes and word them in the page's language. 28 Oct ([ADR 0021](adr/0021-messages-in-the-customers-language.md)): sign-in, the delivery areas page and the referral link's landing in Filipino too; each Customer's language is stored (`customers.lang`, set at Checkout and on the forms that send the page's language), and every email and SMS to them follows it, with dates, Slots and links to the Filipino pages. Sign-in codes and links, and the message link pages (Substitution answer, stop reminders), stay English for now. The Filipino is Claude's draft for a native speaker to check
- [x] Analytics events and funnel dashboard. Our own counts per Manila day (Product pages viewed, added to a Cart, Checkouts started, Orders placed) in `funnel_counts`, with no identifier, cookie or third party; the daily report shows each step and the share that went on

**Exit criteria:** a Customer cooks from a Recipe in under a minute of cart-building; a Voucher cannot be applied twice or outside its rules; a Claim is filed, resolved and refunded end to end.

### Phase 6: Launch hardening (W18 to W19, 15 to 26 Feb)

**Goal:** prove the shop is fast, safe, accessible, legal and recoverable before real money flows.

**Batch 6.1 Performance and resilience** (W18). Stack: load-test tool, Sentry alerts, database backups.

- [x] Load test checkout and Slot booking at 5x expected peak. 27 Oct ([docs/load-test.md](load-test.md)): 5x an assumed peak (40 checkouts in five minutes) is 0.7 a second; one server process placed 11 a second, 200 of 200, and the races for a Slot's last 5 places and a Product's last 3 units ended exactly right. Our own Node scripts, no load tool (the decision in section 4). Still to do on the Vercel preview with Neon, from outside
- [ ] Monitoring and alerts: checkout error rate, webhook failures, job lag, Slot capacity. 28 Oct: `/api/health?deep=1` answers 503 naming what needs a person (jobs behind or given up, unmatched payment events, refunds to check, no open Slot in the next day), for an uptime monitor. Waits for Sentry (checkout errors) and the monitor account
- [x] Backups and a tested restore. 27 Oct ([docs/backup-restore.md](backup-restore.md)): `npm run db:restore-drill` dumps, restores into a scratch database and compares every table; first drill, 46 tables matching. Neon's point-in-time restore and a daily copy off Neon to set up with the accounts

**Batch 6.2 Security and accessibility** (W18 to W19). Skills: `security-review`, `playwright-cli` with axe-core.

- [x] Security review (`security-review` skill), dependency audit, rate-limit tests, OTP abuse tests. 27 and 28 Oct ([docs/security-review.md](security-review.md)): no critical findings; the high and medium ones (Stock Alerts flooding the jobs queue, unpaid online Orders holding stock, sign-in codes as an SMS bomb) and seven low ones fixed, with tests; `npm audit --omit=dev` clean. 16 Dec (PR #27): 17 new Dependabot alerts fixed by updating Next.js to 16.4.6 and the dev tools; `effect` inside Prisma's CLI waits for a Prisma fix. 17 Dec: Next.js 16.5.2 for eight more Next.js advisories (five high, three moderate), before Dependabot raised them
- [ ] Accessibility audit (axe plus manual TalkBack and VoiceOver pass). 28 Oct: `e2e/a11y-sweep.spec.ts` runs axe (WCAG 2.2 AA) on every page a guest, a Customer and an Admin can open, light and dark; it found one problem (two search landmarks on the not-found page), fixed. The manual pass with TalkBack and VoiceOver needs a person with the phones

**Batch 6.3 Legal and go-live setup** (W19). Skills: `anthropic-skills:docx` or the docs skill for policies.

- [ ] Privacy policy, terms, refund policy, Tax and Business Compliance page, cookie consent. 27 Oct: drafts at `/privacy`, `/terms`, `/refunds` and `/business-info`, linked from the footer; business facts in one place, `src/config/legal.ts`, marked "[to confirm]" until the owner fills them. No cookie banner: every cookie is needed for the shop to work or keeps a preference (listed in the Privacy Policy). For the lawyer: the Senior Citizen and PWD 5% discount on online grocery (DTI-DA-DOE JAO 24-02, probably required at launch, ADR 0007 item 4); receipt wording under RA 11976 and RR 7-2024 (invoices replace official receipts); VAT status; refunds as Vouchers for cash Orders against RA 7394; where business details must show under RA 11967; NPC registration; how long tax records are kept. 28 Oct: a Customer downloads their data or deletes their account from the account page ([ADR 0020](adr/0020-customer-data-export-and-deletion.md))
- [ ] PayMongo test-mode run (moved from Batch 3.3 on 21 Oct): GCash and card paid, failed and expired; full and partial refunds; the webhook endpoint registered for `checkout_session.payment.paid` and `payment.refunded`. Needs `PAYMONGO_SECRET_KEY` and `PAYMONGO_WEBHOOK_SECRET`
- [x] Runbook: how to handle a stuck payment, a wrong refund, a Hub shutdown, a provider outage. 27 Oct: [docs/runbook.md](runbook.md), ten situations, each with signs, checks, steps on named screens, words for the Customer and when to call the technical person; its last section lists what the app cannot do yet
- [x] Owner study guide (asked 20 Oct). 27 Oct: [docs/study-guide/](study-guide/README.md), 14 chapters with diagrams; keep it true until launch: the whole app explained in depth for the owner to study. How the business runs (Hubs, Slots, Pickers, Riders, payments, refunds), every module and what it owns, how a request travels from the page to the database, each flow end to end (browse, Cart, Checkout, COD and online payment, picking, delivery, refunds, cron and jobs), how the pieces connect, and why each design choice was made (the ADRs). Written when most of the app is built, kept up to date until launch
- [ ] Production domain, email DNS (SPF, DKIM, DMARC), SMS sender

### Soft launch and public launch (W20 to W22, from 1 Mar)

- [ ] Soft launch to friends and family in Pasig and Mandaluyong for two weeks; daily fix list; then open (target March 2027)
- [ ] Public launch to all Zones (target April 2027)

**Exit criteria for Phase 6 and launch:** all non-functional targets in [01-PRD.md](01-PRD.md) section 7 are measured and met; restore drill completed; owner signs off after the soft launch with fewer than 3 Freshness Claims per 100 Orders.

### After launch (not scheduled)

- Native Flutter app for Customers, only if the triggers in [concepts/flutter-mobile](concepts/flutter-mobile/README.md) are met. The plan is frozen until then.

### Feature ideas from other grocery shops (22 Oct, not scheduled)

Collected on 22 Oct from what other online grocers offer (MetroMart, GrabMart, pandamart, SM Markets, Instacart, Tesco) and 2026 Philippine payment surveys, so the owner can see what could come next. Nothing here is decided or scheduled: the owner picks, and a picked idea becomes a batch with its own ADR. Competitor details came from the web and some are dated; check them before relying on them. Size is a rough guide: small is a few days, medium about a batch, large two batches or more.

**First picks: a big gain on what is already built**

- [ ] **More ways to pay: QR Ph, InstaPay and Maya.** Picked 28 Dec: QR Ph and Maya right after launch (ADR 0025, PRD CHK-7). We take cash, GCash and card. A 2026 Xendit study found 41% of Filipino shoppers who dropped a purchase lacked their preferred payment method; QR Ph and InstaPay are growing fastest. PayMongo supports them, so it extends ADR 0003. Medium. Needs the PayMongo account.
- [ ] **Change an Order after placing it**, until picking starts (add items, change counts). Today a Customer can only cancel. Tesco lets shoppers amend until a cutoff. Touches the price, stock and Payment of a placed Order (ADR 0008 for online payments). Large.
- [ ] **Pickup at the Hub** (click and collect): picked 28 Dec, after QR Ph and Maya (PRD CHK-8). a Slot kind with no delivery fee and a counter handover with the Delivery PIN. SM Markets offers pickup. Medium. Needs a pickup counter at the Hub.
- [ ] **Delivery membership**: a monthly fee for free delivery over a minimum (MetroMart's pass, Tesco's Delivery Saver). Steady income and loyalty; builds on Vouchers and pricing (ADR 0015). Large: recurring billing needs the payment provider.
- [x] **Searches that found nothing**, a report for staff: what shoppers look for that we do not sell, to guide stocking. Small. 17 Dec: built on the daily report ([ADR 0024](adr/0024-searches-that-found-nothing.md)); the app recorded no searches before, so it counts them from then on, words only, kept 90 days.

**Strong for the Philippine market**

- [ ] **Multi-buy and bundles**: "Buy 1 Take 1", "2 for ₱99", and ready kits (sinigang set, Noche Buena pack). Promotions today are percent or pesos off one Product (ADR 0015). Medium.
- [ ] **Loyalty points**: points per peso, spent as a Voucher (like SM's SMAC). Builds on the Voucher and Referral ledger. Medium.
- [ ] **Payday and seasonal campaigns**: sales on the 15th and 30th, Christmas. Mostly scheduled Promotions plus bundles. Small once bundles exist.
- [ ] **Repeat orders**: "every Saturday: rice, eggs, water", from a Shopping List on a schedule, with a reminder to confirm. Builds on Reorder and Shopping Lists (ADR 0014). Medium.
- [x] **Senior Citizen and PWD discount**: 5% on Qualifying Products up to a weekly cap (JAO 24-02; the 20% with VAT exemption is for medicines and restaurants). Moved into launch scope on 28 Dec ([ADR 0025](adr/0025-launch-specification.md)); built 28 Dec on `feat/senior-pwd-discount` ([ADR 0026](adr/0026-senior-and-pwd-discount.md)). Medium.

**Better delivery and trust**

- [ ] **Live Order progress**: "picked 12 of 15", Substitutions approved on the Order page as well as by SMS (ADR 0010), and a chat with the Picker (as Instacart does). Medium.
- [ ] **Rider on the way**: the Rider's time to arrive or location, and a photo at the door as proof of delivery, beside the Delivery PIN (ADR 0011). Medium.
- [ ] **Viber or Messenger** for Order messages and support. Widely used in the Philippines; not confirmed by survey yet. Medium. Needs a business account.
- [ ] **Fuller Product pages**: real photos (business track), ingredients, nutrition, origin ("from Benguet") and a shelf-life promise ("at least 5 days"). Data entry plus a few fields. Small to medium.

**Later**

- [ ] **Buy now, pay later** (GGives, BillEase, Atome): about 5% of Philippine online shopping in 2026 (IDC estimate); less useful for groceries. Medium.
- [ ] **Paste a shopping list** to add every line at once, and search by scanning a barcode. Medium.
- [ ] **For staff**: barcode scanning while picking (fewer wrong items) and grouping deliveries into Rider routes. Medium each.

## 11. Business tracks (run alongside)

| Track                                          | Start | Needed by                        | Owner                |
| ---------------------------------------------- | ----- | -------------------------------- | -------------------- |
| Payment provider business verification         | W1    | Phase 3 (W8)                     | Owner                |
| Supplier agreements and price lists            | W1    | Phase 1 data load (W4)           | Owner                |
| Product photography plan (200 hero SKUs first) | W1    | Phase 1 (W4) for the first batch | Owner                |
| SMS sender ID registration                     | W2    | Phase 2 (W7)                     | Owner                |
| Business registration, BIR, VAT classification | W2    | Phase 4 receipts (W14)           | Owner and accountant |
| Hub lease, chillers, shelving, tote system     | W6    | Phase 4 dry run (W14)            | Owner                |
| Rider hiring or partner                        | W10   | Phase 4 dry run (W14)            | Owner                |
| Legal review of terms, privacy, refunds        | W15   | Phase 6 (W19)                    | Owner and lawyer     |

If a track slips past its "needed by" week, the dependent phase slips with it; do not launch payments, receipts or the dry run on placeholders.

**Owner decision, 2026-10-17:** accounts and business tracks start after most of the app is built, not in W1. The dates in section 1 assumed W1 starts. Each phase below is blocked until its track is done, and its dates move with the start:

- Phase 0 exit checks for a Vercel preview and Sentry: need those accounts.
- Phase 1 real data load: supplier price lists and photos.
- Phase 2 SMS and OTP: SMS sender ID registration.
- Phase 3 payments: payment provider KYC (can take weeks).
- Phase 4 receipts and dry run: BIR and VAT registration, Hub, Rider.
- Phase 6 launch: legal review, production domain, email DNS.

Until a track is done, build against seed data, sandboxes and `console` providers for email and SMS, and mark the dependent roadmap items as blocked.

## 12. Definition of done (every item)

1. Acceptance criteria written first and met; related requirement IDs from the PRD cited.
2. Tests: unit for logic, integration for database behaviour, E2E for the user journey it enables.
3. States covered: loading, empty, error, and the unhappy path.
4. Accessibility checklist in [05-DESIGN-SYSTEM.md](05-DESIGN-SYSTEM.md) section 10 passed.
5. `npm run check` is green; no new lint suppressions without a comment.
6. Docs updated: glossary if a new term appeared, ADR if a hard-to-reverse decision was made, roadmap ticked.
7. Exercised in the running app, not only in tests.
