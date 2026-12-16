/**
 * Splits text on backtick-delimited spans so components can render code spans as <code>.
 */
export function splitInlineCode(text: string): { text: string; isCode: boolean }[] {
	return text
		.split(/`([^`]+)`/)
		.map((segment, index) => ({ text: segment, isCode: index % 2 === 1 }))
		.filter((segment) => segment.text.length > 0);
}
