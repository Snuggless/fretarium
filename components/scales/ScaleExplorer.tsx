"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { useAppState } from "@/components/app/AppStateProvider";
import { Fretboard } from "@/components/fretboard/Fretboard";
import {
  buildScaleSharePath,
  buildScaleShareUrl,
  parseScaleQuery,
  SCALE_VIEW_DEFAULTS,
  type ScaleLabelMode,
  visibleRootToken,
  type ScaleViewState,
} from "@/lib/scales-view/query";
import {
  buildScaleViewModel,
  notesWithRootHighlight,
  type DisplayScaleNote,
} from "@/lib/scales-view/model";
import { SCALE_STRINGS } from "@/lib/strings/scales";
import {
  formatNote,
  SCALE_DEFINITIONS,
  type AccidentalPreference,
  type Note,
  type ScaleDefinition,
} from "@/lib/theory";

import styles from "./ScaleExplorer.module.css";

function visibleScaleToken(spelling: Note): string {
  const formatted = formatNote(spelling);
  return formatted.ok ? formatted.value : "";
}

export function ScaleExplorer() {
  const { state, dispatch, hydrated } = useAppState();
  const [view, setView] = useState<ScaleViewState>({ ...SCALE_VIEW_DEFAULTS });
  const [linkWarning, setLinkWarning] = useState(false);
  const [queryApplied, setQueryApplied] = useState(false);
  const [origin, setOrigin] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const queryAppliedRef = useRef(false);

  useEffect(() => {
    if (!hydrated || queryAppliedRef.current) {
      return;
    }
    const parsed = parseScaleQuery(window.location.search);
    queueMicrotask(() => {
      if (queryAppliedRef.current) {
        return;
      }
      queryAppliedRef.current = true;
      setView(parsed.state);
      setLinkWarning(parsed.issues.length > 0);
      setQueryApplied(true);
    });
  }, [hydrated]);

  useEffect(() => {
    queueMicrotask(() => setOrigin(window.location.origin));
  }, []);

  const model = useMemo(
    () => buildScaleViewModel(view, state.settings),
    [state.settings, view],
  );
  const selectedDefinition =
    SCALE_DEFINITIONS.find((definition) => definition.id === view.scaleId) ??
    SCALE_DEFINITIONS[0];
  const positionCount =
    model.positions.length > 0
      ? model.positions.length
      : scalePositionCount(selectedDefinition);
  const rootLabel = visibleRootToken(
    view.rootPitchClass,
    state.settings.accidentalPreference,
  );
  const ready = hydrated && queryApplied;
  const sharePath = buildScaleSharePath(view, state.settings.accidentalPreference);
  const shareValue =
    origin === ""
      ? sharePath
      : buildScaleShareUrl(view, state.settings.accidentalPreference, origin);
  const highlightedNotes =
    model.ok && ready ? notesWithRootHighlight(model.notes, view.highlightRoots) : [];

  const updateView = (change: Partial<ScaleViewState>) => {
    setView((current) => ({ ...current, ...change }));
    setCopyStatus("");
  };

  const copyShareLink = async () => {
    const url = buildScaleShareUrl(
      view,
      state.settings.accidentalPreference,
      window.location.origin,
    );
    try {
      if (!navigator.clipboard) {
        throw new Error("Clipboard unavailable");
      }
      await navigator.clipboard.writeText(url);
      setCopyStatus(SCALE_STRINGS.sharing.copied);
    } catch {
      setCopyStatus(SCALE_STRINGS.sharing.manual);
    }
  };

  return (
    <main
      className={styles.page}
      aria-labelledby="scale-explorer-title"
      aria-busy={!ready}
    >
      <header className={styles.header}>
        <div className={styles.heading}>
          <h1 id="scale-explorer-title">{SCALE_STRINGS.page.title}</h1>
          <p>{SCALE_STRINGS.page.intro}</p>
        </div>
        <InstrumentSummary
          tuning={state.settings.tuning.label}
          capoFret={state.settings.capoFret}
          handedness={state.settings.handedness}
          accidentalPreference={state.settings.accidentalPreference}
        />
      </header>

      {!ready && <p className={styles.loading}>{SCALE_STRINGS.page.loading}</p>}

      {linkWarning && (
        <aside
          className={styles.warning}
          role="alert"
          aria-label={SCALE_STRINGS.accessibility.warningRegion}
        >
          <div>
            <strong>{SCALE_STRINGS.warning.title}</strong>
            <p>{SCALE_STRINGS.warning.message}</p>
            <small>{SCALE_STRINGS.warning.defaults}</small>
          </div>
          <button
            className={styles.dismiss}
            type="button"
            aria-label={SCALE_STRINGS.warning.dismiss}
            onClick={() => setLinkWarning(false)}
          >
            ×
          </button>
        </aside>
      )}

      <div className={styles.workspace}>
        <aside className={styles.controls} aria-labelledby="scale-controls-title">
          <h2 id="scale-controls-title">{SCALE_STRINGS.controls.title}</h2>

          <label className={styles.field} htmlFor="scale-select">
            <span>{SCALE_STRINGS.controls.scale}</span>
            <select
              id="scale-select"
              value={view.scaleId}
              disabled={!ready}
              onChange={(event) =>
                updateView({
                  scaleId: event.currentTarget.value,
                  position: 1,
                })
              }
            >
              {SCALE_DEFINITIONS.map((definition) => (
                <option value={definition.id} key={definition.id}>
                  {definition.name}
                </option>
              ))}
            </select>
          </label>

          <label className={styles.field} htmlFor="root-select">
            <span>{SCALE_STRINGS.controls.root}</span>
            <select
              id="root-select"
              value={view.rootPitchClass}
              disabled={!ready}
              onChange={(event) =>
                updateView({
                  rootPitchClass: Number(event.currentTarget.value),
                  position: 1,
                })
              }
            >
              {Array.from({ length: 12 }, (_, root) => (
                <option value={root} key={root}>
                  {visibleRootToken(root, state.settings.accidentalPreference)}
                </option>
              ))}
            </select>
          </label>

          <fieldset className={styles.fieldset} disabled={!ready}>
            <legend>{SCALE_STRINGS.controls.spelling}</legend>
            <div className={styles.segmented}>
              {(["sharp", "flat"] as const).map((preference) => (
                <label className={styles.segment} key={preference}>
                  <input
                    type="radio"
                    name="scale-spelling"
                    value={preference}
                    checked={state.settings.accidentalPreference === preference}
                    onChange={() =>
                      dispatch({
                        type: "update-settings",
                        settings: { accidentalPreference: preference },
                      })
                    }
                  />
                  <span>
                    {preference === "sharp"
                      ? SCALE_STRINGS.controls.sharps
                      : SCALE_STRINGS.controls.flats}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className={styles.fieldset} disabled={!ready}>
            <legend>{SCALE_STRINGS.controls.view}</legend>
            <div className={styles.segmented}>
              <label className={styles.segment}>
                <input
                  type="radio"
                  name="scale-view"
                  value="whole"
                  checked={view.view === "whole"}
                  onChange={() => updateView({ view: "whole" })}
                />
                <span>{SCALE_STRINGS.controls.wholeNeck}</span>
              </label>
              <label className={styles.segment}>
                <input
                  type="radio"
                  name="scale-view"
                  value="position"
                  checked={view.view === "position"}
                  onChange={() => updateView({ view: "position" })}
                />
                <span>{SCALE_STRINGS.controls.position}</span>
              </label>
            </div>
          </fieldset>

          {view.view === "position" && (
            <div className={styles.positions} data-testid="position-options">
              <span id="scale-position-label">
                {SCALE_STRINGS.controls.positionLabel}
              </span>
              <div
                className={styles.positionRail}
                role="group"
                aria-labelledby="scale-position-label"
              >
                {Array.from({ length: positionCount }, (_, index) => {
                  const number = index + 1;
                  return (
                    <button
                      type="button"
                      aria-pressed={view.position === number}
                      aria-label={SCALE_STRINGS.format.positionButton(number)}
                      disabled={!ready}
                      onClick={() => updateView({ position: number })}
                      key={number}
                    >
                      <span aria-hidden="true">{number}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <fieldset className={styles.fieldset} disabled={!ready}>
            <legend>{SCALE_STRINGS.controls.label}</legend>
            <div className={styles.segmented}>
              {(
                [
                  ["note", SCALE_STRINGS.controls.note],
                  ["interval", SCALE_STRINGS.controls.interval],
                  ["degree", SCALE_STRINGS.controls.degree],
                ] as const satisfies readonly [ScaleLabelMode, string][]
              ).map(([labelMode, label]) => (
                <label className={styles.segment} key={labelMode}>
                  <input
                    type="radio"
                    name="scale-label"
                    value={labelMode}
                    checked={view.labelMode === labelMode}
                    onChange={() => updateView({ labelMode })}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <label className={styles.toggle}>
            <span>
              <strong>{SCALE_STRINGS.controls.roots}</strong>
              <small>{SCALE_STRINGS.controls.rootsDetail}</small>
            </span>
            <input
              type="checkbox"
              checked={view.highlightRoots}
              disabled={!ready}
              onChange={(event) =>
                updateView({ highlightRoots: event.currentTarget.checked })
              }
            />
          </label>

          <label className={styles.toggle}>
            <span>
              <strong>{SCALE_STRINGS.controls.nonScale}</strong>
              <small>{SCALE_STRINGS.controls.nonScaleDetail}</small>
            </span>
            <input
              type="checkbox"
              checked={view.showNonScale}
              disabled={!ready}
              onChange={(event) =>
                updateView({ showNonScale: event.currentTarget.checked })
              }
            />
          </label>
        </aside>

        <section className={styles.workbench}>
          <header className={styles.scaleHeader}>
            <div>
              <p>{rootLabel}</p>
              <h2>{selectedDefinition.name}</h2>
              <span>{selectedDefinition.description}</span>
            </div>
            {model.ok && (
              <div
                className={styles.toneStrip}
                aria-label={SCALE_STRINGS.accessibility.scalePitchClasses}
              >
                {model.scalePitchClasses.map((pitchClass, index) => (
                  <span
                    className={
                      view.highlightRoots && index === 0 ? styles.tonic : undefined
                    }
                    data-root={view.highlightRoots && index === 0 ? "true" : undefined}
                    key={`${pitchClass}-${index}`}
                  >
                    {model.scaleSpellings[index] === undefined
                      ? ""
                      : visibleScaleToken(model.scaleSpellings[index])}
                  </span>
                ))}
              </div>
            )}
          </header>

          {model.ok ? (
            <>
              <dl
                className={styles.statusRail}
                aria-label={SCALE_STRINGS.accessibility.scaleStatus}
                aria-live="polite"
              >
                <div>
                  <dt>{SCALE_STRINGS.status.anchor}</dt>
                  <dd data-testid="scale-anchor">
                    {view.view === "whole"
                      ? SCALE_STRINGS.format.neckStart(model.range.anchorFret)
                      : SCALE_STRINGS.format.anchor(model.range.anchorFret)}
                  </dd>
                </div>
                <div>
                  <dt>{SCALE_STRINGS.status.range}</dt>
                  <dd data-testid="scale-range">
                    {SCALE_STRINGS.format.fretRange(
                      model.range.startFret,
                      model.range.endFret,
                    )}
                  </dd>
                </div>
                <div>
                  <dt>{SCALE_STRINGS.status.clipped}</dt>
                  <dd data-testid="scale-clipped">
                    {model.range.clipped
                      ? SCALE_STRINGS.format.clipped(
                          model.range.startFret,
                          model.range.endFret,
                          model.range.requestedStartFret,
                          model.range.requestedEndFret,
                        )
                      : SCALE_STRINGS.status.notClipped}
                  </dd>
                </div>
                <div>
                  <dt>{SCALE_STRINGS.status.notes}</dt>
                  <dd>{SCALE_STRINGS.format.noteCount(highlightedNotes.length)}</dd>
                </div>
              </dl>

              <div className={styles.fretboardFrame}>
                <Fretboard
                  tuning={state.settings.tuning}
                  capoFret={state.settings.capoFret}
                  startFret={model.range.startFret}
                  endFret={model.range.endFret}
                  handedness={state.settings.handedness}
                  notes={highlightedNotes}
                  labelMode={view.labelMode}
                  rootPitchClass={view.highlightRoots ? view.rootPitchClass : -1}
                  ariaLabel={SCALE_STRINGS.format.diagramLabel(
                    rootLabel,
                    selectedDefinition.name,
                    view.view === "whole"
                      ? SCALE_STRINGS.controls.wholeNeck
                      : SCALE_STRINGS.format.position(view.position),
                    model.range.startFret,
                    model.range.endFret,
                  )}
                  id="scale-explorer-fretboard"
                />
              </div>

              <div
                className={styles.legend}
                aria-label={SCALE_STRINGS.accessibility.legend}
              >
                <span>
                  <i className={styles.scaleDot} aria-hidden="true" />
                  {SCALE_STRINGS.notes.legendScale}
                </span>
                {view.highlightRoots && (
                  <span>
                    <i className={styles.rootDot} aria-hidden="true" />
                    {SCALE_STRINGS.notes.legendRoot}
                  </span>
                )}
                {view.showNonScale && (
                  <span>
                    <i className={styles.outsideDot} aria-hidden="true" />
                    {SCALE_STRINGS.notes.legendOutside}
                  </span>
                )}
              </div>
              <p className={styles.displayState}>
                {view.highlightRoots
                  ? SCALE_STRINGS.status.rootOn
                  : SCALE_STRINGS.status.rootOff}
                <span aria-hidden="true"> · </span>
                {view.showNonScale
                  ? SCALE_STRINGS.status.nonScaleOn
                  : SCALE_STRINGS.status.nonScaleOff}
              </p>

              <StructuredNoteList notes={model.notes} />
            </>
          ) : (
            <div className={styles.empty} role="status">
              <strong>{SCALE_STRINGS.errors.title}</strong>
              <p>
                {model.reason === "position-unavailable"
                  ? SCALE_STRINGS.errors.position
                  : SCALE_STRINGS.errors.whole}
              </p>
              {view.view === "position" && (
                <button type="button" onClick={() => updateView({ view: "whole" })}>
                  {SCALE_STRINGS.errors.showWhole}
                </button>
              )}
            </div>
          )}

          <section className={styles.sharePanel} aria-labelledby="scale-share-title">
            <div>
              <h3 id="scale-share-title">{SCALE_STRINGS.sharing.title}</h3>
              <p>{SCALE_STRINGS.sharing.description}</p>
            </div>
            <div className={styles.shareRow}>
              <label htmlFor="scale-share-link" className={styles.visuallyHidden}>
                {SCALE_STRINGS.sharing.label}
              </label>
              <input
                id="scale-share-link"
                value={shareValue}
                readOnly
                onFocus={(event) => event.currentTarget.select()}
              />
              <button type="button" disabled={!ready} onClick={copyShareLink}>
                {SCALE_STRINGS.sharing.copy}
              </button>
            </div>
            <span className={styles.copyStatus} role="status">
              {copyStatus}
            </span>
          </section>
        </section>
      </div>
    </main>
  );
}

function InstrumentSummary({
  tuning,
  capoFret,
  handedness,
  accidentalPreference,
}: {
  tuning: string;
  capoFret: number;
  handedness: "left" | "right";
  accidentalPreference: AccidentalPreference;
}) {
  return (
    <section
      className={styles.instrument}
      aria-label={SCALE_STRINGS.page.currentInstrument}
    >
      <span>{SCALE_STRINGS.page.currentInstrument}</span>
      <dl>
        <div>
          <dt>{SCALE_STRINGS.instrument.tuning}</dt>
          <dd>{tuning}</dd>
        </div>
        <div>
          <dt>{SCALE_STRINGS.instrument.capo}</dt>
          <dd>{capoFret === 0 ? SCALE_STRINGS.instrument.openCapo : capoFret}</dd>
        </div>
        <div>
          <dt>{SCALE_STRINGS.instrument.handedness}</dt>
          <dd>
            {handedness === "left"
              ? SCALE_STRINGS.instrument.left
              : SCALE_STRINGS.instrument.right}
          </dd>
        </div>
        <div>
          <dt>{SCALE_STRINGS.instrument.spelling}</dt>
          <dd>
            {accidentalPreference === "flat"
              ? SCALE_STRINGS.instrument.flatNames
              : SCALE_STRINGS.instrument.sharpNames}
          </dd>
        </div>
      </dl>
    </section>
  );
}

function StructuredNoteList({ notes }: { notes: readonly DisplayScaleNote[] }) {
  return (
    <section className={styles.noteList} aria-labelledby="scale-note-list-title">
      <h3 id="scale-note-list-title">{SCALE_STRINGS.notes.heading}</h3>
      <details>
        <summary>
          {SCALE_STRINGS.notes.summary}
          <span>{SCALE_STRINGS.format.noteCount(notes.length)}</span>
        </summary>
        <ul aria-label={SCALE_STRINGS.accessibility.noteList}>
          {notes.map((note) => (
            <li key={`${note.stringIndex}:${note.fret}:${note.pitchClass}`}>
              {SCALE_STRINGS.format.structuredNote(
                note.stringIndex + 1,
                note.fret,
                formatVisibleNote(note),
                note.scaleDegree,
                note.interval,
                note.isRoot,
                note.outsideScale,
              )}
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}

function formatVisibleNote(note: DisplayScaleNote): string {
  const accidental =
    note.spelling.accidental === "sharp"
      ? "♯"
      : note.spelling.accidental === "flat"
        ? "♭"
        : "";
  return `${note.spelling.letter}${accidental}`;
}

function scalePositionCount(definition: ScaleDefinition): number {
  return definition.positionSystem === "five-box" ? 5 : definition.intervals.length;
}
