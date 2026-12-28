import { expect, test } from "@playwright/test";
import sharp from "sharp";

import { RUN, freshEmail } from "./run-tag";
import { signIn, signInAs as as } from "./sign-in";

// The Senior and PWD Discount (ADR 0026): a Customer saves a Senior Citizen
// ID, staff approve it, milk is Qualifying through its parent Category, and
// the 5% shows in the Cart, at Checkout, on the receipt and to the Rider.
// A new Customer, so no other test's totals change.
test.describe.configure({ timeout: 300_000 });

test("an approved Senior Citizen ID takes 5% off Qualifying Products, up to the Rider at the door", async ({
  browser,
  page,
}) => {
  const name = `Remedios Cruz ${RUN}`;
  const number = `SC-${RUN}`;

  // The Customer saves their ID once.
  await signIn(page, freshEmail("senior"), "/account/discount-id");
  await page.getByText("Senior Citizen ID", { exact: true }).click();
  await page.getByLabel("Name on the ID").fill(name);
  await page.getByLabel("ID number").fill(number);
  const photo = await sharp({
    create: { width: 600, height: 380, channels: 3, background: "#c8d8c0" },
  })
    .png()
    .toBuffer();
  await page
    .getByLabel("Photo of the ID")
    .setInputFiles({ name: "id.png", mimeType: "image/png", buffer: photo });
  await page.getByRole("button", { name: "Save ID" }).click();
  await expect(page.getByText("We're checking your ID.")).toBeVisible({
    timeout: 30_000,
  });

  // An Admin marks Dairy and eggs Qualifying, then approves the ID.
  const admin = await as(browser, "Admin");
  await admin.goto("/admin/categories", { waitUntil: "networkidle" });
  const dairy = admin
    .getByRole("checkbox", {
      name: "Dairy and eggs is Qualifying for the Senior and PWD Discount",
    })
    .filter({ visible: true });
  await dairy.check();
  const dairyForm = dairy.locator("xpath=ancestor::form");
  await dairyForm.getByRole("button", { name: "Save" }).click();
  await expect(dairyForm.locator("xpath=..").getByRole("status")).toHaveText(
    "Saved.",
    { timeout: 30_000 }
  );

  await admin.goto("/admin/discount-ids", { waitUntil: "networkidle" });
  await admin.getByRole("link", { name: new RegExp(name) }).click();
  await expect(
    admin.getByRole("img", { name: `The Senior Citizen ID of ${name}` })
  ).toBeVisible({ timeout: 30_000 });
  await admin.getByRole("button", { name: "Approve" }).click();
  await expect(admin.getByText(/^Approved by /)).toBeVisible({
    timeout: 30_000,
  });

  // 5 Fresh Milk: ₱575.00, less 5% (₱28.75), plus ₱49.00 delivery.
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByText("Approved. Your 5% comes off")).toBeVisible();
  await page.goto("/c/dairy-and-eggs/milk", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Add Fresh Milk to cart" }).click();
  const stepper = page.getByRole("group", { name: "Quantity of Fresh Milk" });
  for (let i = 2; i <= 5; i++) {
    await stepper.getByRole("button", { name: "Add one" }).click();
    await expect(
      page.getByRole("button", { name: new RegExp(`^Cart: .* ${i} items$`) })
    ).toBeVisible({ timeout: 30_000 });
  }
  await page.goto("/cart", { waitUntil: "networkidle" });
  await expect(
    page.getByText("Senior and PWD Discount, -₱28.75").first()
  ).toBeVisible();
  await expect(
    page.getByText(/^Senior and PWD Discount-₱28\.75$/)
  ).toBeVisible();

  await page.goto("/checkout", { waitUntil: "networkidle" });
  await page
    .getByLabel("House or unit number and street")
    .fill("12 Sampaguita Street");
  await page.getByLabel("City").selectOption("Pasig");
  await page.getByLabel("Barangay").fill("Kapitolyo");
  await page.getByRole("textbox", { name: "Landmark" }).fill("Near the chapel");
  await page.getByRole("button", { name: "Deliver here" }).click();
  await page.waitForLoadState("networkidle");
  await page
    .locator('input[name="slot"]:not([disabled])')
    .first()
    .locator("xpath=..")
    .click();
  await expect(page.getByText(/Held for you until \d/)).toBeVisible();
  await page.getByLabel("Mobile number").fill("0917 555 0177");
  const summary = page.getByRole("complementary", { name: "Order summary" });
  await expect(
    summary.getByText(/^Senior and PWD Discount-₱28\.75$/)
  ).toBeVisible();
  const place = page.getByRole("button", { name: /^Place order, / });
  await expect(place).toHaveText("Place order, ₱595.25");
  await place.click();
  await expect(page).toHaveURL(/\/checkout\/confirmed\/SW-/, {
    timeout: 30_000,
  });
  const orderNo = page.url().split("/").pop()!;
  await expect(page.getByTestId("order-total")).toHaveText("₱595.25");

  // Picked in full and sent out with Jun.
  const picker = await as(browser, "Picker", true);
  await picker.goto(`/admin/pick/${orderNo}`, { waitUntil: "networkidle" });
  await picker.getByRole("button", { name: "Start picking" }).click();
  await picker
    .getByRole("button", { name: "Found all 5" })
    .click({ timeout: 30_000 });
  await expect(picker.getByText("Done: found all 5")).toBeVisible({
    timeout: 30_000,
  });
  await picker.getByRole("button", { name: "Finish picking" }).click();
  await expect(picker.getByText("Ready for the Rider")).toBeVisible({
    timeout: 30_000,
  });
  const dispatcher = await as(browser, "Dispatcher");
  await dispatcher.goto("/admin/dispatch", { waitUntil: "networkidle" });
  const ready = dispatcher.getByRole("listitem").filter({ hasText: orderNo });
  await ready.getByLabel("Rider").selectOption({ label: "Jun Dela Rosa" });
  await ready.getByRole("button", { name: "Send out" }).click();
  await expect(
    dispatcher
      .getByRole("region", { name: /Out now/ })
      .getByRole("link", { name: orderNo })
  ).toBeVisible({ timeout: 30_000 });

  // The Rider sees the name and number, never the photo, and reports a
  // card that did not match. The price stays.
  const rider = await as(browser, "Rider", true);
  await rider.goto("/admin/deliveries", { waitUntil: "networkidle" });
  const stop = rider.getByRole("listitem").filter({ hasText: orderNo });
  await expect(stop).toContainText(
    "Senior and PWD Discount: ask to see the Senior Citizen ID."
  );
  await expect(stop).toContainText(`${name}, ${number}`);
  await expect(stop).toContainText("Collect ₱595.25 in cash");
  await expect(stop.getByRole("img")).toHaveCount(0);
  await stop.getByRole("button", { name: "ID did not match" }).click();
  await expect(
    stop.getByText("Noted for the Hub. Deliver at the same price.")
  ).toBeVisible({ timeout: 30_000 });

  // The Hub sees the Rider's note on the Order.
  await dispatcher.goto(`/admin/orders/${orderNo}`, {
    waitUntil: "networkidle",
  });
  await expect(
    dispatcher.getByText(/the Senior or PWD ID shown at the door did not match/)
  ).toBeVisible();

  // The receipt shows the 5% and the ID.
  await dispatcher.goto(`/admin/print/receipt/${orderNo}`, {
    waitUntil: "networkidle",
  });
  await expect(
    dispatcher.getByText(/^Senior and PWD Discount \(5%\)-₱28\.75$/)
  ).toBeVisible();
  await expect(dispatcher.getByText(/^Total₱595\.25$/)).toBeVisible();
  await expect(dispatcher.getByText(`${number}`).first()).toBeVisible();

  // The Rider brings it back, so Jun ends with no stop and no cash:
  // dispatch.spec.ts counts Jun's cash for the day.
  await stop.getByText("Could not deliver").click();
  await stop.getByLabel("What happened?").selectOption("Customer refused");
  await stop.getByRole("button", { name: "Bring it back" }).click();
  await expect(stop).toHaveCount(0, { timeout: 30_000 });
});
