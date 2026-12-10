import { expect, test } from "@playwright/test";

import { cloneState } from "@/lib/state/defaults";

test.describe("theme bootstrap and hydration", () => {
  for (const mode of ["light", "dark"] as const) {
    test(`restores a stored ${mode} theme without a client mismatch`, async ({
      browser,
      baseURL,
    }) => {
      const context = await browser.newContext();
      const state = cloneState();
      state.settings.theme = mode;
      await context.addInitScript((serialized) => {
        window.localStorage.setItem("fretarium:state", serialized);
      }, JSON.stringify(state));
      const page = await context.newPage();
      const consoleErrors: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error") {
          consoleErrors.push(message.text());
        }
      });

      await page.goto(baseURL ?? "http://127.0.0.1:4173/");
      await expect(page.locator("html")).toHaveAttribute("data-theme", mode);
      await expect(
        page.getByRole("heading", { name: /guitar theory/iu }),
      ).toBeVisible();
      expect(
        consoleErrors.filter((error) => /hydration|did not match/iu.test(error)),
      ).toEqual([]);
      await context.close();
    });
  }

  test("a manual light theme wins over a dark system preference", async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({
      colorScheme: "dark",
    });
    const state = cloneState();
    state.settings.theme = "light";
    await context.addInitScript((serialized) => {
      window.localStorage.setItem("fretarium:state", serialized);
    }, JSON.stringify(state));
    const page = await context.newPage();
    await page.goto(baseURL ?? "http://127.0.0.1:4173/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await context.close();
  });

  test("corrupt storage falls back to system and keeps the page usable", async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({ colorScheme: "dark" });
    await context.addInitScript(() => {
      window.localStorage.setItem("fretarium:state", "{corrupt");
    });
    const page = await context.newPage();
    await page.goto(baseURL ?? "http://127.0.0.1:4173/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.getByRole("alert").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: /guitar theory/iu })).toBeVisible();
    await context.close();
  });

  test("denied storage falls back without hiding the workbench", async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext();
    await context.addInitScript(() => {
      Storage.prototype.getItem = () => {
        throw new DOMException("Denied", "SecurityError");
      };
    });
    const page = await context.newPage();
    await page.goto(baseURL ?? "http://127.0.0.1:4173/");
    await expect(page.getByRole("heading", { name: /guitar theory/iu })).toBeVisible();
    await expect(
      page
        .getByRole("alert")
        .locator("p")
        .getByText("Cannot load Fretarium data because browser storage is denied."),
    ).toBeVisible();
    await context.close();
  });
});
