"use client";

import { useEffect, useId, useState } from "react";

import { formatChordLabel, formatPitchLabel } from "@/lib/progressions";
import type { AppSettings, SavedProgression } from "@/lib/state/types";
import { CHORD_STRINGS } from "@/lib/strings/chords";
import { generateChordVoicings, type ChordVoicing } from "@/lib/theory";

import { VoicingDetails } from "./VoicingGallery";
import styles from "./chords.module.css";

type Resolution =
  | { readonly status: "resolved"; readonly voicing: ChordVoicing }
  | { readonly status: "unavailable" | "error" };

function sameInstrument(first: AppSettings, second: AppSettings): boolean {
  return (
    first.capoFret === second.capoFret &&
    first.tuning.strings.length === second.tuning.strings.length &&
    first.tuning.strings.every(
      (note, index) =>
        note.pitchClass === second.tuning.strings[index]?.pitchClass &&
        note.octave === second.tuning.strings[index]?.octave,
    )
  );
}

export function SavedProgressionView({
  progression,
  settings,
}: {
  readonly progression: SavedProgression;
  readonly settings: AppSettings;
}) {
  const instanceId = useId();
  const [resolved, setResolved] = useState<{
    readonly source: SavedProgression;
    readonly values: Readonly<Record<string, Resolution>>;
  }>();
  const values = resolved?.source === progression ? resolved.values : {};
  const snapshot = progression.settingsSnapshot;
  const displaySettings = {
    ...snapshot,
    handedness: settings.handedness,
    accidentalPreference: settings.accidentalPreference,
  };

  useEffect(() => {
    const selected = progression.chords.filter(
      (entry) => entry.selectedVoicingId !== undefined,
    );
    let index = 0;
    let timer: ReturnType<typeof setTimeout>;
    const resolveNext = () => {
      const entry = selected[index];
      if (entry === undefined) {
        return;
      }
      const generated = generateChordVoicings(entry.chord, {
        tuning: progression.settingsSnapshot.tuning,
        capoFret: progression.settingsSnapshot.capoFret,
        handedness: progression.settingsSnapshot.handedness,
        accidentalPreference: progression.settingsSnapshot.accidentalPreference,
        maxFret: 24,
      });
      const voicing = generated.ok
        ? generated.value.find((candidate) => candidate.id === entry.selectedVoicingId)
        : undefined;
      const resolution: Resolution =
        voicing !== undefined
          ? { status: "resolved", voicing }
          : {
              status:
                generated.ok ||
                generated.errors.every((error) => error.code === "no-result")
                  ? "unavailable"
                  : "error",
            };
      setResolved((previous) => ({
        source: progression,
        values: {
          ...(previous?.source === progression ? previous.values : {}),
          [entry.id]: resolution,
        },
      }));
      index += 1;
      timer = setTimeout(resolveNext, 0);
    };
    timer = setTimeout(resolveNext, 0);
    return () => clearTimeout(timer);
  }, [progression]);

  return (
    <>
      <p className={styles.savedContext}>
        {CHORD_STRINGS.saved.viewContext(snapshot.tuning.label, snapshot.capoFret)}{" "}
        {CHORD_STRINGS.saved.tuningNotes(
          snapshot.tuning.strings
            .map(
              (note) =>
                `${formatPitchLabel(note.pitchClass, settings.accidentalPreference)}${note.octave ?? ""}`,
            )
            .join(" · "),
        )}
      </p>
      {!sameInstrument(snapshot, settings) && (
        <p className={styles.warning} role="status">
          {CHORD_STRINGS.saved.contextMismatch}
        </p>
      )}
      <ol className={styles.savedChordGrid} aria-label={CHORD_STRINGS.saved.chordList}>
        {progression.chords.map((entry, index) => {
          const label = formatChordLabel(
            entry.chord,
            settings.accidentalPreference,
            CHORD_STRINGS.qualities,
          );
          const resolution = Object.hasOwn(values, entry.id)
            ? values[entry.id]
            : undefined;
          return (
            <li className={styles.savedChordCard} key={entry.id}>
              <h4>{CHORD_STRINGS.saved.chordHeading(index + 1, label)}</h4>
              {entry.selectedVoicingId === undefined ? (
                <p>{CHORD_STRINGS.editor.noSavedVoicing}</p>
              ) : resolution === undefined ? (
                <p>{CHORD_STRINGS.saved.resolving}</p>
              ) : resolution.status === "resolved" ? (
                <>
                  <p className="visually-hidden">{CHORD_STRINGS.gallery.selected}</p>
                  <VoicingDetails
                    chord={entry.chord}
                    label={CHORD_STRINGS.saved.diagramLabel(index + 1, label)}
                    id={`${instanceId}-${index}`}
                    settings={displaySettings}
                    voicing={resolution.voicing}
                    compact
                  />
                </>
              ) : (
                <p role="status">
                  {resolution.status === "error"
                    ? CHORD_STRINGS.saved.resolveError
                    : CHORD_STRINGS.saved.unavailable}
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}
