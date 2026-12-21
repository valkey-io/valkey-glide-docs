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

const QUOTED_ATTRIBUTE_VALUE = /"[^"]*"/g;
const HEADING_TAG = /<h[1-6][\s>]/i;

/** Throws when rendered Section content contains a heading element. */
export function assertNoHeadings(renderedContent: string): void {
  // Code blocks keep raw source in attributes such as the copy button's data-code.
  const markup = renderedContent.replace(QUOTED_ATTRIBUTE_VALUE, '""');
  if (!HEADING_TAG.test(markup)) return;
  throw new Error("<Section> headings must be outside the language filter.");
}
