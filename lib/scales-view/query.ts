import { BASE_PATH, appPath, normalizeBasePath } from "@/lib/base-path";
import {
  SCALE_DEFINITIONS,
  formatNote,
  getScalePositionSystems,
  parseNote,
  spellPitchClass,
  type AccidentalPreference,
  type CagedShape,
  type ScalePositionSystem,
} from "@/lib/theory";

export type ScaleViewMode = "whole" | "position";
export type ScaleLabelMode = "note" | "interval" | "degree";
export type ScalePatternId = number | CagedShape;

export interface ScaleViewState {
  readonly scaleId: string;
  readonly rootPitchClass: number;
  readonly view: ScaleViewMode;
  readonly positionSystem: ScalePositionSystem;
  readonly position: ScalePatternId;
  readonly labelMode: ScaleLabelMode;
  readonly highlightRoots: boolean;
  readonly showNonScale: boolean;
}

export type ScaleQueryField =
  | "query"
  | "version"
  | "scale"
  | "root"
  | "view"
  | "system"
  | "position"
  | "label"
  | "roots"
  | "nonScale"
  | "unknown";

export type ScaleQueryIssueCode =
  "unsupported" | "duplicate" | "out-of-range" | "too-long" | "migrated" | "removed";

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
  positionSystem: "five-box",
  position: 1,
  labelMode: "degree",
  highlightRoots: true,
  showNonScale: false,
});

const MAX_QUERY_LENGTH = 512;
const KNOWN_KEYS = new Set([
  "v",
  "version",
  "scale",
  "root",
  "view",
  "system",
  "positionSystem",
  "position",
  "pattern",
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

  const definition = SCALE_BY_ID.get(state.scaleId) ?? SCALE_DEFINITIONS[0];
  const versionValue = readAliasedField(params, ["v", "version"], "version", issues);
  const versionIsCurrent = versionValue === undefined || versionValue === "2";
  if (versionValue !== undefined && !versionIsCurrent) {
    issues.push({ field: "version", code: "unsupported" });
  }

  const systemValue = readAliasedField(
    params,
    ["system", "positionSystem"],
    "system",
    issues,
  );
  const positionValue = readAliasedField(
    params,
    ["position", "pattern"],
    "position",
    issues,
  );
  const supportedSystems = getScalePositionSystems(definition);
  const isFiveShapeMigration =
    systemValue === "five-shape" || systemValue === "scale-box";
  const isLegacyDegreeSystem =
    systemValue === "degree-per-position" || systemValue === "degree-window";
  const isRemovedLegacyDegreeSystem =
    isLegacyDegreeSystem && definition.intervals.length === 7;
  const parsedSystem =
    systemValue === undefined ? undefined : parsePositionSystem(systemValue);
  let positionSystem =
    parsedSystem !== undefined &&
    versionIsCurrent &&
    supportedSystems.includes(parsedSystem)
      ? parsedSystem
      : definition.positionSystem;
  let forceDefaultPattern = false;
  if (
    systemValue !== undefined &&
    !isFiveShapeMigration &&
    !isRemovedLegacyDegreeSystem &&
    (parsedSystem === undefined || !supportedSystems.includes(parsedSystem))
  ) {
    issues.push({ field: "system", code: "unsupported" });
  }
  if (isFiveShapeMigration && definition.intervals.length === 7) {
    positionSystem = supportedSystems.includes("caged")
      ? "caged"
      : definition.positionSystem;
    forceDefaultPattern = !supportedSystems.includes("caged");
    issues.push({ field: "system", code: "migrated" });
  } else if (isFiveShapeMigration) {
    issues.push({ field: "system", code: "unsupported" });
  } else if (isRemovedLegacyDegreeSystem) {
    positionSystem = supportedSystems.includes("caged")
      ? "caged"
      : definition.positionSystem;
    forceDefaultPattern = true;
    issues.push({ field: "system", code: "removed" });
  } else if (
    systemValue === undefined &&
    positionValue !== undefined &&
    versionValue !== "2"
  ) {
    positionSystem =
      definition.positionSystem === "five-box"
        ? "five-box"
        : definition.intervals.length === 6
          ? "degree-per-position"
          : definition.positionSystem;
    if (definition.intervals.length === 7) {
      forceDefaultPattern = true;
      issues.push({ field: "position", code: "removed" });
    }
  } else if (systemValue === undefined && versionValue === "2") {
    issues.push({ field: "system", code: "unsupported" });
  }
  state.positionSystem = positionSystem;

  if (forceDefaultPattern) {
    state.position = defaultPatternId(positionSystem);
  } else if (positionValue !== undefined) {
    const position = parsePatternId(positionValue, positionSystem, definition);
    if (position === undefined) {
      issues.push({ field: "position", code: "out-of-range" });
      state.position = defaultPatternId(positionSystem);
    } else {
      state.position = position;
    }
  } else {
    state.position = defaultPatternId(positionSystem);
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

export function parseScaleQueryPreference(
  search: string,
): AccidentalPreference | undefined {
  const rawQuery = search.startsWith("?") ? search.slice(1) : search;
  if (rawQuery.length > MAX_QUERY_LENGTH) {
    return undefined;
  }

  const roots = new URLSearchParams(rawQuery).getAll("root");
  if (roots.length !== 1 || parseRootToken(roots[0] ?? "") === undefined) {
    return undefined;
  }

  const root = roots[0] ?? "";
  if (root.includes("#") || root.includes("\u266f")) {
    return "sharp";
  }
  if (/b|\u266d/u.test(root)) {
    return "flat";
  }
  return undefined;
}

export function serializeScaleQuery(
  state: ScaleViewState,
  preference: AccidentalPreference,
): string {
  const params = new URLSearchParams();
  params.set("v", "2");
  params.set("scale", state.scaleId);
  params.set("root", rootToken(state.rootPitchClass, preference));
  params.set("view", state.view);
  params.set("system", state.positionSystem);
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

export function defaultPatternId(system: ScalePositionSystem): ScalePatternId {
  return system === "caged" ? "C" : 1;
}

function parsePositionSystem(value: string): ScalePositionSystem | undefined {
  if (value === "five-box" || value === "pentatonic-box") {
    return "five-box";
  }
  if (value === "degree-per-position" || value === "degree-window") {
    return "degree-per-position";
  }
  if (value === "3nps" || value === "three-nps") {
    return "3nps";
  }
  return value === "caged" ? "caged" : undefined;
}

function parsePatternId(
  value: string,
  system: ScalePositionSystem,
  definition: (typeof SCALE_DEFINITIONS)[number],
): ScalePatternId | undefined {
  if (system === "caged") {
    const shape = value.toUpperCase();
    if (
      shape === "C" ||
      shape === "A" ||
      shape === "G" ||
      shape === "E" ||
      shape === "D"
    ) {
      return shape;
    }
    const numeric = Number(value);
    if (/^[1-5]$/u.test(value) && Number.isSafeInteger(numeric)) {
      return (["C", "A", "G", "E", "D"] as const)[numeric - 1];
    }
    return undefined;
  }
  const number = Number(value);
  const count = system === "five-box" ? 5 : definition.intervals.length;
  return /^[1-9]\d*$/u.test(value) &&
    Number.isSafeInteger(number) &&
    number >= 1 &&
    number <= count
    ? number
    : undefined;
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
