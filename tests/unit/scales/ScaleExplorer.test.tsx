import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AppStateProvider } from "@/components/app/AppStateProvider";
import { ScaleExplorer } from "@/components/scales/ScaleExplorer";
import { cloneState } from "@/lib/state/defaults";
import { DADGAD_TUNING } from "@/lib/theory";

const navigatorProperties = ["share", "canShare", "clipboard"] as const;
const originalNavigatorDescriptors = new Map(
  navigatorProperties.map((property) => [
    property,
    Object.getOwnPropertyDescriptor(navigator, property),
  ]),
);

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState({}, "", "/scales/");
  setNavigatorProperty("share", undefined);
  setNavigatorProperty("canShare", undefined);
});

afterEach(() => {
  for (const property of navigatorProperties) {
    const descriptor = originalNavigatorDescriptors.get(property);
    if (descriptor === undefined) {
      Reflect.deleteProperty(navigator, property);
    } else {
      Object.defineProperty(navigator, property, descriptor);
    }
  }
  vi.restoreAllMocks();
});

describe("ScaleExplorer", () => {
  it("exposes the complete catalog, twelve roots, and the golden first position", async () => {
    const user = userEvent.setup();
    const { container } = renderWithState();
    const scaleSelect = await screen.findByLabelText("Scale");
    const rootSelect = screen.getByLabelText("Root");
    await waitFor(() => expect(scaleSelect).toBeEnabled());

    expect(within(scaleSelect).getAllByRole("option")).toHaveLength(17);
    expect(within(rootSelect).getAllByRole("option")).toHaveLength(12);
    expect(screen.getByTestId("scale-range")).toHaveTextContent("Frets 5–8");
    expect(screen.getByTestId("scale-anchor")).toHaveTextContent("String 1, fret 5");
    expect(container.querySelectorAll(".fretboard-note")).not.toHaveLength(0);
    expect(
      screen.getByRole("img", {
        name: /A Minor pentatonic, Five-box pentatonic, Position 1, frets 5 through 8/u,
      }),
    ).toBeInTheDocument();
    await user.click(screen.getByText("Show note locations"));
    const structuredList = screen.getByRole("list", {
      name: /A Minor pentatonic, Five-box pentatonic, Position 1.*Scale note locations by string and fret/u,
    });
    expect(
      within(structuredList).getByText(/String 1, fret 5, A.*degree 1.*root/iu),
    ).toBeVisible();
  });

  it("switches view, labels, spelling, root highlighting, and outside notes", async () => {
    const user = userEvent.setup();
    const { container } = renderWithState();
    await waitFor(() => expect(screen.getByLabelText("Scale")).toBeEnabled());

    await user.selectOptions(screen.getByLabelText("Scale"), "major");
    await user.selectOptions(screen.getByLabelText("Root"), "1");
    await user.click(screen.getByRole("radio", { name: "Whole neck" }));
    await user.click(screen.getByRole("radio", { name: "Interval" }));
    await user.click(screen.getByRole("radio", { name: "Flats" }));
    await user.click(screen.getByRole("checkbox", { name: /non-scale notes/iu }));
    await user.click(screen.getByRole("checkbox", { name: /highlight roots/iu }));

    expect(screen.getByTestId("scale-range")).toHaveTextContent("Frets 0–24");
    expect(screen.getByTestId("scale-hand-position")).toHaveTextContent("Whole neck");
    expect(screen.getByLabelText("Root")).toHaveValue("1");
    expect(
      within(screen.getByLabelText("Root")).getByRole("option", { name: "D♭" }),
    ).toBeInTheDocument();
    expect(container.querySelectorAll(".fretboard-note.is-root")).toHaveLength(0);
    expect(screen.getByText("Outside the scale; degree label 0")).toBeVisible();
    expect(
      (screen.getByLabelText("Client-readable scale link") as HTMLInputElement).value,
    ).toContain(
      "root=Db&view=whole&system=caged&position=C&label=interval&roots=off&nonScale=on",
    );
  });

  it("shows the A major position box independently from its low-string anchor", async () => {
    const user = userEvent.setup();
    renderWithState();
    await waitFor(() => expect(screen.getByLabelText("Scale")).toBeEnabled());

    await user.selectOptions(screen.getByLabelText("Scale"), "major-pentatonic");
    expect(screen.getByLabelText("Root")).toHaveValue("9");
    expect(screen.getByTestId("scale-range")).toHaveTextContent("Frets 4–7");
    expect(screen.getByTestId("scale-anchor")).toHaveTextContent("String 1, fret 5");
    expect(screen.getByTestId("scale-clipped")).toHaveTextContent("Not clipped");
  });

  it("defaults F-sharp major to the five CAGED reference shapes", async () => {
    const user = userEvent.setup();
    renderWithState();
    await waitFor(() => expect(screen.getByLabelText("Scale")).toBeEnabled());
    await user.selectOptions(screen.getByLabelText("Scale"), "major");
    await user.selectOptions(screen.getByLabelText("Root"), "6");

    expect(screen.getByLabelText("Position system")).toHaveValue("caged");
    expect(
      within(screen.getByLabelText("Position system")).getAllByRole("option"),
    ).toHaveLength(2);
    expect(screen.getByTestId("scale-pattern")).toHaveTextContent("C shape");
    expect(screen.getByTestId("scale-range")).toHaveTextContent("Frets 1–4");

    await user.click(screen.getByRole("button", { name: "A shape" }));
    expect(screen.getByTestId("scale-range")).toHaveTextContent("Frets 4–8");
    await user.click(screen.getByRole("button", { name: "D shape" }));
    expect(screen.getByTestId("scale-range")).toHaveTextContent("Frets 10–14");
  });

  it("shows the missing third box and a non-repeated fifth box", async () => {
    const user = userEvent.setup();
    renderWithState();
    await waitFor(() => expect(screen.getByLabelText("Scale")).toBeEnabled());

    await user.click(screen.getByRole("button", { name: "Position 3" }));
    expect(screen.getByTestId("scale-range")).toHaveTextContent("Frets 9–13");
    expect(screen.getByTestId("scale-anchor")).toHaveTextContent("String 1, fret 10");

    await user.click(screen.getByRole("button", { name: "Position 5" }));
    expect(screen.getByTestId("scale-range")).toHaveTextContent("Frets 14–17");
    expect(screen.getByTestId("scale-anchor")).toHaveTextContent("String 1, fret 15");
  });

  it("shows requested clipping and hides positions with no playable window", async () => {
    const saved = cloneState();
    saved.settings.capoFret = 8;
    window.localStorage.setItem("fretarium:state", JSON.stringify(saved));
    window.history.replaceState(
      {},
      "",
      "/scales/?scale=minor-pentatonic&root=A&view=position&position=3",
    );
    renderWithState();

    await waitFor(() => expect(screen.getByLabelText("Scale")).toBeEnabled());
    expect(screen.getByTestId("scale-range")).toHaveTextContent("Frets 21–24");
    expect(screen.getByTestId("scale-clipped")).toHaveTextContent(
      "Clipped to frets 21–24; requested frets 21–25",
    );
    expect(screen.getByRole("button", { name: "Position 3" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Position 4" })).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Position 5" }),
    ).not.toBeInTheDocument();
  });

  it("keeps unavailable deep-linked positions out of the selector", async () => {
    const saved = cloneState();
    saved.settings.capoFret = 8;
    window.localStorage.setItem("fretarium:state", JSON.stringify(saved));
    window.history.replaceState(
      {},
      "",
      "/scales/?scale=minor-pentatonic&root=A&view=position&position=5",
    );
    renderWithState();

    await waitFor(() => expect(screen.getByLabelText("Scale")).toBeEnabled());
    expect(
      screen.getByText("This neck range has no available scale position"),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Position 4" })).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Position 5" }),
    ).not.toBeInTheDocument();
  });

  it("shows diatonic E-sharp and B-sharp in C-sharp major", async () => {
    const user = userEvent.setup();
    renderWithState();
    await waitFor(() => expect(screen.getByLabelText("Scale")).toBeEnabled());
    await user.selectOptions(screen.getByLabelText("Scale"), "major");
    await user.selectOptions(screen.getByLabelText("Root"), "1");

    const pitchClasses = screen.getByLabelText("Scale pitch classes");
    expect(pitchClasses).toHaveTextContent("E#");
    expect(pitchClasses).toHaveTextContent("B#");
  });

  it("exposes 3NPS controls, anchor detail, and modal parent context", async () => {
    const user = userEvent.setup();
    window.history.replaceState(
      {},
      "",
      "/scales/?v=2&scale=dorian&root=A&view=position&system=3nps&position=1",
    );
    renderWithState();

    await waitFor(() => expect(screen.getByLabelText("Scale")).toBeEnabled());
    expect(screen.getByLabelText("Position system")).toHaveValue("3nps");
    expect(screen.getByTestId("scale-pattern")).toHaveTextContent("Position 1");
    expect(screen.getByTestId("scale-modal-context")).toHaveTextContent(
      "Mode degree 2; parent G major, position 2",
    );
    expect(screen.getByTestId("scale-anchor")).toHaveTextContent("String 1, fret 5");
    await user.click(screen.getByRole("button", { name: "Position 7" }));
    expect(screen.getByTestId("scale-pattern")).toHaveTextContent("Position 7");
  });

  it("names the 3NPS convention and exposes its upper-string shift", async () => {
    window.history.replaceState(
      {},
      "",
      "/scales/?v=2&scale=ionian&root=G&view=position&system=3nps&position=1",
    );
    renderWithState();

    await waitFor(() =>
      expect(screen.getByLabelText("Position system")).toHaveValue("3nps"),
    );
    expect(screen.getByLabelText("Position system")).toHaveDisplayValue("3NPS");
    expect(
      screen.getByText(
        "Tonic-first numbering. Position 1 starts at the lowest playable root and later patterns wrap down the neck when needed.",
      ),
    ).toBeVisible();
    expect(screen.getByTestId("scale-hand-position")).toHaveTextContent(
      "Index starts at fret 3; upper strings shift to fret 5",
    );
    expect(
      screen.getByText("These markers show pitch geometry, not finger assignments."),
    ).toBeVisible();
  });

  it("uses CAGED shape letters and explains non-standard tuning support", async () => {
    const user = userEvent.setup();
    renderWithState();
    await waitFor(() => expect(screen.getByLabelText("Scale")).toBeEnabled());
    await user.selectOptions(screen.getByLabelText("Scale"), "major");
    await user.selectOptions(screen.getByLabelText("Position system"), "caged");

    for (const shape of ["C", "A", "G", "E", "D"]) {
      expect(screen.getByRole("button", { name: `${shape} shape` })).toBeVisible();
    }
    expect(screen.getByTestId("scale-pattern")).toHaveTextContent("C shape");
    await user.click(screen.getByRole("button", { name: "D shape" }));
    expect(screen.getByTestId("scale-pattern")).toHaveTextContent("D shape");
    await user.selectOptions(screen.getByLabelText("Root"), "2");
    expect(screen.getByRole("button", { name: "C shape" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("migrates transitional five-shape links to CAGED letters visibly", async () => {
    window.history.replaceState(
      {},
      "",
      "/scales/?v=2&scale=major&root=F%23&view=position&system=five-shape&position=5",
    );
    renderWithState();

    const warning = await screen.findByRole("alert", {
      name: "Scale-link validation",
    });
    expect(warning).toHaveTextContent("five-shape system was removed");
    expect(screen.getByLabelText("Position system")).toHaveValue("caged");
    expect(screen.getByTestId("scale-pattern")).toHaveTextContent("D shape");
    expect(screen.getByTestId("scale-range")).toHaveTextContent("Frets 10–14");
  });

  it("resets a removed legacy degree-window link to CAGED C visibly", async () => {
    window.history.replaceState(
      {},
      "",
      "/scales/?scale=major&root=D&view=position&position=7",
    );
    renderWithState();

    const warning = await screen.findByRole("alert", {
      name: "Scale-link validation",
    });
    expect(warning).toHaveTextContent(
      "old seven-note degree window is no longer supported",
    );
    expect(screen.getByLabelText("Position system")).toHaveValue("caged");
    expect(screen.getByTestId("scale-pattern")).toHaveTextContent("C shape");
    expect(screen.getByTestId("scale-range")).toHaveTextContent("Frets 9–12");
  });

  it("does not approximate CAGED shapes for alternate tuning", async () => {
    const saved = cloneState();
    saved.settings.tuning = DADGAD_TUNING;
    window.localStorage.setItem("fretarium:state", JSON.stringify(saved));
    window.history.replaceState(
      {},
      "",
      "/scales/?v=2&scale=major&root=D&view=position&system=caged&position=C",
    );
    renderWithState();

    await waitFor(() => expect(screen.getByLabelText("Scale")).toBeEnabled());
    expect(
      screen.getByText("CAGED patterns require the standard E–A–D–G–B–E tuning.", {
        exact: false,
      }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "C shape" })).toBeVisible();
    expect(screen.queryByTestId("scale-range")).not.toBeInTheDocument();
  });

  it("shows a generic dismissible warning for an invalid deep link", async () => {
    const user = userEvent.setup();
    window.history.replaceState(
      {},
      "",
      "/scales/?scale=%3Cscript%3Ebad%3C%2Fscript%3E&root=H&view=broken&position=99&label=unsafe&extra=secret-value",
    );
    renderWithState();

    const warning = await screen.findByRole("alert", {
      name: "Scale-link validation",
    });
    expect(warning).toHaveTextContent(
      "Unsupported fields used documented safe defaults",
    );
    expect(warning).not.toHaveTextContent("<script>");
    expect(warning).not.toHaveTextContent("secret-value");
    expect(screen.getByLabelText("Scale")).toHaveValue("minor-pentatonic");
    expect(screen.getByTestId("scale-range")).toHaveTextContent("Frets 5–8");

    await user.click(
      screen.getByRole("button", { name: "Dismiss scale-link warning" }),
    );
    expect(
      screen.queryByRole("alert", { name: "Scale-link validation" }),
    ).not.toBeInTheDocument();
  });

  it("renders from hydrated tuning, capo, handedness, and spelling state", async () => {
    const saved = cloneState();
    saved.settings.tuning = DADGAD_TUNING;
    saved.settings.capoFret = 2;
    saved.settings.handedness = "left";
    saved.settings.accidentalPreference = "flat";
    window.localStorage.setItem("fretarium:state", JSON.stringify(saved));
    const { container } = renderWithState();

    await waitFor(() => expect(screen.getByLabelText("Scale")).toBeEnabled());
    const instrument = screen.getByRole("region", {
      name: "Current instrument",
    });
    expect(instrument).toHaveTextContent("DADGAD");
    expect(instrument).toHaveTextContent("2");
    expect(instrument).toHaveTextContent("Left-handed");
    expect(instrument).toHaveTextContent("Flat names");
    expect(screen.getByTestId("scale-range")).toHaveTextContent("Frets 7–10");

    const lowString = container.querySelector('[data-string-index="0"] circle');
    const highString = container.querySelector('[data-string-index="5"] circle');
    expect(Number(lowString?.getAttribute("cy"))).toBeGreaterThan(
      Number(highString?.getAttribute("cy")),
    );
  });

  it("keeps Share hidden when native sharing is absent", async () => {
    renderWithState();
    await waitFor(() => expect(screen.getByLabelText("Scale")).toBeEnabled());

    expect(screen.queryByRole("button", { name: "Share" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy link" })).toBeEnabled();
  });

  it.each([
    ["false", () => false],
    [
      "an exception",
      () => {
        throw new Error("Blocked");
      },
    ],
  ])("keeps Share hidden when canShare returns %s", async (_label, canShare) => {
    const support = vi.fn(canShare);
    setNavigatorProperty("share", vi.fn().mockResolvedValue(undefined));
    setNavigatorProperty("canShare", support);
    renderWithState();

    await waitFor(() => expect(support).toHaveBeenCalled());
    expect(screen.queryByRole("button", { name: "Share" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy link" })).toBeEnabled();
  });

  it("shares the exact supported payload and announces success", async () => {
    const user = userEvent.setup();
    const share = vi.fn().mockResolvedValue(undefined);
    const canShare = vi.fn().mockReturnValue(true);
    setNavigatorProperty("share", share);
    setNavigatorProperty("canShare", canShare);
    renderWithState();

    const shareButton = await screen.findByRole("button", { name: "Share" });
    const shareUrl = (
      screen.getByLabelText("Client-readable scale link") as HTMLInputElement
    ).value;
    const payload = canShare.mock.calls.at(-1)?.[0];
    expect(payload).toEqual({
      title: "A Minor pentatonic",
      text: "Explore A Minor pentatonic on the Fretarium guitar fretboard.",
      url: shareUrl,
    });

    await user.click(shareButton);

    expect(share).toHaveBeenCalledWith(payload);
    expect(await screen.findByRole("status")).toHaveTextContent("Scale shared.");
  });

  it.each([
    ["cancelled", { name: "AbortError" }, "Scale sharing cancelled."],
    [
      "failed",
      new Error("Denied"),
      "The scale could not be shared. Use Copy link instead.",
    ],
  ])("announces a %s native share", async (_label, error: unknown, message: string) => {
    const user = userEvent.setup();
    setNavigatorProperty("share", vi.fn().mockRejectedValue(error));
    setNavigatorProperty("canShare", vi.fn().mockReturnValue(true));
    renderWithState();

    await user.click(await screen.findByRole("button", { name: "Share" }));

    expect(await screen.findByRole("status")).toHaveTextContent(message);
    expect(screen.getByRole("button", { name: "Copy link" })).toBeEnabled();
  });

  it("disables Share while a native share is pending", async () => {
    const user = userEvent.setup();
    let resolveShare: (() => void) | undefined;
    const share = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveShare = resolve;
        }),
    );
    setNavigatorProperty("share", share);
    setNavigatorProperty("canShare", vi.fn().mockReturnValue(true));
    renderWithState();
    const shareButton = await screen.findByRole("button", { name: "Share" });

    await user.click(shareButton);

    expect(shareButton).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent("Sharing scale…");
    expect(screen.getByRole("button", { name: "Copy link" })).toBeEnabled();

    resolveShare?.();
    expect(await screen.findByRole("status")).toHaveTextContent("Scale shared.");
    expect(shareButton).toBeEnabled();
  });

  it.each([
    ["success", undefined, "Scale link copied."],
    ["failure", new Error("Denied"), "Select the link and copy it manually."],
  ])(
    "preserves clipboard %s feedback",
    async (_label, error: Error | undefined, message: string) => {
      const user = userEvent.setup();
      const writeText =
        error === undefined
          ? vi.fn().mockResolvedValue(undefined)
          : vi.fn().mockRejectedValue(error);
      setNavigatorProperty("clipboard", { writeText });
      renderWithState();
      await waitFor(() => expect(screen.getByLabelText("Scale")).toBeEnabled());
      const shareUrl = (
        screen.getByLabelText("Client-readable scale link") as HTMLInputElement
      ).value;

      await user.click(screen.getByRole("button", { name: "Copy link" }));

      expect(writeText).toHaveBeenCalledWith(shareUrl);
      expect(await screen.findByRole("status")).toHaveTextContent(message);
    },
  );
});

function renderWithState() {
  return render(
    <AppStateProvider>
      <ScaleExplorer />
    </AppStateProvider>,
  );
}

function setNavigatorProperty(
  property: (typeof navigatorProperties)[number],
  value: unknown,
) {
  Object.defineProperty(navigator, property, {
    configurable: true,
    writable: true,
    value,
  });
}
