import { expect, test, type Locator, type Page } from "@playwright/test";

import { TRAINER_STRINGS } from "@/lib/strings/trainer";

function escaped(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
}

async function keyboardActivate(locator: Locator): Promise<void> {
  await locator.focus();
  await locator.press("Enter");
}

async function checkCurrentAnswer(page: Page): Promise<void> {
  await page
    .getByRole("button", { name: TRAINER_STRINGS.question.check, exact: true })
    .press("Enter");
  await expect(
    page.getByRole("heading", { name: TRAINER_STRINGS.feedback.correct }),
  ).toBeVisible();
}

test("every trainer mode is keyboard-complete at 320 pixels without audio", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto("./trainer/");

  await expect(
    page.getByRole("heading", { name: TRAINER_STRINGS.title }),
  ).toBeVisible();
  await expect(page.locator("#main-content")).toHaveAttribute("aria-busy", "false");
  await expect(page.getByText(TRAINER_STRINGS.privacy.statement)).toBeVisible();
  await expect(page.locator("audio, video")).toHaveCount(0);

  const findPrompt =
    (await page.getByTestId("trainer-question-prompt").textContent()) ?? "";
  const findMatch = /Find ([A-G][♯♭]?) on physical string (\d+)\./u.exec(findPrompt);
  expect(findMatch).not.toBeNull();
  const findTarget = page
    .getByRole("button", {
      name: new RegExp(
        `^${escaped(findMatch?.[1] ?? "")} on string ${findMatch?.[2] ?? ""}, fret`,
        "u",
      ),
    })
    .first();
  const targetBox = await findTarget.boundingBox();
  expect(targetBox?.width).toBeGreaterThanOrEqual(44);
  expect(targetBox?.height).toBeGreaterThanOrEqual(44);
  await keyboardActivate(findTarget);
  await checkCurrentAnswer(page);

  await keyboardActivate(page.getByRole("button", { name: /Name the highlight/u }));
  const highlightedText =
    (await page.locator(".fretboard-figure figcaption li").textContent()) ?? "";
  const highlightedNote = /fret \d+,\s*([A-G][♯♭]?)/u.exec(highlightedText)?.[1];
  expect(highlightedNote).toBeDefined();
  await keyboardActivate(
    page.getByRole("button", {
      name: highlightedNote ?? "",
      exact: true,
    }),
  );
  await checkCurrentAnswer(page);

  await keyboardActivate(page.getByRole("button", { name: /Find every instance/u }));
  const allPrompt =
    (await page.getByTestId("trainer-question-prompt").textContent()) ?? "";
  const allNote = /every ([A-G][♯♭]?) in/iu.exec(allPrompt)?.[1];
  expect(allNote).toBeDefined();
  const allMatches = page.getByRole("button", {
    name: new RegExp(`^${escaped(allNote ?? "")} on string`, "u"),
  });
  const matchCount = await allMatches.count();
  expect(matchCount).toBeGreaterThan(1);
  for (let index = 0; index < matchCount; index += 1) {
    await keyboardActivate(allMatches.nth(index));
  }
  await checkCurrentAnswer(page);

  await expect(
    page.getByRole("region", { name: TRAINER_STRINGS.statistics.summaryLabel }),
  ).toContainText("3 / 3");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test("trainer reset is inline, persisted, and isolated from app data", async ({
  page,
}) => {
  await page.goto("./trainer/");
  await expect(page.locator("#main-content")).toHaveAttribute("aria-busy", "false");
  await keyboardActivate(page.locator('.fretboard-note[role="button"]').first());
  await page
    .getByRole("button", { name: TRAINER_STRINGS.question.check, exact: true })
    .press("Enter");
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("fretarium:state") !== null))
    .toBe(true);

  const preserved = await page.evaluate(() => {
    const storageKey = "fretarium:state";
    const stored = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    stored.settings.capoFret = 2;
    stored.settings.accidentalPreference = "flat";
    stored.settings.handedness = "left";
    stored.settings.theme = "light";
    stored.progressions = [
      {
        id: "kept-progression",
        name: "Kept progression",
        chords: [
          {
            id: "kept-chord",
            chord: { id: "C-maj", root: 0, quality: "maj" },
          },
        ],
        settingsSnapshot: structuredClone(stored.settings),
        updatedAt: "2026-12-10T10:00:00.000Z",
      },
    ];
    stored.trainer = {
      attempts: 5,
      correct: 3,
      currentStreak: 1,
      bestStreak: 3,
      updatedAt: "2026-12-10T10:05:00.000Z",
    };
    localStorage.setItem(storageKey, JSON.stringify(stored));
    return {
      settings: stored.settings,
      progressions: stored.progressions,
    };
  });

  await page.reload();
  await expect(
    page.getByRole("region", { name: TRAINER_STRINGS.statistics.summaryLabel }),
  ).toContainText("3 / 5");
  await keyboardActivate(
    page.getByRole("button", { name: TRAINER_STRINGS.statistics.reset }),
  );
  await expect(
    page.getByRole("heading", { name: TRAINER_STRINGS.statistics.resetTitle }),
  ).toBeVisible();
  await keyboardActivate(
    page.getByRole("button", { name: TRAINER_STRINGS.statistics.confirm }),
  );
  await expect(
    page.getByRole("region", { name: TRAINER_STRINGS.statistics.summaryLabel }),
  ).toContainText("0 / 0");

  await expect
    .poll(() =>
      page.evaluate(() => {
        const stored = JSON.parse(localStorage.getItem("fretarium:state") ?? "null");
        return stored?.trainer?.attempts ?? -1;
      }),
    )
    .toBe(0);
  const afterReset = await page.evaluate(() => {
    const stored = JSON.parse(localStorage.getItem("fretarium:state") ?? "null");
    return { settings: stored.settings, progressions: stored.progressions };
  });
  expect(afterReset).toEqual(preserved);

  await page.reload();
  await expect(
    page.getByRole("region", { name: TRAINER_STRINGS.statistics.summaryLabel }),
  ).toContainText("0 / 0");
});
