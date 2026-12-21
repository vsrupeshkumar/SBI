import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { todayParts } from "../src/tracker";
const headers = { "X-Saath-Request": "1" };
const year = todayParts().year;

test("tracker scopes sessions, years and sample entries, handles concurrency and checks household version", async ({
  page,
  browser,
}) => {
  const other = await browser.newContext();
  try {
    const client = page.request;
    const household = await (await client.get("/api/household")).json();
    const url = "/api/tracker?year=" + year;
    const payload = {
      year,
      revision: 0,
      householdRevision: 0,
      requestId: randomUUID(),
      change: {
        kind: "record",
        month: 0,
        opening: 1000,
        saved: 300,
        paid: 1200,
      },
    };
    const send = (data: unknown) =>
      client.post("/api/tracker", { headers, data });
    expect(
      (await client.post("/api/tracker", { data: payload })).status(),
    ).toBe(403);
    expect((await send({ ...payload, year: year + 1 })).status()).toBe(422);
    expect(
      (
        await send({ ...payload, change: { ...payload.change, saved: -1 } })
      ).status(),
    ).toBe(400);
    const concurrent = await Promise.all([send(payload), send(payload)]);
    expect(concurrent.map((r) => r.status())).toEqual([200, 200]);
    expect(
      (
        await send({ ...payload, change: { ...payload.change, saved: 900 } })
      ).status(),
    ).toBe(409);
    const edit = {
      ...payload,
      revision: 1,
      change: { kind: "record", month: 0, saved: 500, paid: 1200 },
    };
    const writes = await Promise.all([
      send({ ...edit, requestId: randomUUID() }),
      send({ ...edit, requestId: randomUUID() }),
    ]);
    expect(writes.map((r) => r.status()).sort()).toEqual([200, 409]);
    expect((await (await client.get(url)).json()).book.revision).toBe(2);
    expect((await (await other.request.get(url)).json()).book.entries).toEqual(
      [],
    );
    expect(
      (await (await client.get("/api/tracker?year=" + (year - 1))).json()).book
        .entries,
    ).toEqual([]);
    expect(
      (
        await client.put("/api/household", {
          headers,
          data: {
            revision: 0,
            profile: { ...household.profile, example: false },
          },
        })
      ).status(),
    ).toBe(200);
    expect((await send(payload)).status()).toBe(409);
    expect((await (await client.get(url)).json()).book.entries).toEqual([]);
  } finally {
    await other.close();
  }
});

test("a recorded gap updates the dashboard, survives reload, and can be corrected and removed", async ({
  page,
}) => {
  await page.goto("/#overview");
  await page.getByRole("link", { name: /Track savings and payments/ }).click();
  const tracker = page.locator(".tracker");
  await expect(tracker.locator("h1")).toHaveText("Premium tracker");
  await page.getByLabel("Reserve before this month").fill("500");
  await page.getByLabel("Actually set aside").fill("४००");
  await page.getByLabel("Premium paid from reserve").fill("1000");
  await expect(page.getByRole("alert")).toContainText("exceed available cash");
  await expect(page.getByRole("button", { name: "Record Jan" })).toBeDisabled();
  await page.getByLabel("Premium paid from reserve").fill("800");
  await expect(tracker.locator(".tr-summary")).toContainText("₹100");
  await page.getByRole("button", { name: "Record Jan" }).click();
  await expect(tracker.getByRole("status")).toContainText("Jan entry saved");
  await page.reload();
  await expect(tracker.locator(".tr-warning")).toContainText("₹400");
  await tracker.getByRole("slider").fill("100");
  await tracker.getByText("What if I clear all unpaid premiums?").click();
  await expect(tracker.locator(".tr-impact")).toContainText("₹300");
  await expect(tracker.locator(".tr-impact")).toContainText("₹13,200");
  await expect(tracker.locator(".tr-insight")).toContainText("February");
  await tracker.getByRole("button", { name: /Jan reserve/ }).click();
  await expect(tracker.locator(".tr-readout")).toContainText("₹100 left");
  const p = page.waitForEvent("download");
  await tracker.getByText("Download CSV").click();
  const csv = readFileSync(await (await p).path(), "utf8");
  expect(csv).toContain("Jan,recorded,1200,400,800,100,400,");
  expect(csv).toContain("Feb,projection,1200,0,100,0,1100,100");
  expect(csv).not.toContain("Sharma");
  await page.goto("/#overview");
  await expect(page.locator(".hero h1")).toContainText("₹400 unpaid");
  await page.getByText("Review tracker").click();
  await page.setViewportSize({ width: 320, height: 850 });
  await page.getByRole("button", { name: "Edit Jan entry" }).click();
  await page.getByLabel("Actually set aside").fill("900");
  await page.getByText(/Fill full premium/).click();
  await page.getByRole("button", { name: "Save correction" }).click();
  await expect(tracker.getByRole("status")).toContainText("corrected");
  await expect(tracker.locator(".tr-warning")).toHaveCount(0);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await page.getByRole("button", { name: "Edit Jan entry" }).click();
  await page.getByText("Remove latest entry").click();
  await page.getByText("Confirm removal").click();
  await expect(tracker.getByRole("status")).toContainText("removed");
  await expect(tracker.locator(".tr-summary")).toContainText("0 of 12 months");
});

test("record and reverse a late payment on mobile without changing the original cash balance", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 850 });
  await page.goto("/#track");
  await page.getByLabel("Tracking year").selectOption(String(year - 1));
  await expect(page.locator(".tr-heading")).toContainText(String(year - 1));
  await page.getByLabel("Reserve before this month").fill("0");
  await page.getByLabel("Actually set aside").fill("800");
  await page.getByLabel("Premium paid from reserve").fill("800");
  await page.getByText("Record Jan", { exact: true }).click();
  await expect(page.locator(".tr-warning")).toContainText("₹400");
  await page.getByLabel("Actually set aside").fill("1200");
  await page.getByLabel("Premium paid from reserve").fill("1200");
  await page.getByLabel(/January · up to/).fill("४००");
  await expect(page.getByRole("alert")).toContainText("exceed available cash");
  await page.getByLabel("Actually set aside").fill("1600");
  await expect(page.locator(".tr-preview")).toContainText("Unpaid ₹400 → ₹0");
  await page.getByText("Record Feb", { exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Feb entry saved");
  await page.reload();
  await page.getByLabel("Tracking year").selectOption(String(year - 1));
  await expect(page.locator(".tr-receipts")).toContainText("Feb payment");
  await expect(page.locator(".tr-summary")).toContainText("₹2,400");
  await expect(page.locator(".tr-warning")).toHaveCount(0);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await page.getByRole("button", { name: "Edit Feb entry" }).click();
  await expect(page.getByLabel(/January · up to/)).toHaveValue("400");
  await page.getByText("Remove latest entry").click();
  await page.getByText("Confirm removal").click();
  await expect(page.getByRole("status")).toContainText("removed");
  await expect(page.locator(".tr-warning")).toContainText("₹400");
});
