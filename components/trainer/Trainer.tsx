"use client";

import { useMemo, useRef, useState } from "react";

import { Fretboard, type FretboardStateMarker } from "@/components/fretboard/Fretboard";
import { useAppState } from "@/components/app/AppStateProvider";
import type { FretboardNote } from "@/lib/theory";
import {
  accuracyRate,
  advanceTrainerSeed,
  DEFAULT_TRAINER_SEED,
  evaluateTrainerAnswer,
  findTrainerPosition,
  generateTrainerQuestion,
  getTrainerPitchChoices,
  normalizeTrainerQuizConfig,
  type TrainerAccidentalPolicy,
  type TrainerMode,
  type TrainerPosition,
  type TrainerQuestion,
  type TrainerQuizConfig,
} from "@/lib/trainer/model";
import type { PitchClass, Tuning } from "@/lib/theory";
import {
  formatTrainerNote,
  TRAINER_STRINGS,
  trainerAccidentalPolicyDetail,
  trainerFeedbackMessage,
  trainerGenerationError,
  trainerPositionList,
  trainerQuestionInstructions,
  trainerQuestionPrompt,
  trainerRangeLabel,
  trainerRateText,
  trainerScoreText,
  trainerSelectionCount,
  trainerStringLabel,
  trainerSummaryText,
} from "@/lib/strings/trainer";

import styles from "./Trainer.module.css";

const DESIGN_CONTRACT = Object.entries(TRAINER_STRINGS.designContract)
  .map(([key, value]) => `${key.toUpperCase()}: ${value}`)
  .join(" ");

interface TrainerProps {
  readonly initialSeed?: number;
}

function withoutPosition(
  ids: readonly string[],
  positionId: string,
): readonly string[] {
  return ids.filter((id) => id !== positionId);
}

function modeName(mode: TrainerMode): string {
  return (
    TRAINER_STRINGS.modes.options.find((option) => option.id === mode)?.label ?? mode
  );
}

function optionStatus(
  pitchClass: PitchClass,
  selectedPitchClass: PitchClass | null,
  targetPitchClass: PitchClass,
  submitted: boolean,
): string | undefined {
  if (!submitted) {
    return undefined;
  }
  const selected = selectedPitchClass === pitchClass;
  const correct = targetPitchClass === pitchClass;
  if (selected && correct) {
    return TRAINER_STRINGS.feedback.selectedCorrectBadge;
  }
  if (selected) {
    return TRAINER_STRINGS.feedback.selectedIncorrectBadge;
  }
  return correct ? TRAINER_STRINGS.feedback.correctChoiceBadge : undefined;
}

function markerStates(
  question: TrainerQuestion,
  selectedPositionIds: readonly string[],
  selectedPitchClass: PitchClass | null,
  submitted: boolean,
): readonly FretboardStateMarker[] {
  const selectedIds = new Set(selectedPositionIds);
  const correctIds = new Set(question.correctPositionIds);

  if (question.mode === "name-highlighted-note") {
    const state = submitted
      ? selectedPitchClass === question.targetPitchClass
        ? "correct"
        : "incorrect"
      : "selected";
    return [
      {
        stringIndex: question.highlightedPosition.stringIndex,
        fret: question.highlightedPosition.fret,
        state,
      },
    ];
  }

  const markers: FretboardStateMarker[] = [];
  for (const position of question.candidatePositions) {
    if (submitted) {
      if (selectedIds.has(position.id) && !correctIds.has(position.id)) {
        markers.push({
          stringIndex: position.stringIndex,
          fret: position.fret,
          state: "incorrect",
        });
      }
      if (correctIds.has(position.id)) {
        markers.push({
          stringIndex: position.stringIndex,
          fret: position.fret,
          state: "correct",
        });
      }
      continue;
    }
    if (selectedIds.has(position.id)) {
      markers.push({
        stringIndex: position.stringIndex,
        fret: position.fret,
        state: "selected",
      });
    }
  }
  return markers;
}

function TrainerScore({
  statistics,
  resetPending,
  resetComplete,
  onRequestReset,
  onCancelReset,
  onConfirmReset,
}: {
  readonly statistics: {
    readonly attempts: number;
    readonly correct: number;
    readonly currentStreak: number;
    readonly bestStreak: number;
  };
  readonly resetPending: boolean;
  readonly resetComplete: boolean;
  readonly onRequestReset: () => void;
  readonly onCancelReset: () => void;
  readonly onConfirmReset: () => void;
}) {
  const rate = accuracyRate(statistics);
  const cells = [
    [
      TRAINER_STRINGS.statistics.score,
      trainerScoreText(statistics.correct, statistics.attempts),
    ],
    [TRAINER_STRINGS.statistics.attempts, String(statistics.attempts)],
    [TRAINER_STRINGS.statistics.correct, String(statistics.correct)],
    [TRAINER_STRINGS.statistics.accuracy, trainerRateText(rate)],
    [TRAINER_STRINGS.statistics.currentStreak, String(statistics.currentStreak)],
    [TRAINER_STRINGS.statistics.bestStreak, String(statistics.bestStreak)],
  ] as const;

  return (
    <aside className={styles.scoreRail} aria-labelledby="trainer-score-title">
      <div className={styles.scoreHeader}>
        <h2 id="trainer-score-title">{TRAINER_STRINGS.statistics.title}</h2>
        <p>{TRAINER_STRINGS.statistics.summaryLabel}</p>
      </div>
      <section
        className={styles.scoreSummary}
        aria-label={TRAINER_STRINGS.statistics.summaryLabel}
        aria-live="polite"
        aria-atomic="true"
      >
        <p className="visually-hidden">{trainerSummaryText(statistics, rate)}</p>
        <dl className={styles.statGrid}>
          {cells.map(([label, value]) => (
            <div className={styles.stat} key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {!resetPending ? (
        <button
          className={`button button-quiet ${styles.resetButton}`}
          type="button"
          onClick={onRequestReset}
        >
          {TRAINER_STRINGS.statistics.reset}
        </button>
      ) : (
        <section
          className={styles.resetConfirm}
          role="group"
          aria-labelledby="trainer-reset-title"
          aria-describedby="trainer-reset-warning"
        >
          <h3 id="trainer-reset-title">{TRAINER_STRINGS.statistics.resetTitle}</h3>
          <p id="trainer-reset-warning">{TRAINER_STRINGS.statistics.resetWarning}</p>
          <div className={styles.resetActions}>
            <button
              className="button button-primary"
              type="button"
              onClick={onConfirmReset}
            >
              {TRAINER_STRINGS.statistics.confirm}
            </button>
            <button
              className="button button-quiet"
              type="button"
              onClick={onCancelReset}
            >
              {TRAINER_STRINGS.statistics.cancel}
            </button>
          </div>
        </section>
      )}

      {resetComplete && (
        <p className={styles.resetComplete} role="status">
          {TRAINER_STRINGS.statistics.resetComplete}
        </p>
      )}
    </aside>
  );
}

function TrainerFeedback({
  question,
  selectedPositionIds,
  selectedPitchClass,
  accidentalPreference,
  correct,
}: {
  readonly question: TrainerQuestion;
  readonly selectedPositionIds: readonly string[];
  readonly selectedPitchClass: PitchClass | null;
  readonly accidentalPreference: "sharp" | "flat";
  readonly correct: boolean;
}) {
  const selectedPositions = selectedPositionIds
    .map((id) => findTrainerPosition(question, id))
    .filter((position): position is TrainerPosition => position !== undefined);
  const correctPositions = question.correctPositionIds
    .map((id) => findTrainerPosition(question, id))
    .filter((position): position is TrainerPosition => position !== undefined);
  const selectedName =
    selectedPitchClass === null
      ? ""
      : formatTrainerNote(
          getTrainerPitchChoices("all", accidentalPreference).find(
            (choice) => choice.pitchClass === selectedPitchClass,
          )?.spelling ?? {
            letter: "C",
            accidental: "natural",
          },
        );
  const correctName = formatTrainerNote(question.targetSpelling);

  return (
    <section
      className={styles.feedback}
      data-correct={correct || undefined}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <h3>
        <span aria-hidden="true">
          {correct
            ? TRAINER_STRINGS.feedback.correctShape
            : TRAINER_STRINGS.feedback.incorrectShape}
        </span>{" "}
        {trainerFeedbackMessage(correct)}
      </h3>
      <dl className={styles.feedbackGrid}>
        <div>
          <dt>
            <span aria-hidden="true">{TRAINER_STRINGS.feedback.selectedShape}</span>{" "}
            {TRAINER_STRINGS.feedback.selected}
          </dt>
          <dd>
            {question.mode === "name-highlighted-note"
              ? selectedName
              : trainerPositionList(selectedPositions)}
          </dd>
        </div>
        <div>
          <dt>
            <span aria-hidden="true">{TRAINER_STRINGS.feedback.correctShape}</span>{" "}
            {TRAINER_STRINGS.feedback.correctAnswer}
          </dt>
          <dd>
            {question.mode === "name-highlighted-note"
              ? correctName
              : trainerPositionList(correctPositions)}
          </dd>
        </div>
      </dl>
    </section>
  );
}

export function Trainer({ initialSeed = DEFAULT_TRAINER_SEED }: TrainerProps) {
  const { state, dispatch } = useAppState();
  const [mode, setMode] = useState<TrainerMode>("find-note-on-string");
  const [stringIndexes, setStringIndexes] = useState<readonly number[]>(() =>
    state.settings.tuning.strings.map((_, index) => index),
  );
  const [startFret, setStartFret] = useState(state.settings.capoFret);
  const [endFret, setEndFret] = useState(() => Math.max(state.settings.capoFret, 12));
  const [accidentalPolicy, setAccidentalPolicy] =
    useState<TrainerAccidentalPolicy>("natural");
  const [seed, setSeed] = useState(initialSeed);
  const [selectedPositionIds, setSelectedPositionIds] = useState<readonly string[]>([]);
  const [selectedPitchClass, setSelectedPitchClass] = useState<PitchClass | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [resetPending, setResetPending] = useState(false);
  const [resetComplete, setResetComplete] = useState(false);
  const submittedQuestion = useRef<string | null>(null);

  const context = useMemo(
    () => ({
      tuning: state.settings.tuning,
      capoFret: state.settings.capoFret,
      accidentalPreference: state.settings.accidentalPreference,
    }),
    [
      state.settings.accidentalPreference,
      state.settings.capoFret,
      state.settings.tuning,
    ],
  );
  const rawConfig = useMemo<TrainerQuizConfig>(
    () => ({
      mode,
      stringIndexes,
      startFret,
      endFret,
      accidentalPolicy,
    }),
    [accidentalPolicy, endFret, mode, startFret, stringIndexes],
  );
  const config = useMemo(
    () => normalizeTrainerQuizConfig(rawConfig, context),
    [context, rawConfig],
  );
  const questionResult = useMemo(
    () => generateTrainerQuestion(config, context, seed),
    [config, context, seed],
  );
  const question = questionResult.ok ? questionResult.value : null;
  const pitchChoices = useMemo(
    () =>
      getTrainerPitchChoices(
        config.accidentalPolicy,
        state.settings.accidentalPreference,
      ),
    [config.accidentalPolicy, state.settings.accidentalPreference],
  );
  const evaluation =
    submitted && question !== null
      ? evaluateTrainerAnswer(
          question,
          question.mode === "name-highlighted-note"
            ? { kind: "note", pitchClass: selectedPitchClass ?? 0 }
            : { kind: "positions", positionIds: selectedPositionIds },
        )
      : null;

  const clearAnswer = () => {
    setSelectedPositionIds([]);
    setSelectedPitchClass(null);
    setSubmitted(false);
    setResetComplete(false);
    submittedQuestion.current = null;
  };

  const requestNewQuestion = () => {
    clearAnswer();
    setSeed((current) => advanceTrainerSeed(current));
  };

  const selectMode = (nextMode: TrainerMode) => {
    clearAnswer();
    setMode(nextMode);
  };

  const toggleString = (stringIndex: number) => {
    clearAnswer();
    setStringIndexes((current) => {
      if (current.includes(stringIndex)) {
        return current.length === 1
          ? current
          : current.filter((index) => index !== stringIndex);
      }
      return [...current, stringIndex].toSorted((left, right) => left - right);
    });
  };

  const selectPosition = (note: FretboardNote) => {
    if (question === null || submitted) {
      return;
    }
    const position = question.candidatePositions.find(
      (candidate) =>
        candidate.stringIndex === note.stringIndex && candidate.fret === note.fret,
    );
    if (position === undefined) {
      return;
    }
    setResetComplete(false);
    if (question.mode === "find-note-on-string") {
      setSelectedPositionIds([position.id]);
      return;
    }
    if (question.mode === "find-all-instances") {
      setSelectedPositionIds((current) =>
        current.includes(position.id)
          ? withoutPosition(current, position.id)
          : [...current, position.id],
      );
    }
  };

  const submitAnswer = () => {
    if (
      question === null ||
      submittedQuestion.current === question.id ||
      (question.mode === "name-highlighted-note"
        ? selectedPitchClass === null
        : selectedPositionIds.length === 0)
    ) {
      return;
    }
    const answer =
      question.mode === "name-highlighted-note"
        ? {
            kind: "note" as const,
            pitchClass: selectedPitchClass ?? 0,
          }
        : {
            kind: "positions" as const,
            positionIds: selectedPositionIds,
          };
    const result = evaluateTrainerAnswer(question, answer);
    submittedQuestion.current = question.id;
    setSubmitted(true);
    setResetComplete(false);
    dispatch({
      type: "record-trainer-answer",
      correct: result.correct,
      updatedAt: new Date().toISOString(),
    });
  };

  const confirmReset = () => {
    dispatch({
      type: "reset-trainer",
      updatedAt: new Date().toISOString(),
    });
    setResetPending(false);
    setResetComplete(true);
    setSelectedPositionIds([]);
    setSelectedPitchClass(null);
    setSubmitted(false);
    submittedQuestion.current = null;
    setSeed((current) => advanceTrainerSeed(current));
  };

  const states =
    question === null
      ? []
      : markerStates(question, selectedPositionIds, selectedPitchClass, submitted);
  const selectedPositions =
    question === null
      ? []
      : selectedPositionIds
          .map((id) => findTrainerPosition(question, id))
          .filter((position): position is TrainerPosition => position !== undefined);
  const hasAnswer =
    question?.mode === "name-highlighted-note"
      ? selectedPitchClass !== null
      : selectedPositionIds.length > 0;

  return (
    <main className={styles.page}>
      <span
        className={styles.designContract}
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: `<!-- ${DESIGN_CONTRACT} -->` }}
      />

      <header className={styles.intro}>
        <div>
          <h1>{TRAINER_STRINGS.title}</h1>
          <p className={styles.lead}>{TRAINER_STRINGS.lead}</p>
        </div>
        <aside className={styles.noAudio} aria-labelledby="trainer-privacy-title">
          <strong id="trainer-privacy-title">{TRAINER_STRINGS.privacy.title}</strong>
          <p>{TRAINER_STRINGS.privacy.statement}</p>
        </aside>
      </header>

      <section className={styles.modeSection} aria-labelledby="trainer-mode-label">
        <h2 id="trainer-mode-label">{TRAINER_STRINGS.modes.label}</h2>
        <div className={styles.modeGrid}>
          {TRAINER_STRINGS.modes.options.map((option) => (
            <button
              className={styles.modeButton}
              data-active={mode === option.id || undefined}
              type="button"
              aria-pressed={mode === option.id}
              onClick={() => selectMode(option.id)}
              key={option.id}
            >
              <span>{option.label}</span>
              <small>{option.description}</small>
            </button>
          ))}
        </div>
      </section>

      <div className={styles.workspace}>
        <div className={styles.practiceBench}>
          <fieldset className={styles.configuration}>
            <legend>{TRAINER_STRINGS.configuration.title}</legend>
            <div className={styles.stringField}>
              <p className={styles.fieldTitle}>
                {TRAINER_STRINGS.configuration.strings}
              </p>
              <div className={styles.stringGrid}>
                {state.settings.tuning.strings.map((_, stringIndex) => (
                  <label className={styles.stringOption} key={stringIndex}>
                    <input
                      type="checkbox"
                      checked={config.stringIndexes.includes(stringIndex)}
                      disabled={
                        config.stringIndexes.length === 1 &&
                        config.stringIndexes.includes(stringIndex)
                      }
                      onChange={() => toggleString(stringIndex)}
                    />
                    <span>
                      {trainerStringLabel(state.settings.tuning as Tuning, stringIndex)}
                    </span>
                  </label>
                ))}
              </div>
              <p className={styles.fieldHelp}>
                {TRAINER_STRINGS.configuration.stringsHelp}
              </p>
            </div>

            <div className={styles.configFields}>
              <div className={styles.rangeFields}>
                <label>
                  <span>{TRAINER_STRINGS.configuration.startFret}</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={state.settings.capoFret}
                    max={24}
                    value={config.startFret}
                    onChange={(event) => {
                      clearAnswer();
                      const next = Number(event.currentTarget.value);
                      setStartFret(next);
                      setEndFret((current) => Math.max(current, next));
                    }}
                  />
                </label>
                <label>
                  <span>{TRAINER_STRINGS.configuration.endFret}</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={config.startFret}
                    max={24}
                    value={config.endFret}
                    onChange={(event) => {
                      clearAnswer();
                      setEndFret(Number(event.currentTarget.value));
                    }}
                  />
                </label>
                <p>{trainerRangeLabel(config.startFret, config.endFret)}</p>
              </div>

              <label className={styles.policyField}>
                <span>{TRAINER_STRINGS.configuration.accidentalPolicy}</span>
                <select
                  value={config.accidentalPolicy}
                  onChange={(event) => {
                    clearAnswer();
                    setAccidentalPolicy(
                      event.currentTarget.value as TrainerAccidentalPolicy,
                    );
                  }}
                >
                  <option value="natural">
                    {TRAINER_STRINGS.configuration.natural}
                  </option>
                  <option value="all">{TRAINER_STRINGS.configuration.all}</option>
                </select>
                <small>{trainerAccidentalPolicyDetail(config.accidentalPolicy)}</small>
                <small>
                  {state.settings.accidentalPreference === "sharp"
                    ? TRAINER_STRINGS.configuration.preferenceSharp
                    : TRAINER_STRINGS.configuration.preferenceFlat}
                </small>
              </label>
            </div>
          </fieldset>

          {question === null ? (
            <section className={styles.emptyState} role="alert">
              <h2>{modeName(mode)}</h2>
              <p>
                {questionResult.ok
                  ? TRAINER_STRINGS.errors["no-eligible-positions"]
                  : trainerGenerationError(questionResult.code)}
              </p>
            </section>
          ) : (
            <section
              className={styles.question}
              aria-labelledby="trainer-question-heading"
              data-testid="trainer-question"
            >
              <header className={styles.questionHeader}>
                <p>{modeName(question.mode)}</p>
                <h2 id="trainer-question-heading" data-testid="trainer-question-prompt">
                  {trainerQuestionPrompt(question)}
                </h2>
                <span>{trainerQuestionInstructions(question)}</span>
              </header>

              {question.mode === "name-highlighted-note" ? (
                <div
                  className={styles.answerChoices}
                  role="group"
                  aria-labelledby="note-answer-label"
                >
                  <h3 id="note-answer-label">
                    {TRAINER_STRINGS.question.answerChoice}
                  </h3>
                  <div className={styles.noteGrid}>
                    {pitchChoices.map((choice) => {
                      const selected = selectedPitchClass === choice.pitchClass;
                      const status = optionStatus(
                        choice.pitchClass,
                        selectedPitchClass,
                        question.targetPitchClass,
                        submitted,
                      );
                      return (
                        <button
                          className={styles.noteChoice}
                          data-selected={selected || undefined}
                          data-status={status}
                          type="button"
                          aria-pressed={selected}
                          disabled={submitted}
                          onClick={() => {
                            setResetComplete(false);
                            setSelectedPitchClass(choice.pitchClass);
                          }}
                          key={choice.pitchClass}
                        >
                          <strong>{formatTrainerNote(choice.spelling)}</strong>
                          {status && <small>{status}</small>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className={styles.selectionSummary} aria-live="polite">
                  <strong>{TRAINER_STRINGS.question.selection}</strong>
                  <span>{trainerSelectionCount(selectedPositionIds.length)}</span>
                  <p>{trainerPositionList(selectedPositions, false)}</p>
                </div>
              )}

              <div className={styles.board}>
                <Fretboard
                  tuning={state.settings.tuning}
                  capoFret={state.settings.capoFret}
                  startFret={config.startFret}
                  endFret={config.endFret}
                  handedness={state.settings.handedness}
                  notes={question.candidatePositions}
                  labelMode="none"
                  rootPitchClass={-1}
                  ariaLabel={`${TRAINER_STRINGS.question.board}: ${trainerQuestionPrompt(
                    question,
                  )}`}
                  id="trainer-fretboard"
                  states={states}
                  {...(question.mode !== "name-highlighted-note" && !submitted
                    ? { onNoteSelect: selectPosition }
                    : {})}
                />
              </div>

              <p className={styles.boardHelp}>{TRAINER_STRINGS.question.keyboard}</p>
              <p className={styles.shapeKey}>{TRAINER_STRINGS.feedback.shapeKey}</p>

              {evaluation && (
                <TrainerFeedback
                  question={question}
                  selectedPositionIds={selectedPositionIds}
                  selectedPitchClass={selectedPitchClass}
                  accidentalPreference={state.settings.accidentalPreference}
                  correct={evaluation.correct}
                />
              )}

              <div className={styles.questionActions}>
                {!submitted ? (
                  <button
                    className="button button-primary"
                    type="button"
                    disabled={!hasAnswer}
                    onClick={submitAnswer}
                  >
                    {TRAINER_STRINGS.question.check}
                  </button>
                ) : (
                  <button
                    className="button button-primary"
                    type="button"
                    onClick={requestNewQuestion}
                  >
                    {TRAINER_STRINGS.question.next}
                  </button>
                )}
                {!submitted && hasAnswer && (
                  <span className={styles.answerReady}>
                    {trainerSelectionCount(
                      question.mode === "name-highlighted-note"
                        ? 1
                        : selectedPositionIds.length,
                    )}
                  </span>
                )}
              </div>
            </section>
          )}
        </div>

        <TrainerScore
          statistics={state.trainer}
          resetPending={resetPending}
          resetComplete={resetComplete}
          onRequestReset={() => {
            setResetPending(true);
            setResetComplete(false);
          }}
          onCancelReset={() => setResetPending(false)}
          onConfirmReset={confirmReset}
        />
      </div>
    </main>
  );
}
