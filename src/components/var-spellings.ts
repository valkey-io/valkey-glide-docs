import {
  CLIENT_LANGUAGE_CASING,
  CLIENT_LANGUAGES,
  type ClientLanguage,
  type VariableCase,
} from "./client-languages";

/** One spelling of a variable and the client languages that use it. */
export interface VarSpelling {
  text: string;
  languages: ClientLanguage[];
}

const IDENTIFIER_PATTERN =
  /^(?:[a-z][a-z0-9]*(?:_[a-z][a-z0-9]*)+|[a-z][a-zA-Z0-9]*)$/;

/** Throws unless the name is snake_case or lowerCamelCase. */
export function assertVarName(name: unknown): asserts name is string {
  if (typeof name === "string" && IDENTIFIER_PATTERN.test(name)) return;
  throw new Error(
    `<Var> requires a snake_case or lowerCamelCase identifier. Received "${name}".`,
  );
}

/** Converts a snake_case or lowerCamelCase name to snake_case. */
export function toSnakeCase(name: string): string {
  return name
    .replace(/([A-Z])([A-Z][a-z])/g, "$1_$2")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase();
}

/** Converts a snake_case or lowerCamelCase name to lowerCamelCase. */
export function toCamelCase(name: string): string {
  return name.replace(/_([a-z])/g, (_match, letter: string) =>
    letter.toUpperCase(),
  );
}

const SPELLERS: Record<VariableCase, (name: string) => string> = {
  snake_case: toSnakeCase,
  camelCase: toCamelCase,
};

/**
 * Returns one entry per distinct spelling of the name, in catalog order,
 * with the languages whose variable casing produces that spelling.
 */
export function buildVarSpellings(name: string): VarSpelling[] {
  assertVarName(name);
  const spellings = new Map<string, ClientLanguage[]>();
  for (const language of CLIENT_LANGUAGES) {
    const text = SPELLERS[CLIENT_LANGUAGE_CASING[language]](name);
    spellings.set(text, [...(spellings.get(text) ?? []), language]);
  }
  return [...spellings].map(([text, languages]) => ({ text, languages }));
}
