// snippet-start:[usings]
using Valkey.Glide;
using Valkey.Glide.Pipeline;
using static Valkey.Glide.ConnectionConfiguration;
using static Valkey.Glide.Pipeline.Options;
// snippet-end:[usings]

namespace ValkeyGlideExamples;

/// <summary>Send batch commands: runs an atomic batch on a cluster.</summary>
internal static class AtomicBatchCluster
{
    /// <summary>Runs the example.</summary>
    public static async Task RunAsync()
    {
        // snippet-start:[atomic-batch-cluster]
        // Create client configuration
        var config = new ClusterClientConfigurationBuilder()
            .WithAddress("localhost", 7000)
            .Build();

        await using var client = await GlideClusterClient.CreateClient(config);

        // Configure batch options
        var options = new ClusterBatchOptions(timeout: 3000);

        // Create atomic cluster batch (all keys map to same slot)
        var atomicBatch = new ClusterBatch(isAtomic: true)
            .SetAsync("user:100:visits", "1")
            .IncrementAsync("user:100:visits", 5)
            .GetAsync("user:100:visits");

        var results = await client.Exec(atomicBatch, raiseOnError: true, options);
        Console.WriteLine($"Atomic Cluster Batch: {string.Join(", ", results!)}");
        // Atomic Cluster Batch: True, 6, 6
        // snippet-end:[atomic-batch-cluster]
    }
}
