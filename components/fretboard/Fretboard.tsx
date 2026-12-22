"use client";

import type { KeyboardEvent } from "react";

import type { Barre, FretboardNote, StringAction, Tuning } from "@/lib/theory";
import { FRETBOARD_STRINGS, type FretboardActionState } from "@/lib/strings/fretboard";

export type FretboardMarkerState = FretboardActionState | "root";

export interface FretboardStateMarker {
  stringIndex: number;
  fret: number;
  state: FretboardMarkerState;
}

export interface FretboardProps {
  tuning: Tuning;
  capoFret: number;
  startFret: number;
  endFret: number;
  handedness: "right" | "left";
  notes: readonly FretboardNote[];
  chordActions?: readonly StringAction[];
  barre?: Barre;
  labelMode: "note" | "interval" | "degree" | "none";
  rootPitchClass: number;
  ariaLabel: string;
  id: string;
  compact?: boolean;
  states?: readonly FretboardStateMarker[];
  onNoteSelect?: (note: FretboardNote) => void;
}

const STRING_GAP = 42;
const TOP = 34;
const LEFT = 76;
const FRET_WIDTH = 66;

function spellingLabel(note: FretboardNote): string {
  const accidental =
    note.spelling.accidental === "sharp"
      ? "♯"
      : note.spelling.accidental === "flat"
        ? "♭"
        : "";
  return `${note.spelling.letter}${accidental}`;
}

function markerLabel(
  note: FretboardNote,
  labelMode: FretboardProps["labelMode"],
): string {
  if (labelMode === "none") {
    return "";
  }
  if (labelMode === "interval") {
    return note.interval === 0 ? "R" : String(note.interval);
  }
  if (labelMode === "degree") {
    return String(note.scaleDegree);
  }
  return spellingLabel(note);
}

function xForFret(fret: number, startFret: number): number {
  if (fret === 0) {
    return LEFT - 28;
  }
  return LEFT + (fret - startFret + 0.5) * FRET_WIDTH;
}

export function Fretboard({
  tuning,
  capoFret,
  startFret,
  endFret,
  handedness,
  notes,
  chordActions = [],
  barre,
  labelMode,
  rootPitchClass,
  ariaLabel,
  id,
  compact = false,
  states = [],
  onNoteSelect,
}: FretboardProps) {
  const titleId = `${id}-title`;
  const descriptionId = `${id}-description`;
  const fretCount = endFret - startFret + 1;
  const width = Math.max(430, LEFT + fretCount * FRET_WIDTH + 34);
  const height = TOP * 2 + (tuning.strings.length - 1) * STRING_GAP + 28;
  const compactDisplay = compact && onNoteSelect === undefined;
  const stringPosition = (stringIndex: number) =>
    TOP +
    (handedness === "left" ? tuning.strings.length - 1 - stringIndex : stringIndex) *
      STRING_GAP;
  const stateMap = new Map(
    states.map((marker) => [`${marker.stringIndex}:${marker.fret}`, marker.state]),
  );
  const stateFor = (note: FretboardNote) => {
    const markerState = stateMap.get(`${note.stringIndex}:${note.fret}`);
    return {
      actionState: markerState === "root" ? undefined : markerState,
      isRoot:
        note.isRoot || note.pitchClass === rootPitchClass || markerState === "root",
    };
  };

  const activate = (event: KeyboardEvent<SVGGElement>, note: FretboardNote) => {
    if (onNoteSelect && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      onNoteSelect(note);
    }
  };

  return (
    <figure className="fretboard-figure">
      <div
        className="fretboard-scroll"
        tabIndex={0}
        role="region"
        aria-label={FRETBOARD_STRINGS.scroll(ariaLabel)}
      >
        <svg
          className={
            compactDisplay && fretCount <= 4
              ? "fretboard-svg fretboard-svg-compact-fit"
              : "fretboard-svg"
          }
          viewBox={`0 0 ${width} ${height}`}
          width={compactDisplay ? Math.ceil(width * 0.55) : width}
          height={compactDisplay ? Math.ceil(height * 0.55) : height}
          role={onNoteSelect ? "group" : "img"}
          aria-labelledby={`${titleId} ${descriptionId}`}
        >
          <title id={titleId}>{ariaLabel}</title>
          <desc id={descriptionId}>{FRETBOARD_STRINGS.description}</desc>

          <g aria-hidden={onNoteSelect ? undefined : "true"}>
            {Array.from({ length: fretCount + 1 }, (_, fretIndex) => {
              const x = LEFT + fretIndex * FRET_WIDTH;
              const physicalFret = startFret + fretIndex;
              return (
                <g key={physicalFret}>
                  <line
                    className={
                      physicalFret === 0 ? "fretboard-nut" : "fretboard-fret-line"
                    }
                    x1={x}
                    x2={x}
                    y1={TOP - 8}
                    y2={height - TOP + 8}
                  />
                  {fretIndex < fretCount && (
                    <text
                      className="fretboard-fret-number"
                      x={x + FRET_WIDTH / 2}
                      y={height - 7}
                      textAnchor="middle"
                    >
                      {startFret + fretIndex === 0 ? "open" : startFret + fretIndex}
                    </text>
                  )}
                </g>
              );
            })}

            {tuning.strings.map((string, stringIndex) => (
              <g key={`${stringIndex}-${string.pitchClass}`}>
                <line
                  className={`fretboard-string fretboard-string-${stringIndex + 1}`}
                  x1={LEFT - 6}
                  x2={width - 22}
                  y1={stringPosition(stringIndex)}
                  y2={stringPosition(stringIndex)}
                />
                <text
                  className="fretboard-string-label"
                  x={18}
                  y={stringPosition(stringIndex) + 5}
                >
                  {spellingLabel({
                    stringIndex,
                    fret: 0,
                    pitchClass: string.pitchClass,
                    spelling: string.spelling,
                    interval: 0,
                    scaleDegree: 1,
                    isRoot: false,
                  })}
                </text>
              </g>
            ))}

            {capoFret > 0 && capoFret >= startFret && capoFret <= endFret && (
              <line
                className="fretboard-capo"
                x1={xForFret(capoFret, startFret)}
                x2={xForFret(capoFret, startFret)}
                y1={TOP - 15}
                y2={height - TOP + 15}
              />
            )}

            {barre && (
              <line
                className="fretboard-barre"
                x1={xForFret(barre.fret, startFret)}
                x2={xForFret(barre.fret, startFret)}
                y1={Math.min(
                  stringPosition(barre.fromPhysicalString),
                  stringPosition(barre.toPhysicalString),
                )}
                y2={Math.max(
                  stringPosition(barre.fromPhysicalString),
                  stringPosition(barre.toPhysicalString),
                )}
              />
            )}

            {notes.map((note) => {
              const { actionState, isRoot } = stateFor(note);
              const className = [
                "fretboard-note",
                isRoot ? "is-root" : "",
                actionState ? `is-${actionState}` : "",
              ]
                .filter(Boolean)
                .join(" ");
              const label = markerLabel(note, labelMode);
              return (
                <g
                  className={className}
                  data-string-index={note.stringIndex}
                  data-fret={note.fret}
                  role={onNoteSelect ? "button" : undefined}
                  tabIndex={onNoteSelect ? 0 : undefined}
                  aria-label={
                    onNoteSelect
                      ? FRETBOARD_STRINGS.interactiveNote(
                          spellingLabel(note),
                          note.stringIndex,
                          note.fret,
                          isRoot,
                          actionState,
                        )
                      : undefined
                  }
                  aria-pressed={onNoteSelect ? actionState === "selected" : undefined}
                  onClick={onNoteSelect ? () => onNoteSelect(note) : undefined}
                  onFocus={
                    onNoteSelect
                      ? (event) =>
                          event.currentTarget.setAttribute("data-focused", "true")
                      : undefined
                  }
                  onBlur={
                    onNoteSelect
                      ? (event) => event.currentTarget.removeAttribute("data-focused")
                      : undefined
                  }
                  onKeyDown={
                    onNoteSelect ? (event) => activate(event, note) : undefined
                  }
                  key={`${note.stringIndex}:${note.fret}:${note.pitchClass}`}
                >
                  {onNoteSelect && (
                    <circle
                      className="fretboard-hit-target"
                      cx={xForFret(note.fret, startFret)}
                      cy={stringPosition(note.stringIndex)}
                      r={22}
                    />
                  )}
                  <circle
                    cx={xForFret(note.fret, startFret)}
                    cy={stringPosition(note.stringIndex)}
                    r={isRoot ? 15 : 13}
                  />
                  {actionState && (
                    <text
                      aria-hidden="true"
                      className="fretboard-state-symbol"
                      x={xForFret(note.fret, startFret) + 16}
                      y={stringPosition(note.stringIndex) - 15}
                    >
                      {FRETBOARD_STRINGS.marker[actionState].symbol}
                    </text>
                  )}
                  <text
                    className="fretboard-note-label"
                    x={xForFret(note.fret, startFret)}
                    y={stringPosition(note.stringIndex) + 4}
                    textAnchor="middle"
                  >
                    {label}
                  </text>
                </g>
              );
            })}

            {chordActions.map((action, stringIndex) => {
              if (action.kind !== "muted") {
                return null;
              }
              const y = stringPosition(stringIndex);
              return (
                <text
                  className="fretboard-muted"
                  x={LEFT - 30}
                  y={y + 5}
                  textAnchor="middle"
                  key={`muted-${stringIndex}`}
                >
                  ×
                </text>
              );
            })}
          </g>
        </svg>
      </div>

      <figcaption className="visually-hidden">
        <strong>{ariaLabel}</strong>
        <ul>
          {chordActions.map((action, stringIndex) =>
            action.kind === "muted" ? (
              <li key={`muted-${stringIndex}`}>
                {FRETBOARD_STRINGS.muted(stringIndex)}
              </li>
            ) : null,
          )}
          {notes.map((note) => {
            const { actionState, isRoot } = stateFor(note);
            return (
              <li key={`${note.stringIndex}:${note.fret}:${note.pitchClass}-list`}>
                {FRETBOARD_STRINGS.note(
                  note.stringIndex,
                  note.fret,
                  spellingLabel(note),
                  isRoot,
                  actionState,
                )}
              </li>
            );
          })}
        </ul>
      </figcaption>
    </figure>
  );
}
