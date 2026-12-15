import { expect, test } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const V1_ROUTES = [
  "./",
  "./chords/",
  "./scales/",
  "./trainer/",
  "./circle/",
  "./settings/",
  "./scales/?v=2&scale=major&root=C%23&view=position&system=caged&position=C&label=degree",
];

test("all v1 routes reload offline after service-worker control", async ({
  baseURL,
  context,
  page,
}) => {
  const externalRequests: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.origin !== new URL(baseURL ?? "http://127.0.0.1:4173").origin) {
      externalRequests.push(url.href);
    }
  });

  await page.goto("./");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect
    .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)))
    .toBe(true);

  const origin = new URL(baseURL ?? page.url()).origin;
  await page.reload();
  const scope = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    return registration.scope;
  });
  expect(new URL(scope).pathname).toBe(
    new URL(baseURL ?? "http://127.0.0.1:4173/").pathname,
  );

  await context.setOffline(true);
  for (const route of V1_ROUTES) {
    const destination = new URL(route, baseURL);
    const response = await page.goto(
      new URL(`${destination.pathname}${destination.search}`, origin).href,
    );
    expect(response?.status()).toBe(200);
    await expect(page.locator("main")).toBeVisible();
  }
  expect(externalRequests).toEqual([]);
});

test("a registration failure keeps online Fretarium usable", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext();
  await context.addInitScript(() => {
    const serviceWorker = navigator.serviceWorker;
    Object.defineProperty(serviceWorker, "register", {
      configurable: true,
      value: () =>
        Promise.reject(new DOMException("Registration blocked", "SecurityError")),
    });
  });
  const page = await context.newPage();
  await page.goto(baseURL ?? "http://127.0.0.1:4173/");
  await expect(page.getByRole("heading", { name: /guitar theory/iu })).toBeVisible();
  await expect(
    page.getByText(/Offline installation could not be completed/u),
  ).toBeVisible();
  await context.close();
});

test("a waiting update activates only after the explicit update action", async ({
  baseURL,
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-chromium");
  await page.goto(baseURL ?? "http://127.0.0.1:4173/fretarium/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect
    .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)))
    .toBe(true);

  const workerPath = path.resolve("out/sw.js");
  const originalWorker = await readFile(workerPath, "utf8");
  await writeFile(workerPath, `${originalWorker}\n// simulated update ${Date.now()}`);

  try {
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      await registration.update();
    });
    await expect(page.getByText("A Fretarium update is ready.")).toBeVisible();
    expect(await page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(
      true,
    );

    await Promise.all([
      page.waitForEvent("framenavigated"),
      page.getByRole("button", { name: "Update now" }).click(),
    ]);
    await expect(page.getByText("A Fretarium update is ready.")).toHaveCount(0);
  } finally {
    await writeFile(workerPath, originalWorker);
  }
});
