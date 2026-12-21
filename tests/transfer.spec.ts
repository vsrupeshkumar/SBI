import { test, expect } from "@playwright/test";
test("household handoff copies only selected fields and never writes back", async ({
  page,
}) => {
  const a = await (await page.request.get("/api/household")).json();
  const profile = {
    ...a.profile,
    example: false,
    expenses: 12345,
    savings: 98765,
    cover: 456780,
    name: "PrivateName",
    supportYears: 14,
  };
  expect(
    (
      await page.request.put("/api/household", {
        headers: { "X-Saath-Request": "1" },
        data: { profile, revision: a.revision },
      })
    ).ok(),
  ).toBeTruthy();
  for (const include of [false, true]) {
    await page.goto("/#planner");
    const transfer = page.locator(".household-guide");
    await transfer.locator("summary").click();
    await expect(transfer).toContainText("120 months");
    const checkbox = transfer.getByRole("checkbox");
    await expect(checkbox).not.toBeChecked();
    if (include) await checkbox.check();
    await transfer.getByText("Start with these figures").click();
    await expect(page).toHaveURL(/\/#guide$/);
    await expect(page.locator(".saath-guide")).not.toContainText("PrivateName");
    await page.getByRole("button", { name: /Family bills/ }).click();
    await expect(page.getByLabel("Home expenses per month")).toHaveValue(
      "12345",
    );
    await page.getByLabel("Home expenses per month").fill("500");
    await page.getByRole("button", { name: /Savings & life cover/ }).click();
    await expect(page.getByLabel("Available savings")).toHaveValue(
      include ? "98765" : "0",
    );
    await expect(page.getByLabel("Personal life benefit")).toHaveValue("0");
    expect(await (await page.request.get("/api/household")).json()).toEqual({
      profile,
      revision: 1,
    });
  }
});
