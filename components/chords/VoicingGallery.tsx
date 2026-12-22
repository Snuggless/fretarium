"use client";

import { useMemo } from "react";

import { Fretboard } from "@/components/fretboard/Fretboard";
import { generateChordVoicings, type ChordSpec, type ChordVoicing } from "@/lib/theory";
import {
  DEFAULT_VOICING_FILTERS,
  activeFilterCount,
  createVoicingDiagram,
  filterVoicings,
  formatChordLabel,
  formatPitchInventory,
  paginateVoicings,
  type BarreFilter,
  type DifficultyFilter,
  type NeckRegion,
  type OpenStringFilter,
  type VoicingFilters,
} from "@/lib/progressions";
import type { AppSettings, ProgressionChord } from "@/lib/state/types";
import { CHORD_STRINGS } from "@/lib/strings/chords";

import styles from "./chords.module.css";

interface VoicingGalleryProps {
  readonly activeChord: ProgressionChord | undefined;
  readonly settings: AppSettings;
  readonly filters: VoicingFilters;
  readonly page: number;
  readonly onFiltersChange: (filters: VoicingFilters) => void;
  readonly onPageChange: (page: number) => void;
  readonly onSelect: (voicingId: string) => void;
  readonly onEditChord: () => void;
}

export function VoicingGallery({
  activeChord,
  settings,
  filters,
  page,
  onFiltersChange,
  onPageChange,
  onSelect,
  onEditChord,
}: VoicingGalleryProps) {
  const generated = useMemo(
    () =>
      activeChord === undefined
        ? undefined
        : generateChordVoicings(activeChord.chord, {
            tuning: settings.tuning,
            capoFret: settings.capoFret,
            handedness: settings.handedness,
            accidentalPreference: settings.accidentalPreference,
            maxFret: 24,
          }),
    [
      activeChord,
      settings.accidentalPreference,
      settings.capoFret,
      settings.handedness,
      settings.tuning,
    ],
  );

  if (activeChord === undefined || generated === undefined) {
    return (
      <section className={styles.galleryPanel} aria-labelledby="voicing-title">
        <GalleryHeading />
        <div className={styles.emptyState}>
          <p>{CHORD_STRINGS.gallery.selectPrompt}</p>
        </div>
      </section>
    );
  }

  const completeVoicings = generated.ok ? generated.value : [];
  const filteredVoicings = filterVoicings(completeVoicings, filters);
  const pagination = paginateVoicings(filteredVoicings, page);
  const filterCount = activeFilterCount(filters);
  const chordLabel = formatChordLabel(
    activeChord.chord,
    settings.accidentalPreference,
    CHORD_STRINGS.qualities,
  );
  const selectionAvailable =
    activeChord.selectedVoicingId === undefined ||
    completeVoicings.some((voicing) => voicing.id === activeChord.selectedVoicingId);

  const updateFilters = (next: VoicingFilters) => {
    onFiltersChange(next);
    onPageChange(1);
  };

  return (
    <section className={styles.galleryPanel} aria-labelledby="voicing-title">
      <GalleryHeading />
      <div className={styles.galleryIntro}>
        <div>
          <p>{CHORD_STRINGS.gallery.help}</p>
          <p className={styles.signoffNote}>{CHORD_STRINGS.gallery.signoff}</p>
        </div>
        <span className={styles.currentChord}>{chordLabel}</span>
      </div>

      <fieldset className={styles.filterPanel}>
        <legend>
          {CHORD_STRINGS.filters.title}
          {filterCount > 0 && (
            <span className={styles.filterCount}>
              {CHORD_STRINGS.filters.active(filterCount)}
            </span>
          )}
        </legend>
        <div className={styles.filterGrid}>
          <label>
            <span>{CHORD_STRINGS.filters.open}</span>
            <select
              value={filters.openStrings}
              onChange={(event) =>
                updateFilters({
                  ...filters,
                  openStrings: event.target.value as OpenStringFilter,
                })
              }
            >
              <option value="any">{CHORD_STRINGS.filters.openAny}</option>
              <option value="required">{CHORD_STRINGS.filters.openRequired}</option>
              <option value="none">{CHORD_STRINGS.filters.openNone}</option>
            </select>
          </label>
          <label>
            <span>{CHORD_STRINGS.filters.barre}</span>
            <select
              value={filters.barre}
              onChange={(event) =>
                updateFilters({
                  ...filters,
                  barre: event.target.value as BarreFilter,
                })
              }
            >
              <option value="any">{CHORD_STRINGS.filters.barreAny}</option>
              <option value="required">{CHORD_STRINGS.filters.barreRequired}</option>
              <option value="none">{CHORD_STRINGS.filters.barreNone}</option>
            </select>
          </label>
          <label>
            <span>{CHORD_STRINGS.filters.region}</span>
            <select
              value={filters.region}
              onChange={(event) =>
                updateFilters({
                  ...filters,
                  region: event.target.value as NeckRegion,
                })
              }
            >
              <option value="all">{CHORD_STRINGS.filters.regionAll}</option>
              <option value="open">{CHORD_STRINGS.regions.open}</option>
              <option value="low">{CHORD_STRINGS.regions.low}</option>
              <option value="middle">{CHORD_STRINGS.regions.middle}</option>
              <option value="high">{CHORD_STRINGS.regions.high}</option>
            </select>
          </label>
          <label>
            <span>{CHORD_STRINGS.filters.difficulty}</span>
            <select
              value={filters.difficulty}
              onChange={(event) =>
                updateFilters({
                  ...filters,
                  difficulty: event.target.value as DifficultyFilter,
                })
              }
            >
              <option value="all">{CHORD_STRINGS.filters.difficultyAll}</option>
              <option value="easy">{CHORD_STRINGS.difficulty.easy}</option>
              <option value="medium">{CHORD_STRINGS.difficulty.medium}</option>
              <option value="hard">{CHORD_STRINGS.difficulty.hard}</option>
            </select>
          </label>
        </div>
        <button
          className="button button-quiet"
          type="button"
          disabled={filterCount === 0}
          onClick={() => updateFilters({ ...DEFAULT_FILTERS })}
        >
          {CHORD_STRINGS.filters.reset}
        </button>
      </fieldset>

      {!selectionAvailable && (
        <p className={styles.warning} role="status">
          {CHORD_STRINGS.gallery.unavailableSelection}
        </p>
      )}

      <div className={styles.resultToolbar}>
        <p role="status" aria-live="polite">
          {CHORD_STRINGS.gallery.resultLabel(
            pagination.values.length,
            filteredVoicings.length,
            completeVoicings.length,
          )}
        </p>
        {filteredVoicings.length > 0 && (
          <div className={styles.pagination}>
            <button
              className="button button-quiet"
              type="button"
              disabled={pagination.currentPage === 1}
              onClick={() => onPageChange(pagination.currentPage - 1)}
            >
              {CHORD_STRINGS.gallery.previous}
            </button>
            <span>
              {CHORD_STRINGS.gallery.page(
                pagination.currentPage,
                pagination.totalPages,
              )}
            </span>
            <button
              className="button button-quiet"
              type="button"
              disabled={pagination.currentPage === pagination.totalPages}
              onClick={() => onPageChange(pagination.currentPage + 1)}
            >
              {CHORD_STRINGS.gallery.next}
            </button>
          </div>
        )}
      </div>

      {pagination.values.length === 0 ? (
        <div className={styles.noResults} role="status">
          <h3>{CHORD_STRINGS.gallery.noResultsTitle}</h3>
          <p>
            {completeVoicings.length === 0
              ? CHORD_STRINGS.gallery.noGenerated
              : CHORD_STRINGS.gallery.noResults}
          </p>
          <div className={styles.inlineActions}>
            <button
              className="button button-quiet"
              type="button"
              onClick={() => updateFilters({ ...DEFAULT_FILTERS })}
            >
              {CHORD_STRINGS.gallery.reset}
            </button>
            <button className="button" type="button" onClick={onEditChord}>
              {CHORD_STRINGS.gallery.editChord}
            </button>
          </div>
        </div>
      ) : (
        <div
          className={styles.voicingGrid}
          aria-label={CHORD_STRINGS.gallery.cardsLabel}
        >
          {pagination.values.map((voicing, index) => (
            <VoicingCard
              chord={activeChord.chord}
              chordLabel={chordLabel}
              index={pagination.startIndex + index + 1}
              selected={activeChord.selectedVoicingId === voicing.id}
              settings={settings}
              voicing={voicing}
              onSelect={onSelect}
              key={voicing.id}
            />
          ))}
        </div>
      )}
    </section>
  );
}

const DEFAULT_FILTERS: VoicingFilters = Object.freeze({
  ...DEFAULT_VOICING_FILTERS,
});

function GalleryHeading() {
  return (
    <>
      <h2 id="voicing-title">{CHORD_STRINGS.gallery.title}</h2>
    </>
  );
}

interface VoicingCardProps {
  readonly chord: ChordSpec;
  readonly chordLabel: string;
  readonly index: number;
  readonly selected: boolean;
  readonly settings: AppSettings;
  readonly voicing: ChordVoicing;
  readonly onSelect: (voicingId: string) => void;
}

function VoicingCard({
  chord,
  chordLabel,
  index,
  selected,
  settings,
  voicing,
  onSelect,
}: VoicingCardProps) {
  const diagramId = `voicing-${index}-${voicing.id.replaceAll(/[^A-Za-z0-9-]/gu, "-")}`;
  const difficultyLabel = CHORD_STRINGS.difficulty[voicing.difficulty.level];

  return (
    <article
      className={styles.voicingCard}
      data-selected={selected || undefined}
      data-testid="voicing-card"
      aria-label={CHORD_STRINGS.gallery.cardLabel(chordLabel, index)}
    >
      <header className={styles.voicingHeader}>
        <div>
          <p>
            {index}. {chordLabel}
          </p>
          <strong>
            {CHORD_STRINGS.gallery.difficulty}: {difficultyLabel} (
            {voicing.difficulty.score})
          </strong>
        </div>
        {selected && (
          <span className={styles.selectedBadge}>{CHORD_STRINGS.gallery.selected}</span>
        )}
      </header>

      <VoicingDetails
        chord={chord}
        label={CHORD_STRINGS.gallery.cardLabel(chordLabel, index)}
        id={diagramId}
        settings={settings}
        voicing={voicing}
      />

      <button
        className={`button ${selected ? "button-quiet" : "button-primary"}`}
        type="button"
        aria-pressed={selected}
        onClick={() => onSelect(voicing.id)}
      >
        {selected ? CHORD_STRINGS.gallery.selected : CHORD_STRINGS.gallery.select}
      </button>
    </article>
  );
}

export function VoicingDetails({
  chord,
  label,
  id,
  settings,
  voicing,
  compact = false,
}: {
  readonly chord: ChordSpec;
  readonly label: string;
  readonly id: string;
  readonly settings: AppSettings;
  readonly voicing: ChordVoicing;
  readonly compact?: boolean;
}) {
  const diagram = createVoicingDiagram(chord, voicing, settings);
  const details = (
    <>
      <dl className={styles.voicingFacts}>
        <div>
          <dt>{CHORD_STRINGS.gallery.open}</dt>
          <dd>{voicing.openStrings}</dd>
        </div>
        <div>
          <dt>{CHORD_STRINGS.gallery.muted}</dt>
          <dd>{voicing.mutedStrings}</dd>
        </div>
        <div>
          <dt>{CHORD_STRINGS.gallery.sounded}</dt>
          <dd>{voicing.soundedStrings}</dd>
        </div>
        <div>
          <dt>{CHORD_STRINGS.gallery.base}</dt>
          <dd>{voicing.baseFret}</dd>
        </div>
        <div>
          <dt>{CHORD_STRINGS.gallery.span}</dt>
          <dd>{voicing.fretSpan}</dd>
        </div>
        <div>
          <dt>{CHORD_STRINGS.gallery.barre}</dt>
          <dd>
            {voicing.barre === undefined
              ? CHORD_STRINGS.gallery.noBarre
              : CHORD_STRINGS.gallery.barreDescription(
                  voicing.barre.fromPhysicalString,
                  voicing.barre.toPhysicalString,
                  voicing.barre.fret,
                )}
          </dd>
        </div>
      </dl>

      <div className={styles.pitchInventory}>
        <p>
          <strong>{CHORD_STRINGS.gallery.practicalInventory}</strong>
          <span>{formatPitchInventory(voicing.pitchClasses, settings)}</span>
        </p>
        <p>
          <strong>{CHORD_STRINGS.gallery.fullInventory}</strong>
          <span>{formatPitchInventory(diagram.fullPitchClasses, settings)}</span>
        </p>
        {diagram.omittedFifth ? (
          <p className={styles.omittedFifth}>
            <strong>{CHORD_STRINGS.gallery.omittedFifth}</strong>
            <span>{CHORD_STRINGS.gallery.omittedFifthHelp}</span>
          </p>
        ) : (
          <p className={styles.completeTones}>{CHORD_STRINGS.gallery.noOmittedTones}</p>
        )}
      </div>

      <details className={styles.stringDetails}>
        <summary>{CHORD_STRINGS.gallery.stringActions}</summary>
        <ol>
          {voicing.strings.map((action, stringIndex) => (
            <li key={stringIndex}>
              <span>{CHORD_STRINGS.gallery.stringLabel(stringIndex)}</span>
              <strong>
                {action.kind === "muted"
                  ? CHORD_STRINGS.gallery.mute
                  : action.finger === 0
                    ? CHORD_STRINGS.gallery.openAt(action.physicalFret)
                    : CHORD_STRINGS.gallery.finger(action.finger, action.physicalFret)}
              </strong>
            </li>
          ))}
        </ol>
      </details>
    </>
  );

  return (
    <>
      <Fretboard
        tuning={settings.tuning}
        capoFret={settings.capoFret}
        startFret={diagram.startFret}
        endFret={diagram.endFret}
        handedness={settings.handedness}
        notes={diagram.notes}
        chordActions={voicing.strings}
        labelMode="note"
        rootPitchClass={chord.root}
        ariaLabel={label}
        id={id}
        compact={compact}
        {...(voicing.barre === undefined ? {} : { barre: voicing.barre })}
      />
      {compact ? (
        <details className={styles.compactDetails}>
          <summary>{CHORD_STRINGS.saved.details}</summary>
          {details}
        </details>
      ) : (
        details
      )}
    </>
  );
}
