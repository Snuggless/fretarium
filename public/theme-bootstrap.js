(() => {
  "use strict";

  const root = document.documentElement;
  const system = window.matchMedia("(prefers-color-scheme: dark)");

  const resolveTheme = (mode) =>
    mode === "system" ? (system.matches ? "dark" : "light") : mode;

  const applyTheme = (mode) => {
    root.dataset.theme = resolveTheme(mode);
    root.dataset.themeMode = mode;
    root.style.colorScheme = root.dataset.theme;
  };

  try {
    const raw = window.localStorage.getItem("fretarium:state");
    if (!raw) {
      applyTheme("system");
      return;
    }

    const value = JSON.parse(raw);
    const mode =
      value &&
      value.app === "fretarium" &&
      value.schemaVersion === 1 &&
      value.settings &&
      ["system", "light", "dark"].includes(value.settings.theme)
        ? value.settings.theme
        : "system";
    applyTheme(mode);
  } catch {
    applyTheme("system");
  }
})();
