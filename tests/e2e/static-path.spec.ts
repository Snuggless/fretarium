import { expect, test } from "@playwright/test";

test("serves the static shell and same-origin assets below the base path", async ({
  page,
}) => {
  const failures: string[] = [];
  const requests: URL[] = [];

  page.on("request", (request) => {
    const url = new URL(request.url());
    requests.push(url);
    if (url.origin !== "http://127.0.0.1:4173") {
      failures.push(url.href);
    }
  });

  await page.goto("./");
  await expect(page.getByRole("heading", { name: /guitar theory/i })).toBeVisible();
  await expect(page.locator(".brand-mark")).toBeVisible();

  expect(failures).toEqual([]);
  expect(requests.some((url) => url.pathname.includes("/_next/"))).toBe(true);
});
