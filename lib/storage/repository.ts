import {
  MAX_IMPORT_BYTES,
  parsePersistedState,
  validateExportEnvelope,
  validateStateEnvelope,
} from "@/lib/storage/validation";
import type {
  ClearResult,
  ImportResult,
  LoadResult,
  SaveResult,
  StateEnvelopeV1,
} from "@/lib/state/types";
import { STORAGE_STRINGS } from "@/lib/strings/storage";

export const STATE_STORAGE_KEY = "fretarium:state";

export interface StoragePort {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function isQuotaError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    (error.name === "QuotaExceededError" || error.name === "NS_ERROR_DOM_QUOTA_REACHED")
  );
}

function isDeniedError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    error.name === "SecurityError"
  );
}

function storageError(
  error: unknown,
  action: "load" | "save" | "clear",
): { kind: "denied" | "quota" | "unknown"; message: string } {
  if (isDeniedError(error)) {
    return {
      kind: "denied",
      message: STORAGE_STRINGS.denied(action),
    };
  }
  if (isQuotaError(error)) {
    return {
      kind: "quota",
      message: STORAGE_STRINGS.quota(action),
    };
  }
  return {
    kind: "unknown",
    message: STORAGE_STRINGS.unknown(action),
  };
}

function byteLength(value: string): number {
  return new TextEncoder().encode(value).byteLength;
}

export interface StateRepository {
  load(): LoadResult;
  save(data: StateEnvelopeV1): SaveResult;
  export(data: StateEnvelopeV1, exportedAt?: string): string;
  parseImport(text: string): ImportResult;
  clear(): ClearResult;
  isPersistenceBlocked(): boolean;
}

export class BrowserStateRepository implements StateRepository {
  private persistenceBlocked = false;
  private observedRaw: string | null | undefined;

  constructor(
    private readonly storageProvider: () => StoragePort = () => window.localStorage,
  ) {}

  load(): LoadResult {
    let raw: string | null;
    try {
      raw = this.storageProvider().getItem(STATE_STORAGE_KEY);
    } catch (error) {
      const failure = storageError(error, "load");
      this.persistenceBlocked = true;
      return {
        status: "error",
        message: failure.message,
        errors: [{ path: "$", message: failure.message }],
        canExportRaw: false,
      };
    }

    if (raw === null) {
      this.observedRaw = null;
      this.persistenceBlocked = false;
      return { status: "empty" };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      this.observedRaw = raw;
      this.persistenceBlocked = true;
      return {
        status: "error",
        message: STORAGE_STRINGS.corrupt,
        errors: [{ path: "$", message: STORAGE_STRINGS.invalidJson }],
        canExportRaw: true,
        raw,
      };
    }

    const result = parsePersistedState(parsed);
    if (!result.ok) {
      this.observedRaw = raw;
      this.persistenceBlocked = true;
      return {
        status: "error",
        message: STORAGE_STRINGS.unsupported,
        errors: result.errors,
        canExportRaw: true,
        raw,
      };
    }

    this.observedRaw = raw;
    this.persistenceBlocked = false;
    if (result.migratedFrom !== undefined) {
      return {
        status: "migrated",
        data: result.value,
        fromVersion: result.migratedFrom,
      };
    }
    return { status: "loaded", data: result.value };
  }

  save(data: StateEnvelopeV1): SaveResult {
    if (this.persistenceBlocked) {
      return {
        status: "error",
        kind: "blocked",
        message: STORAGE_STRINGS.blocked,
      };
    }

    const validation = validateStateEnvelope(data);
    if (!validation.ok) {
      return {
        status: "error",
        kind: "invalid",
        message: STORAGE_STRINGS.invalidSave,
        errors: validation.errors,
      };
    }

    try {
      const storage = this.storageProvider();
      const currentRaw = storage.getItem(STATE_STORAGE_KEY);
      if (this.observedRaw !== undefined && currentRaw !== this.observedRaw) {
        return {
          status: "error",
          kind: "conflict",
          message: STORAGE_STRINGS.conflict,
        };
      }
      const serialized = JSON.stringify(validation.value);
      storage.setItem(STATE_STORAGE_KEY, serialized);
      this.observedRaw = serialized;
      return { status: "saved" };
    } catch (error) {
      const failure = storageError(error, "save");
      return {
        status: "error",
        kind: failure.kind,
        message: failure.message,
      };
    }
  }

  export(data: StateEnvelopeV1, exportedAt = new Date().toISOString()): string {
    const validation = validateStateEnvelope(data);
    if (!validation.ok) {
      throw new Error(STORAGE_STRINGS.exportInvalid);
    }

    const payload = { ...validation.value, exportedAt };
    const exported = validateExportEnvelope(payload);
    if (!exported.ok) {
      throw new Error(STORAGE_STRINGS.exportTimestampInvalid);
    }

    return `${JSON.stringify(exported.value, null, 2)}\n`;
  }

  parseImport(text: string): ImportResult {
    if (byteLength(text) > MAX_IMPORT_BYTES) {
      return {
        status: "error",
        message: STORAGE_STRINGS.importTooLarge,
        errors: [
          {
            path: "$",
            message: STORAGE_STRINGS.importLimit,
          },
        ],
      };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return {
        status: "error",
        message: STORAGE_STRINGS.importJson,
        errors: [{ path: "$", message: STORAGE_STRINGS.invalidJson }],
      };
    }

    if (typeof parsed === "object" && parsed !== null && "exportedAt" in parsed) {
      const exported = validateExportEnvelope(parsed);
      if (!exported.ok) {
        return {
          status: "error",
          message: STORAGE_STRINGS.importExportInvalid,
          errors: exported.errors,
        };
      }
      return {
        status: "ready",
        data: {
          app: exported.value.app,
          schemaVersion: exported.value.schemaVersion,
          settings: exported.value.settings,
          progressions: exported.value.progressions,
          trainer: exported.value.trainer,
        },
      };
    }

    const state = parsePersistedState(parsed);
    if (!state.ok) {
      return {
        status: "error",
        message: STORAGE_STRINGS.importStateInvalid,
        errors: state.errors,
      };
    }

    return state.migratedFrom === undefined
      ? { status: "ready", data: state.value }
      : { status: "ready", data: state.value, migratedFrom: 0 };
  }

  clear(): ClearResult {
    try {
      this.storageProvider().removeItem(STATE_STORAGE_KEY);
      this.observedRaw = null;
      this.persistenceBlocked = false;
      return { status: "cleared" };
    } catch (error) {
      const failure = storageError(error, "clear");
      return {
        status: "error",
        kind: failure.kind,
        message: failure.message,
      };
    }
  }

  isPersistenceBlocked(): boolean {
    return this.persistenceBlocked;
  }
}
