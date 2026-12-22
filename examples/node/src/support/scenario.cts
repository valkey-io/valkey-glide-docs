/**
 * Wiring that turns the documented examples into programs that exit non-zero on failure.
 *
 * Loading this module makes every `console.error` call set `process.exitCode = 1`,
 * because several documented examples report failures by logging them instead of
 * throwing.
 */
const logError = console.error.bind(console);

console.error = (...messages: unknown[]): void => {
  process.exitCode = 1;
  logError(...messages);
};
