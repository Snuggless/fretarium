"use client";

import {
  type CSSProperties,
  type KeyboardEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { useAppState } from "@/components/app/AppStateProvider";
import {
  formatChordQuality,
  formatDiatonicChordName,
  formatKeyName,
  formatKeySignature,
  formatNoteName,
} from "@/lib/key-explorer";
import {
  buildProgressionTemplateHref,
  buildScaleHref,
} from "@/lib/key-explorer/routes";
import { KEY_STRINGS } from "@/lib/strings/keys";
import { SETTINGS_STRINGS } from "@/lib/strings/settings";
import {
  PROGRESSION_TEMPLATES,
  getCircleOfFifths,
  type AccidentalPreference,
  type CircleEntry,
  type KeyAnalysis,
  type KeyMode,
} from "@/lib/theory";

import styles from "./KeyExplorer.module.css";

const DESIGN_CONTRACT = [
  "THESIS: a playable theory instrument, not a dashboard of key metrics.",
  "OWN-WORLD: tactile walnut ring, paper keys, amber selection, fret-wire rules, and familiar controls.",
  "STORY: choose a key at the ring, read its harmony, and continue the same task in scales or progressions.",
  "FIRST VIEWPORT: one compact title above a dominant two-ring control and its selected-key table.",
  "FORM: an established-world operate surface using a radial workbench extension.",
].join(" ");

interface CircleSelection {
  readonly position: number;
  readonly mode: KeyMode;
}

export interface KeyExplorerViewProps {
  readonly accidentalPreference: AccidentalPreference;
  readonly hydrated?: boolean;
  readonly onAccidentalPreferenceChange: (preference: AccidentalPreference) => void;
}

function selectionId(position: number, mode: KeyMode): string {
  return `${position}-${mode}`;
}

function ringPosition(position: number, count: number, radius: number): CSSProperties {
  const angle = (position / count) * Math.PI * 2 - Math.PI / 2;
  return {
    left: `${(50 + Math.cos(angle) * radius).toFixed(3)}%`,
    top: `${(50 + Math.sin(angle) * radius).toFixed(3)}%`,
  };
}

function selectedAnalysis(entry: CircleEntry, mode: KeyMode): KeyAnalysis {
  return mode === "major" ? entry.major : entry.minor;
}

export function KeyExplorer() {
  const { hydrated, state } = useAppState();
  const [accidentalPreference, setAccidentalPreference] =
    useState<AccidentalPreference | null>(null);

  useEffect(() => {
    if (hydrated) {
      queueMicrotask(() =>
        setAccidentalPreference(
          (current) => current ?? state.settings.accidentalPreference,
        ),
      );
    }
  }, [hydrated, state.settings.accidentalPreference]);

  return (
    <KeyExplorerView
      accidentalPreference={accidentalPreference ?? state.settings.accidentalPreference}
      hydrated={hydrated && accidentalPreference !== null}
      onAccidentalPreferenceChange={setAccidentalPreference}
    />
  );
}

export function KeyExplorerView({
  accidentalPreference,
  hydrated = true,
  onAccidentalPreferenceChange,
}: KeyExplorerViewProps) {
  const circle = useMemo(
    () => getCircleOfFifths(accidentalPreference),
    [accidentalPreference],
  );
  const [selection, setSelection] = useState<CircleSelection>({
    position: 0,
    mode: "major",
  });
  const keyRefs = useRef(new Map<string, HTMLButtonElement>());

  if (!circle.ok) {
    return (
      <main className={styles.page} hidden={!hydrated}>
        <div className={styles.errorState} role="alert">
          <h1>{KEY_STRINGS.error.title}</h1>
          <p>{KEY_STRINGS.error.message}</p>
        </div>
      </main>
    );
  }

  const firstEntry = circle.value[0];
  if (!firstEntry) {
    return (
      <main className={styles.page} hidden={!hydrated}>
        <div className={styles.errorState} role="alert">
          <h1>{KEY_STRINGS.error.title}</h1>
          <p>{KEY_STRINGS.error.message}</p>
        </div>
      </main>
    );
  }

  const entry = circle.value[selection.position] ?? firstEntry;
  const key = selectedAnalysis(entry, selection.mode);
  const keyName = formatKeyName(key);
  const tonicName = formatNoteName(key.tonicSpelling);
  const relativeMode = key.mode === "major" ? "minor" : "major";
  const relativeName = `${formatNoteName(key.relativeSpelling)} ${relativeMode}`;
  const signature = formatKeySignature(key.signature);
  const accidentalCount =
    key.signature.sharps > 0 ? key.signature.sharps : key.signature.flats;
  const accidentalGlyph = key.signature.sharps > 0 ? "♯" : "♭";
  const destinationSelection = {
    tonic: key.tonic,
    mode: key.mode,
    preference: accidentalPreference,
  };
  const scaleHref = buildScaleHref(destinationSelection);
  const templateLinks = PROGRESSION_TEMPLATES.map((template) => ({
    template,
    href: buildProgressionTemplateHref(destinationSelection, template.id),
  }));
  const destinationsAvailable =
    scaleHref.ok && templateLinks.every((templateLink) => templateLink.href.ok);

  const moveSelection = (next: CircleSelection) => {
    setSelection(next);
    requestAnimationFrame(() => {
      keyRefs.current
        .get(selectionId(next.position, next.mode))
        ?.focus({ preventScroll: true });
    });
  };

  const handleRingKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    position: number,
    mode: KeyMode,
  ) => {
    const lastPosition = circle.value.length - 1;
    let next: CircleSelection | undefined;

    if (event.key === "ArrowRight") {
      next = {
        position: position === lastPosition ? 0 : position + 1,
        mode,
      };
    } else if (event.key === "ArrowLeft") {
      next = {
        position: position === 0 ? lastPosition : position - 1,
        mode,
      };
    } else if (event.key === "ArrowDown") {
      next = { position, mode: "minor" };
    } else if (event.key === "ArrowUp") {
      next = { position, mode: "major" };
    } else if (event.key === "Home") {
      next = { position: 0, mode };
    } else if (event.key === "End") {
      next = { position: lastPosition, mode };
    }

    if (next) {
      event.preventDefault();
      moveSelection(next);
    }
  };

  const renderRingKey = (keyEntry: CircleEntry, mode: KeyMode, radius: number) => {
    const model = selectedAnalysis(keyEntry, mode);
    const modelName = formatNoteName(model.tonicSpelling);
    const relativeNote = formatNoteName(model.relativeSpelling);
    const relativeLabel =
      mode === "major"
        ? KEY_STRINGS.selection.relativeMinor
        : KEY_STRINGS.selection.relativeMajor;
    const id = selectionId(keyEntry.position, mode);
    const isSelected =
      selection.position === keyEntry.position && selection.mode === mode;

    return (
      <button
        aria-checked={isSelected}
        aria-label={KEY_STRINGS.ring.keyLabel(modelName, mode, relativeNote)}
        className={styles.ringButton}
        data-mode={mode}
        data-selected={isSelected || undefined}
        key={id}
        onClick={() => moveSelection({ position: keyEntry.position, mode })}
        onKeyDown={(event) => handleRingKeyDown(event, keyEntry.position, mode)}
        ref={(element) => {
          if (element) {
            keyRefs.current.set(id, element);
          } else {
            keyRefs.current.delete(id);
          }
        }}
        role="radio"
        style={ringPosition(keyEntry.position, circle.value.length, radius)}
        tabIndex={isSelected ? 0 : -1}
        type="button"
      >
        <span
          className={styles.ringNote}
          data-selected={isSelected || undefined}
          key={`note-${isSelected}`}
        >
          {modelName}
        </span>
        <span
          className={styles.ringMode}
          data-selected={isSelected || undefined}
          key={`mode-${isSelected}`}
        >
          {mode === "major" ? "M" : "m"}
        </span>
        <span
          className={styles.ringRelative}
          data-selected={isSelected || undefined}
          key={`relative-${isSelected}`}
        >
          {relativeLabel.slice(0, 3)} {relativeNote}
        </span>
      </button>
    );
  };

  return (
    <main className={styles.page} hidden={!hydrated}>
      <span
        aria-hidden="true"
        className={styles.designContract}
        dangerouslySetInnerHTML={{ __html: `<!-- ${DESIGN_CONTRACT} -->` }}
      />

      <header className={styles.pageHeader}>
        <h1>{KEY_STRINGS.page.title}</h1>
        <p>{KEY_STRINGS.page.description}</p>
      </header>

      <section className={styles.workbench} aria-label={KEY_STRINGS.page.mainLabel}>
        <div className={styles.circlePanel}>
          <p className={styles.ringInstructions} id="circle-instructions">
            {KEY_STRINGS.ring.instructions}
          </p>
          <div
            aria-describedby="circle-instructions"
            aria-label={KEY_STRINGS.ring.label}
            className={styles.circleStage}
            role="radiogroup"
          >
            <div className={styles.outerRail} aria-hidden="true" />
            <div className={styles.innerRail} aria-hidden="true" />
            {circle.value.map((circleEntry) => renderRingKey(circleEntry, "major", 41))}
            {circle.value.map((circleEntry) => renderRingKey(circleEntry, "minor", 27))}
            <div className={styles.selectionDial} aria-hidden="true">
              <span>{KEY_STRINGS.ring.selected}</span>
              <strong>{tonicName}</strong>
              <small>{key.mode}</small>
            </div>
          </div>
          <fieldset
            aria-describedby="circle-spelling-help"
            className={styles.spellingControl}
          >
            <legend>{KEY_STRINGS.selection.spelling}</legend>
            <div className={styles.spellingOptions}>
              {(["sharp", "flat"] as const).map((preference) => (
                <label className={styles.spellingOption} key={preference}>
                  <input
                    checked={accidentalPreference === preference}
                    name="circle-note-spelling"
                    onChange={() => onAccidentalPreferenceChange(preference)}
                    type="radio"
                    value={preference}
                  />
                  <span>{SETTINGS_STRINGS.accidentalOptions[preference]}</span>
                </label>
              ))}
            </div>
            <p className={styles.spellingHelp} id="circle-spelling-help">
              {KEY_STRINGS.selection.spellingHelp}
            </p>
          </fieldset>
        </div>

        <div className={styles.analysisPanel}>
          <div
            aria-atomic="true"
            aria-live="polite"
            className={styles.selectionHeading}
          >
            <h2>{keyName}</h2>
            <div className={styles.signatureSummary}>
              <span>{KEY_STRINGS.selection.signature}</span>
              <strong>{signature}</strong>
              {accidentalCount > 0 && (
                <span aria-hidden="true" className={styles.signatureGlyphs}>
                  {Array.from({ length: accidentalCount }, (_, index) => (
                    <b key={index}>{accidentalGlyph}</b>
                  ))}
                </span>
              )}
            </div>
          </div>

          <button
            className={`${styles.relativeButton} button button-quiet`}
            onClick={() =>
              moveSelection({ position: entry.position, mode: relativeMode })
            }
            type="button"
          >
            <span>
              {key.mode === "major"
                ? KEY_STRINGS.selection.relativeMinor
                : KEY_STRINGS.selection.relativeMajor}
            </span>{" "}
            <strong>{relativeName}</strong>
            <span aria-hidden="true">↗</span>
          </button>

          <div className={styles.tableWrap}>
            <table>
              <caption>{KEY_STRINGS.table.caption(tonicName, key.mode)}</caption>
              <thead>
                <tr>
                  <th scope="col">{KEY_STRINGS.table.degree}</th>
                  <th scope="col">{KEY_STRINGS.table.roman}</th>
                  <th scope="col">{KEY_STRINGS.table.chord}</th>
                </tr>
              </thead>
              <tbody>
                {key.diatonicChords.map((chord) => (
                  <tr key={chord.degree}>
                    <td>{chord.degree}</td>
                    <td>
                      <strong className={styles.roman}>{chord.romanNumeral}</strong>
                    </td>
                    <td>
                      <strong className={styles.chordName}>
                        {formatDiatonicChordName(chord)}
                      </strong>{" "}
                      <span>{formatChordQuality(chord.chord.quality)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <section
            aria-labelledby="key-destinations-title"
            className={styles.destinations}
          >
            <h3 id="key-destinations-title">{KEY_STRINGS.destinations.title}</h3>
            {scaleHref.ok && (
              <a className={styles.scaleLink} href={scaleHref.value}>
                <span>
                  <span className="visually-hidden">
                    {KEY_STRINGS.destinations.scaleAction(tonicName, key.mode)}.{" "}
                  </span>
                  <strong>{KEY_STRINGS.destinations.scaleTitle}</strong>
                  <small>{KEY_STRINGS.destinations.scaleDetail}</small>
                </span>
                <span aria-hidden="true">→</span>
              </a>
            )}
            <div className={styles.templateList}>
              {templateLinks.map(({ template, href }) =>
                href.ok ? (
                  <a href={href.value} key={template.id}>
                    <span>
                      <span className="visually-hidden">
                        {KEY_STRINGS.destinations.templateAction(
                          tonicName,
                          key.mode,
                          template.name,
                        )}
                        .{" "}
                      </span>
                      <strong>{template.name}</strong>
                      <small>{KEY_STRINGS.destinations.templateDetail}</small>
                    </span>
                    <span aria-hidden="true">→</span>
                  </a>
                ) : null,
              )}
            </div>
            {!destinationsAvailable && (
              <p className={styles.destinationError} role="alert">
                {KEY_STRINGS.destinations.unavailable}
              </p>
            )}
          </section>
        </div>
      </section>
    </main>
  );
}
