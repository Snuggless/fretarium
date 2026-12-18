"use client";

import { useCallback, useState } from "react";

import type { AppSettings, SavedProgression } from "@/lib/state/types";
import { formatChordLabel } from "@/lib/progressions";
import { CHORD_STRINGS } from "@/lib/strings/chords";

import { SavedProgressionView } from "./SavedProgressionView";
import styles from "./chords.module.css";

interface SavedProgressionsProps {
  readonly progressions: readonly SavedProgression[];
  readonly activeProgressionId: string | undefined;
  readonly accidentalPreference: "sharp" | "flat";
  readonly settings: AppSettings;
  readonly hasUnsavedChanges: boolean;
  readonly onEdit: (progressionId: string) => void;
  readonly onRename: (progressionId: string, name: string) => void;
  readonly onMove: (progressionId: string, direction: -1 | 1) => void;
  readonly onDelete: (progressionId: string) => void;
}

export function SavedProgressions({
  progressions,
  activeProgressionId,
  accidentalPreference,
  settings,
  hasUnsavedChanges,
  onEdit,
  onRename,
  onMove,
  onDelete,
}: SavedProgressionsProps) {
  const [renamingId, setRenamingId] = useState<string>();
  const [renameValue, setRenameValue] = useState("");
  const [deletingId, setDeletingId] = useState<string>();
  const [viewedId, setViewedId] = useState<string>();
  const [pendingEditId, setPendingEditId] = useState<string>();
  const focusConfirmation = useCallback((button: HTMLButtonElement | null) => {
    button?.focus();
  }, []);

  const edit = (progressionId: string) => {
    setPendingEditId(undefined);
    setViewedId(undefined);
    onEdit(progressionId);
  };

  const finishRename = (progressionId: string) => {
    const nextName = renameValue.trim();
    if (nextName.length === 0) {
      return;
    }
    onRename(progressionId, nextName);
    setRenamingId(undefined);
  };

  return (
    <section className={styles.savedPanel} aria-labelledby="saved-progressions-title">
      <header className={styles.sectionHeader}>
        <div>
          <h2 id="saved-progressions-title">{CHORD_STRINGS.saved.title}</h2>
          <p>{CHORD_STRINGS.saved.reorder}</p>
        </div>
        <span className={styles.savedCount}>{progressions.length}</span>
      </header>

      {progressions.length === 0 ? (
        <div className={styles.emptyState}>
          <p>{CHORD_STRINGS.saved.empty}</p>
        </div>
      ) : (
        <ol className={styles.savedList} aria-label={CHORD_STRINGS.saved.listLabel}>
          {progressions.map((progression, index) => {
            const active = progression.id === activeProgressionId;
            const renaming = progression.id === renamingId;
            const deleting = progression.id === deletingId;
            const viewing = progression.id === viewedId;
            const summary = progression.chords
              .map((entry) =>
                formatChordLabel(
                  entry.chord,
                  accidentalPreference,
                  CHORD_STRINGS.qualities,
                ),
              )
              .join(" · ");
            return (
              <li
                className={styles.savedRow}
                data-current={active || undefined}
                key={progression.id}
              >
                <div className={styles.savedCopy}>
                  {renaming ? (
                    <div className={styles.renameForm}>
                      <label>
                        <span>{CHORD_STRINGS.saved.renameLabel}</span>
                        <input
                          type="text"
                          maxLength={80}
                          value={renameValue}
                          onChange={(event) => setRenameValue(event.target.value)}
                        />
                      </label>
                      <div className={styles.inlineActions}>
                        <button
                          className="button"
                          type="button"
                          disabled={renameValue.trim().length === 0}
                          onClick={() => finishRename(progression.id)}
                        >
                          {CHORD_STRINGS.saved.saveName}
                        </button>
                        <button
                          className="button button-quiet"
                          type="button"
                          onClick={() => setRenamingId(undefined)}
                        >
                          {CHORD_STRINGS.saved.cancelRename}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className={styles.savedNameLine}>
                        <h3>{progression.name}</h3>
                        {active && (
                          <span className={styles.currentBadge}>
                            {CHORD_STRINGS.saved.current}
                          </span>
                        )}
                      </div>
                      <p>{summary}</p>
                      <p className={styles.savedMeta}>
                        {CHORD_STRINGS.saved.summary(progression.chords.length)}
                        {" · "}
                        {CHORD_STRINGS.saved.updated}{" "}
                        <time dateTime={progression.updatedAt}>
                          {progression.updatedAt.slice(0, 10)}
                        </time>
                      </p>
                    </>
                  )}
                </div>

                {!renaming && (
                  <div className={styles.savedActions}>
                    <button
                      className="button button-primary"
                      type="button"
                      aria-expanded={viewing}
                      aria-controls={
                        viewing ? `saved-view-${progression.id}` : undefined
                      }
                      onClick={() => {
                        setViewedId(viewing ? undefined : progression.id);
                        setPendingEditId(undefined);
                      }}
                    >
                      {viewing
                        ? CHORD_STRINGS.saved.closeView
                        : CHORD_STRINGS.saved.view}
                    </button>
                    <button
                      className="button button-quiet"
                      type="button"
                      onClick={() => {
                        setRenamingId(progression.id);
                        setRenameValue(progression.name);
                        setDeletingId(undefined);
                      }}
                    >
                      {CHORD_STRINGS.saved.rename}
                    </button>
                    <div className={styles.savedMoveActions}>
                      <button
                        className="icon-button"
                        type="button"
                        aria-label={`${CHORD_STRINGS.saved.moveEarlier}: ${progression.name}`}
                        disabled={index === 0}
                        onClick={() => onMove(progression.id, -1)}
                      >
                        <span aria-hidden="true">↑</span>
                      </button>
                      <button
                        className="icon-button"
                        type="button"
                        aria-label={`${CHORD_STRINGS.saved.moveLater}: ${progression.name}`}
                        disabled={index === progressions.length - 1}
                        onClick={() => onMove(progression.id, 1)}
                      >
                        <span aria-hidden="true">↓</span>
                      </button>
                      <button
                        className="icon-button"
                        type="button"
                        aria-label={`${CHORD_STRINGS.saved.delete}: ${progression.name}`}
                        onClick={() => {
                          setDeletingId(progression.id);
                          setRenamingId(undefined);
                        }}
                      >
                        <span aria-hidden="true">×</span>
                      </button>
                    </div>
                  </div>
                )}

                {viewing && (
                  <section
                    className={styles.savedView}
                    id={`saved-view-${progression.id}`}
                    aria-label={progression.name}
                  >
                    <div className={styles.savedViewHeader}>
                      <strong>{CHORD_STRINGS.saved.chordList}</strong>
                      <button
                        id={`edit-${progression.id}`}
                        className="button button-primary"
                        type="button"
                        onClick={() =>
                          hasUnsavedChanges
                            ? setPendingEditId(progression.id)
                            : edit(progression.id)
                        }
                      >
                        {CHORD_STRINGS.saved.edit}
                      </button>
                    </div>
                    {pendingEditId === progression.id && (
                      <div className={styles.deleteConfirm} role="group">
                        <strong>{CHORD_STRINGS.saved.confirmEdit}</strong>
                        <div className={styles.inlineActions}>
                          <button
                            ref={focusConfirmation}
                            className="button"
                            type="button"
                            onClick={() => edit(progression.id)}
                          >
                            {CHORD_STRINGS.saved.confirmEditAction}
                          </button>
                          <button
                            className="button button-quiet"
                            type="button"
                            onClick={() => {
                              setPendingEditId(undefined);
                              document
                                .getElementById(`edit-${progression.id}`)
                                ?.focus();
                            }}
                          >
                            {CHORD_STRINGS.saved.cancelEdit}
                          </button>
                        </div>
                      </div>
                    )}
                    <SavedProgressionView
                      progression={progression}
                      settings={settings}
                    />
                  </section>
                )}

                {deleting && (
                  <div className={styles.deleteConfirm} role="group">
                    <strong>
                      {CHORD_STRINGS.saved.confirmDelete(progression.name)}
                    </strong>
                    <div className={styles.inlineActions}>
                      <button
                        className="button button-danger"
                        type="button"
                        onClick={() => {
                          onDelete(progression.id);
                          setDeletingId(undefined);
                          if (viewing) {
                            setViewedId(undefined);
                            setPendingEditId(undefined);
                          }
                        }}
                      >
                        {CHORD_STRINGS.saved.confirm}
                      </button>
                      <button
                        className="button button-quiet"
                        type="button"
                        onClick={() => setDeletingId(undefined)}
                      >
                        {CHORD_STRINGS.saved.cancel}
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
