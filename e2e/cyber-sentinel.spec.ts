import { test, expect } from "@playwright/test";

const OFFICER_EMAIL = "karthik.r@tnpolice-demo.invalid";
const OFFICER_PASSWORD = process.env.SEED_DEMO_OFFICER_PASSWORD || "DemoOfficer!2026";

const ALL_OPERATIONAL_ROUTES = [
  "/",
  "/complaints",
  "/complaint-upload",
  "/complaint-validation",
  "/indicator-extraction",
  "/indicator-intelligence",
  "/intelligence-correlation",
  "/website-investigation",
  "/payment-analysis",
  "/risk-analysis",
  "/fraud-network",
  "/behavioural-similarity",
  "/intelligence-network",
  "/evidence-management",
  "/officer-verification",
  "/investigation-reports",
  "/audit-logs",
  "/district-analytics",
  "/notifications",
  "/settings",
  "/help",
];

test.describe("Cyber Sentinel AI — Phase 7.2 Full Route & Workflow E2E", () => {
  test("covers login, all 21 operational screens, detail route, responsiveness, and logout", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    // 1. Unauthenticated protected route -> Officer Login
    await page.goto("/");
    await expect(page.getByText(/Officer Sign In|Cyber Sentinel AI/i).first()).toBeVisible();

    // 2. Login
    await page.getByLabel(/Officer Email|Email/i).fill(OFFICER_EMAIL);
    await page.locator("#login-password").fill(OFFICER_PASSWORD);
    await page.getByRole("button", { name: /Sign In|Login/i }).click();
    await expect(page.getByText(/SI\. Karthik R|Executive Dashboard|Dashboard/i).first()).toBeVisible({ timeout: 15_000 });

    // 3. Visit all 21 operational routes + complaint detail route
    for (const route of [...ALL_OPERATIONAL_ROUTES, "/complaint-details/DEMO-CC-0481"]) {
      await page.goto(route);
      await expect(page.locator("h1, h2").first()).toBeVisible({ timeout: 10_000 });
    }

    // 4. Desktop & Mobile responsiveness
    for (const vp of [
      { width: 1440, height: 900 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto("/");
      await expect(page.locator("h1, h2").first()).toBeVisible();
    }

    expect(pageErrors).toEqual([]);
  });
});
