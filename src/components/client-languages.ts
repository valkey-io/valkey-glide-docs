import java from "../data/clients/java.json";
import python from "../data/clients/python.json";
import node from "../data/clients/node.json";
import go from "../data/clients/go.json";
import php from "../data/clients/php.json";
import csharp from "../data/clients/csharp.json";
import ruby from "../data/clients/ruby.json";

/** Naming conventions a client language uses for variables. */
export type VariableCase = "camelCase" | "snake_case";

/** Client metadata as read from a `src/data/clients/<language>.json` manifest. */
export interface ClientManifest {
  language: string;
  displayName: string;
  variableCase: string;
}

/** A validated catalog entry for one client language. */
export interface ClientLanguageEntry {
  language: string;
  displayName: string;
  variableCase: VariableCase;
}

/** Canonical tab order; also the set of slots ClientTabs accepts. */
export const CLIENT_TAB_SLOTS = [
  "java",
  "python",
  "node",
  "go",
  "php",
  "csharp",
  "ruby",
] as const;

/** Slug of a supported client language, e.g. "python". */
export type ClientLanguage = (typeof CLIENT_TAB_SLOTS)[number];

const SUPPORTED_VARIABLE_CASES: readonly VariableCase[] = [
  "camelCase",
  "snake_case",
];

/**
 * Validates manifests and returns catalog entries in canonical tab order.
 * Throws when a manifest key has no ClientTab slot, a slot has no manifest,
 * a displayName repeats, or variableCase is unsupported.
 *
 * @param manifests Client manifests to validate.
 * @param slots ClientTab slot names, in canonical order.
 * @returns One entry per slot, in slot order.
 */
export function buildClientCatalog(
  manifests: readonly ClientManifest[],
  slots: readonly string[] = CLIENT_TAB_SLOTS,
): ClientLanguageEntry[] {
  const byLanguage = new Map<string, ClientManifest>();
  const seenDisplayNames = new Set<string>();

  for (const manifest of manifests) {
    if (!slots.includes(manifest.language)) {
      throw new Error(
        `Client manifest "${manifest.language}" does not match any ClientTab slot.`,
      );
    }
    if (seenDisplayNames.has(manifest.displayName)) {
      throw new Error(`Duplicate client displayName: ${manifest.displayName}.`);
    }
    if (
      !SUPPORTED_VARIABLE_CASES.includes(manifest.variableCase as VariableCase)
    ) {
      throw new Error(
        `Unsupported variableCase "${manifest.variableCase}" for ${manifest.language}.`,
      );
    }
    seenDisplayNames.add(manifest.displayName);
    byLanguage.set(manifest.language, manifest);
  }

  return slots.map((slot) => {
    const manifest = byLanguage.get(slot);
    if (!manifest) {
      throw new Error(`No client manifest for ClientTab slot "${slot}".`);
    }
    return {
      language: manifest.language,
      displayName: manifest.displayName,
      variableCase: manifest.variableCase as VariableCase,
    };
  });
}

const CLIENT_CATALOG = buildClientCatalog([
  java,
  python,
  node,
  go,
  php,
  csharp,
  ruby,
]);

/** Client language slugs in canonical tab order. */
export const CLIENT_LANGUAGES = CLIENT_CATALOG.map(
  (entry) => entry.language,
) as ClientLanguage[];

/** Tab label per client language, e.g. csharp -> "C#". */
export const CLIENT_LANGUAGE_LABELS = Object.fromEntries(
  CLIENT_CATALOG.map((entry) => [entry.language, entry.displayName]),
) as Record<ClientLanguage, string>;

/** Variable naming convention per client language. */
export const CLIENT_LANGUAGE_CASING = Object.fromEntries(
  CLIENT_CATALOG.map((entry) => [entry.language, entry.variableCase]),
) as Record<ClientLanguage, VariableCase>;

/** Maps accepted `?lang=` slugs to tab labels, e.g. csharp -> "C#". */
export const CLIENT_LANGUAGE_ALIASES: Readonly<Record<string, string>> = {
  ...CLIENT_LANGUAGE_LABELS,
};

/** Starlight tab sync key shared by all client language tabs. */
export const CLIENT_LANGUAGE_SYNC_KEY = "progLangInExamples";

/** Attribute on `<html>` holding the selected client language key. */
export const SITE_LANGUAGE_ATTRIBUTE = "data-client-lang";

/** Language selected when nothing is saved or the choice is reset. */
export const DEFAULT_CLIENT_LANGUAGE: ClientLanguage = "java";
