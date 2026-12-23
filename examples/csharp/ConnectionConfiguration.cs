// snippet-start:[usings]
using Valkey.Glide;
using static Valkey.Glide.ConnectionConfiguration;
// snippet-end:[usings]

namespace ValkeyGlideExamples;

/// <summary>Quickstart: creates a standalone client with explicit connection settings.</summary>
internal static class ConnectionConfiguration
{
    /// <summary>Runs the example.</summary>
    public static async Task RunAsync()
    {
        // snippet-start:[connection-configuration]
        // Setting up connection configuration
        var config = new StandaloneClientConfigurationBuilder()
            .WithAddress("localhost", 6379)
            .WithRequestTimeout(TimeSpan.FromMilliseconds(5000))
            .WithDatabaseId(0)
            .Build();

        await using var client = await GlideClient.CreateClient(config);
        // snippet-end:[connection-configuration]

        Expect.Equal("PONG", (await client.PingAsync()).ToString(), "PING reply");
    }
}
