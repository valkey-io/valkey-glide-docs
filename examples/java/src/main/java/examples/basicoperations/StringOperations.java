package examples.basicoperations;

// snippet-start:[update-keys]
import glide.api.GlideClient;
import glide.api.models.configuration.GlideClientConfiguration;
import glide.api.models.configuration.NodeAddress;
import glide.api.models.commands.SetOptions;

public class StringOperations {
    public static void main(String[] args) {
        GlideClientConfiguration config = GlideClientConfiguration.builder()
            .address(NodeAddress.builder().host("localhost").port(6379).build())
            .build();
        
        try (GlideClient client = GlideClient.createClient(config).get()) {
            // Set a key-value pair
            client.set("user:1000", "john_doe").get();
            System.out.println("✓ Key set successfully");
            
            // Get the value
            String value = client.get("user:1000").get();
            System.out.println("✓ Retrieved value: " + value);

        } catch (Exception e) {
            System.err.println("Error: " + e.getMessage());
        }
    }
}
// snippet-end:[update-keys]
