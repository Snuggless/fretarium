import { beforeEach, describe, expect, it, vi } from "vitest";

import { cloneState } from "@/lib/state/defaults";
import {
  BrowserStateRepository,
  STATE_STORAGE_KEY,
  type StoragePort,
} from "@/lib/storage/repository";
import { MAX_IMPORT_BYTES } from "@/lib/storage/validation";
import { createCustomTuning } from "@/lib/theory";

class MemoryStorage implements StoragePort {
  readonly values = new Map<string, string>();
  throwOnGet: Error | undefined;
  throwOnSet: Error | undefined;
  throwOnRemove: Error | undefined;

  getItem(key: string): string | null {
    if (this.throwOnGet) {
      throw this.throwOnGet;
    }
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    if (this.throwOnSet) {
      throw this.throwOnSet;
    }
    this.values.set(key, value);
  }

  removeItem(key: string): void {
    if (this.throwOnRemove) {
      throw this.throwOnRemove;
    }
    this.values.delete(key);
  }
}

describe("browser state repository", () => {
  let storage: MemoryStorage;
  let repository: BrowserStateRepository;

  beforeEach(() => {
    storage = new MemoryStorage();
    repository = new BrowserStateRepository(() => storage);
  });

  it("loads an empty namespace", () => {
    expect(repository.load()).toEqual({ status: "empty" });
  });

  it("round-trips a validated state envelope", () => {
    const state = cloneState();
    expect(repository.save(state)).toEqual({ status: "saved" });
    expect(repository.load()).toEqual({ status: "loaded", data: state });
  });

  it("persists boundary-spelling custom tunings with their sounding octave", () => {
    const tuning = createCustomTuning(
      ["B#2", "E3", "A3", "D4", "F#4", "Cb4"],
      "custom",
      "Boundary spellings",
    );
    expect(tuning.ok).toBe(true);
    if (!tuning.ok) {
      throw new Error("Boundary tuning fixture failed.");
    }
    const state = cloneState();
    state.settings.tuning = tuning.value;
    expect(repository.save(state)).toEqual({ status: "saved" });
    expect(repository.load()).toEqual({ status: "loaded", data: state });
  });

  it("rejects a stale tab write instead of replacing newer external data", () => {
    const firstTab = new BrowserStateRepository(() => storage);
    const secondTab = new BrowserStateRepository(() => storage);
    expect(firstTab.load()).toEqual({ status: "empty" });
    expect(secondTab.load()).toEqual({ status: "empty" });

    const savedByFirst = cloneState();
    savedByFirst.progressions = [
      {
        id: "first-tab",
        name: "Tab one",
        chords: [
          {
            id: "c-major",
            chord: { id: "C-major", root: 0, quality: "maj" },
          },
        ],
        settingsSnapshot: savedByFirst.settings,
        updatedAt: "2026-12-10T00:00:00.000Z",
      },
    ];
    expect(firstTab.save(savedByFirst)).toEqual({ status: "saved" });

    const staleSecond = cloneState();
    staleSecond.settings.capoFret = 2;
    expect(secondTab.save(staleSecond)).toMatchObject({
      status: "error",
      kind: "conflict",
    });
    expect(
      JSON.parse(storage.values.get(STATE_STORAGE_KEY) ?? "{}").progressions,
    ).toHaveLength(1);
  });

  it("migrates a known version-zero envelope in pure data", () => {
    const current = cloneState();
    storage.values.set(
      STATE_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: 0,
        settings: current.settings,
        progressions: current.progressions,
        trainer: current.trainer,
      }),
    );

    const result = repository.load();
    expect(result).toMatchObject({
      status: "migrated",
      fromVersion: 0,
      data: { schemaVersion: 1, app: "fretarium" },
    });
  });

  it("preserves corrupt JSON and blocks overwriting it", () => {
    storage.values.set(STATE_STORAGE_KEY, "{broken");

    const load = repository.load();
    expect(load).toMatchObject({ status: "error", canExportRaw: true });
    expect(repository.isPersistenceBlocked()).toBe(true);
    expect(repository.save(cloneState())).toMatchObject({
      status: "error",
      kind: "blocked",
    });
    expect(storage.values.get(STATE_STORAGE_KEY)).toBe("{broken");
  });

  it("reports a future schema without replacing its raw value", () => {
    const future = JSON.stringify({
      ...cloneState(),
      schemaVersion: 200,
    });
    storage.values.set(STATE_STORAGE_KEY, future);

    expect(repository.load()).toMatchObject({ status: "error" });
    expect(storage.values.get(STATE_STORAGE_KEY)).toBe(future);
  });

  it("surfaces denied storage without throwing", () => {
    storage.throwOnGet = new DOMException("Denied", "SecurityError");
    expect(repository.load()).toMatchObject({
      status: "error",
      errors: [{ path: "$" }],
    });
  });

  it("does not save an invalid in-memory state", () => {
    const invalid = cloneState();
    invalid.trainer.correct = 1;
    expect(repository.save(invalid)).toMatchObject({
      status: "error",
      kind: "invalid",
    });
    expect(storage.values.size).toBe(0);
  });

  it("distinguishes denied writes and denied clears", () => {
    storage.throwOnSet = new DOMException("Denied", "SecurityError");
    expect(repository.save(cloneState())).toMatchObject({
      status: "error",
      kind: "denied",
    });

    storage.throwOnRemove = new DOMException("Denied", "SecurityError");
    expect(repository.clear()).toMatchObject({
      status: "error",
      kind: "denied",
    });
  });

  it("reports an unknown storage failure without exposing raw error details", () => {
    storage.throwOnSet = new Error("private browser implementation detail");
    expect(repository.save(cloneState())).toEqual({
      status: "error",
      kind: "unknown",
      message: "Cannot save Fretarium data in this browser.",
    });
  });

  it("keeps a quota failure explicit while preserving the old value", () => {
    const oldState = cloneState();
    storage.values.set(STATE_STORAGE_KEY, JSON.stringify(oldState));
    storage.throwOnSet = new DOMException("Quota", "QuotaExceededError");

    expect(repository.save(oldState)).toEqual({
      status: "error",
      kind: "quota",
      message: "Cannot save Fretarium data because browser storage is full.",
    });
    expect(storage.values.get(STATE_STORAGE_KEY)).toBe(JSON.stringify(oldState));
  });

  it("clears corrupt data only on an explicit clear call", () => {
    storage.values.set(STATE_STORAGE_KEY, "bad");
    repository.load();
    expect(repository.clear()).toEqual({ status: "cleared" });
    expect(repository.isPersistenceBlocked()).toBe(false);
    expect(storage.values.has(STATE_STORAGE_KEY)).toBe(false);
  });
});

describe("state import and export", () => {
  let storage: MemoryStorage;
  let repository: BrowserStateRepository;

  beforeEach(() => {
    storage = new MemoryStorage();
    repository = new BrowserStateRepository(() => storage);
  });

  it("round-trips exported JSON with a timestamp", () => {
    const state = cloneState();
    const exported = repository.export(state, "2026-12-10T00:00:00.000Z");
    expect(repository.parseImport(exported)).toEqual({
      status: "ready",
      data: state,
    });
  });

  it("rejects an oversized import before parsing", () => {
    const oversized = " ".repeat(MAX_IMPORT_BYTES + 1);
    const result = repository.parseImport(oversized);
    expect(result).toMatchObject({
      status: "error",
      errors: [{ path: "$" }],
    });
  });

  it("reports path-specific invalid fields", () => {
    const invalid = {
      ...cloneState(),
      settings: { ...cloneState().settings, capoFret: 30 },
    };
    const result = repository.parseImport(JSON.stringify(invalid));
    expect(result).toMatchObject({
      status: "error",
      errors: [{ path: "settings.capoFret" }],
    });
  });

  it("rejects note events whose spelling and pitch class disagree", () => {
    const invalid = cloneState();
    invalid.settings.tuning = {
      id: "custom",
      label: "Bad custom tuning",
      strings: invalid.settings.tuning.strings.map((string, index) =>
        index === 0
          ? {
              ...string,
              pitchClass: 0,
              spelling: {
                ...string.spelling,
                letter: "A",
                accidental: "natural",
              },
            }
          : string,
      ),
    };

    expect(repository.parseImport(JSON.stringify(invalid))).toMatchObject({
      status: "error",
      errors: [{ path: "settings.tuning.strings.0.pitchClass" }],
    });
  });

  it("rejects tampered preset tuning data", () => {
    const invalid = cloneState();
    invalid.settings.tuning = {
      ...invalid.settings.tuning,
      label: "Not standard",
    };
    expect(repository.parseImport(JSON.stringify(invalid))).toMatchObject({
      status: "error",
      errors: [{ path: "settings.tuning.id" }],
    });
  });

  it("rejects a preferred chord spelling for the wrong root", () => {
    const invalid = cloneState();
    invalid.progressions = [
      {
        id: "wrong-root",
        name: "Wrong root",
        chords: [
          {
            id: "chord",
            chord: {
              id: "C-major",
              root: 0,
              quality: "maj",
              preferredSpelling: {
                letter: "D",
                accidental: "natural",
              },
            },
          },
        ],
        settingsSnapshot: invalid.settings,
        updatedAt: "2026-12-10T00:00:00.000Z",
      },
    ];
    expect(repository.parseImport(JSON.stringify(invalid))).toMatchObject({
      status: "error",
      errors: [
        {
          path: "progressions.0.chords.0.chord.preferredSpelling",
        },
      ],
    });
  });

  it("rejects an invalid export timestamp and malformed v0 payload", () => {
    expect(
      repository.parseImport(
        JSON.stringify({
          ...cloneState(),
          exportedAt: "not-a-date",
        }),
      ),
    ).toMatchObject({
      status: "error",
      errors: [{ path: "exportedAt" }],
    });

    expect(
      repository.parseImport(
        JSON.stringify({
          schemaVersion: 0,
          settings: null,
          progressions: [],
          trainer: {},
        }),
      ),
    ).toMatchObject({
      status: "error",
    });
  });

  it("rejects unknown fields atomically", () => {
    const invalid = { ...cloneState(), unexpected: true };
    const before = repository.parseImport(repository.export(cloneState()));
    const result = repository.parseImport(JSON.stringify(invalid));
    expect(result).toMatchObject({ status: "error" });
    expect(before.status).toBe("ready");
    expect(storage.values.size).toBe(0);
  });

  it("does not export invalid state", () => {
    const invalid = {
      ...cloneState(),
      trainer: { ...cloneState().trainer, correct: 2 },
    };
    expect(() => repository.export(invalid)).toThrow("Cannot export invalid");
  });

  it("migrates an imported v0 payload", () => {
    const current = cloneState();
    expect(
      repository.parseImport(
        JSON.stringify({
          schemaVersion: 0,
          settings: current.settings,
          progressions: current.progressions,
          trainer: current.trainer,
        }),
      ),
    ).toMatchObject({
      status: "ready",
      migratedFrom: 0,
      data: { schemaVersion: 1 },
    });
  });

  it("rejects trainer counters that cannot describe an answer history", () => {
    const state = cloneState();
    state.trainer = {
      attempts: 1,
      correct: 2,
      currentStreak: 0,
      bestStreak: 0,
      updatedAt: "2026-12-10T00:00:00.000Z",
    };
    expect(repository.parseImport(JSON.stringify(state))).toMatchObject({
      status: "error",
      errors: [{ path: "trainer.correct" }],
    });
  });

  it("rejects duplicate progression identifiers", () => {
    const state = cloneState();
    const progression = {
      id: "duplicate",
      name: "Example",
      chords: [
        {
          id: "chord-1",
          chord: { id: "A", root: 9, quality: "maj" },
        },
      ],
      settingsSnapshot: state.settings,
      updatedAt: "2026-12-10T00:00:00.000Z",
    };
    state.progressions = [progression, progression];
    expect(repository.parseImport(JSON.stringify(state))).toMatchObject({
      status: "error",
      errors: [{ path: "progressions.1.id" }],
    });
  });

  it("does not mutate the supplied state during validation", () => {
    const state = cloneState();
    const snapshot = structuredClone(state);
    const save = vi.spyOn(storage, "setItem");
    repository.save(state);
    expect(state).toEqual(snapshot);
    expect(save).toHaveBeenCalledTimes(1);
  });
});
