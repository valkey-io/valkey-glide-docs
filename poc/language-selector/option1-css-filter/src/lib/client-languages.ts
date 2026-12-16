/**
 * Single source of truth for supported client languages.
 * Keys are used in `data-langs` / `data-client-lang` attributes;
 * labels must match the `<TabItem label>` text used in synced code tabs.
 */
export const CLIENT_LANGUAGES = {
	java: 'Java',
	python: 'Python',
	node: 'Node',
	go: 'Go',
	csharp: 'C#',
	php: 'PHP',
	ruby: 'Ruby',
} as const;

export type ClientLanguageKey = keyof typeof CLIENT_LANGUAGES;

export const CLIENT_LANGUAGE_KEYS = Object.keys(CLIENT_LANGUAGES) as ClientLanguageKey[];

/** Reverse map from display label to language key, for the head script. */
export const LABEL_TO_KEY: Record<string, ClientLanguageKey> = Object.fromEntries(
	Object.entries(CLIENT_LANGUAGES).map(([key, label]) => [label, key as ClientLanguageKey]),
);

export type CaseStyle = 'snake' | 'camel';

/** Identifier naming convention per client language; one line per new language. */
export const CASE_STYLES: Record<ClientLanguageKey, CaseStyle> = {
	java: 'camel',
	python: 'snake',
	node: 'camel',
	go: 'camel',
	csharp: 'camel',
	php: 'camel',
	ruby: 'snake',
};

const IDENTIFIER_PATTERN = /^[a-zA-Z][a-zA-Z0-9_]*$/;

/** Split a snake_case or camelCase identifier into lowercase words. */
export function splitIdentifierWords(name: string): string[] {
	if (!IDENTIFIER_PATTERN.test(name)) {
		throw new Error(`Not a plain snake_case/camelCase identifier: "${name}"`);
	}
	return name
		.split('_')
		.flatMap((segment) => segment.split(/(?=[A-Z])/))
		.filter((word) => word.length > 0)
		.map((word) => word.toLowerCase());
}

/** Render a canonical identifier in the given case style. */
export function formatIdentifier(name: string, style: CaseStyle): string {
	const words = splitIdentifierWords(name);
	if (style === 'snake') return words.join('_');
	const [firstWord, ...restWords] = words;
	return firstWord + restWords.map((word) => word[0]!.toUpperCase() + word.slice(1)).join('');
}

// Build-time sanity checks: this module is loaded during every build.
function assertEqual(actual: string, expected: string) {
	if (actual !== expected) throw new Error(`Expected "${expected}", got "${actual}"`);
}
assertEqual(formatIdentifier('client_timeout', 'camel'), 'clientTimeout');
assertEqual(formatIdentifier('clientTimeout', 'snake'), 'client_timeout');
assertEqual(formatIdentifier('timeout', 'camel'), 'timeout');
assertEqual(formatIdentifier('maxRetryCount', 'snake'), 'max_retry_count');
