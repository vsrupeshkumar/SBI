import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { languages } from "../src/guide";
import strings from "../src/guide-strings.json" with { type: "json" };

test("language changes preserve an editable plan, native digit inputs and offline projections", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.getByLabel("Language", { exact: true }).selectOption("te");
  await expect(page.locator("h1")).toContainText(strings.te.dates);
  await page.getByText("My numbers", { exact: true }).click();
  await page.getByLabel(/Last insured day/).fill("2099-01-31");
  await page.getByLabel(/First insured day/).fill("2099-02-02");
  await expect(page.getByRole("status").locator("strong")).toHaveText("1");
  const next = page.getByRole("button", { name: /Continue/ });
  await next.click();
  await expect(next).toBeDisabled();
  await page.getByLabel(/Home expenses/).fill("౫౦౦౦");
  await page.getByRole("button", { name: /Add an expense/ }).click();
  await page.getByLabel(/Expense name/).fill("Rent");
  await page.getByLabel(/Monthly amount/).fill("1000");
  await page.getByLabel(/Start month/).selectOption("3");
  await next.click();
  await page.getByLabel(/Available savings/).fill("२०००");
  await next.click();
  await expect(page.locator(".g-result")).toContainText("₹29,000");
  await page
    .getByRole("button", { name: /Try the monthly amount needed/ })
    .click();
  await expect(page.locator(".g-projection strong").last()).toHaveText("₹0");
  await page.getByLabel(/How much can you save/).fill("2000");
  await expect(page.locator(".g-projection strong").first()).toHaveText("15");
  await page.getByLabel("Language", { exact: true }).selectOption("ur");
  await expect(page.locator(".saath-guide")).toHaveAttribute("dir", "rtl");
  await page.getByLabel("English meanings").uncheck();
  await expect(page.locator("h1 small")).toHaveCount(0);
  const event = page.waitForEvent("download");
  await page.getByRole("button", { name: strings.ur.save }).click();
  const html = readFileSync(await (await event).path(), "utf8");
  const copy = await context.newPage();
  await context.setOffline(true);
  await copy.setContent(html);
  await expect(copy.locator("h1")).toHaveText(strings.ur.plan);
  await copy.getByLabel("Language", { exact: true }).selectOption("en");
  await expect(copy.locator(".g-result")).toContainText("₹29,000");
  await copy.getByLabel("Months to protect").selectOption("2");
  await expect(copy.locator(".g-result")).toContainText("₹8,000");
  await expect(copy.locator(".g-projection strong").first()).toHaveText("4");
  await copy.getByRole("button", { name: /Family bills/ }).click();
  await expect(copy.getByLabel("Expense name")).toHaveValue("Rent");
  await copy.getByText("Detailed view", { exact: false }).click();
  await copy.getByText("Start guided check").click();
  await expect(copy.getByLabel(/Last insured day/)).toHaveValue("2099-01-31");
});
test("all guide steps fit narrow screens in every language", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/#guide");
  for (const code of Object.keys(languages)) {
    await page.getByLabel("Language", { exact: true }).selectOption(code);
    for (const btn of await page.locator(".g-steps button").all()) {
      await btn.click();
      await expect(btn).toHaveAttribute("aria-current", "step");
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        code,
      ).toBeLessThanOrEqual(320);
    }
  }
});
test("guide and detailed views share preview cash without changing the savings input", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByText("Try the extra savings").click();
  await page.locator(".job-target").getByRole("slider").fill("10000");
  await page.getByText("Start guided check").click();
  await page.getByRole("button", { name: /Your plan/ }).click();
  await expect(page.locator(".g-result").last()).toContainText("₹10,000");
  await page.getByText("Clear preview").click();
  await expect(page.locator(".g-result")).toContainText("₹20,000");
  await page.getByRole("button", { name: /Savings & life cover/ }).click();
  await expect(page.getByLabel("Available savings")).toHaveValue("40000");
});
