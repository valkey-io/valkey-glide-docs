// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import { CLIENT_LANGUAGE_KEYS, LABEL_TO_KEY } from './src/lib/client-languages.ts';

/**
 * Per-language filter rules derived from the language map, so adding a
 * language is a one-line change in src/lib/client-languages.ts.
 * Language-independent base rules live in src/styles/client-lang.css.
 */
const languageFilterCss = CLIENT_LANGUAGE_KEYS.map(
	(languageKey) => `
html[data-client-lang='${languageKey}'] [data-client-section]:not([data-langs~='${languageKey}']) { display: none; }
html[data-client-lang='${languageKey}'] [data-client-var] > span[data-langs~='${languageKey}'] { display: inline; }
html[data-client-lang='${languageKey}'] tr[data-na-langs~='${languageKey}'] { opacity: 0.45; }`,
).join('\n');

/**
 * Inline pre-paint script: restores the persisted language selection from
 * Starlight's synced-tabs storage, tracks tab activations, and syncs
 * selection across browser tabs.
 */
const clientLangScript = `
(() => {
	const labelToKey = ${JSON.stringify(LABEL_TO_KEY)};
	const storageKey = 'starlight-synced-tabs__lang';
	const applyLabel = (label) => {
		const languageKey = labelToKey[label];
		if (!languageKey) return;
		document.documentElement.dataset.clientLang = languageKey;
		document.dispatchEvent(
			new CustomEvent('client-lang-change', { detail: { key: languageKey, label } }),
		);
	};
	window.clientLanguageSync = { storageKey, labelToKey, applyLabel };
	try {
		applyLabel(localStorage.getItem(storageKey));
	} catch {}
	// Read the activated tab itself instead of localStorage: Starlight skips
	// persistence when an already-selected tab is clicked.
	const handleTabActivation = (event) => {
		const origin = event.target instanceof Element ? event.target : null;
		const tabsRoot = origin && origin.closest('starlight-tabs[data-sync-key="lang"]');
		if (!tabsRoot) return;
		queueMicrotask(() => {
			const selectedTab = tabsRoot.querySelector('[role="tab"][aria-selected="true"]');
			if (!selectedTab) return;
			const label = selectedTab.textContent.trim();
			if (!labelToKey[label]) return;
			applyLabel(label);
			// Persist ourselves so activating the default tab survives reloads.
			try {
				localStorage.setItem(storageKey, label);
			} catch {}
		});
	};
	document.addEventListener('click', handleTabActivation);
	document.addEventListener('keydown', handleTabActivation);
	window.addEventListener('storage', (event) => {
		if (event.key === storageKey) applyLabel(event.newValue);
	});
})();
`;

// https://astro.build/config
export default defineConfig({
	integrations: [
		starlight({
			title: 'My Docs',
			social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/withastro/starlight' }],
			head: [
				{ tag: 'script', content: clientLangScript },
				{ tag: 'style', content: languageFilterCss },
			],
			customCss: ['./src/styles/client-lang.css'],
			components: { SocialIcons: './src/components/SocialIconsWithPicker.astro' },
			sidebar: [
				{
					label: 'Demo: CSS filter',
					items: [
						{ label: 'Page A: Language sections', slug: 'demo/page-a' },
						{ label: 'Page B: Cross-page persistence', slug: 'demo/page-b' },
					],
				},
				{
					label: 'Demo: tab reuse',
					items: [
						{ label: 'Tab reuse A: hidden prose tabs', slug: 'demo/tab-reuse-a' },
						{ label: 'Tab reuse B: persistence', slug: 'demo/tab-reuse-b' },
					],
				},
				{
					label: 'Guides',
					items: [
						// Each item here is one entry in the navigation menu.
						{ label: 'Example Guide', slug: 'guides/example' },
					],
				},
				{
					label: 'Reference',
					items: [{ autogenerate: { directory: 'reference' } }],
				},
			],
		}),
	],
});
