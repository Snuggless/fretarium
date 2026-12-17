import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { cloneState } from "@/lib/state/defaults";

test("edits, filters, pages, selects, and reopens a persisted progression", async ({
  page,
}) => {
  await page.goto("./chords/");
  await expect(
    page.getByRole("heading", { name: "Chords & progressions" }),
  ).toBeVisible();
  await expect(page.locator("#chord-root option")).toHaveCount(12);
  await expect(
    page.getByRole("combobox", { name: "Quality", exact: true }).locator("option"),
  ).toHaveCount(18);

  await page.getByRole("combobox", { name: "Root", exact: true }).selectOption("0");
  await page
    .getByRole("combobox", { name: "Quality", exact: true })
    .selectOption("maj");
  await page.getByRole("button", { name: "Add chord" }).click();
  await expect(page.getByTestId("voicing-card")).toHaveCount(12);
  await expect(
    page.getByText("Showing 12 of 1430 filtered results from 1430 complete results"),
  ).toBeVisible();

  await page
    .getByRole("combobox", { name: "Open strings", exact: true })
    .selectOption("required");
  await expect(page.getByText("1 active filter")).toBeVisible();

  const noResultHeading = page.getByRole("heading", {
    name: "No voicings match",
  });
  await page
    .getByRole("combobox", { name: "Open strings", exact: true })
    .selectOption("any");
  await page
    .getByRole("combobox", { name: "Barre", exact: true })
    .selectOption("required");
  await page
    .getByRole("combobox", { name: "Neck region", exact: true })
    .selectOption("open");
  await page
    .getByRole("combobox", { name: "Difficulty", exact: true })
    .selectOption("hard");
  await expect(noResultHeading).toBeVisible();
  const noResultsPanel = noResultHeading.locator("..");
  await noResultsPanel.getByRole("button", { name: "Reset filters" }).click();
  await expect(page.getByTestId("voicing-card")).toHaveCount(12);

  await page.getByRole("button", { name: "Next page" }).click();
  await expect(page.getByText("Page 2 of 120")).toBeVisible();
  await page.getByRole("button", { name: "Previous page" }).click();
  await page.getByRole("button", { name: "Select this voicing" }).first().click();
  await expect(
    page.getByRole("button", { name: "Selected voicing" }).first(),
  ).toHaveAttribute("aria-pressed", "true");

  await page.getByLabel("Progression name").fill("Practice opening");
  await page.getByRole("button", { name: "Save progression" }).click();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const raw = window.localStorage.getItem("fretarium:state");
        if (raw === null) {
          return null;
        }
        const state = JSON.parse(raw) as {
          progressions: Array<{
            chords: Array<{ selectedVoicingId?: string }>;
          }>;
        };
        return state.progressions[0]?.chords[0]?.selectedVoicingId ?? null;
      }),
    )
    .toBeTruthy();

  await page.reload();
  const saved = page
    .getByRole("list", { name: "Saved progression order" })
    .getByRole("listitem");
  await expect(saved).toContainText("Practice opening");
  await saved.getByRole("button", { name: "Open progression" }).click();
  await expect(page.getByText("Saved voicing")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Selected voicing" }).first(),
  ).toHaveAttribute("aria-pressed", "true");
});

test("applies templates and performs saved-progression CRUD inline", async ({
  page,
}) => {
  await page.goto("./chords/");
  const template = page.getByRole("combobox", {
    name: "Template",
    exact: true,
  });

  await template.selectOption("I-V-vi-IV");
  await page.getByRole("button", { name: "Use template" }).click();
  await expect(
    page.getByRole("list", { name: "Progression chord order" }).getByRole("listitem"),
  ).toHaveCount(4);
  await expect(page.getByText("Roman numeral: vi")).toBeVisible();

  await template.selectOption("ii-V-I");
  await page.getByRole("button", { name: "Use template" }).click();
  await expect(
    page.getByRole("list", { name: "Progression chord order" }).getByRole("listitem"),
  ).toHaveCount(3);

  await template.selectOption("12-bar-blues");
  await page.getByRole("button", { name: "Use template" }).click();
  const ordered = page.getByRole("list", {
    name: "Progression chord order",
  });
  await expect(ordered.getByRole("listitem")).toHaveCount(12);
  await expect(ordered.getByText("Roman numeral: I7")).toHaveCount(7);

  await page.getByLabel("Progression name").fill("Browser blues");
  await page.getByRole("button", { name: "Save progression" }).click();
  await page.getByRole("button", { name: "New progression" }).click();
  await page.getByRole("button", { name: "Add chord" }).click();
  await page.getByLabel("Progression name").fill("Second song");
  await page.getByRole("button", { name: "Save progression" }).click();

  const saved = page.getByRole("list", { name: "Saved progression order" });
  await expect(saved.getByRole("listitem")).toHaveCount(2);
  const blues = saved.getByRole("listitem").filter({ hasText: "Browser blues" });
  await blues.getByRole("button", { name: "Rename progression" }).click();
  await saved.getByLabel("Saved progression name").fill("Late blues");
  await saved.getByRole("button", { name: "Save name" }).click();
  await expect(saved.getByRole("heading", { name: "Late blues" })).toBeVisible();

  await page
    .getByRole("button", {
      name: "Move saved progression later: Late blues",
    })
    .click();
  await expect(saved.getByRole("listitem").first()).toContainText("Second song");

  await page.getByRole("button", { name: "Delete progression: Second song" }).click();
  await expect(page.getByText("Delete “Second song” from this browser?")).toBeVisible();
  await page.getByRole("button", { name: "Confirm delete" }).click();
  await expect(saved.getByRole("heading", { name: "Second song" })).toHaveCount(0);

  await page.reload();
  await expect(
    page
      .getByRole("list", { name: "Saved progression order" })
      .getByRole("heading", { name: "Late blues" }),
  ).toBeVisible();
});

test("switches accidental spelling without changing the saved progression", async ({
  page,
}) => {
  await page.goto("./chords/");
  await page.getByRole("combobox", { name: "Root", exact: true }).selectOption("1");
  await page.getByRole("button", { name: "Add chord" }).click();
  await page.getByRole("button", { name: "Select this voicing" }).first().click();
  await page.getByRole("combobox", { name: "Root", exact: true }).selectOption("3");
  await page.getByRole("button", { name: "Add chord" }).click();
  await page.getByRole("button", { name: "Select this voicing" }).first().click();
  await page.getByLabel("Progression name").fill("Enharmonic test");
  await page.getByRole("button", { name: "Save progression" }).click();

  await expect
    .poll(() =>
      page.evaluate(() => {
        const raw = window.localStorage.getItem("fretarium:state");
        const state = JSON.parse(raw ?? "{}") as {
          progressions: Array<{
            chords: Array<{
              chord: { root: number };
              selectedVoicingId?: string;
            }>;
          }>;
        };
        const chords = state.progressions[0]?.chords ?? [];
        return {
          roots: chords.map((chord) => chord.chord.root),
          allSelected: chords.every((chord) => chord.selectedVoicingId !== undefined),
        };
      }),
    )
    .toEqual({ roots: [1, 3], allSelected: true });

  const before = await page.evaluate(() => {
    const raw = window.localStorage.getItem("fretarium:state");
    const state = JSON.parse(raw ?? "{}") as {
      progressions: Array<{
        chords: Array<unknown>;
      }>;
    };
    return state.progressions[0]?.chords;
  });

  const flats = page.getByRole("radio", { name: "Flats" });
  await flats.focus();
  await page.keyboard.press("Space");
  await expect(flats).toBeChecked();
  await expect(
    page
      .getByRole("combobox", { name: "Root", exact: true })
      .locator('option[value="1"]'),
  ).toHaveText("D♭");
  await expect(
    page.getByRole("list", { name: "Progression chord order" }).getByText("D♭ Major"),
  ).toBeVisible();
  await expect(
    page.getByRole("list", { name: "Progression chord order" }).getByText("E♭ Major"),
  ).toBeVisible();
  await expect(
    page
      .getByRole("list", { name: "Saved progression order" })
      .getByText("D♭ Major · E♭ Major"),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Selected voicing" }).first(),
  ).toHaveAttribute("aria-pressed", "true");

  await expect
    .poll(() =>
      page.evaluate(() => {
        const raw = window.localStorage.getItem("fretarium:state");
        const state = JSON.parse(raw ?? "{}") as {
          settings: { accidentalPreference: string };
        };
        return state.settings.accidentalPreference;
      }),
    )
    .toBe("flat");
  const after = await page.evaluate(() => {
    const raw = window.localStorage.getItem("fretarium:state");
    const state = JSON.parse(raw ?? "{}") as {
      settings: { accidentalPreference: string };
      progressions: Array<{
        chords: Array<unknown>;
      }>;
    };
    return {
      preference: state.settings.accidentalPreference,
      chords: state.progressions[0]?.chords,
    };
  });
  expect(after.preference).toBe("flat");
  expect(after.chords).toEqual(before);

  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);

  await page.reload();
  await expect(page.getByRole("radio", { name: "Flats" })).toBeChecked();
  await expect(
    page
      .getByRole("list", { name: "Saved progression order" })
      .getByText("D♭ Major · E♭ Major"),
  ).toBeVisible();
});

test.describe("320px chord workbench", () => {
  test.use({ viewport: { width: 320, height: 780 } });

  test("uses global capo settings, contains fretboards, and keeps 44px controls", async ({
    page,
  }) => {
    const state = cloneState();
    state.settings.tuning = {
      ...state.settings.tuning,
      id: "drop-d",
      label: "Drop D",
      strings: [
        {
          pitchClass: 2,
          octave: 2,
          spelling: { letter: "D", accidental: "natural", octave: 2 },
        },
        ...state.settings.tuning.strings.slice(1),
      ],
    };
    state.settings.capoFret = 2;
    await page.addInitScript((serialized) => {
      window.localStorage.setItem("fretarium:state", serialized);
    }, JSON.stringify(state));

    await page.goto("./chords/");
    await expect(page.getByText("Drop D", { exact: true })).toBeVisible();
    await expect(page.getByText("fret 2", { exact: true })).toBeVisible();
    await page.getByRole("radio", { name: "Flats" }).click();
    await page.getByRole("button", { name: "Add chord" }).click();
    await expect(page.getByTestId("voicing-card")).toHaveCount(12);

    const measurements = await page.evaluate(() => {
      const controls = [...document.querySelectorAll("button, input, select")].filter(
        (element) => {
          const box = element.getBoundingClientRect();
          const style = getComputedStyle(element);
          return box.width > 0 && box.height > 0 && style.visibility !== "hidden";
        },
      );
      return {
        pageWidth: document.documentElement.scrollWidth,
        viewportWidth: window.innerWidth,
        undersized: controls
          .map((element) => {
            const box = element.getBoundingClientRect();
            return {
              text: element.textContent?.trim(),
              width: box.width,
              height: box.height,
            };
          })
          .filter((box) => box.width < 44 || box.height < 44),
        scrollRegions: [
          ...document.querySelectorAll<HTMLElement>(".fretboard-scroll"),
        ].map((element) => ({
          clientWidth: element.clientWidth,
          scrollWidth: element.scrollWidth,
        })),
      };
    });

    expect(measurements.pageWidth).toBeLessThanOrEqual(measurements.viewportWidth);
    expect(measurements.undersized).toEqual([]);
    expect(measurements.scrollRegions.length).toBeGreaterThan(0);
    expect(
      measurements.scrollRegions.every(
        (region) => region.scrollWidth <= region.clientWidth + 1,
      ),
    ).toBe(false);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
});

test("keeps the spelling control usable at 200% CSS zoom", async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 900 });
  await page.goto("./chords/");
  await page.evaluate(() => {
    document.documentElement.style.zoom = "2";
  });

  await page.getByRole("radio", { name: "Flats" }).click();
  await expect(page.getByRole("radio", { name: "Flats" })).toBeChecked();

  const layout = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    viewportWidth: document.documentElement.clientWidth,
  }));
  expect(layout.scrollWidth).toBeLessThanOrEqual(layout.viewportWidth);
});
