package examples.batch;

// snippet-start:[atomic-batch-standalone-imports]
import glide.api.GlideClient;
import glide.api.models.configuration.GlideClientConfiguration;
import glide.api.models.Batch;
import glide.api.models.commands.batch.BatchOptions;
import glide.api.models.exceptions.RequestException;
// snippet-end:[atomic-batch-standalone-imports]
import glide.api.models.configuration.NodeAddress;
import java.util.Arrays;

/** Runs the atomic-batch-standalone example from the batch commands page. */
public final class AtomicBatchStandalone {
    /**
     * Executes the batch.
     *
     * @param args unused
     * @throws Exception if the client cannot connect
     */
    public static void main(String[] args) throws Exception {
        // snippet-start:[atomic-batch-standalone]
        // Create client configuration
        GlideClientConfiguration config = GlideClientConfiguration.builder()
            .address(NodeAddress.builder().host("localhost").port(6379).build())
            .build();

        // Initialize client
        GlideClient client = GlideClient.createClient(config).get();

        // Configure batch options
        BatchOptions options = BatchOptions.builder()
            .timeout(2000)   // 2-second timeout
            .build();

        // Create atomic batch
        Batch atomicBatch = new Batch(true)
            .set("account:source", "100")
            .set("account:dest", "0")
            .incrBy("account:dest", 50)
            .decrBy("account:source", 50)
            .get("account:source");

        // Execute with raiseOnError = true
        try {
            Object[] results = client.exec(atomicBatch, true, options).get();
            System.out.println("Atomic Batch Results: " + Arrays.toString(results));
            // Atomic Batch Results: [OK, OK, 50, 50, 50]
        } catch (RequestException e) {
            System.err.println("Batch failed: " + e.getMessage());
        }
        // snippet-end:[atomic-batch-standalone]

        client.close();
    }
}
