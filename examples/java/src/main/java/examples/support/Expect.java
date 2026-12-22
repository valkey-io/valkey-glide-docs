package examples.support;

import java.util.Arrays;
import java.util.Objects;

/** Checks documented results so that a mismatch fails the example process. */
public final class Expect {
    private Expect() {}

    /**
     * Throws when {@code actual} differs from {@code expected}. Arrays are compared element by
     * element, including nested arrays.
     *
     * @param description what the value is, used in the failure message
     * @param expected the value the documentation shows
     * @param actual the value the example produced
     * @throws AssertionError if the values differ
     */
    public static void equal(String description, Object expected, Object actual) {
        if (!Objects.deepEquals(expected, actual)) {
            throw new AssertionError(
                description + ": expected " + format(expected) + " but got " + format(actual));
        }
    }

    private static String format(Object value) {
        if (value instanceof Object[]) {
            return Arrays.deepToString((Object[]) value);
        }
        return String.valueOf(value);
    }
}
