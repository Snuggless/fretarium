import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

async function openCircle(page: Page) {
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

test("navigates the complete key ring with the keyboard", async ({ page }) => {
  await openCircle(page);

  const radios = page.getByRole("radio");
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
