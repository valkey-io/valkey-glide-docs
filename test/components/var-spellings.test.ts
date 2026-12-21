import { expect, test } from "vitest";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import Var from "../../src/components/Var.astro";
import {
  assertVarName,
  buildVarSpellings,
  toCamelCase,
  toSnakeCase,
} from "../../src/components/var-spellings";
import { CLIENT_LANGUAGE_CASING } from "../../src/components/client-languages";

test("converts between snake_case and lowerCamelCase", () => {
  expect(toSnakeCase("requestTimeout")).toBe("request_timeout");
  expect(toSnakeCase("request_timeout")).toBe("request_timeout");
  expect(toCamelCase("request_timeout")).toBe("requestTimeout");
  expect(toCamelCase("requestTimeout")).toBe("requestTimeout");
});

test("groups languages by the spelling their casing produces", () => {
  const spellings = buildVarSpellings("request_timeout");
  const snakeLanguages = Object.entries(CLIENT_LANGUAGE_CASING)
    .filter(([, variableCase]) => variableCase === "snake_case")
    .map(([language]) => language);

  expect(spellings.map((spelling) => spelling.text).sort()).toEqual([
    "requestTimeout",
    "request_timeout",
  ]);
  const snake = spellings.find(
    (spelling) => spelling.text === "request_timeout",
  );
  expect([...(snake?.languages ?? [])].sort()).toEqual(
    [...snakeLanguages].sort(),
  );
  const camel = spellings.find(
    (spelling) => spelling.text === "requestTimeout",
  );
  expect(camel?.languages).toContain("java");
});

test("returns a single spelling when casings agree", () => {
  expect(buildVarSpellings("timeout")).toHaveLength(1);
});

test("rejects names that are not snake_case or lowerCamelCase", () => {
  for (const name of [
    "Request_Timeout",
    "RequestTimeout",
    "request-timeout",
    "",
  ]) {
    expect(() => assertVarName(name)).toThrow(/snake_case or lowerCamelCase/);
  }
});

test("Var renders one span per spelling", async () => {
  const container = await AstroContainer.create();
  const html = await container.renderToString(Var, {
    props: { name: "request_timeout" },
  });

  expect(html).toContain("data-client-var");
  expect(html.match(/<span /g)).toHaveLength(2);
  expect(html).toContain("requestTimeout");
  expect(html).toContain("request_timeout");
});

test("Var renders plain code when every spelling matches", async () => {
  const container = await AstroContainer.create();
  const html = await container.renderToString(Var, {
    props: { name: "timeout" },
  });

  expect(html).not.toContain("data-client-var");
  expect(html).toMatch(/<code[^>]*>timeout<\/code>/);
});
