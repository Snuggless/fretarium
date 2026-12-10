import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { AppStateProvider } from "@/components/app/AppStateProvider";
import { ScaleExplorer } from "@/components/scales/ScaleExplorer";
import { cloneState } from "@/lib/state/defaults";
import { DADGAD_TUNING } from "@/lib/theory";

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState({}, "", "/scales/");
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
    expect(screen.getByTestId("scale-anchor")).toHaveTextContent("Low string, fret 5");
    expect(container.querySelectorAll(".fretboard-note")).not.toHaveLength(0);
    expect(
      screen.getByRole("img", {
        name: /A Minor pentatonic, Position 1, frets 5 through 8/u,
      }),
    ).toBeInTheDocument();
    await user.click(screen.getByText("Show note locations"));
    const structuredList = screen.getByRole("list", {
      name: "Scale note locations by string and fret",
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
    expect(screen.getByLabelText("Root")).toHaveValue("1");
    expect(
      within(screen.getByLabelText("Root")).getByRole("option", { name: "D♭" }),
    ).toBeInTheDocument();
    expect(container.querySelectorAll(".fretboard-note.is-root")).toHaveLength(0);
    expect(screen.getByText("Outside the scale; degree label 0")).toBeVisible();
    expect(
      (screen.getByLabelText("Client-readable scale link") as HTMLInputElement).value,
    ).toContain("root=Db&view=whole&position=1&label=interval&roots=off&nonScale=on");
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
});

function renderWithState() {
  return render(
    <AppStateProvider>
      <ScaleExplorer />
    </AppStateProvider>,
  );
}
