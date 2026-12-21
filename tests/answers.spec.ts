import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

test("household answers explain extra cash, switch language and send the original gap to the calendar", async ({
  page,
}) => {
  await page.goto("/#overview");
  const panel = page.locator(".answers");
  await expect(panel.locator("h3")).toContainText("Aug");
  await panel.getByRole("combobox").first().selectOption("0");
  await panel.getByRole("combobox").last().selectOption("2");
  await panel.getByRole("button", { name: "How can I close the gap?" }).click();
  await expect(panel.locator("h3")).toContainText("₹1,200");
  await expect(panel.locator(".ans-output p")).toContainText("₹1,017");
  await panel.getByText("How far can income fall?").click();
  await expect(panel.locator("h3")).toContainText("3%");
  await panel.getByText(/Show the first failing case/).click();
  await expect(page.locator("#dip")).toHaveValue("4");
  await page.setViewportSize({ width: 320, height: 850 });
  await panel.getByText("हिन्दी").click();
  await expect(panel.locator("h3")).toContainText("पहली कमी");
  await panel.locator("summary").click();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  const pending = page.waitForEvent("download");
  await panel.getByText(/गणना डाउनलोड/).click();
  const csv = readFileSync(await (await pending).path(), "utf8");
  expect(csv.split("\r\n")).toHaveLength(13);
  expect(csv).toContain("जनवरी");
  expect(csv).not.toContain("Sharma");
  await panel.getByText(/कैलेंडर में मूल/).click();
  await expect(page.locator(".calendar-tools")).toContainText(
    "4% dip in Jan–Mar",
  );
  await expect(page.locator(".month-cell[aria-pressed=true]")).toHaveClass(
    /missing/,
  );
});
