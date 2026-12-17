"use client";

import {
  CHORD_QUALITIES,
  PROGRESSION_TEMPLATES,
  type AccidentalPreference,
  type ChordQualityId,
  type KeyAnalysis,
  type KeyMode,
  type PitchClass,
} from "@/lib/theory";
import {
  ROOT_PITCH_CLASSES,
  formatChordLabel,
  formatNoteLabel,
  formatPitchLabel,
  romanNumeralForChord,
} from "@/lib/progressions";
import type { ProgressionChord } from "@/lib/state/types";
import { CHORD_STRINGS } from "@/lib/strings/chords";

import styles from "./chords.module.css";

interface ProgressionBuilderProps {
  readonly name: string;
  readonly chords: readonly ProgressionChord[];
  readonly selectedChordId: string | undefined;
  readonly root: PitchClass;
  readonly quality: ChordQualityId;
  readonly keyRoot: PitchClass;
  readonly keyMode: KeyMode;
  readonly keyAnalysis: KeyAnalysis;
  readonly templateId: string;
  readonly accidentalPreference: AccidentalPreference;
  readonly saved: boolean;
  readonly onNameChange: (name: string) => void;
  readonly onRootChange: (root: PitchClass) => void;
  readonly onQualityChange: (quality: ChordQualityId) => void;
  readonly onKeyRootChange: (root: PitchClass) => void;
  readonly onKeyModeChange: (mode: KeyMode) => void;
  readonly onTemplateChange: (templateId: string) => void;
  readonly onAccidentalPreferenceChange: (preference: AccidentalPreference) => void;
  readonly onAdd: () => void;
  readonly onReplace: () => void;
  readonly onSelect: (chordId: string) => void;
  readonly onMove: (chordId: string, direction: -1 | 1) => void;
  readonly onRemove: (chordId: string) => void;
  readonly onSave: () => void;
  readonly onNew: () => void;
  readonly onUseTemplate: () => void;
}

export function ProgressionBuilder({
  name,
  chords,
  selectedChordId,
  root,
  quality,
  keyRoot,
  keyMode,
  keyAnalysis,
  templateId,
  accidentalPreference,
  saved,
  onNameChange,
  onRootChange,
  onQualityChange,
  onKeyRootChange,
  onKeyModeChange,
  onTemplateChange,
  onAccidentalPreferenceChange,
  onAdd,
  onReplace,
  onSelect,
  onMove,
  onRemove,
  onSave,
  onNew,
  onUseTemplate,
}: ProgressionBuilderProps) {
  const selectedChord = chords.find((entry) => entry.id === selectedChordId);
  const saveDisabled = chords.length === 0 || name.trim().length === 0;

  return (
    <section className={styles.editorPanel} aria-labelledby="progression-title">
      <header className={styles.sectionHeader}>
        <div>
          <p className={styles.sectionEyebrow}>{CHORD_STRINGS.page.eyebrow}</p>
          <h2 id="progression-title">{CHORD_STRINGS.editor.title}</h2>
        </div>
        <button className="button button-quiet" type="button" onClick={onNew}>
          {CHORD_STRINGS.editor.newProgression}
        </button>
      </header>

      <div className={styles.chordControls}>
        <label>
          <span>{CHORD_STRINGS.editor.root}</span>
          <select
            id="chord-root"
            value={root}
            onChange={(event) => onRootChange(Number(event.target.value) as PitchClass)}
          >
            {ROOT_PITCH_CLASSES.map((pitchClass) => (
              <option value={pitchClass} key={pitchClass}>
                {formatPitchLabel(pitchClass, accidentalPreference)}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>{CHORD_STRINGS.editor.quality}</span>
          <select
            value={quality}
            onChange={(event) => onQualityChange(event.target.value as ChordQualityId)}
          >
            {CHORD_QUALITIES.map((definition) => (
              <option value={definition.id} key={definition.id}>
                {CHORD_STRINGS.qualities[definition.id]}
              </option>
            ))}
          </select>
        </label>
        <fieldset className={styles.spellingControl}>
          <legend>{CHORD_STRINGS.editor.spelling}</legend>
          <div className={styles.spellingOptions}>
            {(["sharp", "flat"] as const).map((preference) => (
              <label className={styles.spellingOption} key={preference}>
                <input
                  type="radio"
                  name="progression-note-spelling"
                  value={preference}
                  checked={accidentalPreference === preference}
                  onChange={() => onAccidentalPreferenceChange(preference)}
                />
                <span>{CHORD_STRINGS.editor.spellingOptions[preference]}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className={styles.controlActions}>
          <button className="button button-primary" type="button" onClick={onAdd}>
            {CHORD_STRINGS.editor.add}
          </button>
          <button
            className="button button-quiet"
            type="button"
            disabled={selectedChord === undefined}
            onClick={onReplace}
          >
            {CHORD_STRINGS.editor.replace}
          </button>
        </div>
      </div>

      <div className={styles.progressionHeader}>
        <h3>{CHORD_STRINGS.editor.orderedTitle}</h3>
        <span>{CHORD_STRINGS.editor.chordCount(chords.length)}</span>
      </div>

      {chords.length === 0 ? (
        <div className={styles.emptyState}>
          <h3>{CHORD_STRINGS.editor.emptyTitle}</h3>
          <p>{CHORD_STRINGS.editor.emptyDescription}</p>
        </div>
      ) : (
        <ol
          className={styles.chordList}
          aria-label={CHORD_STRINGS.editor.orderedListLabel}
        >
          {chords.map((entry, index) => {
            const label = formatChordLabel(
              entry.chord,
              accidentalPreference,
              CHORD_STRINGS.qualities,
            );
            const roman = romanNumeralForChord(entry.chord, keyAnalysis);
            const selected = entry.id === selectedChordId;
            return (
              <li
                className={styles.chordRow}
                data-selected={selected || undefined}
                key={entry.id}
              >
                <button
                  className={styles.chordSelect}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onSelect(entry.id)}
                >
                  <span className={styles.chordPosition}>{index + 1}</span>
                  <span className={styles.chordName}>{label}</span>
                  <span className={styles.roman}>
                    {CHORD_STRINGS.key.romanLabel}:{" "}
                    {roman ?? CHORD_STRINGS.key.romanUnavailable}
                  </span>
                  <span className={styles.selectionState}>
                    {entry.selectedVoicingId === undefined
                      ? CHORD_STRINGS.editor.noSavedVoicing
                      : CHORD_STRINGS.editor.savedVoicing}
                  </span>
                </button>
                <div className={styles.rowActions}>
                  <button
                    className="icon-button"
                    type="button"
                    aria-label={`${CHORD_STRINGS.editor.moveEarlier}: ${label}`}
                    disabled={index === 0}
                    onClick={() => onMove(entry.id, -1)}
                  >
                    <span aria-hidden="true">↑</span>
                  </button>
                  <button
                    className="icon-button"
                    type="button"
                    aria-label={`${CHORD_STRINGS.editor.moveLater}: ${label}`}
                    disabled={index === chords.length - 1}
                    onClick={() => onMove(entry.id, 1)}
                  >
                    <span aria-hidden="true">↓</span>
                  </button>
                  <button
                    className="icon-button"
                    type="button"
                    aria-label={`${CHORD_STRINGS.editor.remove}: ${label}`}
                    onClick={() => onRemove(entry.id)}
                  >
                    <span aria-hidden="true">×</span>
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <p className={styles.supportingText}>{CHORD_STRINGS.editor.selectionHelp}</p>

      <div className={styles.saveBar}>
        <label>
          <span>{CHORD_STRINGS.editor.name}</span>
          <input
            type="text"
            value={name}
            maxLength={80}
            placeholder={CHORD_STRINGS.editor.namePlaceholder}
            aria-describedby="progression-save-help"
            onChange={(event) => onNameChange(event.target.value)}
          />
        </label>
        <button
          className="button button-primary"
          type="button"
          disabled={saveDisabled}
          onClick={onSave}
        >
          {saved ? CHORD_STRINGS.editor.saveChanges : CHORD_STRINGS.editor.save}
        </button>
        <p id="progression-save-help" className={styles.saveHelp}>
          {CHORD_STRINGS.editor.validation}
        </p>
      </div>

      <section className={styles.templatePanel} aria-labelledby="template-title">
        <div>
          <h3 id="template-title">{CHORD_STRINGS.key.title}</h3>
          <p>{CHORD_STRINGS.key.romanHelp}</p>
        </div>
        <div className={styles.templateGrid}>
          <label>
            <span>{CHORD_STRINGS.key.key}</span>
            <select
              value={keyRoot}
              onChange={(event) =>
                onKeyRootChange(Number(event.target.value) as PitchClass)
              }
            >
              {ROOT_PITCH_CLASSES.map((pitchClass) => (
                <option value={pitchClass} key={pitchClass}>
                  {formatPitchLabel(pitchClass, accidentalPreference)}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>{CHORD_STRINGS.key.mode}</span>
            <select
              value={keyMode}
              onChange={(event) => onKeyModeChange(event.target.value as KeyMode)}
            >
              <option value="major">{CHORD_STRINGS.key.major}</option>
              <option value="minor">{CHORD_STRINGS.key.minor}</option>
            </select>
          </label>
          <label>
            <span>{CHORD_STRINGS.key.template}</span>
            <select
              value={templateId}
              onChange={(event) => onTemplateChange(event.target.value)}
            >
              {PROGRESSION_TEMPLATES.map((template) => (
                <option value={template.id} key={template.id}>
                  {
                    CHORD_STRINGS.key.templates[
                      template.id as keyof typeof CHORD_STRINGS.key.templates
                    ]
                  }
                </option>
              ))}
            </select>
          </label>
          <button className="button" type="button" onClick={onUseTemplate}>
            {CHORD_STRINGS.key.apply}
          </button>
        </div>
        <p className={styles.keySummary}>
          {formatNoteLabel(keyAnalysis.tonicSpelling)}{" "}
          {keyMode === "major" ? CHORD_STRINGS.key.major : CHORD_STRINGS.key.minor}
        </p>
      </section>
    </section>
  );
}
