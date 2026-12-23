// snippet-start:[usings]
using Valkey.Glide;
// snippet-end:[usings]
using static Valkey.Glide.ConnectionConfiguration;

namespace ValkeyGlideExamples;

/// <summary>Basic operations: sets, reads, and deletes several keys.</summary>
internal static class MultipleKeys
{
    /// <summary>Runs the example.</summary>
    public static async Task RunAsync()
    {
        var config = new StandaloneClientConfigurationBuilder()
            .WithAddress("localhost", 6379)
            .Build();
        await using var client = await GlideClient.CreateClient(config);

        // snippet-start:[multiple-keys]
        // Set multiple keys at once
        await client.SetAsync(new KeyValuePair<ValkeyKey, ValkeyValue>[]
        {
            new("user:1001", "alice"),
            new("user:1002", "bob"),
            new("user:1003", "charlie"),
        });
        Console.WriteLine("✓ Multiple keys set");

        // Get multiple keys at once
        var values = await client.GetAsync(["user:1001", "user:1002", "user:1003"]);
        Console.WriteLine($"✓ Retrieved values: {string.Join(", ", values)}");
        // snippet-end:[multiple-keys]

        // snippet-start:[remove-keys]
        var count = await client.DeleteAsync(["user:1001", "user:1002", "user:1003"]);
        Console.WriteLine($"✓ Deleted {count} keys");
        // snippet-end:[remove-keys]
    }
}
