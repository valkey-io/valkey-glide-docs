package examples.basicoperations;

import glide.api.GlideClient;
import glide.api.models.configuration.GlideClientConfiguration;
import glide.api.models.configuration.NodeAddress;
import java.util.Arrays;
import java.util.Map;

/** Runs the multi-key and delete examples from the basic operations page. */
public final class MultipleKeyOperations {
    /**
     * Sets, reads, and deletes several keys.
     *
     * @param args unused
     * @throws Exception if the client cannot connect or a command fails
     */
    public static void main(String[] args) throws Exception {
        GlideClientConfiguration config = GlideClientConfiguration.builder()
            .address(NodeAddress.builder().host("localhost").port(6379).build())
            .build();

        try (GlideClient client = GlideClient.createClient(config).get()) {
            setAndGetMultipleKeys(client);
            removeKeys(client);
        }
    }

    private static void setAndGetMultipleKeys(GlideClient client) throws Exception {
        // snippet-start:[multiple-keys]
        // Set multiple keys at once
        Map<String, String> keyValues = Map.of(
            "user:1001", "alice",
            "user:1002", "bob", 
            "user:1003", "charlie"
        );
        client.mset(keyValues).get();
        System.out.println("✓ Multiple keys set");

        // Get multiple keys at once
        String[] keys = {"user:1001", "user:1002", "user:1003"};
        String[] values = client.mget(keys).get();
        System.out.println("✓ Retrieved values: " + Arrays.toString(values));
        // snippet-end:[multiple-keys]
    }

    private static void removeKeys(GlideClient client) throws Exception {
        // snippet-start:[remove-keys]
        String[] keys = {"user:1001", "user:1002", "user:1003"};
        Long deletedCount = client.del(keys).get();
        System.out.println("✓ Deleted " + deletedCount + " keys");
        // snippet-end:[remove-keys]
    }
}
