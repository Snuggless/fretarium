import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PwaRegistrationCallbacks } from "@/lib/pwa/register";
import { PwaManager } from "@/components/app/PwaManager";

const registration = vi.hoisted(() => ({
  callbacks: undefined as PwaRegistrationCallbacks | undefined,
  cleanup: vi.fn(),
}));

vi.mock("@/lib/pwa/register", () => ({
  registerPwa: vi.fn((callbacks: PwaRegistrationCallbacks) => {
    registration.callbacks = callbacks;
    return registration.cleanup;
  }),
}));

describe("PwaManager", () => {
  beforeEach(() => {
    registration.callbacks = undefined;
    registration.cleanup.mockReset();
  });

  it("waits for explicit action before applying an update", async () => {
    const apply = vi.fn();
    const user = userEvent.setup();
    const { unmount } = render(<PwaManager />);

    act(() => registration.callbacks?.onUpdateWaiting(apply));
    expect(apply).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Update now" }));
    expect(apply).toHaveBeenCalledTimes(1);

    unmount();
    expect(registration.cleanup).toHaveBeenCalledTimes(1);
  });

  it("shows a dismissible warning without blocking online use", async () => {
    const user = userEvent.setup();
    render(<PwaManager />);

    act(() =>
      registration.callbacks?.onError("Offline installation could not be completed."),
    );
    expect(
      screen.getByText("Offline installation could not be completed."),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
