import { expect, type Page } from "@playwright/test";

export async function loginAsDev(
  page: Page,
  email = "demo@devpulse.local",
): Promise<string> {
  await page.goto("/");
  await page.locator('input[type="email"]').fill(email);
  await page.getByRole("button", { name: "Send Magic Link" }).click();
  await expect(page.getByRole("link", { name: "Sign in now" })).toBeVisible();

  let accessToken: string | undefined;
  const verification = page.waitForResponse(async (response) => {
    if (
      new URL(response.url()).pathname !== "/api/auth/magic-link/verify"
      || response.request().method() !== "POST"
    ) return false;
    const body = await response.json() as { accessToken?: string };
    accessToken = body.accessToken;
    return true;
  });
  await page.getByRole("link", { name: "Sign in now" }).click();
  await verification;
  expect(accessToken, "development login access token").toBeTruthy();

  const continueButton = page.getByRole("button", { name: "Continue to Repositories" });
  const editorButton = page.getByRole("button", { name: "Editor", exact: true }).first();
  await expect(continueButton.or(editorButton)).toBeVisible();
  if (await continueButton.isVisible()) await continueButton.click();
  await expect(editorButton).toBeVisible();
  return accessToken!;
}