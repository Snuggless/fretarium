import { expect, test } from "@playwright/test";

import { cloneState } from "@/lib/state/defaults";
import { DADGAD_TUNING } from "@/lib/theory";

test.describe("Scale Explorer", () => {
  test("renders an A major pentatonic box independently from its anchor", async ({
    page,
    baseURL,
  }) => {
    const url = new URL(
      "scales/?scale=major-pentatonic&root=A&view=position&position=1&label=degree&roots=on&nonScale=off",
      baseURL,
    );

    await page.goto(url.toString());

    await expect(page.getByTestId("scale-range")).toHaveText("Frets 4–7");
    await expect(page.getByTestId("scale-anchor")).toHaveText("String 1, fret 5");
    await expect(
      page.getByLabel("Scale view status").getByText("12 locations", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("img", {
        name: /A Major pentatonic, Five-box pentatonic, Position 1, frets 4 through 7/u,
      }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Position 2" }).click();
    await expect(page.getByTestId("scale-range")).toHaveText("Frets 6–10");
    await page.getByRole("button", { name: "Position 5" }).click();
    await expect(page.getByTestId("scale-range")).toHaveText("Frets 14–17");
    await expect(page.getByTestId("scale-anchor")).toHaveText("String 1, fret 14");
  });

  test("restores and shares a valid tuning-aware deep link", async ({
    page,
    baseURL,
  }) => {
    const state = cloneState();
    state.settings.tuning = DADGAD_TUNING;
    state.settings.capoFret = 1;
    state.settings.handedness = "left";
    state.settings.accidentalPreference = "flat";
    await page.addInitScript((serialized) => {
      window.localStorage.setItem("fretarium:state", serialized);
    }, JSON.stringify(state));
    const url = new URL(
      "scales/?scale=minor-pentatonic&root=A&view=position&position=1&label=degree&roots=on&nonScale=off",
      baseURL,
    );

    await page.goto(url.toString());

    await expect(
      page.getByRole("heading", { level: 2, name: "Minor pentatonic" }),
    ).toBeVisible();
    await expect(page.getByTestId("scale-range")).toHaveText("Frets 7–10");
    await expect(page.getByRole("combobox", { name: "Root", exact: true })).toHaveValue(
      "9",
    );
    await expect(
      page.getByRole("combobox", { name: "Scale" }).locator("option"),
    ).toHaveCount(17);
    await expect(
      page.getByRole("combobox", { name: "Root" }).locator("option"),
    ).toHaveCount(12);
    await expect(
      page.getByRole("region", { name: "Current instrument" }),
    ).toContainText("DADGAD");
    await expect(
      page.getByRole("region", { name: "Current instrument" }),
    ).toContainText("Left-handed");

    await page.getByRole("radio", { name: "Interval" }).check();
    await page.getByRole("checkbox", { name: /non-scale notes/iu }).check();
    const share = page.getByLabel("Client-readable scale link");
    await expect(share).toHaveValue(
      /\/scales\/\?v=2&scale=minor-pentatonic&root=A&view=position&system=five-box&position=1&label=interval&roots=on&nonScale=on$/u,
    );
    await page.getByText("Show note locations").click();
    await expect(
      page
        .getByRole("list", {
          name: /Five-box pentatonic, Position 1.*Scale note locations by string and fret/u,
        })
        .getByText(/String 1, fret 7, A.*root/iu),
    ).toBeVisible();
  });

  test("falls back field by field and never renders invalid link content", async ({
    page,
    baseURL,
  }) => {
    const params = new URLSearchParams({
      scale: "<script>scale-attack</script>",
      root: "H",
      view: "not-a-view",
      position: "99",
      label: "unsafe",
      extra: "untrusted-secret",
    });

    const url = new URL(`scales/?${params}`, baseURL);

    await page.goto(url.toString());

    const warning = page.getByRole("alert", { name: "Scale-link validation" });
    await expect(warning).toBeVisible();
    await expect(warning).toContainText(
      "Unsupported fields used documented safe defaults",
    );
    await expect(page.locator("body")).not.toContainText("scale-attack");
    await expect(page.locator("body")).not.toContainText("untrusted-secret");
    await expect(
      page.getByRole("combobox", { name: "Scale", exact: true }),
    ).toHaveValue("minor-pentatonic");
    await expect(page.getByTestId("scale-range")).toHaveText("Frets 5–8");

    await page.getByRole("button", { name: "Dismiss scale-link warning" }).click();
    await expect(warning).toHaveCount(0);
  });

  test("shows D major position 7 in the wrapped 3NPS octave", async ({
    page,
    baseURL,
  }) => {
    const url = new URL(
      "scales/?v=2&scale=major&root=D&view=position&system=3nps&position=7",
      baseURL,
    );

    await page.goto(url.toString());

    await expect(page.getByLabel("Position system")).toHaveValue("3nps");
    await expect(page.getByTestId("scale-anchor")).toHaveText("String 1, fret 9");
    await expect(page.getByTestId("scale-range")).toHaveText("Frets 9–14");
    await expect(page.getByRole("button", { name: "Position 7" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test("shows F-sharp major in the five CAGED reference shapes", async ({
    page,
    baseURL,
  }) => {
    const url = new URL(
      "scales/?v=2&scale=major&root=F%23&view=position&system=caged&position=C",
      baseURL,
    );

    await page.goto(url.toString());

    await expect(page.getByLabel("Position system")).toHaveValue("caged");
    await expect(page.getByTestId("scale-pattern")).toHaveText("C shape");
    await expect(page.getByTestId("scale-range")).toHaveText("Frets 1–4");
    await page.getByRole("button", { name: "A shape" }).click();
    await expect(page.getByTestId("scale-range")).toHaveText("Frets 4–8");
    await page.getByRole("button", { name: "D shape" }).click();
    await expect(page.getByTestId("scale-range")).toHaveText("Frets 10–14");
  });

  test("replaces a legacy position-only major-scale link visibly", async ({
    page,
    baseURL,
  }) => {
    const url = new URL("scales/?scale=major&root=D&view=position&position=7", baseURL);

    await page.goto(url.toString());

    await expect(
      page.getByRole("alert", { name: "Scale-link validation" }),
    ).toContainText("no longer supported");
    await expect(page.getByLabel("Position system")).toHaveValue("caged");
    await expect(page.getByTestId("scale-pattern")).toHaveText("C shape");
    await expect(page.getByTestId("scale-range")).toHaveText("Frets 9–12");
  });

  test("maps a transitional five-shape link to its CAGED shape", async ({
    page,
    baseURL,
  }) => {
    const url = new URL(
      "scales/?v=2&scale=major&root=F%23&view=position&system=five-shape&position=5",
      baseURL,
    );

    await page.goto(url.toString());

    await expect(
      page.getByRole("alert", { name: "Scale-link validation" }),
    ).toContainText("five-shape system was removed");
    await expect(page.getByLabel("Position system")).toHaveValue("caged");
    await expect(page.getByTestId("scale-pattern")).toHaveText("D shape");
    await expect(page.getByTestId("scale-range")).toHaveText("Frets 10–14");
  });

  test("keeps the 320px page contained while the fretboard scrolls", async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    const url = new URL(
      "scales/?scale=minor-pentatonic&root=A&view=whole&position=1&label=note",
      baseURL,
    );
    await page.goto(url.toString());

    const fretboard = page.getByRole("region", {
      name: /A Minor pentatonic.*scroll horizontally/iu,
    });
    await expect(fretboard).toBeVisible();
    await expect(page.getByTestId("scale-range")).toHaveText("Frets 0–24");
    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      page: document.documentElement.scrollWidth,
    }));
    expect(dimensions.page).toBeLessThanOrEqual(dimensions.viewport);
    const hasContainedOverflow = await fretboard.evaluate(
      (element) => element.scrollWidth > element.clientWidth,
    );
    expect(hasContainedOverflow).toBe(true);
    await fretboard.evaluate((element) => element.scrollBy({ left: 180 }));
    await expect
      .poll(() => fretboard.evaluate((element) => element.scrollLeft))
      .toBeGreaterThan(0);

    const selectBox = await page
      .getByRole("combobox", { name: "Scale", exact: true })
      .boundingBox();
    const copyBox = await page.getByRole("button", { name: "Copy link" }).boundingBox();
    expect(selectBox?.height).toBeGreaterThanOrEqual(44);
    expect(copyBox?.height).toBeGreaterThanOrEqual(44);
  });
});
