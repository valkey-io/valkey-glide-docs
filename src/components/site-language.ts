import {
  CLIENT_LANGUAGE_ALIASES,
  CLIENT_LANGUAGE_LABELS,
  CLIENT_LANGUAGE_SYNC_KEY,
  CLIENT_LANGUAGES,
  DEFAULT_CLIENT_LANGUAGE,
  SITE_LANGUAGE_ATTRIBUTE,
  type ClientLanguage,
} from "./client-languages";

/** Site-wide client language selection, available as `window.SiteLanguage`. */
export interface SiteLanguage {
  /** Returns the selected language, read from `html[data-client-lang]`. */
  get(): ClientLanguage;
  /**
   * Selects a language, saves its label, and notifies subscribers when the
   * effective language changed. `null` removes the saved label and selects
   * the default language.
   */
  set(language: ClientLanguage | null): void;
  /** Registers a change listener and returns a function that removes it. */
  subscribe(listener: (language: ClientLanguage) => void): () => void;
}

declare global {
  interface Window {
    SiteLanguage: SiteLanguage;
  }
}

// Starlight saves the visible tab label for the sync key, not the client key.
const storageKey = `starlight-synced-tabs__${CLIENT_LANGUAGE_SYNC_KEY}`;
const groupSelector = `starlight-tabs[data-sync-key="${CLIENT_LANGUAGE_SYNC_KEY}"]`;

const keyByLabelEntries = CLIENT_LANGUAGES.map(
  (key): [string, ClientLanguage] => [CLIENT_LANGUAGE_LABELS[key], key],
);
const keyByLabel = new Map(keyByLabelEntries);
const keyByQueryValueEntries = [
  ...Object.entries(CLIENT_LANGUAGE_ALIASES).map(([alias, label]) => [
    alias.toLowerCase(),
    keyByLabel.get(label),
  ]),
  ...CLIENT_LANGUAGES.map((key) => [
    CLIENT_LANGUAGE_LABELS[key].toLowerCase(),
    key,
  ]),
];

/**
 * Inline head script. Defines `window.SiteLanguage`, resolves `?lang=` before
 * first paint, and keeps Starlight client tab groups in step with the
 * selection. Only client keys and labels from the catalog reach the browser.
 */
export const siteLanguageScript = `
(() => {
  const labels = ${JSON.stringify(CLIENT_LANGUAGE_LABELS)};
  const keyByLabel = new Map(${JSON.stringify(keyByLabelEntries)});
  const keyByQueryValue = new Map(${JSON.stringify(keyByQueryValueEntries)});
  const defaultLanguage = ${JSON.stringify(DEFAULT_CLIENT_LANGUAGE)};
  const attribute = ${JSON.stringify(SITE_LANGUAGE_ATTRIBUTE)};
  const storageKey = ${JSON.stringify(storageKey)};
  const groupSelector = ${JSON.stringify(groupSelector)};
  const html = document.documentElement;
  const listeners = new Set();

  function get() {
    const language = html.getAttribute(attribute);
    return isLanguage(language) ? language : defaultLanguage;
  }

  // Returns undefined when storage is unreadable, so callers keep the current language.
  function readSavedLabel() {
    try {
      return localStorage.getItem(storageKey);
    } catch {
      return undefined;
    }
  }

  function persist(language) {
    try {
      const saved = localStorage.getItem(storageKey);
      if (language === null && saved !== null) localStorage.removeItem(storageKey);
      if (language !== null && saved !== labels[language]) localStorage.setItem(storageKey, labels[language]);
    } catch {
      // The page still updates when storage is unavailable.
    }
  }

  function notify(language) {
    for (const listener of [...listeners]) {
      // A listener that called set() already notified everyone of the newer language.
      if (get() !== language) return;
      try {
        listener(language);
      } catch (error) {
        console.error(error);
      }
    }
  }

  function activateLabel(group, label) {
    const tabs = [...group.querySelector('[role="tablist"]').querySelectorAll('[role="tab"]')];
    const index = tabs.findIndex((tab) => tab.textContent.trim() === label);
    const tab = tabs[index];
    if (!tab || tab.getAttribute("aria-selected") === "true") return;
    // Starlight switches the panel without moving focus or syncing again.
    group.switchTab(tab, index, false);
  }

  async function applyTabs() {
    if (document.readyState === "loading") {
      await new Promise((resolve) => document.addEventListener("DOMContentLoaded", resolve, { once: true }));
    }
    if (!document.querySelector(groupSelector)) return;
    await customElements.whenDefined("starlight-tabs");
    const label = labels[get()];
    for (const group of document.querySelectorAll(groupSelector)) activateLabel(group, label);
  }

  function apply(language) {
    const changed = get() !== language;
    html.setAttribute(attribute, language);
    void applyTabs();
    if (changed) notify(language);
  }

  function isLanguage(value) {
    return typeof value === "string" && Object.hasOwn(labels, value);
  }

  function set(language) {
    if (language !== null && !isLanguage(language)) return;
    persist(language);
    apply(language ?? defaultLanguage);
  }

  function reread() {
    const label = readSavedLabel();
    if (label === undefined) return;
    apply(keyByLabel.get(label) ?? defaultLanguage);
  }

  function followTab(event) {
    const tab = event.target instanceof Element ? event.target.closest('[role="tab"]') : null;
    const group = tab?.closest("starlight-tabs");
    // Starlight calls preventDefault on the input it handled.
    if (!group?.matches(groupSelector) || !event.defaultPrevented) return;
    const active = group.querySelector('[role="tablist"] [aria-selected="true"]');
    const language = keyByLabel.get(active?.textContent.trim());
    if (language) set(language);
  }

  window.SiteLanguage = {
    get,
    set,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };

  const requestedValue = new URLSearchParams(location.search).get("lang") ?? "";
  const requested = keyByQueryValue.get(requestedValue.toLowerCase());
  if (requested) set(requested);
  else reread();

  document.addEventListener("click", followTab);
  document.addEventListener("keydown", followTab);
  window.addEventListener("storage", (event) => {
    if (event.key === storageKey || event.key === null) reread();
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) reread();
  });
})();
`;
