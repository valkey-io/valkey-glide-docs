import {
  CLIENT_LANGUAGE_LABELS,
  type ClientLanguage,
} from "./client-languages";

/** Throws unless the value is a client language key from the catalog. */
export function assertClientLanguage(
  lang: unknown,
): asserts lang is ClientLanguage {
  if (typeof lang === "string" && Object.hasOwn(CLIENT_LANGUAGE_LABELS, lang)) {
    return;
  }
  throw new Error(
    `<Section> requires a valid client language. Received "${lang}".`,
  );
}

/** Throws when rendered Section content contains a heading element. */
export function assertNoHeadings(renderedContent: string): void {
  if (!/<h[1-6][\s>]/i.test(renderedContent)) return;
  throw new Error("<Section> headings must be outside the language filter.");
}
