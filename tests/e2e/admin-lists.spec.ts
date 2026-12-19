import { expect, test } from "@playwright/test";
import { ADMIN } from "./env";

test("the admin filters the activity logs, and tabs are named after their page", async ({ page }) => {
  await page.goto("/admin/login");
  await page.locator("#admin-email").fill(ADMIN.email);
  await page.locator("#admin-password").fill(ADMIN.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin\/weddings/);

  await page.goto("/admin/logs");
  await expect(page).toHaveTitle("Activity logs | Invitation Sites Admin");
  await expect(page.getByRole("cell", { name: "login", exact: true }).first()).toBeVisible();
  await page.getByLabel("Type").selectOption("payments");
  await expect(page.getByRole("cell", { name: "login", exact: true })).toHaveCount(0);
  await page.getByLabel("From date").fill("2000-01-01");
  await page.getByLabel("To date").fill("2000-01-02");
  await expect(page.getByText("No records match.")).toBeVisible();
});

test("signed out, a custom event choice opens sign-up and names the choice in the tab", async ({ page }) => {
  await page.goto("/couple/custom?path=website");
  await expect(page).toHaveURL(/\/couple\/register/);
  await expect(page).toHaveTitle("Create account: Request a Complete Website | Invitation Sites");
  await page.getByRole("link", { name: "Sign in" }).click();
  await expect(page).toHaveTitle("Sign in: Request a Complete Website | Invitation Sites");
});

test("sign-up asks for the emailed code when the server sends one", async ({ page }) => {
  // This test server sends no email, so the two answers are stood in for.
  const sent: Record<string, string>[] = [];
  await page.route("**/api/couple-auth/register", async (route) => {
    sent.push(route.request().postDataJSON());
    await route.fulfill(sent.length === 1
      ? { status: 202, json: { success: true, data: { needsCode: true } } }
      : { status: 400, json: { success: false, error: "That code is wrong or has expired." } });
  });
  await page.goto("/couple/register");
  await page.getByText("Event Organizer", { exact: true }).click();
  await page.locator("input[name=organizerName]").fill("Code Tester");
  await page.locator("input[name=email]").fill("code@example.test");
  await page.locator("input[name=password]").fill("Code-testing-2027");
  await page.locator("input[name=confirmPassword]").fill("Code-testing-2027");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Verification code").fill("123456");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("That code is wrong or has expired.").first()).toBeVisible();
  expect(sent.map((body) => body.code)).toEqual([undefined, "123456"]);
});

test("an owner deletes their account after giving the password", async ({ page }) => {
  const email = `leaver-${Date.now()}@example.test`;
  const password = "Leaving-account-2027";
  await page.goto("/couple/register");
  await page.getByText("Event Organizer", { exact: true }).click();
  await page.locator("input[name=organizerName]").fill("Short Stay");
  await page.locator("input[name=email]").fill(email);
  await page.locator("input[name=password]").fill(password);
  await page.locator("input[name=confirmPassword]").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByRole("button", { name: "Delete my account" }).click();
  await page.getByLabel("Your password").fill(password);
  await page.getByRole("button", { name: "Delete permanently" }).click();
  await expect(page).toHaveURL(/\/$/);
  const signIn = await page.request.post("/api/couple-auth/login", { headers: { origin: new URL(page.url()).origin }, data: { email, password } });
  expect(signIn.status()).toBe(401);
});

test("forgot password asks for the email, then the code and a new password", async ({ page }) => {
  // This test server sends no email, so the answers are stood in for.
  let calls = 0;
  await page.route("**/api/couple-auth/reset", async (route) => {
    calls += 1;
    await route.fulfill(calls === 1 ? { status: 202, json: { success: true, data: null } } : { status: 400, json: { success: false, error: "That code is wrong or has expired." } });
  });
  await page.goto("/couple/login");
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await expect(page).toHaveTitle("Forgot password | Invitation Sites");
  await page.getByLabel("Email address").fill("someone@example.test");
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("Verification code").fill("123456");
  await page.getByLabel(/^New password/).fill("A-new-password-2027");
  await page.getByLabel("Repeat the new password").fill("A-new-password-2027");
  await page.getByRole("button", { name: "Set new password" }).click();
  await expect(page.getByText("That code is wrong or has expired.").first()).toBeVisible();
});

test("the gallery shows 12 templates, then 12 more each time", async ({ page }) => {
  await page.goto("/templates");
  const cards = page.getByRole("button", { name: / details / });
  await expect(cards).toHaveCount(12);
  // The server sends a page, not the whole catalogue, and no card comes twice.
  const first = (await (await page.request.get("/api/templates?page=1")).json()).data;
  const second = (await (await page.request.get("/api/templates?page=2")).json()).data;
  expect(first.templates).toHaveLength(12);
  expect(first.total).toBeGreaterThan(24);
  expect(new Set([...first.templates, ...second.templates].map((template: { id: string }) => template.id)).size).toBe(24);
  await page.getByRole("button", { name: "View more" }).click();
  await expect(cards).toHaveCount(24);
  // A new category starts again at twelve.
  await page.getByRole("button", { name: "Wedding", exact: true }).click();
  await expect(cards).toHaveCount(12);
});
