using Valkey.Glide;

namespace ValkeyGlideExamples;

/// <summary>Runs one documentation example selected by name, or lists the example names.</summary>
internal static class Program
{
    private const string ListOption = "--list";

    private static readonly Dictionary<string, Func<Task>> Examples = new()
    {
        ["simple-ping"] = SimplePing.RunAsync,
        ["connection-configuration"] = ConnectionConfiguration.RunAsync,
        ["multiple-keys"] = MultipleKeys.RunAsync,
        ["pipeline-standalone"] = PipelineStandalone.RunAsync,
    };

    /// <summary>Runs the example named by the only argument, or prints every name for <c>--list</c>.</summary>
    /// <returns>0 on success, 1 on failure, 64 on usage error.</returns>
    public static async Task<int> Main(string[] args)
    {
        if (args is [ListOption])
        {
            Console.WriteLine(string.Join(Environment.NewLine, Examples.Keys));
            return 0;
        }

        if (args.Length != 1 || !Examples.TryGetValue(args[0], out var example))
        {
            Console.Error.WriteLine("Usage: dotnet ValkeyGlideExamples.dll <scenario>");
            Console.Error.WriteLine($"       dotnet ValkeyGlideExamples.dll {ListOption}");
            Console.Error.WriteLine($"Scenarios: {string.Join(", ", Examples.Keys)}");
            return 64;
        }

        Logger.SetLoggerConfig(Level.Warn);
        try
        {
            await example();
            return 0;
        }
        catch (Exception exception)
        {
            Console.Error.WriteLine($"Example {args[0]} failed: {exception}");
            return 1;
        }
    }
}
