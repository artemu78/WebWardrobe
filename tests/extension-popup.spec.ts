import { chromium, expect, test as base, type BrowserContext, type Page } from "@playwright/test";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const test = base.extend<{
  extensionContext: BrowserContext;
  extensionId: string;
  page: Page;
}>({
  extensionContext: async ({}, use) => {
    const extensionPath = path.resolve(__dirname, "../extension");
    const userDataDir = await mkdtemp(path.join(os.tmpdir(), "webwardrobe-playwright-"));
    const context = await chromium.launchPersistentContext(userDataDir, {
      channel: "chromium",
      headless: true,
      args: [
        `--disable-extensions-except=${extensionPath}`,
        `--load-extension=${extensionPath}`,
      ],
    });

    try {
      await use(context);
    } finally {
      await context.close();
      await rm(userDataDir, { recursive: true, force: true });
    }
  },
  extensionId: async ({ extensionContext }, use) => {
    let [serviceWorker] = extensionContext.serviceWorkers();
    if (!serviceWorker) {
      serviceWorker = await extensionContext.waitForEvent("serviceworker");
    }

    await use(serviceWorker.url().split("/")[2]);
  },
  page: async ({ extensionContext }, use) => {
    const page = await extensionContext.newPage();
    await use(page);
  },
});

test("unsigned users see the extension sign-in popup", async ({ page, extensionId }) => {
  await page.goto(`chrome-extension://${extensionId}/popup.html`);

  await expect(page.getByRole("heading", { name: "WebWardrobe" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in with Google" })).toBeVisible();
  await expect(page.locator("#main-section")).toBeHidden();
});
