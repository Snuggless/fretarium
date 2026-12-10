import { BASE_PATH, appPath, normalizeBasePath } from "@/lib/base-path";
import {
  SCALE_DEFINITIONS,
  formatNote,
  parseNote,
  spellPitchClass,
  type AccidentalPreference,
} from "@/lib/theory";

export type ScaleViewMode = "whole" | "position";
export type ScaleLabelMode = "note" | "interval" | "degree";

export interface ScaleViewState {
  readonly scaleId: string;
  readonly rootPitchClass: number;
  readonly view: ScaleViewMode;
  readonly position: number;
  readonly labelMode: ScaleLabelMode;
  readonly highlightRoots: boolean;
  readonly showNonScale: boolean;
}

export type ScaleQueryField =
  | "query"
  | "scale"
  | "root"
  | "view"
  | "position"
  | "label"
  | "roots"
  | "nonScale"
  | "unknown";

export type ScaleQueryIssueCode =
  "unsupported" | "duplicate" | "out-of-range" | "too-long";

export interface ScaleQueryIssue {
  readonly field: ScaleQueryField;
  readonly code: ScaleQueryIssueCode;
}

export interface ParsedScaleQuery {
  readonly state: ScaleViewState;
  readonly issues: readonly ScaleQueryIssue[];
}

export const SCALE_VIEW_DEFAULTS: ScaleViewState = Object.freeze({
  scaleId: "minor-pentatonic",
  rootPitchClass: 9,
  view: "position",
  position: 1,
  labelMode: "degree",
  highlightRoots: true,
  showNonScale: false,
});

const MAX_QUERY_LENGTH = 512;
const KNOWN_KEYS = new Set([
  "scale",
  "root",
  "view",
  "position",
  "label",
  "roots",
  "rootHighlight",
  "highlightRoots",
  "nonScale",
  "outside",
]);
const SCALE_BY_ID = new Map(
  SCALE_DEFINITIONS.map((definition) => [definition.id, definition]),
);

export function parseScaleQuery(search: string): ParsedScaleQuery {
  const rawQuery = search.startsWith("?") ? search.slice(1) : search;
  if (rawQuery.length > MAX_QUERY_LENGTH) {
    return Object.freeze({
      state: { ...SCALE_VIEW_DEFAULTS },
      issues: Object.freeze<readonly ScaleQueryIssue[]>([
        { field: "query", code: "too-long" },
      ]),
    });
  }

  const params = new URLSearchParams(rawQuery);
  const issues: ScaleQueryIssue[] = [];

  for (const key of new Set(params.keys())) {
    if (!KNOWN_KEYS.has(key)) {
      issues.push({ field: "unknown", code: "unsupported" });
    }
  }

  const state = { ...SCALE_VIEW_DEFAULTS };
  const scaleValue = readField(params, "scale", "scale", issues);
  if (scaleValue !== undefined) {
    if (SCALE_BY_ID.has(scaleValue)) {
      state.scaleId = scaleValue;
    } else {
      issues.push({ field: "scale", code: "unsupported" });
    }
  }

  const rootValue = readField(params, "root", "root", issues);
  if (rootValue !== undefined) {
    const root = parseRootToken(rootValue);
    if (root === undefined) {
      issues.push({ field: "root", code: "unsupported" });
    } else {
      state.rootPitchClass = root;
    }
  }

  const viewValue = readField(params, "view", "view", issues);
  if (viewValue !== undefined) {
    const view = parseView(viewValue);
    if (view === undefined) {
      issues.push({ field: "view", code: "unsupported" });
    } else {
      state.view = view;
    }
  }

  const positionValue = readField(params, "position", "position", issues);
  if (positionValue !== undefined) {
    const position = Number(positionValue);
    const definition = SCALE_BY_ID.get(state.scaleId);
    const positionCount =
      definition?.positionSystem === "five-box"
        ? 5
        : (definition?.intervals.length ?? 1);
    if (
      !/^[1-9]\d*$/u.test(positionValue) ||
      !Number.isSafeInteger(position) ||
      position < 1 ||
      position > positionCount
    ) {
      issues.push({ field: "position", code: "out-of-range" });
      state.position = SCALE_VIEW_DEFAULTS.position;
    } else {
      state.position = position;
    }
  }

  const labelValue = readField(params, "label", "label", issues);
  if (labelValue !== undefined) {
    const labelMode = parseLabelMode(labelValue);
    if (labelMode === undefined) {
      issues.push({ field: "label", code: "unsupported" });
    } else {
      state.labelMode = labelMode;
    }
  }

  const rootsValue = readAliasedField(
    params,
    ["roots", "rootHighlight", "highlightRoots"],
    "roots",
    issues,
  );
  if (rootsValue !== undefined) {
    const highlightRoots = parseBoolean(rootsValue);
    if (highlightRoots === undefined) {
      issues.push({ field: "roots", code: "unsupported" });
    } else {
      state.highlightRoots = highlightRoots;
    }
  }

  const nonScaleValue = readAliasedField(
    params,
    ["nonScale", "outside"],
    "nonScale",
    issues,
  );
  if (nonScaleValue !== undefined) {
    const showNonScale = parseBoolean(nonScaleValue);
    if (showNonScale === undefined) {
      issues.push({ field: "nonScale", code: "unsupported" });
    } else {
      state.showNonScale = showNonScale;
    }
  }

  return Object.freeze({
    state: Object.freeze(state),
    issues: Object.freeze(issues),
  });
}

export function serializeScaleQuery(
  state: ScaleViewState,
  preference: AccidentalPreference,
): string {
  const params = new URLSearchParams();
  params.set("scale", state.scaleId);
  params.set("root", rootToken(state.rootPitchClass, preference));
  params.set("view", state.view);
  params.set("position", String(state.position));
  params.set("label", state.labelMode);
  params.set("roots", state.highlightRoots ? "on" : "off");
  params.set("nonScale", state.showNonScale ? "on" : "off");
  return params.toString();
}

export function buildScaleSharePath(
  state: ScaleViewState,
  preference: AccidentalPreference,
): string {
  return `${appPath("/scales/")}?${serializeScaleQuery(state, preference)}`;
}

export function buildScaleShareUrl(
  state: ScaleViewState,
  preference: AccidentalPreference,
  origin: string,
  basePath = BASE_PATH,
): string {
  const safeOrigin = new URL(origin);
  if (safeOrigin.protocol !== "http:" && safeOrigin.protocol !== "https:") {
    throw new Error("Scale share links require an HTTP or HTTPS origin.");
  }
  const normalizedBasePath = normalizeBasePath(basePath);
  const routePath = `${normalizedBasePath}/scales/`;
  const url = new URL(routePath, `${safeOrigin.origin}/`);
  url.search = serializeScaleQuery(state, preference);
  url.hash = "";
  return url.toString();
}

export function rootToken(
  rootPitchClass: number,
  preference: AccidentalPreference,
): string {
  const formatted = formatNote(spellPitchClass(rootPitchClass, preference));
  if (!formatted.ok) {
    return preference === "sharp" ? "C" : "C";
  }
  return formatted.value;
}

export function visibleRootToken(
  rootPitchClass: number,
  preference: AccidentalPreference,
): string {
  return rootToken(rootPitchClass, preference)
    .replaceAll("#", "♯")
    .replaceAll("b", "♭");
}

function readField(
  params: URLSearchParams,
  key: string,
  field: ScaleQueryField,
  issues: ScaleQueryIssue[],
): string | undefined {
  const values = params.getAll(key);
  if (values.length === 0) {
    return undefined;
  }
  if (values.length !== 1) {
    issues.push({ field, code: "duplicate" });
    return undefined;
  }
  return values[0];
}

function readAliasedField(
  params: URLSearchParams,
  keys: readonly string[],
  field: ScaleQueryField,
  issues: ScaleQueryIssue[],
): string | undefined {
  const entries = keys.flatMap((key) => params.getAll(key));
  if (entries.length === 0) {
    return undefined;
  }
  if (entries.length !== 1) {
    issues.push({ field, code: "duplicate" });
    return undefined;
  }
  return entries[0];
}

function parseRootToken(value: string): number | undefined {
  if (!/^[A-Ga-g](?:[#\u266fb\u266d])?$/u.test(value)) {
    return undefined;
  }
  const normalized = value.replaceAll("♯", "#").replaceAll("♭", "b");
  const parsed = parseNote(normalized);
  return parsed.ok ? parsed.value.pitchClass : undefined;
}

function parseView(value: string): ScaleViewMode | undefined {
  if (value === "whole" || value === "whole-neck" || value === "neck") {
    return "whole";
  }
  if (value === "position" || value === "numbered") {
    return "position";
  }
  return undefined;
}

function parseLabelMode(value: string): ScaleLabelMode | undefined {
  if (value === "note" || value === "notes") {
    return "note";
  }
  if (value === "interval" || value === "intervals") {
    return "interval";
  }
  if (value === "degree" || value === "degrees") {
    return "degree";
  }
  return undefined;
}

function parseBoolean(value: string): boolean | undefined {
  if (["on", "true", "1", "show"].includes(value.toLowerCase())) {
    return true;
  }
  if (["off", "false", "0", "hide"].includes(value.toLowerCase())) {
    return false;
  }
  return undefined;
}
