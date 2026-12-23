import { expect, test } from "vitest";
import {
  buildClientCatalog,
  CLIENT_LANGUAGE_ALIASES,
  CLIENT_LANGUAGE_CASING,
  CLIENT_LANGUAGE_LABELS,
  CLIENT_LANGUAGE_SYNC_KEY,
  CLIENT_LANGUAGES,
} from "../../src/components/client-languages";

const slots = ["java", "python"];
const java = {
  language: "java",
  displayName: "Java",
  variableCase: "camelCase",
};
const python = {
  language: "python",
  displayName: "Python",
  variableCase: "snake_case",
};

test("languages keep the canonical tab order", () => {
  expect(CLIENT_LANGUAGES).toEqual([
    "java",
    "python",
    "node",
    "go",
    "php",
    "csharp",
    "ruby",
  ]);
});

test("labels match the existing tab labels", () => {
  expect(CLIENT_LANGUAGE_LABELS).toEqual({
    java: "Java",
    python: "Python",
    node: "Node",
    go: "Go",
    php: "PHP",
    csharp: "C#",
    ruby: "Ruby",
  });
});

test("casing is snake_case for python and ruby only", () => {
  const snakeCase = CLIENT_LANGUAGES.filter(
    (language) => CLIENT_LANGUAGE_CASING[language] === "snake_case",
  );
  expect(snakeCase).toEqual(["python", "ruby"]);
});

test("aliases map slugs to labels and sync key is stable", () => {
  expect(CLIENT_LANGUAGE_ALIASES).toEqual(CLIENT_LANGUAGE_LABELS);
  expect(CLIENT_LANGUAGE_SYNC_KEY).toBe("progLangInExamples");
});

test("catalog follows slot order regardless of manifest order", () => {
  const catalog = buildClientCatalog([python, java], slots);
  expect(catalog.map((entry) => entry.language)).toEqual(slots);
});

test("rejects a manifest without a matching slot", () => {
  const unknown = { ...java, language: "cobol", displayName: "Cobol" };
  expect(() => buildClientCatalog([java, python, unknown], slots)).toThrow(
    /does not match any ClientTab slot/,
  );
});

test("rejects a slot without a manifest", () => {
  expect(() => buildClientCatalog([java], slots)).toThrow(/No client manifest/);
});

test("rejects duplicate displayNames", () => {
  const clash = { ...python, displayName: "Java" };
  expect(() => buildClientCatalog([java, clash], slots)).toThrow(
    /Duplicate client displayName/,
  );
});

test("rejects unsupported variableCase", () => {
  const kebab = { ...python, variableCase: "kebab-case" };
  expect(() => buildClientCatalog([java, kebab], slots)).toThrow(
    /Unsupported variableCase/,
  );
});
