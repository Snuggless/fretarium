"use client";

import {
  createContext,
  type Dispatch,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";

import { cloneState } from "@/lib/state/defaults";
import { stateReducer, type StateAction } from "@/lib/state/reducer";
import type { StateEnvelopeV1, ValidationIssue } from "@/lib/state/types";
import { BrowserStateRepository } from "@/lib/storage/repository";
import { STRINGS } from "@/lib/strings/en";
import { STORAGE_STRINGS } from "@/lib/strings/storage";

export interface PersistenceIssue {
  title: string;
  message: string;
  errors: readonly ValidationIssue[];
  canExportRaw: boolean;
  raw?: string;
}

interface AppStateContextValue {
  state: StateEnvelopeV1;
  dispatch: Dispatch<StateAction>;
  hydrated: boolean;
  persistenceIssue: PersistenceIssue | null;
  dismissPersistenceIssue(): void;
  exportState(): string;
  importState(text: string): ValidationIssue[] | null;
  resetAllData(): boolean;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

function applyTheme(theme: StateEnvelopeV1["settings"]["theme"]): void {
  const root = document.documentElement;
  const resolved =
    theme === "system"
      ? window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
      : theme;
  root.dataset.theme = resolved;
  root.dataset.themeMode = theme;
  root.style.colorScheme = resolved;
}

function issueFromLoadError(
  result: Extract<ReturnType<BrowserStateRepository["load"]>, { status: "error" }>,
): PersistenceIssue {
  return {
    title: STRINGS.state.loadWarningTitle,
    message: result.message,
    errors: result.errors,
    canExportRaw: result.canExportRaw,
    ...(result.raw === undefined ? {} : { raw: result.raw }),
  };
}

function PersistenceNotice() {
  const context = useContext(AppStateContext);
  const issue = context?.persistenceIssue;

  if (!context || !issue) {
    return null;
  }

  const exportRaw = () => {
    if (!issue.raw) {
      return;
    }
    const blob = new Blob([issue.raw], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "fretarium-recoverable-data.json";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <aside className="persistence-notice" role="alert">
      <div>
        <strong>{issue.title}</strong>
        <p>{issue.message}</p>
        {issue.errors.length > 0 && (
          <ul>
            {issue.errors.slice(0, 4).map((error) => (
              <li key={`${error.path}-${error.message}`}>
                <code>{error.path}</code>: {error.message}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="notice-actions">
        {issue.canExportRaw && (
          <button className="button button-quiet" type="button" onClick={exportRaw}>
            {STRINGS.state.export}
          </button>
        )}
        <button
          className="icon-button"
          type="button"
          aria-label={STRINGS.state.dismiss}
          onClick={context.dismissPersistenceIssue}
        >
          ×
        </button>
      </div>
    </aside>
  );
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const repository = useMemo(() => new BrowserStateRepository(), []);
  const [state, dispatch] = useReducer(stateReducer, undefined, () => cloneState());
  const [hydrated, setHydrated] = useState(false);
  const [persistenceIssue, setPersistenceIssue] = useState<PersistenceIssue | null>(
    null,
  );
  const lastPersistedState = useRef("");
  const stateSnapshot = useRef(state);

  useEffect(() => {
    stateSnapshot.current = state;
  }, [state]);

  useEffect(() => {
    const result = repository.load();
    if (result.status === "loaded" || result.status === "migrated") {
      lastPersistedState.current = JSON.stringify(result.data);
      dispatch({ type: "hydrate", state: result.data });
      applyTheme(result.data.settings.theme);

      if (result.status === "migrated") {
        const save = repository.save(result.data);
        if (save.status === "error") {
          queueMicrotask(() => {
            setPersistenceIssue({
              title: STRINGS.state.loadWarningTitle,
              message: save.message,
              errors: save.errors ?? [],
              canExportRaw: false,
            });
          });
        }
      }
    } else if (result.status === "empty") {
      const defaults = cloneState();
      lastPersistedState.current = JSON.stringify(defaults);
      applyTheme(defaults.settings.theme);
    } else {
      const defaults = cloneState();
      lastPersistedState.current = JSON.stringify(defaults);
      queueMicrotask(() => setPersistenceIssue(issueFromLoadError(result)));
      applyTheme(defaults.settings.theme);
    }
    queueMicrotask(() => setHydrated(true));
  }, [repository]);

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    applyTheme(state.settings.theme);
    const serialized = JSON.stringify(state);
    if (serialized === lastPersistedState.current) {
      return;
    }

    const result = repository.save(state);
    if (result.status === "saved") {
      lastPersistedState.current = serialized;
      queueMicrotask(() => setPersistenceIssue(null));
      return;
    }

    queueMicrotask(() => {
      setPersistenceIssue({
        title: STRINGS.state.loadWarningTitle,
        message: result.message,
        errors: result.errors ?? [],
        canExportRaw: false,
      });
    });
  }, [hydrated, repository, state]);

  useEffect(() => {
    const handleExternalStorage = (event: StorageEvent) => {
      if (event.key !== "fretarium:state" || event.newValue === null) {
        return;
      }

      const localState = JSON.stringify(stateSnapshot.current);
      if (localState !== lastPersistedState.current) {
        queueMicrotask(() =>
          setPersistenceIssue({
            title: STRINGS.state.loadWarningTitle,
            message: STORAGE_STRINGS.localConflict,
            errors: [],
            canExportRaw: false,
          }),
        );
        return;
      }

      const latest = repository.load();
      if (latest.status === "loaded" || latest.status === "migrated") {
        lastPersistedState.current = JSON.stringify(latest.data);
        dispatch({ type: "hydrate", state: latest.data });
        applyTheme(latest.data.settings.theme);
        queueMicrotask(() => setPersistenceIssue(null));
      } else if (latest.status === "error") {
        queueMicrotask(() => setPersistenceIssue(issueFromLoadError(latest)));
      }
    };

    window.addEventListener("storage", handleExternalStorage);
    return () => window.removeEventListener("storage", handleExternalStorage);
  }, [repository]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handleSystemTheme = () => {
      if (state.settings.theme === "system") {
        applyTheme("system");
      }
    };
    media.addEventListener("change", handleSystemTheme);
    return () => media.removeEventListener("change", handleSystemTheme);
  }, [state.settings.theme]);

  const value = useMemo<AppStateContextValue>(
    () => ({
      state,
      dispatch,
      hydrated,
      persistenceIssue,
      dismissPersistenceIssue: () => setPersistenceIssue(null),
      exportState: () => repository.export(state),
      importState: (text) => {
        const imported = repository.parseImport(text);
        if (imported.status === "error") {
          setPersistenceIssue({
            title: STRINGS.errors.invalidImport,
            message: imported.message,
            errors: imported.errors,
            canExportRaw: false,
          });
          return [...imported.errors];
        }

        if (repository.isPersistenceBlocked()) {
          const cleared = repository.clear();
          if (cleared.status === "error") {
            setPersistenceIssue({
              title: STRINGS.state.loadWarningTitle,
              message: cleared.message,
              errors: [],
              canExportRaw: false,
            });
            return [{ path: "$", message: cleared.message }];
          }
        }
        dispatch({ type: "hydrate", state: imported.data });
        setPersistenceIssue(null);
        return null;
      },
      resetAllData: () => {
        const cleared = repository.clear();
        if (cleared.status === "error") {
          setPersistenceIssue({
            title: STRINGS.state.loadWarningTitle,
            message: cleared.message,
            errors: [],
            canExportRaw: false,
          });
          return false;
        }
        const defaults = cloneState();
        lastPersistedState.current = JSON.stringify(defaults);
        dispatch({ type: "reset-all", state: defaults });
        setPersistenceIssue(null);
        return true;
      },
    }),
    [hydrated, persistenceIssue, repository, state],
  );

  return (
    <AppStateContext.Provider value={value}>
      <PersistenceNotice />
      {children}
    </AppStateContext.Provider>
  );
}

export function useAppState(): AppStateContextValue {
  const context = useContext(AppStateContext);
  if (!context) {
    throw new Error("useAppState must be used within AppStateProvider.");
  }
  return context;
}
