export type PitchClass = number;
export type Accidental = "natural" | "sharp" | "flat";
export type AccidentalPreference = "sharp" | "flat";
export type Handedness = "left" | "right";
export type Letter = "A" | "B" | "C" | "D" | "E" | "F" | "G";
export type KeyMode = "major" | "minor";

export interface Note {
  readonly letter: Letter;
  readonly accidental: Accidental;
  readonly octave?: number | undefined;
}

export interface NoteEvent {
  readonly pitchClass: PitchClass;
  readonly octave?: number | undefined;
  readonly spelling: Note;
}

export interface Tuning {
  readonly id: string;
  readonly label: string;
  readonly strings: readonly NoteEvent[];
}

export type TheoryErrorCode =
  | "invalid-input"
  | "out-of-range"
  | "unsupported-definition"
  | "unsupported-combination"
  | "no-result";

export interface TheoryError {
  readonly code: TheoryErrorCode;
  readonly field: string;
  readonly message: string;
}

export type TheoryResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly errors: readonly TheoryError[] };

export interface FretboardContext {
  readonly tuning: Tuning;
  readonly capoFret: number;
  readonly handedness: Handedness;
  readonly maxFret: number;
  readonly accidentalPreference: AccidentalPreference;
}

export type ChordQualityId =
  | "maj"
  | "min"
  | "5"
  | "7"
  | "maj7"
  | "m7"
  | "dim"
  | "dim7"
  | "m7b5"
  | "aug"
  | "sus2"
  | "sus4"
  | "add9"
  | "6"
  | "m6"
  | "9"
  | "maj9"
  | "m9";

export interface ChordQuality {
  readonly id: ChordQualityId;
  readonly displayName: string;
  readonly intervals: readonly number[];
  readonly requiredIntervals: readonly number[];
}

export interface ChordSpec {
  readonly id: string;
  readonly root: PitchClass;
  readonly quality: ChordQualityId | (string & {});
  readonly preferredSpelling?: Note | undefined;
}

export type StringAction =
  | { readonly kind: "muted" }
  | {
      readonly kind: "note";
      readonly physicalFret: number;
      readonly finger: 0 | 1 | 2 | 3 | 4;
    };

export interface Barre {
  readonly fret: number;
  readonly fromPhysicalString: number;
  readonly toPhysicalString: number;
  readonly finger: 1;
}

export interface VoicingDifficulty {
  readonly score: number;
  readonly level: "easy" | "medium" | "hard";
  readonly reasons: readonly string[];
}

export interface ChordVoicing {
  readonly id: string;
  readonly chordId: string;
  readonly strings: readonly StringAction[];
  readonly barre?: Barre | undefined;
  readonly baseFret: number;
  readonly lowestFret: number;
  readonly highestFret: number;
  readonly fretSpan: number;
  readonly soundedStrings: number;
  readonly openStrings: number;
  readonly mutedStrings: number;
  readonly pitchClasses: readonly PitchClass[];
  readonly soundedPitchClasses: readonly PitchClass[];
  readonly bassPitchClass: PitchClass;
  readonly difficulty: VoicingDifficulty;
}

export interface VoicingConstraints {
  readonly maxFret: number;
  readonly maxFretSpan: number;
  readonly maxFingers: 1 | 2 | 3 | 4;
  readonly minimumSoundedStrings: number;
}

export type CagedShape = "C" | "A" | "G" | "E" | "D";

export type ScalePositionSystem = "five-box" | "degree-per-position" | "3nps" | "caged";

export interface ScaleDefinition {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly intervals: readonly number[];
  readonly positionSystem: ScalePositionSystem;
  readonly parentPentatonicId?: string | undefined;
  readonly modeDegreeIndex?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | undefined;
}

export interface FretboardNote {
  readonly stringIndex: number;
  readonly fret: number;
  readonly pitchClass: PitchClass;
  readonly spelling: Note;
  readonly interval: number;
  readonly scaleDegree: number;
  readonly isRoot: boolean;
}

export interface ScalePosition {
  readonly id: string;
  readonly number: number;
  readonly system: ScalePositionSystem;
  readonly patternId: string;
  readonly startFret: number;
  readonly endFret: number;
  readonly requestedStartFret: number;
  readonly requestedEndFret: number;
  readonly clipped: boolean;
  readonly anchorStringIndex: number;
  readonly anchorFret: number;
  readonly anchorDegreeIndex: number;
  readonly anchorPitchClass: PitchClass;
  readonly handPositionFret: number;
  readonly upperStringShiftFret?: number | undefined;
  readonly modalContext?:
    | {
        readonly modeDegree: number;
        readonly parentMajorRoot: PitchClass;
        readonly parentPositionNumber?: number | undefined;
      }
    | undefined;
  readonly notes: readonly FretboardNote[];
}

export interface DiatonicChord {
  readonly chord: ChordSpec;
  readonly romanNumeral: string;
  readonly degree: number;
  readonly rootSpelling: Note;
}

export interface KeySignature {
  readonly sharps: number;
  readonly flats: number;
}

export interface KeyAnalysis {
  readonly tonic: PitchClass;
  readonly mode: KeyMode;
  readonly relativeTonic: PitchClass;
  readonly tonicSpelling: Note;
  readonly relativeSpelling: Note;
  readonly signature: KeySignature;
  readonly scalePitchClasses: readonly PitchClass[];
  readonly scaleSpellings: readonly Note[];
  readonly diatonicChords: readonly DiatonicChord[];
}

export interface ProgressionTemplate {
  readonly id: string;
  readonly name: string;
  readonly degreeIndexes: readonly number[];
  readonly qualityOverride?: ChordQualityId | undefined;
}

export interface CircleEntry {
  readonly major: KeyAnalysis;
  readonly minor: KeyAnalysis;
  readonly position: number;
}

export function theorySuccess<T>(value: T): TheoryResult<T> {
  return Object.freeze({ ok: true, value });
}

export function theoryFailure<T>(errors: readonly TheoryError[]): TheoryResult<T> {
  return Object.freeze({
    ok: false,
    errors: Object.freeze(errors.map((error) => Object.freeze({ ...error }))),
  });
}
