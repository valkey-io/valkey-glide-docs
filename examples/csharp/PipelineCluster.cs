// snippet-start:[usings]
using Valkey.Glide;
using Valkey.Glide.Pipeline;
using static Valkey.Glide.ConnectionConfiguration;
using static Valkey.Glide.Pipeline.Options;
// snippet-end:[usings]

namespace ValkeyGlideExamples;

/// <summary>Send batch commands: runs a pipeline on a cluster.</summary>
internal static class PipelineCluster
{
    /// <summary>Runs the example.</summary>
    public static async Task RunAsync()
    {
        // snippet-start:[pipeline-cluster]
        // Create client configuration
        var config = new ClusterClientConfigurationBuilder()
            .WithAddress("localhost", 7000)
            .Build();

        await using var client = await GlideClusterClient.CreateClient(config);

        // Configure batch options with retry strategy
        var options = new ClusterBatchOptions(
            timeout: 5000,
            retryStrategy: new ClusterBatchRetryStrategy(
                retryServerError: false,
                retryConnectionError: true));

        // Create pipeline spanning multiple slots
        var pipeline = new ClusterBatch(isAtomic: false)
            .SetAsync("page:home:views", "100")
            .IncrementAsync("page:home:views", 25)
            .GetAsync("page:home:views")
            .ListLeftPush("recent:logins", "user1")
            .ListLeftPush("recent:logins", "user2")
            .ListRange("recent:logins", 0, 1);

        var results = await client.Exec(pipeline, raiseOnError: false, options);
        Console.WriteLine($"Pipeline Cluster Results: {string.Join(", ", results!.Select(result => result is ValkeyValue[] items ? $"[{string.Join(", ", items)}]" : result))}");
        // Pipeline Cluster Results: True, 125, 125, 1, 2, [user2, user1]
        // snippet-end:[pipeline-cluster]
    }
}
