export const STORAGE_STRINGS = {
  denied: (action: string) =>
    `Cannot ${action} Fretarium data because browser storage is denied.`,
  quota: (action: string) =>
    `Cannot ${action} Fretarium data because browser storage is full.`,
  unknown: (action: string) => `Cannot ${action} Fretarium data in this browser.`,
  blocked: "Existing invalid data is preserved until you confirm a reset.",
  conflict:
    "Saved data changed in another tab. This session's change was not written; export it or reload the latest data.",
  localConflict:
    "Saved data changed in another tab. This session retains its newer changes; export them before reloading.",
  corrupt: "Saved Fretarium data is not valid JSON and was left unchanged.",
  invalidJson: "must contain valid JSON",
  unsupported: "Saved Fretarium data is invalid or uses an unsupported version.",
  invalidSave: "The current Fretarium state cannot be saved safely.",
  exportInvalid: "Cannot export invalid Fretarium state.",
  exportTimestampInvalid: "Cannot export with an invalid export timestamp.",
  importTooLarge: "Import exceeds the 1 MiB limit.",
  importLimit: "must be at most 1048576 bytes",
  importJson: "The selected file is not valid JSON.",
  importExportInvalid: "The Fretarium export file is invalid.",
  importStateInvalid: "The Fretarium data is invalid or unsupported.",
} as const;
