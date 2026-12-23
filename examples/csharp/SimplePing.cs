// snippet-start:[usings]
using Valkey.Glide;
using static Valkey.Glide.ConnectionConfiguration;
// snippet-end:[usings]

namespace ValkeyGlideExamples;

/// <summary>Quickstart: connects to a standalone server and pings it.</summary>
internal static class SimplePing
{
    /// <summary>Runs the example.</summary>
    public static async Task RunAsync()
    {
        // snippet-start:[simple-ping]
        // Create client configuration
        var config = new StandaloneClientConfigurationBuilder()
            .WithAddress("localhost", 6379)
            .Build();

        try
        {
            await using var client = await GlideClient.CreateClient(config);

            // Test the connection
            var result = await client.PingAsync();

            // Valkey responds with PONG
            Console.WriteLine($"Connected! Server responded: {result}");
        }
        catch (Exception e)
        {
            Console.WriteLine($"Connection failed: {e.Message}");
        }
        // snippet-end:[simple-ping]
    }
}
