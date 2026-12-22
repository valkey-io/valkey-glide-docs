import {
  CLIENT_LANGUAGES,
  DEFAULT_CLIENT_LANGUAGE,
  SITE_LANGUAGE_ATTRIBUTE,
  type ClientLanguage,
} from "./client-languages";

/**
 * Builds the CSS that shows Section blocks and Var spellings for the
 * language in `html[data-client-lang]`. An absent attribute behaves as the
 * default language.
 */
export function buildSiteLanguageContentCss(
  languages: readonly ClientLanguage[] = CLIENT_LANGUAGES,
  defaultLanguage: ClientLanguage = DEFAULT_CLIENT_LANGUAGE,
  attribute: string = SITE_LANGUAGE_ATTRIBUTE,
): string {
  const perLanguage = languages.map(
    (language) => `
html[${attribute}="${language}"] [data-client-section]:not([data-client-section="${language}"]) { display: none; }
html[${attribute}="${language}"] [data-client-var] > [data-languages~="${language}"] { display: inline; }`,
  );
  return `
[data-client-var] > span { display: none; }
html:not([${attribute}]) [data-client-section]:not([data-client-section="${defaultLanguage}"]) { display: none; }
html:not([${attribute}]) [data-client-var] > [data-languages~="${defaultLanguage}"] { display: inline; }
${perLanguage.join("\n")}
`;
}

/** Stylesheet registered in the Starlight head. */
export const siteLanguageContentCss = buildSiteLanguageContentCss();
