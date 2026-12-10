import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppStateProvider } from "@/components/app/AppStateProvider";
import { Trainer } from "@/components/trainer/Trainer";
import { TRAINER_STRINGS } from "@/lib/strings/trainer";

beforeEach(() => {
  localStorage.clear();
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
});

function renderTrainer(seed = 0x5eed_2026) {
  return render(
    <AppStateProvider>
      <Trainer initialSeed={seed} />
    </AppStateProvider>,
  );
}

function escaped(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
}

describe("Trainer", () => {
  it("states the no-audio policy and exposes all three keyboard-operable modes", () => {
    renderTrainer();

    expect(
      screen.getByRole("heading", { name: TRAINER_STRINGS.title }),
    ).toBeInTheDocument();
    expect(screen.getByText(TRAINER_STRINGS.privacy.statement)).toBeVisible();
    for (const mode of TRAINER_STRINGS.modes.options) {
      expect(
        screen.getByRole("button", { name: new RegExp(escaped(mode.label), "u") }),
      ).toBeEnabled();
    }
    expect(
      screen.getByRole("region", {
        name: new RegExp(TRAINER_STRINGS.question.board, "u"),
      }),
    ).toBeInTheDocument();
  });

  it("completes the all-instance mode with every matching keyboard target", async () => {
    const user = userEvent.setup();
    renderTrainer(41);
    const mode = screen.getByRole("button", {
      name: new RegExp(
        escaped(
          TRAINER_STRINGS.modes.options.find(
            (option) => option.id === "find-all-instances",
          )?.label ?? "",
        ),
        "u",
      ),
    });
    mode.focus();
    await user.keyboard("{Enter}");

    const prompt = screen.getByTestId("trainer-question-prompt").textContent ?? "";
    const target = /every ([A-G][♯♭]?) in/iu.exec(prompt)?.[1];
    expect(target).toBeDefined();
    const targets = screen.getAllByRole("button", {
      name: new RegExp(`^${escaped(target ?? "")} on string`, "u"),
    });
    expect(targets.length).toBeGreaterThan(1);
    for (const targetButton of targets) {
      targetButton.focus();
      await user.keyboard("{Enter}");
    }
    const check = screen.getByRole("button", {
      name: TRAINER_STRINGS.question.check,
    });
    check.focus();
    await user.keyboard(" ");

    expect(
      screen.getByRole("heading", { name: TRAINER_STRINGS.feedback.correct }),
    ).toBeVisible();
    const summary = screen.getByRole("region", {
      name: TRAINER_STRINGS.statistics.summaryLabel,
    });
    expect(within(summary).getByText("1 / 1")).toBeVisible();
    expect(within(summary).getByText("100%")).toBeVisible();
  });

  it("labels selected and correct answers with both text and shape", async () => {
    const user = userEvent.setup();
    const { container } = renderTrainer(73);
    const mode = screen.getByRole("button", {
      name: /Name the highlight/u,
    });
    await user.click(mode);

    const structuredItem = container.querySelector(".fretboard-figure figcaption li");
    const note = /fret \d+,\s*([A-G][♯♭]?)/u.exec(
      structuredItem?.textContent ?? "",
    )?.[1];
    expect(note).toBeDefined();
    const choice = screen.getByRole("button", {
      name: new RegExp(`^${escaped(note ?? "")}$`, "u"),
    });
    choice.focus();
    await user.keyboard("{Enter}");
    const check = screen.getByRole("button", {
      name: TRAINER_STRINGS.question.check,
    });
    check.focus();
    await user.keyboard("{Enter}");

    const feedback = screen.getByRole("status");
    expect(within(feedback).getByText(TRAINER_STRINGS.feedback.selected)).toBeVisible();
    expect(
      within(feedback).getByText(TRAINER_STRINGS.feedback.correctAnswer),
    ).toBeVisible();
    expect(choice).toHaveAttribute(
      "data-status",
      TRAINER_STRINGS.feedback.selectedCorrectBadge,
    );
  });
});
