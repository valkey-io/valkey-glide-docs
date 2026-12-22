package examples.quickstart;

import examples.support.Expect;
import glide.api.GlideClient;
import glide.api.models.configuration.GlideClientConfiguration;
import glide.api.models.configuration.NodeAddress;

/** Connects with the configuration from the quickstart's Connection Configuration section. */
public final class ConnectionConfiguration {
    /**
     * Builds the documented configuration, connects, and pings the server.
     *
     * @param args unused
     * @throws Exception if the client cannot connect or the ping fails
     */
    public static void main(String[] args) throws Exception {
        // snippet-start:[connection-configuration]
        // Setting up connection configuration
        GlideClientConfiguration config = GlideClientConfiguration.builder()
            .address(NodeAddress.builder()
                .host("localhost")
                .port(6379)
                .build())
            // Request timeout (milliseconds)
            .requestTimeout(5000)
            // TLS configuration (if needed)
            .useTLS(false)
            // Database selection
            .databaseId(0)
            .build();
        // snippet-end:[connection-configuration]

        try (GlideClient client = GlideClient.createClient(config).get()) {
            Expect.equal("PING response", "PONG", client.ping().get());
        }
    }
}
