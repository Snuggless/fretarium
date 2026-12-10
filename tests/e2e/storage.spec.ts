import { readFile } from "node:fs/promises";

import { expect, test } from "@playwright/test";

import { cloneState } from "@/lib/state/defaults";
import { STATE_STORAGE_KEY } from "@/lib/storage/repository";

test("export and valid import round-trip the validated envelope", async ({
  baseURL,
  page,
}) => {
  await page.goto(new URL("./settings/", baseURL).href);
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export JSON" }).click();
  const download = await downloadPromise;
  const path = await download.path();
  expect(path).not.toBeNull();
  const exported = JSON.parse(await readFile(path!, "utf8"));
  expect(exported).toMatchObject({
    app: "fretarium",
    schemaVersion: 1,
  });
  expect(exported.exportedAt).toMatch(/Z$/u);

  exported.settings.theme = "dark";
  await page.locator("#fretarium-import").setInputFiles({
    name: "fretarium.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(exported)),
  });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByText("Data was validated and imported.")).toBeVisible();
});

test("invalid import preserves the existing browser state", async ({
  baseURL,
  page,
}) => {
  const original = cloneState();
  await page.addInitScript(({ key, state }) => localStorage.setItem(key, state), {
    key: STATE_STORAGE_KEY,
    state: JSON.stringify(original),
  });
  await page.goto(new URL("./settings/", baseURL).href);
  await page.locator("#fretarium-import").setInputFiles({
    name: "invalid.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ ...original, unexpected: true })),
  });
  await expect(page.getByText(/selected import is invalid/u)).toBeVisible();
  const saved = await page.evaluate(
    (key) => localStorage.getItem(key),
    STATE_STORAGE_KEY,
  );
  expect(JSON.parse(saved ?? "{}")).toEqual(original);
});

test("quota failure keeps the new in-memory state and the old persisted value", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext();
  const original = cloneState();
  await context.addInitScript(
    ({ key, state }) => {
      localStorage.setItem(key, state);
      Storage.prototype.setItem = function (name, value) {
        if (name === key) {
          throw new DOMException("Quota", "QuotaExceededError");
        }
        return value;
      };
    },
    { key: STATE_STORAGE_KEY, state: JSON.stringify(original) },
  );
  const page = await context.newPage();
  await page.goto(new URL("./settings/", baseURL).href);
  await page.getByRole("radio", { name: "Dark" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(
    page.getByText(/Cannot save Fretarium data because browser storage is full/u),
  ).toBeVisible();
  const saved = await page.evaluate(
    (key) => localStorage.getItem(key),
    STATE_STORAGE_KEY,
  );
  expect(JSON.parse(saved ?? "{}")).toEqual(original);
  await context.close();
});

test("another clean tab adopts newer persisted state without overwriting it", async ({
  baseURL,
  context,
}) => {
  const first = await context.newPage();
  const second = await context.newPage();
  await first.goto(new URL("./settings/", baseURL).href);
  await second.goto(new URL("./settings/", baseURL).href);
  await expect(first.locator("#main-content")).toHaveAttribute("aria-busy", "false");
  await expect(second.locator("#main-content")).toHaveAttribute("aria-busy", "false");

  await first.getByRole("radio", { name: "Dark" }).click();
  await expect(second.locator("html")).toHaveAttribute("data-theme", "dark");
  await second.getByLabel("Capo fret").selectOption("3");
  await expect.poll(async () => first.getByLabel("Capo fret").inputValue()).toBe("3");

  const persisted = await first.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) ?? "{}"),
    STATE_STORAGE_KEY,
  );
  expect(persisted.settings).toMatchObject({ theme: "dark", capoFret: 3 });
});
