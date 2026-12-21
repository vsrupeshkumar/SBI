import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
test("claim delay inspection is isolated until applied and exports every wait pair", async ({
  page,
}) => {
  await page.goto("/");
  const panel = page.locator(".claim-stress");
  await panel.locator("summary").click();
  await panel
    .getByRole("combobox", { name: "Workplace delay", exact: true })
    .selectOption("6");
  await expect(panel.locator(".cs-result strong")).toHaveText("₹20,000");
  await expect(page.getByLabel("Work cover wait")).toHaveValue("0");
  await panel.getByText("Use these delays in all periods").click();
  await expect(page.getByLabel("Work cover wait")).toHaveValue("6");
  await expect(page.locator(".target-row strong").first()).toHaveText("4 / 6");
  await page.getByLabel("Personal life cover").fill("50000");
  await panel.locator(".cs-grid button").last().click();
  await expect(panel.locator(".cs-result")).toContainText(
    "First missed bill in month 5",
  );
  await panel.locator(".cs-grid [aria-pressed=true]").press("ArrowLeft");
  await expect(panel.locator(".cs-grid [aria-pressed=true]")).toBeFocused();
  await expect(panel.locator(".cs-result strong")).toHaveText("₹10,000");
  await panel.getByText("Reset test").click();
  await expect(panel.locator(".cs-result strong")).toHaveText("₹0");
  const event = page.waitForEvent("download");
  await panel.getByText(/Download all delay/).click();
  const csv = readFileSync(await (await event).path(), "utf8");
  expect(csv.trim().split("\r\n").length).toBe(508);
  expect(csv).toContain("before,6,6,6,5,6,20000,20000,0");
  await page.setViewportSize({ width: 320, height: 800 });
  await page.getByRole("button", { name: "हिन्दी" }).click();
  await expect(
    panel.getByText("निजी बीमा में देरी", { exact: false }).first(),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});
test("offline savings reminders stop at target and hide financial information", async ({
  page,
  context,
}) => {
  await context.setOffline(true);
  await page.setContent(readFileSync("dist/Saath-guide.html", "utf8"));
  await page.getByLabel("Last insured day at current job").fill("2098-08-15");
  await page.getByLabel("First insured day at new job").fill("2098-08-21");
  await page.getByRole("button", { name: /Your plan/ }).click();
  await expect(page.locator(".g-risk")).toContainText("₹20,000");
  await page.getByLabel(/How much can you save/).fill("7500");
  await page.locator(".g-calendar summary").click();
  await expect(page.locator(".g-calendar>div")).toHaveCount(3);
  await expect(page.locator(".g-calendar>div").last()).toContainText("₹5,000");
  const event = page.waitForEvent("download");
  await page.getByText(/Save calendar reminders/).click();
  const content = readFileSync(await (await event).path(), "utf8");
  expect(content.match(/BEGIN:VEVENT/g)).toHaveLength(3);
  expect(content).not.toMatch(/INR|₹|Asha|insurance/i);
  await page.getByLabel(/How much can you save/).fill("0");
  await expect(page.locator(".g-calendar")).toHaveCount(0);
});
