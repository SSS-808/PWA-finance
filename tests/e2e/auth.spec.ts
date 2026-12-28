import { existsSync, readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { en } from "../../src/messages/en";
import {
  PASSWORD,
  emailBox,
  expectSignedInAs,
  fillCredentials,
  logIn,
  logOutFromSettings,
  openSettings,
  signUp,
  signUpAndConfirm,
  uniqueEmail,
  waitForLink,
} from "./helpers";

const NEW_PASSWORD = "e2e-new-password-456";

// The demo user's email and password come from the seed so they are written down once
const seed = readFileSync("supabase/seed.sql", "utf8");
const DEMO_EMAIL = /'([^']+@wallet\.test)'/.exec(seed)?.[1] ?? "";
const DEMO_PASSWORD = /crypt\(\s*'([^']+)'/.exec(seed)?.[1] ?? "";

test.describe.configure({ timeout: 60_000 });

// GitHub sets these itself; on a computer they sit in .env.local
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

// The login key of this browser, taken from its cookies
async function refreshTokenOf(page: Page): Promise<string> {
  const joined = (await page.context().cookies())
    .filter(({ name }) => /-auth-token(\.\d+)?$/.test(name))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(({ value }) => value)
    .join("");
  const session = JSON.parse(
    Buffer.from(joined.replace(/^base64-/, ""), "base64url").toString("utf8"),
  ) as { refresh_token: string };
  return session.refresh_token;
}

// Swaps the key for a new one while the login is alive; null once it was logged out
async function renewLogin(refreshToken: string): Promise<string | null> {
  const response = await fetch(
    `${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`,
    {
      method: "POST",
      headers: {
        apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ refresh_token: refreshToken }),
    },
  );
  if (response.status === 400) return null;
  expect(response.status).toBe(200);
  return ((await response.json()) as { refresh_token: string }).refresh_token;
}

test("a logged-out visit to the home page ends on the login page", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  await expect(
    page.getByRole("heading", { level: 1, name: en.auth.login.title }),
  ).toBeVisible();
});

test("with sign-up open, the login page links to the sign-up form", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByRole("link", { name: en.auth.login.signupLink }).click();
  await expect(page).toHaveURL(/\/signup$/);
  await expect(
    page.getByRole("heading", { level: 1, name: en.auth.signup.title }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: en.auth.signup.submit }),
  ).toBeVisible();
});

test("sign up, confirm by email, see the home page, then log out", async ({
  page,
}) => {
  const email = uniqueEmail();
  await signUp(page, email);
  await expect(page.getByText(email)).toBeVisible();

  await page.goto(await waitForLink(email, "email"));
  await expect(page).toHaveURL("/");
  await expectSignedInAs(page, email);

  await logOutFromSettings(page);
});

test("a wrong password shows an error and keeps the typed email", async ({
  page,
}) => {
  await logIn(page, DEMO_EMAIL, "not-the-right-password");
  await expect(
    page.getByText(en.auth.errors.invalid_credentials),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
  await expect(emailBox(page)).toHaveValue(DEMO_EMAIL);
  await expect(
    page.getByLabel(en.auth.fields.password, { exact: true }),
  ).toHaveValue("");
});

test("logging in before confirming the email offers to send it again", async ({
  page,
}) => {
  const email = uniqueEmail();
  await signUp(page, email);

  await logIn(page, email, PASSWORD);
  await expect(
    page.getByText(en.auth.errors.email_not_confirmed),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: en.auth.signup.resend }),
  ).toBeVisible();
});

test("forgot password: reset link, new password, log in with it", async ({
  page,
}) => {
  const { email } = await signUpAndConfirm(page);
  await logOutFromSettings(page);

  await page.getByRole("link", { name: en.auth.login.forgot }).click();
  await expect(page).toHaveURL(/\/forgot-password$/);
  await emailBox(page).fill(email);
  await page.getByRole("button", { name: en.auth.forgot.submit }).click();
  await expect(
    page.getByRole("heading", { name: en.auth.forgot.sentTitle }),
  ).toBeVisible();

  await page.goto(await waitForLink(email, "recovery"));
  await expect(page).toHaveURL(/\/reset-password$/);

  const newPassword = page.getByLabel(en.auth.fields.newPassword, {
    exact: true,
  });
  const confirmPassword = page.getByLabel(en.auth.fields.confirmPassword, {
    exact: true,
  });
  await newPassword.fill(NEW_PASSWORD);
  await confirmPassword.fill(`${NEW_PASSWORD}-different`);
  await page.getByRole("button", { name: en.auth.reset.submit }).click();
  await expect(
    page.getByText(en.auth.errors.passwords_dont_match),
  ).toBeVisible();

  await newPassword.fill(NEW_PASSWORD);
  await confirmPassword.fill(NEW_PASSWORD);
  await page.getByRole("button", { name: en.auth.reset.submit }).click();
  await expect(page).toHaveURL("/");
  await expect(
    page
      .locator("[data-sonner-toast]")
      .filter({ hasText: en.home.passwordUpdated }),
  ).toBeVisible();

  await logOutFromSettings(page);
  await logIn(page, email, NEW_PASSWORD);
  await expectSignedInAs(page, email);
});

test("a logged-in user visiting the login page is sent home", async ({
  page,
}) => {
  await logIn(page, DEMO_EMAIL, DEMO_PASSWORD);
  await expectSignedInAs(page, DEMO_EMAIL);

  await page.goto("/login");
  await expect(page).toHaveURL("/");
});

test("the seed demo user can log in and sees their email", async ({ page }) => {
  await logIn(page, DEMO_EMAIL, DEMO_PASSWORD);
  await expect(page).toHaveURL("/");
  await expectSignedInAs(page, DEMO_EMAIL);
});

test("a login link with a hidden tab can't send you to another website", async ({
  page,
}) => {
  await page.goto("/login?next=/%09/evil.test/login");
  await fillCredentials(page, DEMO_EMAIL, DEMO_PASSWORD);
  await page.getByRole("button", { name: en.auth.login.submit }).click();
  await expect(page).toHaveURL("/");
});

test("Log out leaves the other device logged in, Log out everywhere doesn't", async ({
  page,
  browser,
}) => {
  const { email, password } = await signUpAndConfirm(page);
  const otherContext = await browser.newContext();
  const other = await otherContext.newPage();
  await logIn(other, email, password);
  await expect(other).toHaveURL("/");

  await logOutFromSettings(page);
  const renewed = await renewLogin(await refreshTokenOf(other));
  expect(renewed).not.toBeNull();

  await logIn(page, email, password);
  await openSettings(page);
  await page.getByRole("button", { name: en.auth.logoutEverywhere }).click();
  await expect(page).toHaveURL(/\/login$/);
  expect(await renewLogin(renewed ?? "")).toBeNull();
  await otherContext.close();
});
