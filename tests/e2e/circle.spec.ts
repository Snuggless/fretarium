import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

import { cloneState } from "@/lib/state/defaults";
import { STATE_STORAGE_KEY } from "@/lib/storage/repository";
import { KEY_STRINGS } from "@/lib/strings/keys";

interface CircleSettings {
  readonly accidentalPreference: "flat" | "sharp";
  readonly theme: "dark" | "light";
}

type Rgb = readonly [number, number, number];

async function openCircle(page: Page, settings?: CircleSettings) {
  if (settings) {
    const state = cloneState();
    state.settings.accidentalPreference = settings.accidentalPreference;
    state.settings.theme = settings.theme;
    await page.addInitScript((serialized) => {
      window.localStorage.setItem("fretarium:state", serialized);
    }, JSON.stringify(state));
  }

  await page.goto("./circle/");
  await expect(
    page.getByRole("heading", { level: 1, name: "Circle of fifths" }),
  ).toBeVisible();
  await expect(page.locator("#main-content")).toHaveAttribute("aria-busy", "false");
}

async function followAndVerify(page: Page, link: Locator, expectedPath: RegExp) {
  const href = await link.getAttribute("href");
  expect(href).not.toBeNull();
  if (!href) {
    throw new Error("Destination link did not have an href.");
  }

  const destination = new URL(href, page.url());
  expect(destination.origin).toBe(new URL(page.url()).origin);
  expect(destination.pathname).toMatch(expectedPath);

  await link.click();
  await expect.poll(() => page.url()).toBe(destination.href);
  return destination;
}

function parseRgb(value: string): Rgb {
  const channels = value
    .match(/[\d.]+/gu)
    ?.slice(0, 3)
    .map(Number);
  if (!channels || channels.length !== 3 || channels.some(Number.isNaN)) {
    throw new Error(`Could not parse computed RGB color: ${value}`);
  }
  return [channels[0] ?? 0, channels[1] ?? 0, channels[2] ?? 0];
}

function relativeLuminance([red, green, blue]: Rgb): number {
  const linear = [red, green, blue].map((channel) => {
    const normalized = channel / 255;
    return normalized <= 0.04045
      ? normalized / 12.92
      : ((normalized + 0.055) / 1.055) ** 2.4;
  });
  return (
    (linear[0] ?? 0) * 0.2126 + (linear[1] ?? 0) * 0.7152 + (linear[2] ?? 0) * 0.0722
  );
}

function contrastRatio(first: string, second: string): number {
  const firstLuminance = relativeLuminance(parseRgb(first));
  const secondLuminance = relativeLuminance(parseRgb(second));
  const lighter = Math.max(firstLuminance, secondLuminance);
  const darker = Math.min(firstLuminance, secondLuminance);
  return (lighter + 0.05) / (darker + 0.05);
}

async function expectReadableSelectedLabels(selected: Locator) {
  const labels = selected.locator(":scope > span");
  await expect(labels).toHaveCount(3);
  await expectReadableLabels(labels, selected);
}

async function expectReadableSelectedDial(page: Page) {
  const dial = page.getByText(KEY_STRINGS.ring.selected, { exact: true }).locator("..");
  const labels = dial.locator(":scope > span, :scope > strong, :scope > small");
  await expect(labels).toHaveCount(3);
  await expectReadableLabels(labels, dial);
}

async function expectReadableLabels(labels: Locator, background: Locator) {
  const backgroundColor = await background.evaluate(
    (element) => getComputedStyle(element).backgroundColor,
  );
  const metrics = await labels.evaluateAll((elements) =>
    elements.map((element) => {
      const label = element as HTMLElement;
      const computed = getComputedStyle(label);
      const textFillColor = computed.getPropertyValue("-webkit-text-fill-color");
      return {
        clientWidth: label.clientWidth,
        color:
          textFillColor && textFillColor.toLowerCase() !== "currentcolor"
            ? textFillColor
            : computed.color,
        display: computed.display,
        scrollWidth: label.scrollWidth,
        text: label.textContent?.trim() ?? "",
      };
    }),
  );

  for (const metric of metrics) {
    const description = `Selected label "${metric.text}" (${metric.color} on ${backgroundColor})`;
    expect(metric.display, description).not.toBe("none");
    expect(metric.scrollWidth, description).toBeLessThanOrEqual(metric.clientWidth);
    expect(
      contrastRatio(metric.color, backgroundColor),
      description,
    ).toBeGreaterThanOrEqual(4.5);
  }
}

test("navigates the complete key ring with the keyboard", async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });
  await openCircle(page);

  const circle = page.getByRole("radiogroup", { name: KEY_STRINGS.ring.label });
  const radios = circle.getByRole("radio");
  await expect(radios).toHaveCount(24);

  const cMajor = page.getByRole("radio", {
    name: "C major; relative minor A",
  });
  await expect(cMajor).toHaveAttribute("aria-checked", "true");
  await cMajor.focus();
  await page.keyboard.press("ArrowRight");

  const gMajor = page.getByRole("radio", {
    name: "G major; relative minor E",
  });
  await expect(gMajor).toBeFocused();
  await expect(gMajor).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("heading", { level: 2, name: "G major" })).toBeVisible();

  await page.keyboard.press("ArrowDown");
  const eMinor = page.getByRole("radio", {
    name: "E minor; relative major G",
  });
  await expect(eMinor).toBeFocused();
  await expect(eMinor).toHaveAttribute("aria-checked", "true");
  await expect(
    page.getByRole("table", { name: "Diatonic triads in E minor" }),
  ).toBeVisible();

  await page.keyboard.press("Home");
  const aMinor = page.getByRole("radio", {
    name: "A minor; relative major C",
  });
  await expect(aMinor).toBeFocused();
  await expect(aMinor).toHaveAttribute("aria-checked", "true");

  await page.keyboard.press("End");
  const dMinor = page.getByRole("radio", {
    name: "D minor; relative major F",
  });
  await expect(dMinor).toBeFocused();
  await expect(dMinor).toHaveAttribute("aria-checked", "true");

  const accessibility = await new AxeBuilder({ page }).include("main").analyze();
  expect(accessibility.violations).toEqual([]);
  expect(
    consoleErrors.filter((error) => /hydrated|hydration|didn't match/iu.test(error)),
  ).toEqual([]);
});

for (const selectedCase of [
  {
    accidentalPreference: "sharp",
    keyLabel: "C# major; relative minor A#",
    theme: "light",
  },
  {
    accidentalPreference: "flat",
    keyLabel: "Db major; relative minor Bb",
    theme: "dark",
  },
] as const) {
  test(`keeps the selected ${selectedCase.keyLabel} readable in ${selectedCase.theme} mode`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openCircle(page, selectedCase);

    const selected = page.getByRole("radio", { name: selectedCase.keyLabel });
    await selected.click();
    await expect(selected).toHaveAttribute("aria-checked", "true");
    await expect(selected).toHaveAttribute("data-selected", "true");
    await expect(selected).toHaveAttribute("tabindex", "0");
    await expect(selected).toBeVisible();
    await expectReadableSelectedLabels(selected);
    await expectReadableSelectedDial(page);

    await selected.press("ArrowRight");
    const nextSelection = page
      .getByRole("radiogroup", { name: KEY_STRINGS.ring.label })
      .getByRole("radio", { checked: true });
    await expect(nextSelection).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await expect(selected).toBeFocused();

    const focus = await selected.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        backgroundColor: style.backgroundColor,
        outlineColor: style.outlineColor,
        outlineOffset: Number.parseFloat(style.outlineOffset),
        outlineStyle: style.outlineStyle,
        outlineWidth: Number.parseFloat(style.outlineWidth),
        transitionDuration: Number.parseFloat(style.transitionDuration),
      };
    });
    expect(focus.outlineStyle).not.toBe("none");
    expect(focus.outlineWidth).toBeGreaterThanOrEqual(3);
    expect(focus.outlineOffset).toBeGreaterThanOrEqual(4);
    expect(focus.outlineColor).not.toBe(focus.backgroundColor);
    expect(focus.transitionDuration).toBeLessThanOrEqual(0.00001);

    const bounds = await selected.boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds?.width).toBeGreaterThanOrEqual(44);
    expect(bounds?.height).toBeGreaterThanOrEqual(44);
    const spellingOption = page.getByRole("group", {
      name: KEY_STRINGS.selection.spelling,
    });
    const selectedOption = spellingOption.getByRole("radio", {
      name: selectedCase.accidentalPreference === "sharp" ? "Sharps (♯)" : "Flats (♭)",
    });
    await expect(selectedOption).toBeChecked();
    const optionBounds = await selectedOption.boundingBox();
    expect(optionBounds?.width).toBeGreaterThanOrEqual(44);
    expect(optionBounds?.height).toBeGreaterThanOrEqual(44);

    const narrowLayout = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      viewportWidth: window.innerWidth,
    }));
    expect(narrowLayout.scrollWidth).toBeLessThanOrEqual(narrowLayout.viewportWidth);

    const accessibility = await new AxeBuilder({ page }).include("main").analyze();
    expect(accessibility.violations).toEqual([]);

    await page.setViewportSize({ width: 640, height: 900 });
    await page.evaluate(() => {
      document.documentElement.style.zoom = "2";
    });
    const zoomedLayout = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      viewportWidth: document.documentElement.clientWidth,
    }));
    expect(zoomedLayout.scrollWidth).toBeLessThanOrEqual(zoomedLayout.viewportWidth);
    await expect(selected).toBeVisible();
  });
}

test("keeps circle spelling local while carrying it into destinations", async ({
  page,
}) => {
  await openCircle(page, { accidentalPreference: "sharp", theme: "light" });
  await page.getByRole("radio", { name: "C# major; relative minor A#" }).click();

  const flatSpelling = page.getByRole("radio", { name: "Flats (♭)" });
  await flatSpelling.click();
  await expect(flatSpelling).toBeChecked();
  await expect(
    page.getByRole("radio", { name: "Db major; relative minor Bb" }),
  ).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("heading", { level: 2, name: "Db major" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Relative minor Bb minor" }),
  ).toBeVisible();
  await expect(
    page.getByRole("table", { name: "Diatonic triads in Db major" }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        (key) =>
          JSON.parse(localStorage.getItem(key) ?? "{}").settings?.accidentalPreference,
        STATE_STORAGE_KEY,
      ),
    )
    .toBe("sharp");

  const progression = await followAndVerify(
    page,
    page.getByRole("link", {
      name: /Open Db major with the I–V–vi–IV progression template/u,
    }),
    /\/chords\/$/u,
  );
  expect(progression.searchParams.get("key")).toBe("Db");
  await expect(
    page
      .getByRole("group", { name: "Note spelling" })
      .getByRole("radio", { name: "Flats" }),
  ).toBeChecked();
  await expect(page.getByRole("combobox", { name: "Key", exact: true })).toHaveValue(
    "1",
  );
  expect(
    await page.evaluate(
      (key) =>
        JSON.parse(localStorage.getItem(key) ?? "{}").settings?.accidentalPreference,
      STATE_STORAGE_KEY,
    ),
  ).toBe("sharp");
  const progressionSpelling = page.getByRole("group", { name: "Note spelling" });
  await progressionSpelling.getByRole("radio", { name: "Sharps" }).click();
  await expect.poll(() => new URL(page.url()).searchParams.get("key")).toBe("C#");
  await page.reload();
  await expect(
    page
      .getByRole("group", { name: "Note spelling" })
      .getByRole("radio", { name: "Sharps" }),
  ).toBeChecked();

  await openCircle(page);
  await expect(page.getByRole("radio", { name: "Sharps (♯)" })).toBeChecked();
  await page.getByRole("radio", { name: "C# major; relative minor A#" }).click();
  await page.getByRole("radio", { name: "Flats (♭)" }).click();
  const scale = await followAndVerify(
    page,
    page.getByRole("link", { name: /Open Db major scale/u }),
    /\/scales\/$/u,
  );
  expect(scale.searchParams.get("root")).toBe("Db");
  await expect(
    page.getByRole("group", { name: "Spelling" }).getByRole("radio", { name: "Flats" }),
  ).toBeChecked();
  await expect(page.locator("#root-select")).toHaveValue("1");
  expect(
    await page.evaluate(
      (key) =>
        JSON.parse(localStorage.getItem(key) ?? "{}").settings?.accidentalPreference,
      STATE_STORAGE_KEY,
    ),
  ).toBe("sharp");
  const scaleSpelling = page.getByRole("group", { name: "Spelling" });
  const sharpScaleSpelling = scaleSpelling.getByRole("radio", { name: "Sharps" });
  await sharpScaleSpelling.focus();
  await sharpScaleSpelling.press(" ");
  await expect.poll(() => new URL(page.url()).searchParams.get("root")).toBe("C#");
  await page.reload();
  await expect(
    page
      .getByRole("group", { name: "Spelling" })
      .getByRole("radio", { name: "Sharps" }),
  ).toBeChecked();

  await openCircle(page);
  await expect(page.getByRole("radio", { name: "Sharps (♯)" })).toBeChecked();
  await page.reload();
  await expect(page.locator("#main-content")).toHaveAttribute("aria-busy", "false");
  await expect(page.getByRole("radio", { name: "Sharps (♯)" })).toBeChecked();
  expect(
    await page.evaluate(
      (key) =>
        JSON.parse(localStorage.getItem(key) ?? "{}").settings?.accidentalPreference,
      STATE_STORAGE_KEY,
    ),
  ).toBe("sharp");
});

test("links the selected key to every progression template and its scale", async ({
  page,
}) => {
  await openCircle(page);
  const circlePath = new URL(page.url()).pathname;
  const basePath = circlePath.replace(/circle\/$/u, "");

  await page.getByRole("radio", { name: "C# major; relative minor A#" }).click();
  await expect(
    page.getByRole("button", { name: "Relative minor A# minor" }),
  ).toBeVisible();
  await expect(
    page.getByRole("table", { name: "Diatonic triads in C# major" }),
  ).toContainText("B#dim");

  const templateCases = [
    ["I–V–vi–IV", "I-V-vi-IV", 4],
    ["ii–V–I", "ii-V-I", 3],
    ["12-bar blues", "12-bar-blues", 12],
  ] as const;

  for (const [label, id, count] of templateCases) {
    const link = page.getByRole("link", {
      name: new RegExp(`Open C# major with the ${label} progression template`, "u"),
    });
    const destination = await followAndVerify(
      page,
      link,
      new RegExp(`^${basePath}chords\\/$`, "u"),
    );
    expect(destination.searchParams.get("key")).toBe("C#");
    expect(destination.searchParams.get("mode")).toBe("major");
    expect(destination.searchParams.get("template")).toBe(id);
    await expect(
      page.getByRole("heading", { level: 1, name: "Chords & progressions" }),
    ).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Key", exact: true })).toHaveValue(
      "1",
    );
    await expect(page.getByRole("combobox", { name: "Mode", exact: true })).toHaveValue(
      "major",
    );
    await expect(
      page.getByRole("combobox", { name: "Template", exact: true }),
    ).toHaveValue(id);
    await expect(
      page.getByRole("list", { name: "Progression chord order" }).getByRole("listitem"),
    ).toHaveCount(count);

    await openCircle(page);
    await page.getByRole("radio", { name: "C# major; relative minor A#" }).click();
  }

  const scale = await followAndVerify(
    page,
    page.getByRole("link", { name: /Open C# major scale/u }),
    new RegExp(`^${basePath}scales\\/$`, "u"),
  );
  expect(scale.searchParams.get("scale")).toBe("major");
  expect(scale.searchParams.get("root")).toBe("C#");
  expect(scale.searchParams.get("v")).toBe("2");
  expect(scale.searchParams.get("view")).toBe("position");
  expect(scale.searchParams.get("system")).toBe("caged");
  expect(scale.searchParams.get("position")).toBe("C");
  expect(scale.searchParams.get("label")).toBe("degree");
  await expect(
    page.getByRole("heading", { level: 1, name: "Scale Explorer" }),
  ).toBeVisible();
  await expect(page.locator("#scale-select")).toHaveValue("major");
  await expect(page.locator("#root-select")).toHaveValue("1");
});
