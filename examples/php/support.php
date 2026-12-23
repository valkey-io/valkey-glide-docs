<?php

/**
 * Scaffolding shared by the example scripts. None of it appears in the docs.
 *
 * Warnings and notices become exceptions, so a call the extension rejects
 * fails the script instead of printing a warning and continuing.
 */

set_error_handler(
    static function (int $severity, string $message, string $file, int $line): bool {
        throw new ErrorException($message, 0, $severity, $file, $line);
    }
);

/**
 * Exits with status 1 when an example step did not produce the expected kind of result.
 */
function ensure(bool $condition, string $message): void
{
    if ($condition) {
        return;
    }
    fwrite(STDERR, "Example failed: {$message}\n");
    exit(1);
}
