import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { analyse } from "../src/domain";

test("household editing persists, scenarios update, checklist saves and export works", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/#overview");
  await expect(
    page.getByRole("heading", {
      name: "Your premiums are on track.",
    }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Edit household", exact: true })
    .click();
  await page.getByLabel("Household nickname").fill("Mehta");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Premium reserve already set aside").fill("0");
  await page.getByRole("button", { name: "Save household" }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(page.getByText("Namaste, Mehta family")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Namaste, Mehta family")).toBeVisible();
  await page
    .getByRole("button", { name: "Premium planner", exact: true })
    .click();
  await page.getByRole("button", { name: "40% dip" }).click();
  await expect(page.getByText("Funding gap to address")).toBeVisible();
  await expect(page.getByRole("row")).toHaveCount(13);
  await page
    .getByRole("button", { name: "Family checklist", exact: true })
    .click();
  await page.getByRole("checkbox").nth(2).check();
  await expect(page.getByText("1 of 5 steps complete")).toBeVisible();
  await page.reload();
  await page
    .getByRole("button", { name: "Family checklist", exact: true })
    .click();
  await expect(page.getByRole("checkbox").nth(2)).toBeChecked();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export plan", exact: true }).click();
  await page.getByRole("button", { name: /Download text file/ }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("saath-family-plan.txt");
  const r = await page.request.get("/api/report?shock=40");
  expect(await r.text()).toContain("Mehta household");
  expect(errors).toEqual([]);
});

test("API enforces validation, session isolation, request verification and revisions", async ({
  browser,
}) => {
  const a = await browser.newContext(),
    b = await browser.newContext();
  const readA = await (await a.request.get("/api/household")).json(),
    readB = await (await b.request.get("/api/household")).json();
  expect(await (await a.request.get("/api/report")).text()).toContain(
    `Funded premium months: ${analyse(readA.profile).fundedMonths}/12`,
  );
  expect(readB.profile.name).toBe("Sharma");
  const profile = { ...readA.profile, name: "Isolated", example: false };
  expect(
    (
      await a.request.put("/api/household", {
        data: { profile, revision: readA.revision },
      })
    ).status(),
  ).toBe(403);
  const headers = { "X-Saath-Request": "1" };
  expect(
    (
      await a.request.put("/api/household", {
        headers,
        data: {
          profile: { ...profile, premium: -10 },
          revision: readA.revision,
        },
      })
    ).status(),
  ).toBe(400);
  expect(
    (
      await a.request.put("/api/household", {
        headers,
        data: { profile, revision: readA.revision },
      })
    ).status(),
  ).toBe(200);
  expect(
    (
      await a.request.put("/api/household", {
        headers,
        data: { profile, revision: readA.revision },
      })
    ).status(),
  ).toBe(409);
  expect(
    (await (await b.request.get("/api/household")).json()).profile.name,
  ).toBe("Sharma");
  expect((await a.request.get("/api/report?shock=foo")).status()).toBe(400);
  await a.close();
  await b.close();
});

test("desktop and mobile layouts render without horizontal overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.goto("/#overview");
  await expect(
    page.getByRole("heading", {
      name: "Your premiums are on track.",
    }),
  ).toBeVisible();
  await page.screenshot({ path: "test-results/desktop.png", fullPage: true });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/mobile.png",
    fullPage: true,
    animations: "disabled",
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);

  await page
    .getByRole("button", { name: "Premium planner", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Premium planner" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page
    .getByRole("button", { name: "Edit household", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
});

test("failed saves keep edits recoverable and research downloads are available", async ({
  page,
}) => {
  await page.goto("/#overview");
  await page
    .getByRole("button", { name: "Edit household", exact: true })
    .click();
  await page.getByLabel("Household nickname").fill("Recoverable");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.route("**/api/household", (route) =>
    route.request().method() === "PUT"
      ? route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({
            error: "Temporary connection issue. Please retry.",
          }),
        })
      : route.continue(),
  );
  await page.getByRole("button", { name: "Save household" }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
    "Temporary connection issue",
  );
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByLabel("Household nickname")).toHaveValue(
    "Recoverable",
  );
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.unroute("**/api/household");
  await page.getByRole("button", { name: "Save household" }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page.getByRole("button", { name: "About Saath", exact: true }).click();
  await expect(
    page.getByRole("link", { name: "Download pitch notes" }),
  ).toBeVisible();
  const pitch = await page.request.get("/api/pitch");
  expect(pitch.status()).toBe(200);
  expect(await pitch.text()).toContain("two-slide pitch content");
  const research = await page.request.get("/api/research");
  expect(research.status()).toBe(200);
  expect(await research.text()).toContain("XIME Bangalore");
});

test("Cash flow and monsoon controls carry the scenario into the calendar", async ({
  page,
}) => {
  await page.goto("/#overview");
  await page.getByRole("button", { name: "Reserve", exact: true }).click();
  const oct = page.getByRole("button", { name: /Oct: reserve/ });
  await oct.focus();
  await oct.press("ArrowRight");
  await expect(
    page.getByRole("button", { name: /Nov: reserve/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("Preview income reduction").press("ArrowRight");
  await page.getByText("Explore scenario").click();
  await expect(page.locator("#shock")).toHaveValue("45");
  await expect(page.getByText(/first shortfall is in Aug/)).toBeVisible();
  await page.getByLabel("Only funding gaps").check();
  await expect(page.getByRole("row")).toHaveCount(2);
  await page.getByRole("button", { name: /Jun: funded/ }).click();
  await expect(page.locator("#month-Jun")).toBeFocused();
  await expect(page.getByRole("row")).toHaveCount(13);
  await page.getByRole("button", { name: "Overview" }).click();
  const response = page.waitForResponse((r) =>
    r.url().includes("/api/report?shock=0&"),
  );
  await page.getByRole("button", { name: "Export plan" }).click();
  await page.getByRole("button", { name: /Download text file/ }).click();
  expect((await response).ok()).toBeTruthy();
});
test("Mobile edits can be reviewed or discarded without changing the saved plan", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/#overview");
  await page.locator(".profile").click();
  await page.getByLabel("Household nickname").fill("Testing");
  await page.keyboard.press("Escape");
  await page.getByText("Keep editing").click();
  await page.getByText("Continue", { exact: true }).click();
  await page.getByLabel("Jan income").fill("40000");
  await page.getByText("Use January for all months").click();
  await expect(page.getByLabel("Dec income")).toHaveValue("40000");
  await page.keyboard.press("Escape");
  await page.getByText("Discard changes").click();
  await expect(page.getByText("Namaste, Sharma family")).toBeVisible();
});

test("A phone can open a shortfall directly from the funding calendar", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/#planner");
  await page.getByRole("button", { name: "40% dip" }).click();
  await page.getByRole("button", { name: /Aug: .* short/ }).click();
  const month = page.locator("#compact-Aug");
  await expect(month.getByText("Closing reserve")).toBeVisible();
  await expect(month).toContainText("₹1,200 short");
  await expect(month).toBeFocused();
});

test("Family card responds to the pointer and flips with a keyboard", async ({
  page,
}) => {
  await page.goto("/#overview");
  const pass = page.getByRole("button", { name: /Flip card/ });
  await expect(pass).toHaveAccessibleDescription(/50,00,000/);
  await pass.hover();
  await expect(pass).toHaveAttribute("style", /--glint/);
  await pass.press("Enter");
  await expect(pass).toHaveAccessibleDescription(
    /Annual premium.*14,400.*12 \/ 12/,
  );
  await pass.press("Space");
  await expect(pass).toHaveAccessibleName(/premium details/);
});
test("Touch and reduced motion keep funding details available without tilt", async ({
  browser,
  baseURL,
}) => {
  const p = await browser.newPage({
    baseURL,
    viewport: { width: 360, height: 740 },
    reducedMotion: "reduce",
    hasTouch: true,
  });
  await p.goto("/#overview");
  const pass = p.locator(".family-pass");
  await pass.hover();
  await expect(pass).not.toHaveAttribute("style", /--glint/);
  await p.locator(".flip").tap();
  await expect(p.locator(".reverse")).toHaveAttribute("aria-hidden", "false");
  expect(
    await p
      .locator(".foil")
      .evaluate((el) => getComputedStyle(el).transitionDuration),
  ).toBe("0s");
  await pass.tap();
  await expect(p.locator(".front")).toHaveAttribute("aria-hidden", "false");
  await p.close();
});

test("monsoon comparison, reversible adjustment and matching PDF export", async ({
  page,
}) => {
  await page.goto("/#overview");
  await expect(page.locator(".chart-foot")).toContainText("₹19,200");
  await page.locator("#dip").fill("20");
  await expect(page.locator(".chart-foot")).toContainText("₹25,600");
  await page.getByText("Explore scenario").click();
  await page.getByRole("button", { name: "Preview adjusted plan" }).click();
  await expect(page.locator("#month-Apr")).toContainText("₹3,114");
  await expect(page.locator("#month-Aug")).toContainText("Funded");
  await page.getByRole("button", { name: "Export plan" }).click();
  await expect(page.getByRole("dialog")).toContainText("Adjusted savings");
  const dl = page.waitForEvent("download");
  const pdf = page.waitForResponse(
    (r) =>
      r.url().includes("shock=20&prepare=1") && r.url().includes("format=pdf"),
  );
  await page.getByRole("button", { name: /Download PDF/ }).click();
  expect((await dl).suggestedFilename()).toBe("saath-family-plan.pdf");
  expect((await pdf).headers()["content-type"]).toContain("application/pdf");
  await page.getByRole("button", { name: "Show original plan" }).click();
  await expect(page.locator("#month-Aug")).toContainText("₹1,200 short");
  await page.getByRole("button", { name: "Baseline" }).click();
  await expect(page.locator(".adjustment")).toHaveCount(0);
  const data = await (await page.request.get("/api/household")).json();
  expect(data.revision).toBe(0);
  expect(
    (
      await page.request.get("/api/report?shock=40&revision=1&format=pdf")
    ).status(),
  ).toBe(409);
});

test("mobile adjustment updates the calendar and resets when income changes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 760 });
  await page.goto("/#planner");
  await page.getByRole("button", { name: "40% dip" }).click();
  await page.getByRole("button", { name: "Preview adjusted plan" }).click();
  await expect(page.locator("#compact-Apr")).toContainText("₹3,114");
  await expect(page.locator("#compact-Aug")).toContainText("Funded");
  await page.locator("#shock").fill("5");
  await expect(page.locator("#compact-Aug")).toContainText("₹320 short");
  await expect(page.getByText("Preview adjusted plan")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
});

test("calendar links, keyboard controls and reminder download work together", async ({
  page,
}) => {
  await page.goto("/#overview");
  await page
    .getByRole("button", { name: "View Aug savings in calendar" })
    .click();
  await expect(page.locator(".month-inspector")).toContainText("August");
  await page.getByRole("button", { name: /August, save/ }).press("ArrowRight");
  await expect(page.locator(".month-inspector")).toContainText("September");
  await page.getByText("Add reminders").click();
  await page.getByLabel("Day of month").selectOption({ label: "15" });
  const download = page.waitForEvent("download");
  await page.getByText("Download calendar (.ics)").click();
  const file = await download;
  const { readFile } = await import("node:fs/promises");
  const text = await readFile(await file.path(), "utf8");
  expect(text.match(/BEGIN:VEVENT/g)).toHaveLength(12);
  expect(text.match(/DTSTART;VALUE=DATE:\d{6}15/g)).toHaveLength(12);
  expect(text).not.toMatch(/INR|Sharma|Pune|₹/);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
});
test("adjusted savings carry through to the calendar, with an explicit reset", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#overview");
  await page.getByText("Explore scenario").click();
  await page.getByText("Preview adjusted plan").click();
  await page.getByText("View adjusted calendar").click();
  await expect(page.locator(".month-inspector")).toContainText("₹3,114");
  await expect(page.locator(".month-inspector")).toContainText("₹1,200 extra");
  await page.getByText("Reset to baseline").click();
  await expect(page.locator(".month-inspector")).toContainText("₹1,914");
});
test("cover preview is reversible and does not write to the household", async ({
  page,
}) => {
  await page.goto("/#family");
  await page.getByLabel("Years of support").fill("20");
  await expect(page.locator(".support-results")).toContainText("₹15,40,000");
  await page.getByText("Reset to saved estimate").click();
  await expect(page.locator("#years")).toHaveValue("15");
  expect(
    (await (await page.request.get("/api/household")).json()).revision,
  ).toBe(0);
});

test("year-round stress panel compares rules, changes severity and exports the trace", async ({
  page,
}) => {
  await page.goto("/#planner");
  await page
    .getByRole("button", { name: "Test income drops across the year" })
    .click();
  const panel = page.locator("#resilience");
  await expect(panel).toContainText("₹7,000");
  await expect(panel).toContainText("6 / 10");
  await expect(panel.locator(".resilience-detail")).toContainText(
    "Jul sets the minimum reserve",
  );
  await panel.getByLabel("Income drop").selectOption("20");
  await expect(panel).toContainText("₹2,800");
  await panel.getByRole("button", { name: /Jun–Aug/ }).click();
  await expect(panel.locator(".resilience-detail")).toContainText("Jun–Aug");
  const pending = page.waitForEvent("download");
  await panel.getByRole("button", { name: "Export stress test" }).click();
  const file = await pending;
  const { readFile } = await import("node:fs/promises");
  expect(await readFile(await file.path(), "utf8")).toContain("20,Jun–Aug,Jan");
});

test("mobile user can compare a shock schedule and export the selected window", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#planner");
  await page
    .getByRole("button", { name: "Test income drops across the year" })
    .click();
  await page.getByText("Preview monthly savings schedule").click();
  const schedule = page.locator(".reserve-schedule");
  await expect(schedule.getByRole("heading")).toHaveText(
    "Mar–May savings schedule",
  );
  await expect(schedule).toContainText("₹1,200 a month");
  await expect(schedule).toContainText("₹595");
  await page
    .locator("#resilience")
    .getByRole("button", { name: /Jun–Aug/ })
    .click();
  await expect(schedule.getByRole("heading")).toHaveText(
    "Jun–Aug savings schedule",
  );
  await expect(schedule.getByRole("row")).toHaveCount(13);
  const pending = page.waitForEvent("download");
  await schedule.getByRole("button", { name: "Export schedule" }).click();
  const file = await pending;
  const { readFile } = await import("node:fs/promises");
  const csv = await readFile(await file.path(), "utf8");
  expect(csv).toContain("40,Jun–Aug,Jan,7000,1200,800,403,800,1200,6600");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});

test("reserve choices update the schedule, validate the limit and export the chosen budget", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#planner");
  await page
    .getByRole("button", { name: "Test income drops across the year" })
    .click();
  await page.getByText("Preview monthly savings schedule").click();
  const schedule = page.locator(".reserve-schedule");
  const limit = schedule.getByLabel("Monthly savings limit");
  await schedule.getByRole("radio", { name: /Half a premium/ }).check();
  await expect(limit).toHaveValue("600");
  await expect(schedule.locator(".reserve-figures")).toContainText("₹10,200");
  await limit.fill("");
  await expect(schedule.getByRole("alert")).toBeVisible();
  await expect(
    schedule.getByRole("button", { name: "Export schedule" }),
  ).toBeDisabled();
  await limit.fill("600");
  await expect(schedule.getByRole("table")).toBeVisible();
  const pending = page.waitForEvent("download");
  await schedule.getByRole("button", { name: "Export schedule" }).click();
  const { readFile } = await import("node:fs/promises");
  expect(await readFile(await (await pending).path(), "utf8")).toContain(
    "40,Mar–May,Jan,10200,600,800,403,600,1200,9600",
  );
  await schedule.getByRole("radio", { name: /Reserve only/ }).check();
  await expect(limit).toHaveValue("0");
  await expect(schedule.locator(".reserve-figures")).toContainText("₹14,400");
});

test("payday check explains and exports the minimum savings change from the overview", async ({
  page,
}) => {
  const { readFile } = await import("node:fs/promises");
  await page.goto("/#overview");
  await page
    .getByRole("button", { name: /Check payday against due date/ })
    .click();
  await expect(page).toHaveURL(/#payday$/);
  const summary = page.getByRole("region", { name: "Current plan" });
  const changes = page.getByRole("region", { name: "Revised savings" });
  await expect(summary).toContainText("₹595");
  await expect(summary).toContainText("32 days");
  await expect(changes).toContainText("Save ₹1,200 earlier");
  await page.getByRole("button", { name: "Show all 12 months" }).click();
  await expect(changes.locator(".timing-list>div")).toHaveCount(13);
  await page.getByRole("button", { name: "10 Aug, ₹1,200 short" }).click();
  await expect(page.locator(".timing-inspector")).toContainText("By 10 Aug");
  const receipt = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export check" }).click();
  const file = await receipt;
  const year = new Date().getFullYear() + 1;
  expect(file.suggestedFilename()).toBe("saath-payday-" + year + ".csv");
  const text = await readFile(await file.path(), "utf8");
  expect(text).toContain("3600,605,1200,-595,0");
  expect(text).not.toContain("Sharma");
  await page.getByLabel("Maximum pay delay").fill("4");
  await expect(changes).toContainText("Keep your savings schedule");
  await page.getByLabel("Maximum pay delay").press("ArrowRight");
  await expect(summary).toContainText("₹595");
  await page.getByLabel("Maximum pay delay").fill("45");
  await expect(changes).toContainText("Add ₹1,200 to your opening reserve");
  await expect(summary).toContainText("with top-up");
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(page.getByLabel("Maximum pay delay")).toHaveValue("7");
  expect(
    (await (await page.request.get("/api/household")).json()).revision,
  ).toEqual(0);
});

test("individual paydays work on a small phone and the planner reopens the preview", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/#planner");
  await page
    .getByRole("button", { name: "Check payday against due date" })
    .click();
  await page.getByLabel("Usual payday").selectOption("2");
  await page.getByLabel("Premium due").selectOption("10");
  await expect(page.locator(".timing-changes")).toContainText(
    "Keep your savings schedule",
  );
  await page.getByText("Adjust individual paydays").click();
  await page.getByLabel("Mar expected payday").selectOption("10");
  await expect(page.locator(".timing-result")).toContainText("₹595");
  await expect(page.locator(".timing-track")).toContainText("17 Mar");
  await expect(page.locator(".timing-buffer")).toContainText(
    "Short even on time",
  );
  expect(
    await page.evaluate(
      () => document.querySelector(".payday")!.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.locator(".back-to-planner").click();
  await page
    .getByRole("button", { name: "Check payday against due date" })
    .click();
  await expect(page.locator(".timing-result")).toContainText("₹595");
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(page.getByLabel("Usual payday")).toHaveValue("5");
  await page.getByText("Adjust individual paydays").click();
  await expect(page.getByLabel("Mar expected payday")).toHaveValue("");
});

test("a zero premium keeps payday export unavailable", async ({ page }) => {
  const current = await (await page.request.get("/api/household")).json();
  await page.request.put("/api/household", {
    headers: { "X-Saath-Request": "1" },
    data: {
      ...current,
      profile: { ...current.profile, example: false, premium: 0 },
    },
  });
  await page.goto("/#payday");
  await expect(
    page.getByRole("heading", { name: "Set a monthly premium first" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Export check" })).toHaveCount(
    0,
  );
});

test("the new home page compares cover periods privately, shows uncertainty and drafts distinct HR questions", async ({
  page,
}) => {
  const calls: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/")) calls.push(r.url());
  });
  await page.goto("/");
  const result = page.locator(".job-results");
  await expect(page.getByText("14 days between covers")).toBeVisible();
  await expect(result).toContainText("4 of 24 months");
  await expect(result).toContainText("₹1,64,000");
  await page.getByRole("button", { name: "Current job", exact: true }).click();
  await expect(result).toContainText("24 of 24 months");
  const year = (
    await page.getByLabel("Last day covered at current job").inputValue()
  ).slice(0, 4);
  await page.getByLabel("First day covered at new job").fill(year + "-06-01");
  await expect(page.getByText("No gap in dates")).toBeVisible();
  await expect(page.getByRole("button", { name: "Between jobs" })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "My numbers" }).click();
  await expect(page.getByText("Dates to confirm")).toBeVisible();
  await page.getByLabel("Home expenses per month").fill("9000");
  await page.getByLabel("Available family savings").fill("27000");
  await expect(result).toContainText("3 of 24 months");
  await page.getByLabel("Available family savings").fill("-1");
  await expect(result).toContainText("Check the amounts");
  await page.getByRole("button", { name: "Ask HR" }).click();
  await expect(page.getByLabel("Message to HR")).toHaveValue(/last day/);
  await page.getByRole("button", { name: "New employer" }).click();
  await expect(page.getByLabel("Message to HR")).toHaveValue(/waiting period/);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  expect(calls).toEqual([]);
  await page.getByRole("link", { name: "Household planner" }).click();
  await expect(page.locator(".hero")).toBeVisible();
  await page.locator(".job-launch").click();
  await expect(page.getByText("14 days between covers")).toBeVisible();
});

test("mobile Hindi keeps amounts and a pending premium never counts same-day pay", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/#switch");
  await page.getByLabel("Available family savings").fill("50000");
  await page.getByRole("button", { name: "हिन्दी" }).click();
  await expect(page.locator(".job-runway")).toContainText("5 / 24");
  await expect(page.locator(".job-page")).toHaveAttribute("lang", "hi");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.getByRole("button", { name: "English" }).click();
  await page.locator(".debit-check summary").click();
  for (const [label, n] of [
    ["Premium due", "1200"],
    ["Cash available today", "3000"],
    ["Cash to protect for essentials", "2400"],
    ["Extra usable from next pay", "700"],
    ["Premium debit date", "2036-02-29"],
    ["Next payday", "2036-02-29"],
  ])
    await page.getByLabel(label, { exact: true }).fill(n);
  await expect(page.locator(".debit-check [role=status]")).toContainText(
    "₹600 still short",
  );
  await page.getByLabel("Next payday").fill("2036-02-28");
  await expect(page.locator(".debit-check [role=status]")).toContainText(
    "You still need ₹600",
  );
});

test("pilot has no seeded responses, allows withdrawal and exports only scored outcomes for both arms", async ({
  page,
}) => {
  const { readFile } = await import("node:fs/promises");
  await page.addInitScript(() => {
    let n = 0;
    Object.defineProperty(crypto, "getRandomValues", {
      value: (arr: Uint8Array) => {
        arr[0] = n++ % 2 ? 201 : 7;
        return arr;
      },
    });
  });
  const calls: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/")) calls.push(r.url());
  });
  await page.goto("/#pilot");
  const button = (name: string | RegExp) => page.getByRole("button", { name });
  await expect(button("Export results")).toBeDisabled();
  await button("Start a session").click();
  await button(/Stop without/).click();
  await expect(page.getByText("0 completed sessions")).toBeVisible();
  for (const count of [0, 1]) {
    await button("Start a session").click();
    await page.getByRole("radio").nth(1).check();
    await button(/agree to take part/).click();
    await expect(page.locator(".pilot-demo")).toHaveCount(count);
    await button(/Try a different/).click();
    await expect(button("Submit answers")).toBeDisabled();
    for (const [k, n] of [1, 2, 0, 3].entries())
      await page.locator("fieldset").nth(k).getByRole("radio").nth(n).check();
    await button("Submit answers").click();
    await button(/Return device/).click();
  }
  await expect(page.getByText("2 completed sessions")).toBeVisible();
  const wait = page.waitForEvent("download");
  await button("Export results").click();
  const csv = await readFile(await (await wait).path(), "utf8");
  expect(csv.trim().split("\r\n").slice(1)).toEqual([
    "summary,2,4,1,1,1,1",
    "interactive,2,4,1,1,1,1",
  ]);
  await page.reload();
  await expect(button("Export results")).toBeDisabled();
  expect(calls).toEqual([]);
});

test("two-slide pitch switches with the keyboard and launches the simulation", async ({
  page,
}) => {
  await page.goto("/pitch.html");
  await expect(page.locator("article:visible")).toContainText(
    "Does your life cover",
  );
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".live-pitch article")).toContainText(
    "4 of 24 months",
  );
  await page.getByRole("dialog").getByRole("slider").fill("20000");
  await expect(page.locator(".live-pitch article")).toContainText(
    "6 of 24 months",
  );
  await page.getByText("Open Saath").click();
  await expect(page.locator(".job-runway")).toContainText("6 of 24");
  await expect(page.locator(".job-results")).toBeVisible();
});

test("claim timing exposes temporary gaps, keeps drafts separate and resets on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/#switch");
  const wait = page.getByLabel("Work cover wait");
  const runway = page.locator(".job-runway");
  await page.getByRole("button", { name: "Current job", exact: true }).click();
  await wait.selectOption("6");
  await expect(runway).toContainText("4 of 24");
  await expect(page.locator(".job-gap")).toContainText("₹20,000");
  await expect(page.locator(".job-gap")).toContainText(
    "remaining shortfall is ₹0",
  );
  await page.getByText("Check month by month").click();
  await expect(page.locator(".job-ledger tbody tr").nth(6)).toContainText(
    "₹1,70,000",
  );
  await page.getByRole("button", { name: "हिन्दी" }).click();
  await expect(page.locator(".job-gap")).toContainText("महीने 5");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.getByRole("button", { name: "English" }).click();
  await page.getByRole("button", { name: "My numbers" }).click();
  await expect(wait).toHaveValue("0");
  await page.getByRole("button", { name: "Asha’s example" }).click();
  await expect(wait).toHaveValue("6");
  await page.getByLabel("Personal life cover").fill("200000");
  await page.getByLabel("Personal cover wait").selectOption("5");
  await expect(page.locator(".job-gap")).toContainText("₹10,000");
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(wait).toHaveValue("0");
  await expect(page.getByLabel("Personal cover wait")).toHaveValue("0");
});

test("family target, ledger and offline card reflect partial cash without mutating savings", async ({
  page,
  context,
}, testInfo) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/#switch");
  const panel = page.locator(".job-target");
  const rows = panel.locator(".target-row strong");
  await expect(rows).toHaveText(["6 / 6", "4 / 6", "6 / 6"]);
  await panel.getByText("Try the extra savings").click();
  await expect(rows).toHaveText(["6 / 6", "6 / 6", "6 / 6"]);
  await panel.getByRole("slider").fill("10000");
  await expect(rows.nth(1)).toHaveText("5 / 6");
  await expect(page.getByLabel("Available family savings")).toHaveValue(
    "40000",
  );
  await panel.locator(".target-details > summary").click();
  await expect(page.locator(".job-runway")).toContainText("5 of 24");
  const pending = page.waitForEvent("download");
  await panel.getByText("Download family card").click();
  const path = testInfo.outputPath("family.html");
  await (await pending).saveAs(path);
  await panel.getByLabel("Expense target").selectOption("24");
  await expect(panel.locator(".target-fix strong")).toHaveText("₹1,64,000");
  const year = (
    await page.getByLabel("Last day covered at current job").inputValue()
  ).slice(0, 4);
  await page.getByLabel("First day covered at new job").fill(year + "-06-01");
  await expect(rows).toHaveCount(2);
  await expect(panel.locator(".target-fix strong")).toHaveText("₹0");
  await page.getByLabel("First day covered at new job").fill("");
  await expect(rows).toHaveCount(3);
  await page.getByRole("button", { name: "हिन्दी" }).click();
  await expect(panel).toContainText("परिवार की कार्ययोजना");
  expect(await panel.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(
    true,
  );
  await context.setOffline(true);
  await page.goto("about:blank");
  await page.setContent(readFileSync(path, "utf8"));
  await expect(page.locator("article")).toContainText("₹40,000");
  await expect(page.locator("tbody tr").nth(1)).toContainText("Month 6");
  await expect(page.locator("tbody tr").nth(1)).toContainText("₹10,000");
  await expect(page.locator("article")).toContainText(
    "Hypothetical savings preview",
  );
  await expect(page.locator("script,link,img,input")).toHaveCount(0);
});

test("personal bills, dates, drafts and live pitch stay in sync", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/#switch");
  await page.getByRole("button", { name: "My numbers" }).click();
  await page.getByLabel("Last day covered at current job").fill("2030-02-12");
  await page.getByRole("button", { name: "Ask HR" }).click();
  await expect(page.getByLabel("Message to HR")).toHaveValue(/12 Feb 2030/);
  await page.keyboard.press("Escape");
  await page.getByText("Add an expense").click();
  await page.getByLabel("Expense name").fill("School fees");
  await page.getByLabel("Start month").selectOption("3");
  await page.getByLabel("Monthly amount").fill("9000");
  await expect(page.locator(".job-runway")).toContainText("2 of 3");
  await expect(page.locator(".target-fix strong")).toHaveText("₹9,000");
  await page.getByText("Present this scenario").click();
  await expect(page.getByRole("dialog")).toContainText("₹9,000");
  await page.keyboard.press("ArrowRight");
  await page.getByRole("dialog").getByRole("slider").fill("9000");
  await expect(page.getByRole("dialog")).toContainText("3 of 3");
  await page.keyboard.press("Escape");
  await expect(page.locator(".job-runway")).toContainText("3 of 3");
  await page.locator(".target-details > summary").click();
  await expect(page.locator(".family-sheet")).toContainText("School fees");
  await page.getByText("Remove expense").click();
  await expect(page.locator(".job-target")).toHaveCount(0);
});

test("a custom income period drives the chart, planner, calendar and validated export", async ({
  page,
}) => {
  await page.goto("/#overview");
  await page.getByLabel("Income drop start").selectOption("0");
  await page.getByLabel("Income drop end").selectOption("1");
  await page.getByLabel("Preview income reduction").fill("100");
  await expect(
    page.getByRole("button", { name: /Jan: income/ }),
  ).toHaveAttribute("aria-label", /scenario ₹0/);
  await page.getByText("Explore scenario").click();
  await expect(page.locator("#month-Jan")).toContainText("Income dip");
  await expect(page.locator("#month-Mar")).not.toContainText("Income dip");
  await page.getByRole("button", { name: "Open calendar" }).click();
  await expect(page.locator(".calendar-tools")).toContainText("Jan–Feb");
  await page.getByRole("button", { name: "Export plan" }).click();
  const wait = page.waitForEvent("download");
  await page.getByRole("button", { name: /Download text file/ }).click();
  const txt = readFileSync(await (await wait).path(), "utf8");
  expect(txt).toContain("January–February income reduction: 100%");
  expect(txt).toContain("Jan | 0 |");
  expect(txt).toContain("Mar | 42000 |");
  for (const query of [
    "start=1&end=0",
    "start=-2",
    "end=12",
    "start=1.5",
    "start=2&start=5",
  ])
    expect((await page.request.get("/api/report?" + query)).status()).toBe(400);
});

test("comparison opens the chosen period and the balance graph follows bills and benefit receipts", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Work cover wait").selectOption("6");
  await page.getByRole("button", { name: /Inspect Current job/ }).click();
  const graph = page.locator(".balance-explorer");
  await expect(graph).toContainText("Month 5");
  await expect(graph.locator(".balance-heading b")).toHaveText("-₹10,000");
  await graph.getByRole("button", { name: "Next bill month" }).click();
  await expect(graph).toContainText("Month 6");
  await graph.getByRole("slider").press("ArrowRight");
  await expect(graph).toContainText("Month 7");
  await expect(graph.locator(".balance-values b")).toHaveText([
    "-₹20,000",
    "₹2,00,000",
    "₹10,000",
  ]);
  await expect(graph.locator(".balance-heading b")).toHaveText("₹1,70,000");
  await page.getByLabel("Available family savings").fill("50000");
  await expect(graph.locator(".balance-heading b")).toHaveText("₹1,80,000");
  await page.getByRole("button", { name: /Inspect Between jobs/ }).click();
  await expect(graph).toContainText("Month 6");
  await expect(graph.locator(".balance-values b").nth(1)).toHaveText("₹0");
});

test("editable scenario round-trips without a network and omits the other draft", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.getByLabel("Available family savings").fill("912345678");
  await page.getByRole("button", { name: "My numbers" }).click();
  await page.getByLabel("Home expenses per month").fill("8000");
  await page.getByLabel("Available family savings").fill("32000");
  await page.getByText("Add an expense").click();
  const name = "Tuition </script><i> ₹ $&";
  await page.getByLabel("Expense name").fill(name);
  await page.getByLabel("Expense target").selectOption("9");
  await page.getByText("Try the extra savings").click();
  await page.locator(".job-target").getByRole("slider").fill("8000");
  await page.getByRole("button", { name: "New job", exact: true }).click();
  async function save() {
    await page.locator(".target-details > summary").click();
    const download = page.waitForEvent("download");
    await page.getByText("Save editable copy").click();
    const file = await download;
    expect(file.suggestedFilename()).toBe("Saath-scenario.html");
    return readFileSync(await file.path(), "utf8");
  }
  const copy = await save();
  expect(copy).not.toContain("912345678");
  expect(copy).not.toContain(name);
  await context.setOffline(true);
  const local = await context.newPage();
  await local.setContent(copy);
  await expect(local.getByLabel("Expense name")).toHaveValue(name);
  await expect(local.getByLabel("Expense target")).toHaveValue("9");
  await expect(
    local.getByRole("button", { name: "New job", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(local.locator(".job-runway")).toContainText("5 of 24");
  await local.getByLabel("Available family savings").fill("64000");
  await expect(local.locator(".job-runway")).toContainText("8 of 24");
  await local.getByLabel("Expense name").fill("Books");
  await local.locator(".target-details > summary").click();
  const next = local.waitForEvent("download");
  await local.getByText("Save editable copy").click();
  const saved = readFileSync(await (await next).path(), "utf8");
  expect(saved).not.toContain("Tuition");
  const reopened = await context.newPage();
  await reopened.setContent(saved);
  await expect(reopened.getByLabel("Expense name")).toHaveValue("Books");
  await expect(reopened.locator(".job-runway")).toContainText("8 of 24");
});

test("edited HR questions stay separate and the mobile result is usable in Hindi", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/#switch");
  await page.getByRole("button", { name: "Ask HR" }).click();
  const draft = page.getByLabel("Message to HR");
  await draft.fill("Please check my cover date.");
  await page.getByRole("button", { name: "New employer" }).click();
  await expect(draft).toHaveValue(/waiting period/);
  await draft.fill("");
  await expect(
    page.getByRole("button", { name: "Copy message" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Current employer" }).click();
  await expect(draft).toHaveValue("Please check my cover date.");
  await page.getByText("Restore draft").click();
  await expect(draft).toHaveValue(/last day/);
  await page.keyboard.press("Escape");
  await page.getByLabel("Home expense duration").selectOption("120");
  await page.getByLabel("Home expenses per month").fill("999999999");
  await page.getByRole("button", { name: "हिन्दी" }).click();
  await page.locator(".balance-plot input").fill("120");
  await expect(page.locator(".balance-heading strong")).toHaveText("महीना 120");
  for (const key of [
    ".balance-explorer",
    ".job-target",
    ".job-results",
    ".job-edit",
  ]) {
    const section = page.locator(key);
    expect(
      await section.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      key,
    ).toBe(true);
  }
});
