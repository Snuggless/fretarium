import { expect, test } from "@playwright/test";

test("a representative chord interaction stays below the 200ms INP budget", async ({
  baseURL,
  browserName,
  page,
}) => {
  test.skip(browserName !== "chromium");
  await page.goto(new URL("./chords/", baseURL).href);
  await expect(page.locator("#main-content")).toHaveAttribute("aria-busy", "false");
  await page.evaluate(() => {
    const values: number[] = [];
    Reflect.set(window, "__fretariumEventDurations", values);
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        values.push(entry.duration);
      }
    });
    const options: PerformanceObserverInit & { durationThreshold: number } = {
      type: "event",
      buffered: true,
      durationThreshold: 0,
    };
    observer.observe(options);
  });

  await page.getByRole("button", { name: "Add chord" }).click();
  await expect(page.getByTestId("voicing-card").first()).toBeVisible();
  const durations = await page.evaluate(() => {
    const value: unknown = Reflect.get(window, "__fretariumEventDurations");
    return Array.isArray(value)
      ? value.filter((entry): entry is number => typeof entry === "number")
      : [];
  });

  expect(durations.length).toBeGreaterThan(0);
  expect(Math.max(...durations)).toBeLessThanOrEqual(200);
});
