import { chromium, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage({
    offline: true,
    viewport: { width: 360, height: 760 },
  });
  const failures: string[] = [];
  page.on("request", (r) => {
    if (r.url().startsWith("http")) failures.push(r.url());
  });
  page.on("pageerror", (err) => failures.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") failures.push(msg.text());
  });
  await page.setContent(readFileSync("dist/Saath-offline.html", "utf8"));
  await expect(page.locator(".target-fix strong")).toHaveText("₹20,000");
  await page.getByText("Try the extra savings").click();
  await page.locator(".job-target").getByRole("slider").fill("10000");
  await expect(page.locator(".target-row strong").nth(1)).toHaveText("5 / 6");
  await page.getByRole("button", { name: "हिन्दी" }).click();
  await page.locator(".target-details > summary").click();
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.locator(".target-details button.primary").click(),
  ]);
  expect(file.suggestedFilename()).toBe("Saath-family-hi.html");
  await page.evaluate(() => document.fonts.ready.then(() => true));
  expect(
    await page.evaluate(() =>
      Array.from(document.images).every(
        (i) => i.complete && i.naturalWidth > 0,
      ),
    ),
  ).toBe(true);
  await page.setContent(readFileSync("dist/Saath-guide.html", "utf8"));
  await expect(page.locator(".saath-guide h1")).toContainText("Cover dates");
  await page.getByLabel("Language", { exact: true }).selectOption("ta");
  await page.getByRole("button", { name: /Your plan/ }).click();
  await expect(page.locator(".g-result")).toContainText("₹20,000");
  expect(failures).toEqual([]);
  console.log(
    "Offline calculator, partial savings, images and Hindi card download passed.",
  );
} finally {
  await browser.close();
}
