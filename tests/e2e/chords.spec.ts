import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { cloneState } from "@/lib/state/defaults";
import { createProgressionChord } from "@/lib/progressions";
import { generateChordVoicings } from "@/lib/theory";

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
  await saved.getByRole("button", { name: "View progression" }).click();
  await page.getByRole("button", { name: "Edit progression" }).click();
  await expect(page.getByText("Saved voicing")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Selected voicing" }).first(),
  ).toHaveAttribute("aria-pressed", "true");
});

function savedComparisonFixture() {
  const state = cloneState();
  const snapshot = structuredClone(state.settings);
  const first = createProgressionChord(0, "maj", "compare-first");
  const second = createProgressionChord(7, "maj", "compare-second");
  const third = createProgressionChord(9, "min", "compare-third");
  const fourth = createProgressionChord(5, "maj", "compare-fourth");
  const generated = generateChordVoicings(first.chord, { ...snapshot, maxFret: 24 });
  const generatedSecond = generateChordVoicings(second.chord, {
    ...snapshot,
    maxFret: 24,
  });
  if (
    !generated.ok ||
    generated.value[0] === undefined ||
    !generatedSecond.ok ||
    generatedSecond.value[0] === undefined
  ) {
    throw new Error("Expected voicing fixtures");
  }
  state.progressions = [
    {
      id: "comparison",
      name: "Comparison",
      chords: [
        { ...first, selectedVoicingId: generated.value[0].id },
        { ...second, selectedVoicingId: generatedSecond.value[0].id },
        third,
        fourth,
      ],
      settingsSnapshot: snapshot,
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
  ];
  state.settings.capoFret = 2;
  return state;
}

test("compares saved chords side by side and restores them offline", async ({
  page,
  context,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const externalRequests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).origin !== new URL(baseURL!).origin) {
      externalRequests.push(request.url());
    }
  });
  await page.goto("./chords/");
  await page.evaluate((state) => {
    localStorage.setItem("fretarium:state", JSON.stringify(state));
  }, savedComparisonFixture());
  await page.reload();
  await page.evaluate(async () => navigator.serviceWorker.ready);
  await expect
    .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)))
    .toBe(true);
  const before = await page.evaluate(() => localStorage.getItem("fretarium:state"));
  const view = page.getByRole("button", { name: "View progression" });
  await view.focus();
  await page.keyboard.press("Enter");
  const cards = page
    .getByRole("list", { name: "Saved progression chords" })
    .locator(":scope > li");
  await expect(cards).toHaveCount(4);
  await expect(
    cards.nth(0).getByRole("img", { name: /Saved chord 1: C Major/ }),
  ).toBeVisible();
  await expect(
    cards.nth(1).getByRole("img", { name: /Saved chord 2: G Major/ }),
  ).toBeVisible();
  await expect(cards.nth(2)).toContainText("No voicing selected");
  await expect(page.getByText(/saved tuning or capo differs/i)).toBeVisible();
  const boxes = await cards.evaluateAll((elements) =>
    elements.map((element) => {
      const box = element.getBoundingClientRect();
      return { x: box.x, y: box.y };
    }),
  );
  expect(boxes[1]!.x).toBeGreaterThan(boxes[0]!.x);
  expect(boxes[1]!.y).toBe(boxes[0]!.y);
  expect(boxes[3]!.x).toBeGreaterThan(boxes[2]!.x);
  expect(boxes[3]!.y).toBe(boxes[0]!.y);
  const diagramWidth = await cards
    .nth(0)
    .locator("svg")
    .evaluate((element) => {
      return element.getBoundingClientRect().width;
    });
  expect(diagramWidth).toBeLessThan(300);
  await expect(cards.nth(0).getByText("Base fret")).toBeHidden();
  await cards.nth(0).getByText("Voicing details").focus();
  await page.keyboard.press("Enter");
  await expect(cards.nth(0).getByText("Base fret")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("fretarium:state"))).toBe(
    before,
  );
  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);

  await page.getByRole("button", { name: "Add chord" }).click();
  await page.getByLabel("Progression name").fill("Working draft");
  await page.getByRole("button", { name: "Edit progression" }).focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", { name: "Discard changes and edit" }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Keep working" }).click();
  await expect(page.getByRole("button", { name: "Edit progression" })).toBeFocused();
  await expect(page.getByLabel("Progression name")).toHaveValue("Working draft");

  await context.setOffline(true);
  await page.reload();
  await page.getByRole("button", { name: "View progression" }).click();
  await expect(page.getByRole("img", { name: /Saved chord 1: C Major/ })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("fretarium:state"))).toBe(
    before,
  );
  expect(externalRequests).toEqual([]);
});

test("reflows the saved comparison at 320px and 200% zoom", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto("./chords/");
  await page.evaluate((state) => {
    localStorage.setItem("fretarium:state", JSON.stringify(state));
  }, savedComparisonFixture());
  await page.reload();
  await page.getByRole("button", { name: "View progression" }).click();
  const cards = page
    .getByRole("list", { name: "Saved progression chords" })
    .locator(":scope > li");
  await expect(
    cards.nth(0).getByRole("img", { name: /Saved chord 1: C Major/ }),
  ).toBeVisible();
  const boxes = await cards.evaluateAll((elements) =>
    elements.map((element) => {
      const box = element.getBoundingClientRect();
      return { x: box.x, y: box.y };
    }),
  );
  expect(boxes[1]!.y).toBeGreaterThan(boxes[0]!.y);
  expect(boxes[1]!.x).toBe(boxes[0]!.x);
  expect(
    await cards
      .nth(0)
      .locator(".fretboard-scroll")
      .evaluate((element) => {
        return element.scrollWidth <= element.clientWidth;
      }),
  ).toBe(true);
  const details = cards.nth(0).getByText("Voicing details");
  await details.click();
  await expect(cards.nth(0).getByText("Base fret")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  const undersized = await page
    .getByRole("region", { name: "Comparison" })
    .locator("button, summary")
    .evaluateAll(
      (buttons) =>
        buttons.filter((button) => {
          const box = button.getBoundingClientRect();
          return box.width < 44 || box.height < 44;
        }).length,
    );
  expect(undersized).toBe(0);
  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);
  await page.setViewportSize({ width: 640, height: 900 });
  await page.evaluate(() => {
    document.documentElement.style.zoom = "2";
  });
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    ),
  ).toBe(true);
});

test("keeps a maximum-length saved progression navigable while shapes resolve", async ({
  page,
}) => {
  const state = savedComparisonFixture();
  const saved = state.progressions[0]!;
  const first = saved.chords[0]!;
  const shapeSuffix = first.selectedVoicingId!.slice(first.chord.id.length);
  state.progressions = [
    {
      ...saved,
      chords: Array.from({ length: 256 }, (_, index) => {
        const chord = createProgressionChord(0, "maj", `many-${index}`);
        return index < 12
          ? { ...chord, selectedVoicingId: `${chord.chord.id}${shapeSuffix}` }
          : chord;
      }),
    },
  ];
  await page.goto("./chords/");
  await page.evaluate((fixture) => {
    localStorage.setItem("fretarium:state", JSON.stringify(fixture));
  }, state);
  await page.reload();
  const before = await page.evaluate(() => localStorage.getItem("fretarium:state"));
  await page.getByRole("button", { name: "View progression" }).click();
  const cards = page
    .getByRole("list", { name: "Saved progression chords" })
    .locator(":scope > li");
  await expect(cards).toHaveCount(256);
  await expect(
    cards.last().getByRole("heading", { name: "256. C Major" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close progression view" }).click();
  await expect(cards).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("fretarium:state"))).toBe(
    before,
  );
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
