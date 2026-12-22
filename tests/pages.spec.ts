import { test, expect } from "@playwright/test";

test("Pages runs below /SBI/ without server requests and clears the demo", async ({
  page,
}) => {
  const root = process.env.PAGES_TEST_URL;
  test.skip(
    !root,
    "Set PAGES_TEST_URL to the published directory including its trailing slash.",
  );
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400 || r.url().includes("/api/")) errors.push(r.url());
  });
  await page.goto(root!);
  await expect(page.getByText("Log in with ChatGPT")).toBeVisible();
  await expect(page.getByText(/Sharma/)).toHaveCount(0);
  await page.getByText("Explore sample plan").click();
  await expect(page.locator(".answers")).toBeVisible();
  await page
    .getByRole("button", { name: "Edit household", exact: true })
    .click();
  await page.getByLabel("Household nickname").fill("Mehta");
  for (let i = 0; i < 2; i++)
    await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Save household" }).click();
  await expect(page.getByText("Namaste, Mehta family")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Namaste, Mehta family")).toBeVisible();
  await page.getByRole("button", { name: "Export plan" }).click();
  const download = page.waitForEvent("download");
  await page.getByText("Download text file").click();
  expect((await download).suggestedFilename()).toContain(".txt");
  await page.getByRole("link", { name: /Compare two savings plans/ }).click();
  await expect(page.locator(".ab-grid")).toBeVisible();
  await page.goto(root + "?demo=1#track");
  await page.getByLabel("First month").selectOption("0");
  await page.getByLabel("Actually set aside").fill("1200");
  await page.getByLabel("Premium paid from reserve").fill("1200");
  await page.getByRole("button", { name: "Record Jan" }).click();
  await expect(page.locator(".tracker").getByRole("status")).toContainText(
    "entry saved",
  );
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Edit Jan entry" }),
  ).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page.getByText("Clear demo data").click();
  await expect(page.getByLabel("First month")).toBeVisible();
  await page.goto(root + "?demo=1#overview");
  await expect(page.getByText("Namaste, Sharma family")).toBeVisible();
  expect(errors).toEqual([]);
});
