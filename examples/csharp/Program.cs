using Valkey.Glide;

namespace ValkeyGlideExamples;

/// <summary>Runs one documentation example selected by name, or lists the example names.</summary>
internal static class Program
{
    private const string ListOption = "--list";
    private const string ClientVersionOption = "--client-version";

    private static readonly Dictionary<string, Func<Task>> Examples = new()
    {
        ["simple-ping"] = SimplePing.RunAsync,
        ["connection-configuration"] = ConnectionConfiguration.RunAsync,
        ["update-keys"] = UpdateKeys.RunAsync,
        ["multiple-keys"] = MultipleKeys.RunAsync,
        ["atomic-batch-standalone"] = AtomicBatchStandalone.RunAsync,
        ["atomic-batch-cluster"] = AtomicBatchCluster.RunAsync,
        ["pipeline-standalone"] = PipelineStandalone.RunAsync,
        ["pipeline-cluster"] = PipelineCluster.RunAsync,
    };

    /// <summary>
    /// Runs the example named by the only argument, prints every name for <c>--list</c>,
    /// or prints the loaded Valkey.Glide version for <c>--client-version</c>.
    /// </summary>
    /// <returns>0 on success, 1 on failure, 64 on usage error.</returns>
    public static async Task<int> Main(string[] args)
    {
        if (args is [ListOption])
        {
            Console.WriteLine(string.Join(Environment.NewLine, Examples.Keys));
            return 0;
        }

        if (args is [ClientVersionOption])
        {
            Console.WriteLine(ClientVersion());
            return 0;
        }

        if (args.Length != 1 || !Examples.TryGetValue(args[0], out var example))
        {
            Console.Error.WriteLine("Usage: dotnet ValkeyGlideExamples.dll <scenario>");
            Console.Error.WriteLine($"       dotnet ValkeyGlideExamples.dll {ListOption}");
            Console.Error.WriteLine($"       dotnet ValkeyGlideExamples.dll {ClientVersionOption}");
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

    private static string ClientVersion()
    {
        var assembly = typeof(Logger).Assembly;
        var informational = assembly
            .GetCustomAttributes(typeof(System.Reflection.AssemblyInformationalVersionAttribute), inherit: false)
            .Cast<System.Reflection.AssemblyInformationalVersionAttribute>()
            .FirstOrDefault()?.InformationalVersion;
        return informational ?? assembly.GetName().Version?.ToString() ?? "unknown";
    }
}
