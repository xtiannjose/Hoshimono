---
status: accepted
---

# Senior and PWD Discount

[ADR 0025](0025-launch-specification.md) points 13 to 16 put the Senior and PWD Discount in launch scope: 5% off Qualifying Products for a Customer with an approved Discount ID, up to a weekly cap, the better of the Promotion or the 5% on each line, a Voucher still applying. This ADR records how it is built and the calls that ADR left open. The owner approved the design on 2026-12-28. Points marked _to confirm_ wait for the accountant, as in ADR 0025.

## Decision

1. **The 5% sits on each Order Line, not on the Order.** A line packed short, or a Weighed Product that comes in lighter, loses its share of the 5% at pick. An Order Line keeps the Senior and PWD Discount it got (`senior_pwd_discount_cents`), and its `line_total_cents` is what the line costs after it. Picking, the Final Total, substitutes and Freshness Claims already work from `line_total_cents`, so they need no change. An accepted substitute is charged at most the ordered price per unit (ADR 0010), which is now the price after the 5%, even when the substitute is not a Qualifying Product. That is a small gift to the Customer that we accept.
2. **The Order's subtotal stays the sum of its line totals**, after the 5% and before the Voucher. The Order keeps the Senior and PWD Discount on all its lines (`senior_pwd_discount_cents`) for the Cart, Checkout, the Order page and the receipt. They show each line and the subtotal before the 5%, then the 5% as its own row, so what is shown adds up. The Order Minimum, the Free-Delivery Threshold and a Voucher's minimum spend are judged on the subtotal, as they are after a Promotion. VAT falls on what is paid after the 5% and the Voucher, as it does for a Voucher (ADR 0007), _to confirm_.
3. **Per line, in Cart order:** the 5% is worked out on the regular price (before any Promotion), never more than is left of the week's cap. The line keeps whichever saves more, the 5% or the Promotion; on a tie the Promotion stays. Going line by line in Cart order is not always the split that saves the Customer the most when the cap runs out partway through. It is simple to explain and check, and the difference is a few pesos at most.
4. **The weekly cap** is one amount for the whole shop, in pesos off, set by an Admin. It starts at ₱125, the JAO 24-02 figure as we read it (5% of ₱2,500 of purchases), _to confirm_. A week runs Monday to Sunday, Manila time. What counts is the Senior and PWD Discount on the Customer's Orders placed that week and not cancelled, as Voucher uses are counted (ADR 0015). It is the amount at checkout: a line packed short does not give the difference back to the week.
5. **No lock of its own guards the cap.** A Customer has one open Cart, and placing an Order closes it under a row lock (docs/03-ARCHITECTURE.md section 6). A second Order needs a new Cart, which can be priced only after the first Order is saved, so it sees what the first one spent. Only an Admin lowering the cap while an Order is being placed could let that one Order through at the old cap, which we accept.
6. **Qualifying Products**: a Merchandiser marks a Category as qualifying. A Product follows its Category or that Category's parent, unless its own setting says yes or no. That is the same reach a Promotion on a Category has.
7. **Discount IDs**: one per Customer, with its kind (Senior Citizen or PWD), the name on the ID, its number and one photo, and a status (pending, approved, rejected). Only signed-in Customers have one; a guest never gets the 5%. Saving it again with a change sends it back to pending. Staff who handle Freshness Claims approve or reject it with a note the Customer sees, and can withdraw an approval later (it becomes rejected). The Order keeps the kind, name and number it was placed with, for the Rider and the receipt.
8. **The photo is never public.** A Senior Citizen or PWD ID is sensitive personal information (a PWD ID names the disability). It is stored outside the public media folder and served only to signed-in staff and to the Customer who saved it. Product and Claim photos stay public as before.
9. **At the door** the Rider sees the name and ID number on the Order, never the photo, and asks to see the ID. If it does not match, the price does not change at the door (ADR 0025 point 14): the Rider leaves an Order Note and staff review the Discount ID.
10. **The receipt** shows the Senior and PWD Discount as a row, with the name and ID number, _to confirm with the accountant_ for the wording BIR expects.
11. **Data export and account deletion** (ADR 0020) include the Discount ID and its photo. Deleting the account deletes both; the name and number kept on past Orders are cleared like the rest of the Order's personal details.

## Considered options

- **The 5% as one discount on the Order, like a Voucher**: rejected, a line packed short would still get 5% off items the Customer never received.
- **Store the purchase limit (₱2,500) instead of the discount cap (₱125)**: the same rule at 5%. The discount cap is what the Customer is told and what staff check.
- **Let a parent Category's mark be undone on one child Category**: needs a three-way setting on every Category. The per-Product override covers the rare exception.
- **Show the Rider the photo**: more exposure of sensitive data for little gain; the Rider compares the card in hand with the name and number.

## Consequences

- New tables: `discount_ids` (customers module) and the one-row `discount_settings` (pricing module). New columns: `qualifying` on Categories and Products, `senior_pwd_discount_cents` on Orders and Order Lines, and the Discount ID's kind, name and number on Orders. The pricing module counts a week's Senior and PWD Discount from `orders` directly, the shortcut Vouchers already take; a table of its own would copy what the Order holds.
- Not built: an expiry date on the ID, the purchase booklet, limits on buying in bulk. Add them if the accountant or the lawyer says they are needed.
- Tests: the better of the Promotion or the 5%, the cap running out partway through a Cart, VAT after the 5%, the week boundary in Manila time, cancelled Orders giving their use back, the next Cart priced with what is left, a guest or an unapproved ID getting nothing, a short pick taking the 5% down with the line. One browser test (`e2e/senior-pwd.spec.ts`) runs the whole path: the Customer saves an ID, staff mark a Category and approve the ID, the 5% shows in the Cart, at Checkout, to the Rider and on the receipt, and the Rider reports a card that did not match.
