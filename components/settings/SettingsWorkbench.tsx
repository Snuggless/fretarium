"use client";

import type { ChangeEvent } from "react";
import { useMemo, useRef, useState } from "react";

import { useAppState } from "@/components/app/AppStateProvider";
import {
  createCustomTuning,
  formatNote,
  getTuningPreset,
  TUNING_PRESETS,
} from "@/lib/theory";
import type { TheoryError } from "@/lib/theory";
import { SETTINGS_STRINGS } from "@/lib/strings/settings";

function tuningNotes(
  tuning: ReturnType<typeof useAppState>["state"]["settings"]["tuning"],
) {
  return tuning.strings.map((event) => {
    const formatted = formatNote(event.spelling);
    return formatted.ok ? formatted.value : "";
  });
}

function downloadJson(filename: string, value: string) {
  const blob = new Blob([value], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function SettingsWorkbench() {
  const { state, dispatch, exportState, importState, resetAllData, persistenceIssue } =
    useAppState();
  const [tuningChoice, setTuningChoice] = useState<string | null>(null);
  const [customDraft, setCustomDraft] = useState<string[] | null>(null);
  const [customErrors, setCustomErrors] = useState<readonly TheoryError[]>([]);
  const [confirmAction, setConfirmAction] = useState<"all" | "trainer" | null>(null);
  const [status, setStatus] = useState("");
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const importInput = useRef<HTMLInputElement>(null);
  const currentTuningChoice = tuningChoice ?? state.settings.tuning.id;
  const customValues = useMemo(
    () => customDraft ?? tuningNotes(state.settings.tuning),
    [customDraft, state.settings.tuning],
  );

  const updateTuning = (tuningId: string) => {
    setTuningChoice(tuningId);
    setCustomErrors([]);
    if (tuningId === "custom") {
      return;
    }

    const preset = getTuningPreset(tuningId);
    if (preset.ok) {
      dispatch({ type: "update-settings", settings: { tuning: preset.value } });
      setTuningChoice(null);
      setCustomDraft(null);
    }
  };

  const applyCustomTuning = () => {
    const tuning = createCustomTuning(customValues, "custom", SETTINGS_STRINGS.custom);
    if (!tuning.ok) {
      setCustomErrors(tuning.errors);
      return;
    }
    dispatch({ type: "update-settings", settings: { tuning: tuning.value } });
    setCustomErrors([]);
    setCustomDraft(null);
    setTuningChoice(null);
  };

  const handleImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) {
      return;
    }
    setStatus("");
    setImportErrors([]);
    if (file.size > 1_048_576) {
      setImportErrors([SETTINGS_STRINGS.oversizedFile]);
      input.value = "";
      return;
    }

    try {
      const text = await file.text();
      const errors = importState(text);
      if (errors) {
        setImportErrors(errors.map((error) => `${error.path}: ${error.message}`));
      } else {
        setStatus(SETTINGS_STRINGS.imported);
      }
    } catch {
      setImportErrors([SETTINGS_STRINGS.unreadableFile]);
    }
    input.value = "";
  };

  const confirmReset = () => {
    if (confirmAction === "trainer") {
      dispatch({
        type: "reset-trainer",
        updatedAt: new Date().toISOString(),
      });
      setStatus(SETTINGS_STRINGS.trainerReset);
    } else if (confirmAction === "all" && resetAllData()) {
      setStatus(SETTINGS_STRINGS.dataReset);
      setTuningChoice(null);
      setCustomDraft(null);
    }
    setConfirmAction(null);
  };

  return (
    <main className="feature-page settings-page">
      <header className="feature-heading">
        <div>
          <h1>{SETTINGS_STRINGS.title}</h1>
          <p>{SETTINGS_STRINGS.intro}</p>
        </div>
        <span className="schema-stamp">{SETTINGS_STRINGS.version}</span>
      </header>

      <section className="settings-section" aria-labelledby="instrument-settings">
        <div className="settings-index">
          <h2 id="instrument-settings">{SETTINGS_STRINGS.instrument}</h2>
          <p>{SETTINGS_STRINGS.instrumentHelp}</p>
        </div>
        <div className="settings-controls">
          <label className="field">
            <span>{SETTINGS_STRINGS.tuning}</span>
            <select
              value={currentTuningChoice}
              onChange={(event) => updateTuning(event.currentTarget.value)}
            >
              {TUNING_PRESETS.map((preset) => (
                <option value={preset.id} key={preset.id}>
                  {preset.label}
                </option>
              ))}
              <option value="custom">{SETTINGS_STRINGS.customOption}</option>
            </select>
          </label>

          {currentTuningChoice === "custom" && (
            <fieldset className="custom-tuning">
              <legend>{SETTINGS_STRINGS.custom}</legend>
              <p>{SETTINGS_STRINGS.customHint}</p>
              <div className="six-string-fields">
                {customValues.map((value, index) => (
                  <label key={index}>
                    <span>{SETTINGS_STRINGS.string(index)}</span>
                    <input
                      value={value}
                      inputMode="text"
                      autoCapitalize="characters"
                      spellCheck={false}
                      aria-invalid={
                        customErrors.some((error) =>
                          error.field.startsWith(`tuning.strings[${index}]`),
                        ) || undefined
                      }
                      onChange={(event) => {
                        const next = [...customValues];
                        next[index] = event.currentTarget.value;
                        setCustomDraft(next);
                        setCustomErrors([]);
                      }}
                    />
                  </label>
                ))}
              </div>
              {customErrors.length > 0 && (
                <ul className="field-errors" role="alert">
                  {customErrors.map((error) => (
                    <li key={`${error.field}-${error.message}`}>
                      {error.field}: {error.message}
                    </li>
                  ))}
                </ul>
              )}
              <button className="button" type="button" onClick={applyCustomTuning}>
                {SETTINGS_STRINGS.applyTuning}
              </button>
            </fieldset>
          )}

          <label className="field">
            <span>{SETTINGS_STRINGS.capo}</span>
            <select
              value={state.settings.capoFret}
              onChange={(event) =>
                dispatch({
                  type: "update-settings",
                  settings: { capoFret: Number(event.currentTarget.value) },
                })
              }
            >
              {Array.from({ length: 13 }, (_, fret) => (
                <option value={fret} key={fret}>
                  {fret === 0 ? SETTINGS_STRINGS.noCapo : SETTINGS_STRINGS.fret(fret)}
                </option>
              ))}
            </select>
          </label>

          <fieldset className="segmented-field">
            <legend>{SETTINGS_STRINGS.handedness}</legend>
            <div className="segmented-control">
              {(["right", "left"] as const).map((value) => (
                <label key={value}>
                  <input
                    type="radio"
                    name="handedness"
                    value={value}
                    checked={state.settings.handedness === value}
                    onChange={() =>
                      dispatch({
                        type: "update-settings",
                        settings: { handedness: value },
                      })
                    }
                  />
                  <span>{SETTINGS_STRINGS.handednessOptions[value]}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="segmented-field">
            <legend>{SETTINGS_STRINGS.accidental}</legend>
            <div className="segmented-control">
              {(["sharp", "flat"] as const).map((value) => (
                <label key={value}>
                  <input
                    type="radio"
                    name="accidental"
                    value={value}
                    checked={state.settings.accidentalPreference === value}
                    onChange={() =>
                      dispatch({
                        type: "update-settings",
                        settings: { accidentalPreference: value },
                      })
                    }
                  />
                  <span>{SETTINGS_STRINGS.accidentalOptions[value]}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </section>

      <section className="settings-section" aria-labelledby="appearance-settings">
        <div className="settings-index">
          <h2 id="appearance-settings">{SETTINGS_STRINGS.appearance}</h2>
          <p>{SETTINGS_STRINGS.appearanceHelp}</p>
        </div>
        <fieldset className="segmented-field settings-controls">
          <legend>{SETTINGS_STRINGS.theme}</legend>
          <div className="segmented-control">
            {(["system", "light", "dark"] as const).map((value) => (
              <label key={value}>
                <input
                  type="radio"
                  name="theme"
                  value={value}
                  checked={state.settings.theme === value}
                  onChange={() =>
                    dispatch({
                      type: "update-settings",
                      settings: { theme: value },
                    })
                  }
                />
                <span>{SETTINGS_STRINGS.themeOptions[value]}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      <section className="settings-section" aria-labelledby="browser-data">
        <div className="settings-index">
          <h2 id="browser-data">{SETTINGS_STRINGS.data}</h2>
          <p>{SETTINGS_STRINGS.privacy}</p>
        </div>
        <div className="settings-controls data-tools">
          <div className="action-row">
            <button
              className="button"
              type="button"
              onClick={() =>
                downloadJson(
                  `fretarium-${new Date().toISOString().slice(0, 10)}.json`,
                  exportState(),
                )
              }
            >
              {SETTINGS_STRINGS.export}
            </button>
            <input
              ref={importInput}
              id="fretarium-import"
              type="file"
              accept="application/json,.json"
              onChange={handleImport}
              className="file-input"
            />
            <label className="button" htmlFor="fretarium-import">
              {SETTINGS_STRINGS.import}
            </label>
          </div>
          <p className="field-help">{SETTINGS_STRINGS.importHelp}</p>

          {importErrors.length > 0 && (
            <div className="inline-message error-message" role="alert">
              <strong>{SETTINGS_STRINGS.invalidFile}</strong>
              <ul>
                {importErrors.slice(0, 8).map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            </div>
          )}
          {status && <p className="inline-message success-message">{status}</p>}
          {persistenceIssue && <p className="field-help">{SETTINGS_STRINGS.unsaved}</p>}

          <div className="danger-zone">
            <button
              className="button button-danger"
              type="button"
              onClick={() => setConfirmAction("trainer")}
            >
              {SETTINGS_STRINGS.resetTrainer}
            </button>
            <button
              className="button button-danger"
              type="button"
              onClick={() => setConfirmAction("all")}
            >
              {SETTINGS_STRINGS.resetAll}
            </button>
          </div>

          {confirmAction && (
            <div className="inline-confirmation" role="alert">
              <p>
                {confirmAction === "trainer"
                  ? SETTINGS_STRINGS.confirmTrainer
                  : SETTINGS_STRINGS.confirmAll}
              </p>
              <div className="action-row">
                <button
                  className="button button-danger"
                  type="button"
                  onClick={confirmReset}
                >
                  {SETTINGS_STRINGS.confirm}
                </button>
                <button
                  className="button button-quiet"
                  type="button"
                  onClick={() => setConfirmAction(null)}
                >
                  {SETTINGS_STRINGS.cancel}
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
