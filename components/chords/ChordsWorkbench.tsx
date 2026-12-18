"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { useAppState } from "@/components/app/AppStateProvider";
import type {
  AccidentalPreference,
  ChordQualityId,
  KeyMode,
  PitchClass,
} from "@/lib/theory";
import {
  DEFAULT_VOICING_FILTERS,
  appendProgressionChord,
  buildSavedProgression,
  createKeyAnalysis,
  createProgressionChord,
  createRuntimeId,
  expandTemplateForKey,
  formatNoteLabel,
  moveItem,
  moveProgressionChord,
  normalizeProgressionName,
  parseProgressionLaunchQuery,
  progressionChordsFromSpecs,
  removeProgressionChord,
  replaceProgressionChord,
  selectVoicing,
  type VoicingFilters,
} from "@/lib/progressions";
import type { ProgressionChord } from "@/lib/state/types";
import { CHORD_STRINGS } from "@/lib/strings/chords";

import { ProgressionBuilder } from "./ProgressionBuilder";
import { SavedProgressions } from "./SavedProgressions";
import { VoicingGallery } from "./VoicingGallery";
import styles from "./chords.module.css";

export function ChordsWorkbench() {
  const { state, dispatch, hydrated } = useAppState();
  const [activeProgressionId, setActiveProgressionId] = useState<string>();
  const [name, setName] = useState<string>(CHORD_STRINGS.editor.newName);
  const [chords, setChords] = useState<readonly ProgressionChord[]>([]);
  const [selectedChordId, setSelectedChordId] = useState<string>();
  const [root, setRoot] = useState<PitchClass>(0);
  const [quality, setQuality] = useState<ChordQualityId>("maj");
  const [keyRoot, setKeyRoot] = useState<PitchClass>(0);
  const [keyMode, setKeyMode] = useState<KeyMode>("major");
  const [templateId, setTemplateId] = useState("I-V-vi-IV");
  const [launchPreference, setLaunchPreference] = useState<AccidentalPreference>();
  const [filters, setFilters] = useState<VoicingFilters>(DEFAULT_VOICING_FILTERS);
  const [voicingPage, setVoicingPage] = useState(1);
  const launchApplied = useRef(false);

  const accidentalPreference = launchPreference ?? state.settings.accidentalPreference;
  const effectiveSettings = useMemo(
    () => ({ ...state.settings, accidentalPreference }),
    [accidentalPreference, state.settings],
  );
  const keyAnalysis = useMemo(
    () => createKeyAnalysis(keyRoot, keyMode, accidentalPreference),
    [accidentalPreference, keyMode, keyRoot],
  );
  const activeChord = chords.find((entry) => entry.id === selectedChordId);
  const savedDraft = state.progressions.find(
    (progression) => progression.id === activeProgressionId,
  );
  const hasUnsavedChanges =
    savedDraft === undefined
      ? chords.length > 0 || name !== CHORD_STRINGS.editor.newName
      : name !== savedDraft.name ||
        JSON.stringify(chords) !== JSON.stringify(savedDraft.chords);

  useEffect(() => {
    if (!hydrated || launchApplied.current) {
      return;
    }
    launchApplied.current = true;
    const launch = parseProgressionLaunchQuery(window.location.search);
    if (!launch.ok || launch.value === undefined) {
      return;
    }
    const launchState = launch.value;
    const launchAccidentalPreference =
      launchState.accidentalPreference ?? state.settings.accidentalPreference;

    const analysis = createKeyAnalysis(
      launchState.keyRoot,
      launchState.mode,
      launchAccidentalPreference,
    );
    const expanded = expandTemplateForKey(launchState.templateId, analysis);
    if (!expanded.ok) {
      return;
    }
    const templateChords = progressionChordsFromSpecs(expanded.value);
    const first = templateChords[0];
    const templateName =
      launchState.templateId in CHORD_STRINGS.key.templates
        ? CHORD_STRINGS.key.templates[
            launchState.templateId as keyof typeof CHORD_STRINGS.key.templates
          ]
        : launchState.templateId;
    const keyName = `${formatNoteLabel(analysis.tonicSpelling)} ${
      launchState.mode === "major" ? CHORD_STRINGS.key.major : CHORD_STRINGS.key.minor
    }`;

    queueMicrotask(() => {
      setKeyRoot(launchState.keyRoot);
      setKeyMode(launchState.mode);
      setTemplateId(launchState.templateId);
      setLaunchPreference(launchState.accidentalPreference);
      setName(`${keyName} · ${templateName}`.slice(0, 80));
      setChords(templateChords);
      setSelectedChordId(first?.id);
      if (first !== undefined) {
        setRoot(first.chord.root);
        setQuality(first.chord.quality as ChordQualityId);
      }
    });
  }, [hydrated, state.settings.accidentalPreference]);

  const selectChord = (chordId: string) => {
    const chord = chords.find((entry) => entry.id === chordId);
    if (chord === undefined) {
      return;
    }
    setSelectedChordId(chordId);
    setRoot(chord.chord.root);
    setQuality(chord.chord.quality as ChordQualityId);
    setVoicingPage(1);
  };

  const addChord = () => {
    const entry = createProgressionChord(root, quality);
    setChords((current) => appendProgressionChord(current, entry));
    setSelectedChordId(entry.id);
    setVoicingPage(1);
  };

  const replaceChord = () => {
    if (selectedChordId === undefined) {
      return;
    }
    setChords((current) =>
      replaceProgressionChord(current, selectedChordId, root, quality),
    );
    setVoicingPage(1);
  };

  const moveChord = (chordId: string, direction: -1 | 1) => {
    setChords((current) => moveProgressionChord(current, chordId, direction));
  };

  const removeChord = (chordId: string) => {
    const index = chords.findIndex((entry) => entry.id === chordId);
    const next = removeProgressionChord(chords, chordId);
    setChords(next);
    if (selectedChordId === chordId) {
      const replacement = next[index] ?? next[index - 1];
      setSelectedChordId(replacement?.id);
      if (replacement !== undefined) {
        setRoot(replacement.chord.root);
        setQuality(replacement.chord.quality as ChordQualityId);
      }
    }
    setVoicingPage(1);
  };

  const startNewProgression = () => {
    setActiveProgressionId(undefined);
    setName(CHORD_STRINGS.editor.newName);
    setChords([]);
    setSelectedChordId(undefined);
    setVoicingPage(1);
  };

  const saveProgression = () => {
    const progressionId = activeProgressionId ?? createRuntimeId("progression");
    const progression = buildSavedProgression(
      progressionId,
      name,
      chords,
      effectiveSettings,
    );
    if (progression === undefined) {
      return;
    }
    dispatch({ type: "upsert-progression", progression });
    setActiveProgressionId(progressionId);
    setName(progression.name);
  };

  const selectVoicingForChord = (voicingId: string) => {
    if (selectedChordId === undefined) {
      return;
    }
    const nextChords = selectVoicing(chords, selectedChordId, voicingId);
    setChords(nextChords);

    const saved = state.progressions.find(
      (progression) => progression.id === activeProgressionId,
    );
    if (saved !== undefined) {
      const updatedAt = new Date().toISOString();
      dispatch({
        type: "upsert-progression",
        progression: {
          ...saved,
          chords: structuredClone(nextChords),
          settingsSnapshot: structuredClone(effectiveSettings),
          updatedAt,
        },
      });
    }
  };

  const reopenProgression = (progressionId: string) => {
    const progression = state.progressions.find((entry) => entry.id === progressionId);
    if (progression === undefined) {
      return;
    }
    const reopened = structuredClone(progression.chords);
    const first = reopened[0];
    setActiveProgressionId(progression.id);
    setName(progression.name);
    setChords(reopened);
    setSelectedChordId(first?.id);
    if (first !== undefined) {
      setRoot(first.chord.root);
      setQuality(first.chord.quality as ChordQualityId);
    }
    setVoicingPage(1);
    document.getElementById("chord-root")?.focus();
  };

  const renameProgression = (progressionId: string, nextName: string) => {
    const progression = state.progressions.find((entry) => entry.id === progressionId);
    const normalizedName = normalizeProgressionName(nextName);
    if (progression === undefined || normalizedName.length === 0) {
      return;
    }
    dispatch({
      type: "upsert-progression",
      progression: {
        ...progression,
        name: normalizedName,
        updatedAt: new Date().toISOString(),
      },
    });
    if (activeProgressionId === progressionId && name === progression.name) {
      setName(normalizedName);
    }
  };

  const moveSavedProgression = (progressionId: string, direction: -1 | 1) => {
    dispatch({
      type: "replace-progressions",
      progressions: moveItem(
        state.progressions,
        state.progressions.findIndex((entry) => entry.id === progressionId),
        direction,
      ),
    });
  };

  const deleteProgression = (progressionId: string) => {
    dispatch({ type: "delete-progression", progressionId });
    if (activeProgressionId === progressionId) {
      startNewProgression();
    }
  };

  const useTemplate = () => {
    const expanded = expandTemplateForKey(templateId, keyAnalysis);
    if (!expanded.ok) {
      return;
    }
    const templateChords = progressionChordsFromSpecs(expanded.value);
    const first = templateChords[0];
    const templateName =
      templateId in CHORD_STRINGS.key.templates
        ? CHORD_STRINGS.key.templates[
            templateId as keyof typeof CHORD_STRINGS.key.templates
          ]
        : templateId;
    const keyName = `${formatNoteLabel(keyAnalysis.tonicSpelling)} ${
      keyMode === "major" ? CHORD_STRINGS.key.major : CHORD_STRINGS.key.minor
    }`;
    setActiveProgressionId(undefined);
    setName(`${keyName} · ${templateName}`.slice(0, 80));
    setChords(templateChords);
    setSelectedChordId(first?.id);
    if (first !== undefined) {
      setRoot(first.chord.root);
      setQuality(first.chord.quality as ChordQualityId);
    }
    setVoicingPage(1);
  };

  const changeAccidentalPreference = (preference: AccidentalPreference) => {
    const url = new URL(window.location.href);
    if (url.searchParams.has("key")) {
      const analysis = createKeyAnalysis(keyRoot, keyMode, preference);
      const tonic = formatNoteLabel(analysis.tonicSpelling)
        .replaceAll("♯", "#")
        .replaceAll("♭", "b");
      url.searchParams.set("key", tonic);
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    }
    setLaunchPreference(undefined);
    dispatch({
      type: "update-settings",
      settings: { accidentalPreference: preference },
    });
  };

  const focusChordControls = () => {
    document.getElementById("chord-root")?.focus();
  };

  const capoLabel =
    state.settings.capoFret === 0
      ? CHORD_STRINGS.page.context.noCapo
      : `${CHORD_STRINGS.page.context.fret} ${state.settings.capoFret}`;

  return (
    <main
      className={styles.page}
      data-hydrated={hydrated}
      aria-labelledby="chords-page-title"
    >
      <header className={styles.hero}>
        <div>
          <p className={styles.eyebrow}>{CHORD_STRINGS.page.eyebrow}</p>
          <h1 id="chords-page-title">{CHORD_STRINGS.page.title}</h1>
          <p>{CHORD_STRINGS.page.description}</p>
        </div>
        <dl className={styles.instrumentContext}>
          <div>
            <dt>{CHORD_STRINGS.page.context.tuning}</dt>
            <dd>{state.settings.tuning.label}</dd>
          </div>
          <div>
            <dt>{CHORD_STRINGS.page.context.capo}</dt>
            <dd>{capoLabel}</dd>
          </div>
          <div>
            <dt>{CHORD_STRINGS.page.context.handedness}</dt>
            <dd>
              {state.settings.handedness === "left"
                ? CHORD_STRINGS.page.context.leftHanded
                : CHORD_STRINGS.page.context.rightHanded}
            </dd>
          </div>
        </dl>
      </header>

      <div className={styles.workspace}>
        <ProgressionBuilder
          name={name}
          chords={chords}
          selectedChordId={selectedChordId}
          root={root}
          quality={quality}
          keyRoot={keyRoot}
          keyMode={keyMode}
          keyAnalysis={keyAnalysis}
          templateId={templateId}
          accidentalPreference={accidentalPreference}
          saved={activeProgressionId !== undefined}
          onNameChange={setName}
          onRootChange={setRoot}
          onQualityChange={setQuality}
          onKeyRootChange={setKeyRoot}
          onKeyModeChange={setKeyMode}
          onTemplateChange={setTemplateId}
          onAccidentalPreferenceChange={changeAccidentalPreference}
          onAdd={addChord}
          onReplace={replaceChord}
          onSelect={selectChord}
          onMove={moveChord}
          onRemove={removeChord}
          onSave={saveProgression}
          onNew={startNewProgression}
          onUseTemplate={useTemplate}
        />

        <VoicingGallery
          activeChord={activeChord}
          settings={effectiveSettings}
          filters={filters}
          page={voicingPage}
          onFiltersChange={setFilters}
          onPageChange={setVoicingPage}
          onSelect={selectVoicingForChord}
          onEditChord={focusChordControls}
        />
      </div>

      <SavedProgressions
        progressions={state.progressions}
        activeProgressionId={activeProgressionId}
        accidentalPreference={accidentalPreference}
        settings={effectiveSettings}
        hasUnsavedChanges={hasUnsavedChanges}
        onEdit={reopenProgression}
        onRename={renameProgression}
        onMove={moveSavedProgression}
        onDelete={deleteProgression}
      />
    </main>
  );
}
