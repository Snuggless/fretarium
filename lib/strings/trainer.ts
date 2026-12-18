import type { Note, Tuning } from "@/lib/theory";
import type {
  TrainerAccidentalPolicy,
  TrainerModelFailureCode,
  TrainerMode,
  TrainerPosition,
  TrainerQuestion,
} from "@/lib/trainer/model";
import { FRETBOARD_STRINGS } from "@/lib/strings/fretboard";

export const TRAINER_STRINGS = {
  metadata: {
    title: "Guitar Note Trainer",
    description:
      "Practice guitar note recall on the physical fretboard with keyboard-friendly quizzes. No audio, microphone, or account required.",
  },
  eyebrow: "Fretboard recall · local progress",
  title: "Put every note under your fingers.",
  lead: "Choose a drill, shape its neck window, and answer directly on the fretboard—or by name.",
  privacy: {
    title: "No audio. No microphone.",
    statement:
      "The trainer plays no sound and never requests microphone access. Every answer stays in this browser.",
  },
  designContract: {
    thesis:
      "Fretarium's trainer is a focused instrument bench, not a gamified quiz card.",
    ownWorld:
      "Paper controls, walnut fretboard framing, brass targets, and explicit answer shapes extend the incumbent workbench.",
    story:
      "A guitarist configures a repeatable physical-neck drill, answers by touch or keyboard, and reads an honest local score.",
    firstViewport:
      "A compact promise leads into mode controls, the active prompt, and an immediately operable fretboard.",
    form: "Brief-pinned operate surface inside the approved workbench; no concept seed because the product and interaction are prescribed.",
  },
  modes: {
    label: "Practice mode",
    options: [
      {
        id: "find-note-on-string",
        label: "Find on a string",
        description: "Locate a named note on one selected string.",
      },
      {
        id: "name-highlighted-note",
        label: "Name the highlight",
        description: "Identify the note marked on the neck.",
      },
      {
        id: "find-all-instances",
        label: "Find every instance",
        description: "Select every matching physical position.",
      },
    ] satisfies readonly {
      readonly id: TrainerMode;
      readonly label: string;
      readonly description: string;
    }[],
  },
  configuration: {
    title: "Shape the drill",
    strings: "Physical strings",
    stringsHelp: "String 1 is the physical low string shown at the top.",
    range: "Playable fret range",
    startFret: "From fret",
    endFret: "To fret",
    accidentalPolicy: "Accidental policy",
    natural: "Naturals only",
    naturalDetail: "Ask for notes without sharps or flats.",
    all: "All notes",
    allDetail: "Include accidentals using the app spelling preference.",
    preferenceSharp: "Spelling follows your sharps preference.",
    preferenceFlat: "Spelling follows your flats preference.",
    configSummary: "Question configuration",
  },
  question: {
    label: "Current question",
    findOnString: "Find this note on the named physical string.",
    nameHighlight: "Name the highlighted note.",
    findAll: "Select every occurrence of this note in the configured range.",
    noAnswer: "Choose an answer before checking.",
    keyboard:
      "Use Tab to focus a fret and Enter or Space to select it. In every-instance mode, select each matching location.",
    board: "Trainer fretboard",
    check: "Check answer",
    next: "New question",
    selection: "Selected positions",
    selectionEmpty: "No positions selected.",
    answerChoice: "Choose the note name",
  },
  feedback: {
    selected: "Selected",
    correctAnswer: "Correct answer",
    selectedShape: FRETBOARD_STRINGS.marker.selected.symbol,
    correctShape: FRETBOARD_STRINGS.marker.correct.symbol,
    incorrectShape: FRETBOARD_STRINGS.marker.incorrect.symbol,
    correct: "Correct",
    incorrect: "Not yet—compare the marked locations.",
    correctChoiceBadge: `${FRETBOARD_STRINGS.marker.correct.symbol} Correct`,
    selectedCorrectBadge: `${FRETBOARD_STRINGS.marker.selected.symbol} ${FRETBOARD_STRINGS.marker.correct.symbol} Selected and correct`,
    selectedIncorrectBadge: `${FRETBOARD_STRINGS.marker.selected.symbol} ${FRETBOARD_STRINGS.marker.incorrect.symbol} Selected, not correct`,
    shapeKey: `Answer shapes: ${FRETBOARD_STRINGS.marker.selected.symbol} ${FRETBOARD_STRINGS.marker.selected.label}, ${FRETBOARD_STRINGS.marker.correct.symbol} ${FRETBOARD_STRINGS.marker.correct.label}, ${FRETBOARD_STRINGS.marker.incorrect.symbol} ${FRETBOARD_STRINGS.marker.incorrect.label}.`,
  },
  statistics: {
    title: "Practice record",
    summaryLabel: "Score summary",
    score: "Score",
    attempts: "Attempts",
    correct: "Correct",
    accuracy: "Correct rate",
    currentStreak: "Current streak",
    bestStreak: "Best streak",
    noAttempts: "No attempts yet.",
    reset: "Reset trainer progress",
    resetTitle: "Reset only trainer progress?",
    resetWarning:
      "This sets attempts, correct answers, rate, and streaks to zero. Settings and saved progressions will not change.",
    cancel: "Keep progress",
    confirm: "Yes, reset trainer",
    resetComplete: "Trainer progress was reset. Settings and progressions were kept.",
  },
  errors: {
    "no-selected-strings":
      "Choose at least one physical string to generate a question.",
    "no-eligible-positions":
      "This combination has no eligible notes. Widen the range, select another string, or include all notes.",
    "invalid-theory-context":
      "The current tuning or capo cannot generate a valid trainer question. Check the instrument settings.",
  },
} as const;

const ACCIDENTAL_MARKS = {
  natural: "",
  sharp: "♯",
  flat: "♭",
} as const;

export function formatTrainerNote(note: Note): string {
  return `${note.letter}${ACCIDENTAL_MARKS[note.accidental]}`;
}

export function trainerStringLabel(tuning: Tuning, stringIndex: number): string {
  const note = tuning.strings[stringIndex]?.spelling;
  const openNote = note === undefined ? "" : ` · ${formatTrainerNote(note)}`;
  return `Physical string ${stringIndex + 1}${openNote}`;
}

export function trainerAccidentalPolicyDetail(policy: TrainerAccidentalPolicy): string {
  return policy === "natural"
    ? TRAINER_STRINGS.configuration.naturalDetail
    : TRAINER_STRINGS.configuration.allDetail;
}

export function trainerQuestionPrompt(question: TrainerQuestion): string {
  const target = formatTrainerNote(question.targetSpelling);
  if (question.mode === "find-note-on-string") {
    return `Find ${target} on physical string ${question.targetStringIndex + 1}.`;
  }
  if (question.mode === "find-all-instances") {
    return `Find every ${target} in the configured neck range.`;
  }
  return `Name the highlighted note on physical string ${question.highlightedPosition.stringIndex + 1}.`;
}

export function trainerQuestionInstructions(question: TrainerQuestion): string {
  if (question.mode === "find-note-on-string") {
    return TRAINER_STRINGS.question.findOnString;
  }
  if (question.mode === "find-all-instances") {
    return TRAINER_STRINGS.question.findAll;
  }
  return TRAINER_STRINGS.question.nameHighlight;
}

export function trainerRangeLabel(startFret: number, endFret: number): string {
  return `Physical frets ${startFret}–${endFret}`;
}

export function trainerPositionLabel(
  position: TrainerPosition,
  includeNote = false,
): string {
  const note = includeNote ? `, ${formatTrainerNote(position.spelling)}` : "";
  return `String ${position.stringIndex + 1}, fret ${position.fret}${note}`;
}

export function trainerSelectionCount(count: number): string {
  return count === 1 ? "1 position selected" : `${count} positions selected`;
}

export function trainerFeedbackMessage(correct: boolean): string {
  return correct
    ? TRAINER_STRINGS.feedback.correct
    : TRAINER_STRINGS.feedback.incorrect;
}

export function trainerScoreText(correct: number, attempts: number): string {
  return `${correct} / ${attempts}`;
}

export function trainerRateText(rate: number): string {
  return `${rate}%`;
}

export function trainerSummaryText(
  statistics: {
    readonly attempts: number;
    readonly correct: number;
    readonly currentStreak: number;
    readonly bestStreak: number;
  },
  rate: number,
): string {
  return `Score ${statistics.correct} of ${statistics.attempts}. Correct rate ${rate} percent. Current streak ${statistics.currentStreak}. Best streak ${statistics.bestStreak}.`;
}

export function trainerPositionList(
  positions: readonly TrainerPosition[],
  includeNotes = true,
): string {
  return positions.length === 0
    ? TRAINER_STRINGS.question.selectionEmpty
    : positions
        .map((position) => trainerPositionLabel(position, includeNotes))
        .join("; ");
}

export function trainerGenerationError(code: TrainerModelFailureCode): string {
  return TRAINER_STRINGS.errors[code];
}
