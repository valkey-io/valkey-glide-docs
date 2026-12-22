// snippet-start:[usings]
using Valkey.Glide;
using static Valkey.Glide.ConnectionConfiguration;
// snippet-end:[usings]

namespace ValkeyGlideExamples;

/// <summary>Basic operations: sets and reads one key.</summary>
internal static class UpdateKeys
{
    /// <summary>Runs the example.</summary>
    public static async Task RunAsync()
    {
        // snippet-start:[update-keys]
        var config = new StandaloneClientConfigurationBuilder()
            .WithAddress("localhost", 6379)
            .Build();
        await using var client = await GlideClient.CreateClient(config);

        // Set a key-value pair
        await client.SetAsync("user:1000", "john_doe");
        Console.WriteLine("✓ Key set successfully");

        // Get the value
        ValkeyValue value = await client.GetAsync("user:1000");
        Console.WriteLine($"✓ Retrieved value: {value}");
        // snippet-end:[update-keys]
    }
}
