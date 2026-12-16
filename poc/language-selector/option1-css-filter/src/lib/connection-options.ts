/**
 * Connection-options data access for the reference page.
 * Loads the option catalog and the seven per-language manifests, validates
 * them at build time (unknown, missing, duplicate, or malformed keys throw),
 * and exposes grouping helpers for the page components.
 */
import { CLIENT_LANGUAGES, type ClientLanguageKey } from './client-languages';
import optionCatalog from '../data/connection-options/options.json';
import javaOptions from '../data/connection-options/java.json';
import pythonOptions from '../data/connection-options/python.json';
import nodeOptions from '../data/connection-options/node.json';
import goOptions from '../data/connection-options/go.json';
import csharpOptions from '../data/connection-options/csharp.json';
import phpOptions from '../data/connection-options/php.json';
import rubyOptions from '../data/connection-options/ruby.json';

export interface CatalogOption {
	displayName: string;
	description: string;
	type: string;
	default: string;
	scope: 'standalone' | 'cluster' | 'both';
	advanced: boolean;
	docs?: string;
}

export interface LanguageEntry {
	name: string;
	default?: string;
	note?: string;
}

type ManifestEntry = LanguageEntry | 'not_available';

interface Manifest {
	language: string;
	displayName: string;
	options: Record<string, ManifestEntry>;
}

const catalogGroups = optionCatalog.groups as Record<string, { options: Record<string, CatalogOption> }>;

const languageManifests = [
	javaOptions,
	pythonOptions,
	nodeOptions,
	goOptions,
	csharpOptions,
	phpOptions,
	rubyOptions,
] as Manifest[];

const catalogOptionKeys = Object.values(catalogGroups).flatMap((group) => Object.keys(group.options));

const VALID_SCOPES = ['standalone', 'cluster', 'both'];

function findDuplicates(values: string[]): string[] {
	return values.filter((value, index) => values.indexOf(value) !== index);
}

function isValidLanguageEntry(entry: ManifestEntry): boolean {
	if (entry === 'not_available') return true;
	if (typeof entry !== 'object' || entry === null) return false;
	if (typeof entry.name !== 'string' || !entry.name) return false;
	if (entry.default != null && typeof entry.default !== 'string') return false;
	return entry.note == null || typeof entry.note === 'string';
}

function validate(): void {
	const validationErrors: string[] = [];
	const duplicateCatalogKeys = findDuplicates(catalogOptionKeys);
	if (duplicateCatalogKeys.length) {
		validationErrors.push(`Duplicate catalog keys: ${duplicateCatalogKeys.join(', ')}.`);
	}

	const duplicateLanguages = findDuplicates(languageManifests.map((manifest) => manifest.language));
	if (duplicateLanguages.length) {
		validationErrors.push(`Duplicate client languages: ${duplicateLanguages.join(', ')}.`);
	}

	const unknownLanguages = languageManifests.filter((manifest) => !(manifest.language in CLIENT_LANGUAGES));
	for (const manifest of unknownLanguages) {
		validationErrors.push(`Manifest language "${manifest.language}" is not in CLIENT_LANGUAGES.`);
	}

	for (const [optionKey, option] of Object.values(catalogGroups).flatMap((group) => Object.entries(group.options))) {
		if (!VALID_SCOPES.includes(option.scope)) {
			validationErrors.push(`Invalid scope "${option.scope}" for option ${optionKey}.`);
		}
	}

	for (const manifest of languageManifests) {
		const languageKeys = Object.keys(manifest.options);
		const unknownKeys = languageKeys.filter((key) => !catalogOptionKeys.includes(key));
		const missingKeys = catalogOptionKeys.filter((key) => !languageKeys.includes(key));
		const invalidKeys = languageKeys.filter((key) => !isValidLanguageEntry(manifest.options[key]!));
		if (unknownKeys.length) {
			validationErrors.push(`Unknown ${manifest.displayName} option keys: ${unknownKeys.join(', ')}.`);
		}
		if (missingKeys.length) {
			validationErrors.push(`${manifest.displayName} is missing options: ${missingKeys.join(', ')}.`);
		}
		if (invalidKeys.length) {
			validationErrors.push(`Invalid ${manifest.displayName} entries: ${invalidKeys.join(', ')}.`);
		}
	}

	if (validationErrors.length) {
		throw new Error(['Invalid connection option data.', ...validationErrors].join(' '));
	}
}

validate();

export interface GroupOption extends CatalogOption {
	key: string;
	naLangs: ClientLanguageKey[];
}

/** Options of one catalog group, each annotated with the languages lacking it. */
export function getGroupOptions(groupKey: string): GroupOption[] {
	const group = catalogGroups[groupKey];
	if (!group) throw new Error(`Unknown connection-option group: ${groupKey}`);
	return Object.entries(group.options).map(([key, option]) => ({
		key,
		...option,
		naLangs: languageManifests
			.filter((manifest) => manifest.options[key] === 'not_available')
			.map((manifest) => manifest.language as ClientLanguageKey),
	}));
}

export interface LanguageRow {
	displayName: string;
	name?: string;
	default?: string;
	note?: string;
}

/** Full per-language matrix rows for one option (for the disclosure table). */
export function getLanguageRows(optionKey: string): LanguageRow[] {
	return languageManifests.map((manifest) => {
		const entry = manifest.options[optionKey]!;
		return { displayName: manifest.displayName, ...(entry === 'not_available' ? {} : entry) };
	});
}

export interface NameVariant {
	langs: ClientLanguageKey[];
	name: string | null; // null = not available for these languages
}

/** Per-language identifiers grouped by shared spelling, in manifest order. */
export function getNameVariants(optionKey: string): NameVariant[] {
	const variants: NameVariant[] = [];
	for (const manifest of languageManifests) {
		const entry = manifest.options[optionKey]!;
		const name = entry === 'not_available' ? null : entry.name;
		const existing = variants.find((variant) => variant.name === name);
		if (existing) existing.langs.push(manifest.language as ClientLanguageKey);
		else variants.push({ langs: [manifest.language as ClientLanguageKey], name });
	}
	return variants;
}

export interface DefaultVariants {
	common: string;
	variants: { langs: ClientLanguageKey[]; value: string }[];
	uniform: boolean; // true when every language uses the common default
}

/** Per-language default values grouped by shared value ("—" when unavailable). */
export function getDefaultVariants(optionKey: string): DefaultVariants {
	const catalogOption = Object.values(catalogGroups)
		.flatMap((group) => Object.entries(group.options))
		.find(([key]) => key === optionKey);
	if (!catalogOption) throw new Error(`Unknown connection-option key: ${optionKey}`);
	const common = catalogOption[1].default;

	const variants: { langs: ClientLanguageKey[]; value: string }[] = [];
	for (const manifest of languageManifests) {
		const entry = manifest.options[optionKey]!;
		const value = entry === 'not_available' ? '—' : (entry.default ?? common);
		const existing = variants.find((variant) => variant.value === value);
		if (existing) existing.langs.push(manifest.language as ClientLanguageKey);
		else variants.push({ langs: [manifest.language as ClientLanguageKey], value });
	}
	return { common, variants, uniform: variants.length === 1 && variants[0]!.value === common };
}
