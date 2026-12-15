import { appPath } from "@/lib/base-path";
import {
  KEY_EXPLORER_QUERY,
  KEY_EXPLORER_ROUTES,
  KEY_EXPLORER_SCALE_DEFAULTS,
} from "@/lib/strings/keys";
import {
  analyzeKeySafely,
  formatNote,
  getProgressionTemplate,
  theoryFailure,
  theorySuccess,
  type AccidentalPreference,
  type KeyMode,
  type PitchClass,
  type TheoryResult,
} from "@/lib/theory";

export interface KeyDestinationSelection {
  readonly tonic: PitchClass;
  readonly mode: KeyMode;
  readonly preference: AccidentalPreference;
}

function destinationNote(selection: KeyDestinationSelection): TheoryResult<string> {
  const analysis = analyzeKeySafely(
    selection.tonic,
    selection.mode,
    selection.preference,
  );
  if (!analysis.ok) {
    return theoryFailure(analysis.errors);
  }

  const note = formatNote(analysis.value.tonicSpelling);
  return note.ok ? theorySuccess(note.value) : theoryFailure(note.errors);
}

function withQuery(
  route: (typeof KEY_EXPLORER_ROUTES)["progressions" | "scales"],
  values: Readonly<Record<string, string>>,
): string {
  return `${appPath(route)}?${new URLSearchParams(values).toString()}`;
}

export function buildProgressionTemplateHref(
  selection: KeyDestinationSelection,
  templateId: string,
): TheoryResult<string> {
  const template = getProgressionTemplate(templateId);
  if (!template.ok) {
    return theoryFailure(template.errors);
  }

  const note = destinationNote(selection);
  if (!note.ok) {
    return theoryFailure(note.errors);
  }

  return theorySuccess(
    withQuery(KEY_EXPLORER_ROUTES.progressions, {
      [KEY_EXPLORER_QUERY.key]: note.value,
      [KEY_EXPLORER_QUERY.mode]: selection.mode,
      [KEY_EXPLORER_QUERY.template]: template.value.id,
    }),
  );
}

export function buildScaleHref(
  selection: KeyDestinationSelection,
): TheoryResult<string> {
  const note = destinationNote(selection);
  if (!note.ok) {
    return theoryFailure(note.errors);
  }

  return theorySuccess(
    withQuery(KEY_EXPLORER_ROUTES.scales, {
      [KEY_EXPLORER_QUERY.version]: KEY_EXPLORER_SCALE_DEFAULTS.version,
      [KEY_EXPLORER_QUERY.scale]:
        selection.mode === "major" ? "major" : "natural-minor",
      [KEY_EXPLORER_QUERY.root]: note.value,
      [KEY_EXPLORER_QUERY.view]: KEY_EXPLORER_SCALE_DEFAULTS.view,
      [KEY_EXPLORER_QUERY.system]: KEY_EXPLORER_SCALE_DEFAULTS.system,
      [KEY_EXPLORER_QUERY.position]: KEY_EXPLORER_SCALE_DEFAULTS.position,
      [KEY_EXPLORER_QUERY.label]: KEY_EXPLORER_SCALE_DEFAULTS.label,
    }),
  );
}
