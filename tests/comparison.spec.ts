import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

test("compare, inspect opposite outcomes and download both traces without a save", async ({
  page,
}) => {
  await page.goto("/#overview");
  const before = await (await page.request.get("/api/household")).json();
  await page.getByRole("link", { name: /Compare two savings plans/ }).click();
  await expect(page.locator(".ab-summary")).toContainText("B in 533");
  await page.getByText(/Biggest risk of B/).click();
  await expect(page.locator(".ab-result")).toContainText("A reduces");
  await page.getByText(/Biggest benefit of B/).click();
  await expect(page.locator(".ab-result")).toContainText("B reduces");
  await page.getByLabel("Drop duration").selectOption("1");
  await expect(page.locator(".ab-grid button")).toHaveCount(120);
  await page.locator(".ab-grid button").last().click();
  await expect(page.locator(".ab-result")).toContainText("Dec · 100%");
  await page.getByRole("slider").fill("0");
  await expect(page.locator(".ab-summary")).toContainText("780 tied");
  await page.getByText(/Most cases fully funded/).click();
  await page.getByText(/Monthly targets, deposits/).click();
  await page.setViewportSize({ width: 320, height: 800 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  for (const [label, lines] of [
    ["Download selected schedule", 13],
    ["Download 780 cases", 781],
  ] as const) {
    const pending = page.waitForEvent("download");
    await page.getByText(label).click();
    const csv = readFileSync(await (await pending).path(), "utf8");
    expect(csv.trim().split("\r\n")).toHaveLength(lines);
    expect(csv).not.toContain(before.profile.name);
  }
  expect(await (await page.request.get("/api/household")).json()).toEqual(
    before,
  );
});
