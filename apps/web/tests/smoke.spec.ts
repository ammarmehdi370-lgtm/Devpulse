import { expect, test } from "@playwright/test";
import { startEditor } from "./editor/fixtures/editor";
import { loginAsDev } from "./editor/fixtures/auth";

test("login shows repositories", async ({ page }) => {
  await loginAsDev(page);

  await expect(
    page.getByRole("heading", { name: "Repositories & Linked Sources" }),
  ).toBeVisible();
  await expect(
    page.getByText("Devpulse Demo Project", { exact: true }),
  ).toBeVisible();
});

test("edit, save, and reload persists file content", async ({ page }) => {
  await startEditor(
    page,
    [
      {
        path: "persisted.ts",
        content: 'export const persistedValue = "before";',
        language: "typescript",
      },
    ],
    undefined,
    "e2e-save-smoke@devpulse.local",
  );

  await page.locator(".monaco-editor").click();
  await page.keyboard.press("Control+A");
  await page.keyboard.type('export const persistedValue = "after";');
  await page.keyboard.press("Control+S");
  await expect(page.getByText("Saved ✓", { exact: true })).toBeVisible();

  await page.reload();
  await expect(page.locator(".monaco-editor")).toBeVisible();
  await expect(page.locator(".view-lines")).toContainText('"after"');
});

test("AI panel displays a streamed response", async ({ page }) => {
  await startEditor(
    page,
    [
      {
        path: "ai-smoke.ts",
        content: "export const value = 1;",
        language: "typescript",
      },
    ],
    undefined,
    "e2e-ai-smoke@devpulse.local",
  );
  const origin = new URL(page.url()).origin;

  await page.route("**/v1/ai/chat", async (route) => {
    if (route.request().method() === "OPTIONS") {
      await route.fulfill({
        status: 204,
        headers: {
          "access-control-allow-origin": origin,
          "access-control-allow-credentials": "true",
          "access-control-allow-methods": "POST, OPTIONS",
          "access-control-allow-headers": "Content-Type, Authorization, Accept",
        },
      });
      return;
    }

    await route.fulfill({
      status: 200,
      headers: {
        "content-type": "text/event-stream; charset=utf-8",
        "access-control-allow-origin": origin,
        "access-control-allow-credentials": "true",
      },
      body: [
        `data: ${JSON.stringify({ type: "token", content: "Streamed smoke response" })}`,
        "",
        `data: ${JSON.stringify({ type: "done", tokensUsed: 1 })}`,
        "",
        "",
      ].join("\n"),
    });
  });

  await page.keyboard.press("Control+I");
  const prompt = page.getByRole("textbox", { name: "Ask Devpulse AI" });
  await expect(prompt).toBeVisible();
  await prompt.fill("Respond to the smoke test");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(
    page.getByText("Streamed smoke response", { exact: true }),
  ).toBeVisible();
});
