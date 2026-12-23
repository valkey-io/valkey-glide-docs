namespace ValkeyGlideExamples;

/// <summary>Checks documented results and fails the scenario on a mismatch.</summary>
internal static class Expect
{
    /// <summary>Throws when <paramref name="actual"/> differs from <paramref name="expected"/>.</summary>
    /// <param name="expected">Value the documentation promises.</param>
    /// <param name="actual">Value the client returned.</param>
    /// <param name="description">What the value is, for the failure message.</param>
    public static void Equal<T>(T expected, T actual, string description)
    {
        if (EqualityComparer<T>.Default.Equals(expected, actual))
        {
            return;
        }

        throw new InvalidOperationException($"{description}: expected {expected}, got {actual}");
    }
}
