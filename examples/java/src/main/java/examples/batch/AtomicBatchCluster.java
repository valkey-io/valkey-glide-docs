package examples.batch;

// snippet-start:[atomic-batch-cluster-imports]
import glide.api.models.ClusterBatch;
import glide.api.models.commands.batch.ClusterBatchOptions;
import glide.api.models.exceptions.RequestException;
import glide.api.models.configuration.GlideClusterClientConfiguration;
import glide.api.models.configuration.NodeAddress;
import glide.api.GlideClusterClient;
// snippet-end:[atomic-batch-cluster-imports]
import java.util.Arrays;

/** Runs the atomic-batch-cluster example from the batch commands page. */
public final class AtomicBatchCluster {
    /**
     * Executes the batch.
     *
     * @param args unused
     * @throws Exception if the client cannot connect
     */
    public static void main(String[] args) throws Exception {
        // snippet-start:[atomic-batch-cluster]
        // Initialize cluster client
        GlideClusterClientConfiguration config = GlideClusterClientConfiguration.builder()
            .address(
                NodeAddress.builder()
                    .host("127.0.0.1")
                    .port(7000)
                    .build()
            )
            .build();

        // Initialize client
        GlideClusterClient glideClusterClient = GlideClusterClient.createClient(config).get();

        // Configure atomic batch options
        ClusterBatchOptions options = ClusterBatchOptions.builder()
            .timeout(3000)   // 3-second timeout
            .build();

        // Create atomic cluster batch (all keys map to same slot)
        ClusterBatch atomicClusterBatch = new ClusterBatch(true)
            .set("user:100:visits", "1")
            .incrBy("user:100:visits", 5)
            .get("user:100:visits");

        // Execute with raiseOnError = true
        try {
            Object[] clusterResults = glideClusterClient.exec(atomicClusterBatch, true, options).get();
            System.out.println("Atomic Cluster Batch: " + Arrays.toString(clusterResults));
            // Expected- Atomic Cluster Batch: [OK, 6, 6]
        } catch (RequestException e) {
            System.err.println("Atomic cluster batch failed: " + e.getMessage());
        }
        // snippet-end:[atomic-batch-cluster]

        glideClusterClient.close();
    }
}
