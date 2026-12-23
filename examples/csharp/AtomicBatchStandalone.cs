// snippet-start:[usings]
using Valkey.Glide;
using Valkey.Glide.Pipeline;
using static Valkey.Glide.ConnectionConfiguration;
using static Valkey.Glide.Pipeline.Options;
// snippet-end:[usings]

namespace ValkeyGlideExamples;

/// <summary>Send batch commands: runs an atomic batch on a standalone server.</summary>
internal static class AtomicBatchStandalone
{
    /// <summary>Runs the example.</summary>
    public static async Task RunAsync()
    {
        // snippet-start:[atomic-batch-standalone]
        // Create client
        var config = new StandaloneClientConfigurationBuilder()
            .WithAddress("localhost", 6379)
            .Build();
        await using var client = await GlideClient.CreateClient(config);

        // Configure batch options
        var options = new BatchOptions(timeout: 2000);

        // Create atomic batch (true indicates atomic/transaction mode)
        var atomicBatch = new Batch(isAtomic: true)
            .SetAsync("account:source", "100")
            .SetAsync("account:dest", "0")
            .IncrementAsync("account:dest", 50)
            .DecrementAsync("account:source", 50)
            .GetAsync("account:source");

        // Execute with raiseOnError = true
        var results = await client.Exec(atomicBatch, raiseOnError: true, options);
        Console.WriteLine($"Atomic Batch Results: {string.Join(", ", results!)}");
        // Atomic Batch Results: True, True, 50, 50, 50
        // snippet-end:[atomic-batch-standalone]
    }
}
