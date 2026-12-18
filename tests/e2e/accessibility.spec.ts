import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { cloneState } from "@/lib/state/defaults";

const ROUTES = [
  "./",
  "./chords/",
  "./scales/",
  "./trainer/",
  "./circle/",
  "./settings/",
];

async function focusFirstTrainerNote(page: Page) {
  const scrollRegion = page.locator(".fretboard-scroll");
  await expect(scrollRegion).toBeVisible();
  await scrollRegion.focus();
  await page.keyboard.press("Tab");
  const note = page.locator('.fretboard-note[role="button"]:focus');
  await expect(note).toHaveCount(1);
  return note;
}

for (const theme of ["light", "dark"] as const) {
  test.describe(`WCAG ${theme} theme`, () => {
    test.beforeEach(async ({ context }) => {
      const state = cloneState();
      state.settings.theme = theme;
      await context.addInitScript((serialized) => {
        localStorage.setItem("fretarium:state", serialized);
      }, JSON.stringify(state));
    });

    for (const route of ROUTES) {
      test(`${route} has no automated WCAG 2.2 AA violations`, async ({
        baseURL,
        page,
      }) => {
        await page.goto(new URL(route, baseURL).href);
        await expect(page.locator("main")).toBeVisible();
        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        expect(results.violations).toEqual([]);
      });
    }

    test(`explicit scale pattern states in ${theme} theme are accessible`, async ({
      page,
      baseURL,
    }) => {
      await page.addInitScript(() => {
        Object.defineProperty(navigator, "canShare", {
          configurable: true,
          value: () => true,
        });
        Object.defineProperty(navigator, "share", {
          configurable: true,
          value: async () => undefined,
        });
      });
      await page.goto(
        new URL(
          "./scales/?v=2&scale=major&root=F%23&view=position&system=caged&position=C",
          baseURL,
        ).href,
      );
      await expect(page.getByLabel("Position system")).toHaveValue("caged");

      const cagedResults = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(cagedResults.violations).toEqual([]);

      await page.getByLabel("Position system").selectOption("3nps");
      const threeNpsResults = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(threeNpsResults.violations).toEqual([]);

      await page.getByLabel("Position system").selectOption("caged");
      await expect(page.getByRole("button", { name: "C shape" })).toBeVisible();
      const repeatedCagedResults = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(repeatedCagedResults.violations).toEqual([]);

      await page.getByRole("button", { name: "Share" }).click();
      await expect(page.locator("#scale-share-status")).toHaveText("Scale shared.");
      const shareResults = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(shareResults.violations).toEqual([]);
    });

    test(`trainer note focus and selected state remain accessible at 320px`, async ({
      page,
      baseURL,
    }) => {
      await page.setViewportSize({ width: 320, height: 740 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(new URL("./trainer/", baseURL).href);
      await expect(page.locator("#main-content")).toHaveAttribute("aria-busy", "false");

      const note = await focusFirstTrainerNote(page);
      const circle = note.locator("circle:not(.fretboard-hit-target)");
      await expect(note).toBeFocused();
      await expect(note).toHaveAttribute("data-focused", "true");
      const focus = await circle.evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          fill: style.fill,
          stroke: style.stroke,
          strokeWidth: Number.parseFloat(style.strokeWidth),
        };
      });
      expect(focus.strokeWidth).toBeGreaterThanOrEqual(5);
      expect(focus.stroke).not.toBe(focus.fill);

      await page.keyboard.press("Enter");
      await expect(note).toBeFocused();
      await expect(note).toHaveAccessibleName(/, selected$/u);
      await expect(note).toHaveClass(/is-selected/u);
      await expect(note.locator(".fretboard-state-symbol")).toHaveText("◆");
      const transitionDuration = await circle.evaluate((element) =>
        Number.parseFloat(getComputedStyle(element).transitionDuration),
      );
      expect(transitionDuration).toBeLessThanOrEqual(0.00001);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    });
  });
}

test("keyboard focus and primary touch targets survive a 320px viewport", async ({
  baseURL,
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(new URL("./settings/", baseURL).href);
  await page.keyboard.press("Tab");
  const focus = page.locator(":focus");
  await expect(focus).toBeVisible();
  const outlineWidth = await focus.evaluate(
    (element) => getComputedStyle(element).outlineWidth,
  );
  expect(Number.parseFloat(outlineWidth)).toBeGreaterThanOrEqual(2);

  const layout = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    viewportWidth: window.innerWidth,
    undersized: Array.from(
      document.querySelectorAll<HTMLElement>(
        "button, select, .nav-link, .segmented-control span",
      ),
    )
      .filter((element) => {
        const style = getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        return (
          style.display !== "none" &&
          style.visibility !== "hidden" &&
          rect.width > 0 &&
          rect.height > 0 &&
          (rect.width < 44 || rect.height < 44)
        );
      })
      .map((element) => ({
        text: element.textContent?.trim() ?? "",
        width: element.getBoundingClientRect().width,
        height: element.getBoundingClientRect().height,
      })),
  }));

  expect(layout.scrollWidth).toBeLessThanOrEqual(layout.viewportWidth);
  expect(layout.undersized).toEqual([]);
});

for (const theme of ["light", "dark"] as const) {
  test(`controls remain reachable at 200% CSS zoom in ${theme} theme`, async ({
    baseURL,
    page,
  }) => {
    const state = cloneState();
    state.settings.theme = theme;
    await page.addInitScript((serialized) => {
      localStorage.setItem("fretarium:state", serialized);
    }, JSON.stringify(state));
    await page.setViewportSize({ width: 640, height: 900 });

    for (const route of ["./settings/", "./trainer/"]) {
      await page.goto(new URL(route, baseURL).href);
      await page.evaluate(() => {
        document.documentElement.style.zoom = "2";
      });

      if (route === "./trainer/") {
        await expect(page.locator("#main-content")).toHaveAttribute(
          "aria-busy",
          "false",
        );
        const note = await focusFirstTrainerNote(page);
        await page.keyboard.press("Enter");
        await expect(note).toHaveAccessibleName(/, selected$/u);
      }

      const layout = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        viewportWidth: document.documentElement.clientWidth,
      }));
      expect(layout.scrollWidth).toBeLessThanOrEqual(layout.viewportWidth);
    }
  });
}
