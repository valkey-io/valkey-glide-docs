package examples.quickstart;

// snippet-start:[simple-ping]
import glide.api.GlideClient;
import glide.api.models.configuration.GlideClientConfiguration;
import glide.api.models.configuration.NodeAddress;

public class ConnectionTest {
    public static void main(String[] args) {
        // Create client configuration
        GlideClientConfiguration config = GlideClientConfiguration.builder()
            .address(NodeAddress.builder()
                .host("localhost")
                .port(6379)
                .build())
            .build();
        
        try (GlideClient client = GlideClient.createClient(config).get()) {
            // Test the connection
            String response = client.ping().get();

            // Valkey responds with PONG
            System.out.println("Connected! Server responded: " + response);
            
        } catch (Exception e) {
            System.err.println("Connection failed: " + e.getMessage());
        }
    }
}
// snippet-end:[simple-ping]
