// snippet-start:[usings]
using Valkey.Glide;
using Valkey.Glide.Pipeline;
using static Valkey.Glide.ConnectionConfiguration;
using static Valkey.Glide.Pipeline.Options;
// snippet-end:[usings]

namespace ValkeyGlideExamples;

/// <summary>Send batch commands: runs a non-atomic batch on a standalone server.</summary>
internal static class PipelineStandalone
{
    /// <summary>Runs the example.</summary>
    public static async Task RunAsync()
    {
        // snippet-start:[pipeline-standalone]
        // Create client configuration
        var config = new StandaloneClientConfigurationBuilder()
            .WithAddress("localhost", 6379)
            .Build();

        await using var client = await GlideClient.CreateClient(config);

        // Configure batch options
        var options = new BatchOptions(timeout: 2000);

        // Create non-atomic batch (false indicates pipeline mode)
        var pipeline = new Batch(isAtomic: false)
            .SetAsync("temp:key1", "value1")
            .SetAsync("temp:key2", "value2")
            .GetAsync("temp:key1")
            .GetAsync("temp:key2");

        var results = await client.Exec(pipeline, raiseOnError: false, options);
        Console.WriteLine($"Pipeline Results: {string.Join(", ", results!)}");
        // Pipeline Results: True, True, value1, value2
        // snippet-end:[pipeline-standalone]
    }
}
