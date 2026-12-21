import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
const headers = { "X-Saath-Request": "1" };
test("private changes handle retries, competing writers, overlapping fields and one-time approval", async ({
  page,
  browser,
}) => {
  const client = page.request,
    other = await browser.newContext();
  const get = async () => await (await client.get("/api/household")).json();
  const post = (route: string, data: unknown) =>
    client.post("/api/history/" + route, { headers, data });
  const initial = await get();
  const profile = structuredClone(initial.profile);
  profile.income[0]++;
  profile.income[1]++;
  profile.reserve = 0;
  const data = { profile, revision: 0, requestId: randomUUID() };
  const save = () => client.put("/api/household", { headers, data });
  const both = await Promise.all([save(), save()]);
  expect(both.map((r) => r.status())).toEqual([200, 200]);
  expect((await get()).revision).toBe(1);
  expect(
    (await post("watch", { field: "income.0", on: true })).ok(),
  ).toBeTruthy();
  profile.income[0]++;
  data.revision = 1;
  expect((await save()).status()).toBe(409);
  data.requestId = randomUUID();
  expect((await (await save()).json()).alerts).toEqual(["income.0"]);
  const selection = {
    revision: 2,
    target: 1,
    fields: ["income.0", "income.1"],
  };
  expect((await (await post("preview", selection)).json()).conflicts).toEqual([
    "income.0",
  ]);
  selection.fields = ["income.1"];
  const first = await (await post("preview", selection)).json();
  const { token } = await (await post("preview", selection)).json();
  expect(token).toHaveLength(24);
  expect((await post("apply", { token: first.token })).status()).toBe(409);
  expect(
    (
      await other.request.post("/api/history/apply", {
        headers,
        data: { token },
      })
    ).status(),
  ).toBe(409);
  const results = await Promise.all([
    post("apply", { token }),
    post("apply", { token }),
  ]);
  expect(results.map((r) => r.status()).sort()).toEqual([200, 409]);
  const saved = await get();
  expect(saved.revision).toBe(3);
  expect(saved.profile.income[0]).toBe(profile.income[0]);
  expect(saved.profile.income[1]).toBe(initial.profile.income[1]);
  expect(
    (await (await other.request.get("/api/history")).json()).items,
  ).toEqual([]);
  const note = { target: 1, text: "Private review", requestId: randomUUID() };
  for (let i = 0; i < 2; i++)
    expect((await (await post("notes", note)).json()).id).toBe(1);
  expect(
    (await post("notes", { ...note, text: "password: invalid" })).status(),
  ).toBe(400);
  expect(
    (
      await post("notes", { ...note, requestId: randomUUID(), reply: 6 })
    ).status(),
  ).toBe(409);
  await other.close();
});
test("mobile review watches, replies, previews financial impact and restores a field", async ({
  page,
}) => {
  await page.setViewportSize({ width: 340, height: 820 });
  const profile = (await (await page.request.get("/api/household")).json())
    .profile;
  await page.request.put("/api/household", {
    headers,
    data: { revision: 0, profile: { ...profile, reserve: 0, premium: 12000 } },
  });
  await page.goto("/#overview");
  await page.getByText("Plan history", { exact: false }).first().click();
  await page.locator(".h-entry").click();
  await page
    .getByRole("button", { name: "Watch", exact: true })
    .first()
    .click();
  await expect(page.getByText("Unwatch", { exact: true })).toBeVisible();
  await page.getByLabel("Private note").fill("Check premium");
  await page.getByRole("button", { name: "Add note" }).click();
  await page.getByRole("button", { name: "Reply", exact: true }).click();
  await page.getByLabel("Private note").fill("Confirmed");
  await page.getByRole("button", { name: "Add note" }).click();
  await expect(page.getByText(/↳ #1 Confirmed/)).toBeVisible();
  await page.getByLabel("Premium reserve", { exact: true }).uncheck();
  await page.getByRole("button", { name: "Preview undo" }).click();
  await expect(page.getByText(/Funded months .*→/)).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(340);
  await page.getByRole("button", { name: "Confirm undo" }).click();
  await expect(page.getByText("Revision 2", { exact: true })).toBeAttached();
  const saved = await (await page.request.get("/api/household")).json();
  expect(saved.profile.premium).toBe(profile.premium);
  expect(saved.profile.reserve).toBe(0);
});
