/**
 * Runtime verification of the CSS language-filter PoC over raw CDP.
 * Assumes the built site is served at BASE_URL and a Chromium instance
 * exposes its DevTools endpoint at DEBUG_URL.
 */
const BASE_URL = 'http://127.0.0.1:4823';
const DEBUG_URL = 'http://127.0.0.1:9777';

const messageWaiters = new Map();
let nextMessageId = 1;
let socket;

async function connect() {
	const targets = await fetch(`${DEBUG_URL}/json`).then((response) => response.json());
	const pageTarget = targets.find((target) => target.type === 'page');
	socket = new WebSocket(pageTarget.webSocketDebuggerUrl);
	await new Promise((resolve, reject) => {
		socket.onopen = resolve;
		socket.onerror = reject;
	});
	socket.onmessage = (event) => {
		const message = JSON.parse(event.data);
		if (!messageWaiters.has(message.id)) return;
		messageWaiters.get(message.id)(message);
		messageWaiters.delete(message.id);
	};
}

function send(method, params = {}) {
	const id = nextMessageId++;
	socket.send(JSON.stringify({ id, method, params }));
	return new Promise((resolve, reject) => {
		messageWaiters.set(id, (message) => {
			if (message.error) reject(new Error(`${method}: ${message.error.message}`));
			else resolve(message.result);
		});
	});
}

async function evaluate(expression) {
	const result = await send('Runtime.evaluate', {
		expression,
		returnByValue: true,
		awaitPromise: true,
	});
	if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
	return result.result.value;
}

async function navigate(url) {
	await send('Page.navigate', { url });
	await evaluate(
		`new Promise((resolve) => {
			if (document.readyState === 'complete') resolve();
			else window.addEventListener('load', () => resolve(), { once: true });
		}).then(() => true)`,
	);
}

const PAGE_STATE = `JSON.stringify({
	clientLang: document.documentElement.dataset.clientLang ?? null,
	stored: localStorage.getItem('starlight-synced-tabs__lang'),
	sections: [...document.querySelectorAll('[data-client-section]')].map((section) => ({
		langs: section.dataset.langs,
		visible: getComputedStyle(section).display !== 'none',
	})),
	pickerValue: document.querySelector('[data-language-picker]')?.value ?? null,
	selectedTabLabel:
		document
			.querySelector('starlight-tabs[data-sync-key="lang"] [role="tab"][aria-selected="true"]')
			?.textContent.trim() ?? null,
})`;

function check(label, condition) {
	const status = condition ? 'PASS' : 'FAIL';
	console.log(`${status}: ${label}`);
	if (!condition) process.exitCode = 1;
}

await connect();
await send('Page.enable');

// Step 1: fresh visit, no selection -> everything visible.
await navigate(`${BASE_URL}/demo/page-a/`);
await evaluate(`localStorage.clear(); true`);
await navigate(`${BASE_URL}/demo/page-a/`);
let state = JSON.parse(await evaluate(PAGE_STATE));
check('no selection: clientLang attribute absent', state.clientLang === null);
check(
	'no selection: all sections visible',
	state.sections.length === 3 && state.sections.every((section) => section.visible),
);

// Step 2: click the Java tab.
await evaluate(
	`[...document.querySelectorAll('starlight-tabs[data-sync-key="lang"] [role="tab"]')]
		.find((tab) => tab.textContent.trim() === 'Java').click(); true`,
);
await evaluate(`new Promise((resolve) => setTimeout(resolve, 50)).then(() => true)`);
state = JSON.parse(await evaluate(PAGE_STATE));
check('after Java click: clientLang=java', state.clientLang === 'java');
check('after Java click: stored label is Java', state.stored === 'Java');
check(
	'after Java click: java section visible',
	state.sections.find((section) => section.langs === 'java').visible === true,
);
check(
	'after Java click: node+python section hidden',
	state.sections.find((section) => section.langs === 'node python').visible === false,
);

// Step 3: reload -> selection restored by the pre-paint head script.
await navigate(`${BASE_URL}/demo/page-a/`);
state = JSON.parse(await evaluate(PAGE_STATE));
check('after reload: clientLang=java persists', state.clientLang === 'java');
check(
	'after reload: non-java section still hidden',
	state.sections.find((section) => section.langs === 'node python').visible === false,
);

// Step 3b: prove pre-paint ordering - attribute is set before first paint.
await send('Page.addScriptToEvaluateOnNewDocument', {
	source: `window.__paintLang = undefined;
		requestAnimationFrame(() => { window.__paintLang = document.documentElement.dataset.clientLang; });`,
});
await navigate(`${BASE_URL}/demo/page-a/`);
await evaluate(`new Promise((resolve) => requestAnimationFrame(() => resolve(true)))`);
const paintLang = await evaluate(`window.__paintLang`);
check('attribute set by first animation frame (pre-paint)', paintLang === 'java');

// Step 4: navigate to page B -> selection carries, go-only section hidden.
await navigate(`${BASE_URL}/demo/page-b/`);
state = JSON.parse(await evaluate(PAGE_STATE));
check('page B: clientLang=java carries over', state.clientLang === 'java');
check(
	'page B: go-only section hidden',
	state.sections.find((section) => section.langs === 'go').visible === false,
);
const selectedTabLabel = await evaluate(
	`document.querySelector('starlight-tabs[data-sync-key="lang"] [role="tab"][aria-selected="true"]').textContent.trim()`,
);
check('page B: Java tab selected by Starlight sync', selectedTabLabel === 'Java');

// Step 5: switch to Go on page B -> go section shows, then back on page A java hides.
await evaluate(
	`[...document.querySelectorAll('starlight-tabs[data-sync-key="lang"] [role="tab"]')]
		.find((tab) => tab.textContent.trim() === 'Go').click(); true`,
);
await evaluate(`new Promise((resolve) => setTimeout(resolve, 50)).then(() => true)`);
state = JSON.parse(await evaluate(PAGE_STATE));
check('page B after Go click: clientLang=go', state.clientLang === 'go');
check(
	'page B after Go click: go section visible',
	state.sections.find((section) => section.langs === 'go').visible === true,
);
await navigate(`${BASE_URL}/demo/page-a/`);
state = JSON.parse(await evaluate(PAGE_STATE));
check(
	'back on page A with go: all sections hidden',
	state.sections.every((section) => section.visible === false),
);

// Step 6: picker reflects current selection on load (still go from step 5).
state = JSON.parse(await evaluate(PAGE_STATE));
check('picker: reflects persisted selection (go) on load', state.pickerValue === 'go');

// Step 7: change picker to Python -> storage, attribute, sections, tabs all update
// and focus stays on the picker (no focus/scroll steal).
await evaluate(
	`(() => {
		const picker = document.querySelector('[data-language-picker]');
		picker.focus();
		window.__scrollBefore = [window.scrollX, window.scrollY];
		picker.value = 'python';
		picker.dispatchEvent(new Event('change', { bubbles: true }));
		return true;
	})()`,
);
await evaluate(`new Promise((resolve) => setTimeout(resolve, 50)).then(() => true)`);
state = JSON.parse(await evaluate(PAGE_STATE));
check('picker change: clientLang=python', state.clientLang === 'python');
check('picker change: stored label is Python', state.stored === 'Python');
check(
	'picker change: node+python section visible',
	state.sections.find((section) => section.langs === 'node python').visible === true,
);
check(
	'picker change: java section hidden',
	state.sections.find((section) => section.langs === 'java').visible === false,
);
check('picker change: visible code tabs switched to Python', state.selectedTabLabel === 'Python');
const focusState = JSON.parse(
	await evaluate(
		`JSON.stringify({
			activeIsPicker: document.activeElement === document.querySelector('[data-language-picker]'),
			scrollUnchanged:
				window.scrollX === window.__scrollBefore[0] && window.scrollY === window.__scrollBefore[1],
		})`,
	),
);
check('picker change: focus stays on picker', focusState.activeIsPicker === true);
check('picker change: scroll position unchanged', focusState.scrollUnchanged === true);

// Step 8: picker selection persists across reload and page A -> B.
await navigate(`${BASE_URL}/demo/page-a/`);
state = JSON.parse(await evaluate(PAGE_STATE));
check('picker after reload: value=python', state.pickerValue === 'python');
check('picker after reload: clientLang=python', state.clientLang === 'python');
await navigate(`${BASE_URL}/demo/page-b/`);
state = JSON.parse(await evaluate(PAGE_STATE));
check('picker on page B: value=python', state.pickerValue === 'python');
check('picker on page B: Python tab selected', state.selectedTabLabel === 'Python');
check(
	'picker on page B: go-only section hidden',
	state.sections.find((section) => section.langs === 'go').visible === false,
);

// Step 9: code-tab click updates the picker.
await evaluate(
	`[...document.querySelectorAll('starlight-tabs[data-sync-key="lang"] [role="tab"]')]
		.find((tab) => tab.textContent.trim() === 'Node').click(); true`,
);
await evaluate(`new Promise((resolve) => setTimeout(resolve, 50)).then(() => true)`);
state = JSON.parse(await evaluate(PAGE_STATE));
check('tab click: picker follows to node', state.pickerValue === 'node');
check('tab click: clientLang=node', state.clientLang === 'node');

// Step 10: tab-reuse pages - header picker drives hidden-tablist blocks.
const LANG_CONTENT_STATE = `JSON.stringify(
	[...document.querySelectorAll('[data-lang-content] starlight-tabs')].map((tabsRoot) => {
		const visiblePanel = [...tabsRoot.querySelectorAll(':scope > [role="tabpanel"]')]
			.find((panel) => !panel.hidden);
		return visiblePanel ? visiblePanel.textContent.trim().slice(0, 40) : null;
	}),
)`;
await navigate(`${BASE_URL}/demo/tab-reuse-a/`);
state = JSON.parse(await evaluate(PAGE_STATE));
check('tab-reuse A: picker reflects node on load', state.pickerValue === 'node');
let langContentPanels = JSON.parse(await evaluate(LANG_CONTENT_STATE));
check('tab-reuse A: hidden prose block restored to Node', /^Node prose/.test(langContentPanels[0]));
await evaluate(
	`(() => {
		const picker = document.querySelector('[data-language-picker]');
		picker.focus();
		picker.value = 'java';
		picker.dispatchEvent(new Event('change', { bubbles: true }));
		return true;
	})()`,
);
await evaluate(`new Promise((resolve) => setTimeout(resolve, 50)).then(() => true)`);
state = JSON.parse(await evaluate(PAGE_STATE));
langContentPanels = JSON.parse(await evaluate(LANG_CONTENT_STATE));
check('tab-reuse A: picker change switches visible code tabs', state.selectedTabLabel === 'Java');
check('tab-reuse A: hidden prose block shows Java', /^Java prose/.test(langContentPanels[0]));
check('tab-reuse A: partial block shows Java-only note', /^Java-only/.test(langContentPanels[1]));
const pickerStillFocused = await evaluate(
	`document.activeElement === document.querySelector('[data-language-picker]')`,
);
check('tab-reuse A: focus stays on picker', pickerStillFocused === true);

// Step 11: visible code-tab click on tab-reuse page updates picker + hidden blocks.
await evaluate(
	`[...document.querySelectorAll('starlight-tabs [role="tab"]')]
		.filter((tab) => !tab.closest('[data-lang-content]'))
		.find((tab) => tab.textContent.trim() === 'Go').click(); true`,
);
await evaluate(`new Promise((resolve) => setTimeout(resolve, 50)).then(() => true)`);
state = JSON.parse(await evaluate(PAGE_STATE));
langContentPanels = JSON.parse(await evaluate(LANG_CONTENT_STATE));
check('tab-reuse A: tab click moves picker to go', state.pickerValue === 'go');
check('tab-reuse A: tab click switches hidden prose to Go', /^Go prose/.test(langContentPanels[0]));

// Step 12: selection carries to tab-reuse page B.
await navigate(`${BASE_URL}/demo/tab-reuse-b/`);
state = JSON.parse(await evaluate(PAGE_STATE));
langContentPanels = JSON.parse(await evaluate(LANG_CONTENT_STATE));
check('tab-reuse B: picker carries go', state.pickerValue === 'go');
check('tab-reuse B: install block shows Go', /^Go install/.test(langContentPanels[0]));

// Step 13: <Var> inline variable names follow the selection.
const VAR_STATE = `JSON.stringify(
	[...document.querySelectorAll('[data-client-var]')].map((varElement) =>
		[...varElement.querySelectorAll('span')]
			.filter((span) => span.checkVisibility())
			.map((span) => span.textContent),
	),
)`;
const changePickerTo = async (languageKey) => {
	await evaluate(
		`(() => {
			const picker = document.querySelector('[data-language-picker]');
			picker.value = '${languageKey}';
			picker.dispatchEvent(new Event('change', { bubbles: true }));
			return true;
		})()`,
	);
	await evaluate(`new Promise((resolve) => setTimeout(resolve, 50)).then(() => true)`);
};
await navigate(`${BASE_URL}/demo/page-a/`);
await evaluate(`localStorage.clear(); true`);
await navigate(`${BASE_URL}/demo/page-a/`);
let varState = JSON.parse(await evaluate(VAR_STATE));
check('vars, no selection: 4 Var instances rendered', varState.length === 4);
check(
	'vars, no selection: exactly one visible variant each',
	varState.every((variants) => variants.length === 1),
);
check(
	'vars, no selection: snake default shown',
	varState[0][0] === 'client_timeout' && varState[3][0] === 'request_timeout',
);

await changePickerTo('java');
varState = JSON.parse(await evaluate(VAR_STATE));
check(
	'vars, java: camelCase shown everywhere incl. ClientSection',
	JSON.stringify(varState) ===
		JSON.stringify([['clientTimeout'], ['maxRetryCount'], ['connectionStatus'], ['requestTimeout']]),
);

await changePickerTo('python');
varState = JSON.parse(await evaluate(VAR_STATE));
check(
	'vars, python: snake shown in prose, java section var fully hidden',
	JSON.stringify(varState) ===
		JSON.stringify([['client_timeout'], ['max_retry_count'], ['connection_status'], []]),
);

await navigate(`${BASE_URL}/demo/page-a/`);
varState = JSON.parse(await evaluate(VAR_STATE));
check(
	'vars, after reload: python variants persist',
	varState[0][0] === 'client_timeout' && varState[1][0] === 'max_retry_count',
);

// Step 14: full 7-language set - picker options, Ruby selection, ruby+php section.
const pickerOptionLabels = JSON.parse(
	await evaluate(
		`JSON.stringify([...document.querySelector('[data-language-picker]').options].map((option) => option.textContent.trim()))`,
	),
);
check(
	'picker offers All + 7 languages',
	JSON.stringify(pickerOptionLabels) ===
		JSON.stringify(['All', 'Java', 'Python', 'Node', 'Go', 'C#', 'PHP', 'Ruby']),
);
await changePickerTo('ruby');
state = JSON.parse(await evaluate(PAGE_STATE));
varState = JSON.parse(await evaluate(VAR_STATE));
check('ruby: clientLang=ruby', state.clientLang === 'ruby');
check('ruby: stored label is Ruby', state.stored === 'Ruby');
check('ruby: Ruby code tab selected', state.selectedTabLabel === 'Ruby');
check(
	'ruby: ruby+php section visible, others hidden',
	state.sections.find((section) => section.langs === 'ruby php').visible === true &&
		state.sections.find((section) => section.langs === 'java').visible === false &&
		state.sections.find((section) => section.langs === 'node python').visible === false,
);
check(
	'ruby: snake_case Vars shown in prose',
	varState[0][0] === 'client_timeout' && varState[1][0] === 'max_retry_count',
);

// Step 15: connection-options reference page (content-dense stress test).
// Ruby is still selected and stored from step 14.
const OPTION_NAME_STATE = (anchorId) => `JSON.stringify(
	[...document.querySelectorAll('#${anchorId} [data-option-name] > span')]
		.filter((span) => span.checkVisibility())
		.map((span) => span.textContent.trim()),
)`;
await navigate(`${BASE_URL}/reference/connection-options/`);
await evaluate(`new Promise((resolve) => requestAnimationFrame(() => resolve(true)))`);
const longPagePaintLang = await evaluate(`window.__paintLang`);
check('connection-options: ruby attribute set at first rAF (pre-paint)', longPagePaintLang === 'ruby');
let optionNameState = JSON.parse(await evaluate(OPTION_NAME_STATE('option-request-timeout')));
check(
	'connection-options, ruby: request-timeout identifier is `timeout`',
	JSON.stringify(optionNameState) === JSON.stringify(['timeout']),
);
const rubyDefaultText = await evaluate(
	`[...document.querySelectorAll('#option-request-timeout ~ p [data-option-default] > span')]
		.filter((span) => span.checkVisibility())
		.map((span) => span.textContent.trim())
		.join('|')`,
);
check('connection-options, ruby: default variant shows 5.0 s', rubyDefaultText === '5.0 s');
const dimState = JSON.parse(
	await evaluate(
		`JSON.stringify({
			naOpacity: getComputedStyle(document.querySelector('tr[data-na-langs~="ruby"]')).opacity,
			normalOpacity: getComputedStyle(document.querySelector('.connection-option-table tbody tr:not([data-na-langs])')).opacity,
		})`,
	),
);
check(
	'connection-options, ruby: not-available rows dimmed, others not',
	Number(dimState.naOpacity) < 1 && Number(dimState.normalOpacity) === 1,
);
optionNameState = JSON.parse(await evaluate(OPTION_NAME_STATE('option-circuit-breaker')));
check(
	'connection-options, ruby: unavailable option marked not available',
	optionNameState.length === 1 && /not available/.test(optionNameState[0]),
);

await changePickerTo('python');
optionNameState = JSON.parse(await evaluate(OPTION_NAME_STATE('option-request-timeout')));
check(
	'connection-options, python: identifier flips to request_timeout',
	JSON.stringify(optionNameState) === JSON.stringify(['request_timeout']),
);
const exampleState = JSON.parse(
	await evaluate(
		`JSON.stringify(
			[...document.querySelectorAll('[data-client-section]')]
				.filter((section) => getComputedStyle(section).display !== 'none')
				.map((section) => section.dataset.langs),
		)`,
	),
);
check(
	'connection-options, python: only python group examples visible',
	exampleState.length === 2 && exampleState.every((langs) => langs === 'python'),
);
// Rows not-available for ruby but available for python must undim; rows
// not-available for python themselves (e.g. default-decoder) stay dimmed.
const pythonDimState = JSON.parse(
	await evaluate(
		`JSON.stringify({
			rubyOnlyDimmed: [...document.querySelectorAll('tr[data-na-langs~="ruby"]:not([data-na-langs~="python"])')]
				.filter((row) => Number(getComputedStyle(row).opacity) < 1).length,
			pythonDimmed: [...document.querySelectorAll('tr[data-na-langs~="python"]')]
				.filter((row) => Number(getComputedStyle(row).opacity) < 1).length,
		})`,
	),
);
check(
	'connection-options, python: dimming follows python availability',
	pythonDimState.rubyOnlyDimmed === 0 && pythonDimState.pythonDimmed === 1,
);

await changePickerTo('');
optionNameState = JSON.parse(await evaluate(OPTION_NAME_STATE('option-request-timeout')));
check(
	'connection-options, no selection: canonical display name shown',
	JSON.stringify(optionNameState) === JSON.stringify(['Request timeout']),
);
const allExamplesVisible = await evaluate(
	`[...document.querySelectorAll('[data-client-section]')]
		.every((section) => getComputedStyle(section).display !== 'none')`,
);
check('connection-options, no selection: all 14 group examples visible', allExamplesVisible === true);

// Page weight: DOM node counts for the stress report.
const connectionOptionsNodeCount = await evaluate(`document.getElementsByTagName('*').length`);
await navigate(`${BASE_URL}/demo/page-a/`);
const demoPageNodeCount = await evaluate(`document.getElementsByTagName('*').length`);
console.log(`INFO: DOM nodes - connection-options: ${connectionOptionsNodeCount}, demo page-a: ${demoPageNodeCount}`);

socket.close();
console.log(process.exitCode ? 'RESULT: FAILURES' : 'RESULT: ALL PASS');
