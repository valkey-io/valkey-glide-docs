package examples.batch;

// snippet-start:[pipeline-cluster-imports]
import glide.api.models.ClusterBatch;
import glide.api.models.commands.batch.ClusterBatchOptions;
import glide.api.models.commands.batch.ClusterBatchRetryStrategy;
import glide.api.models.configuration.GlideClusterClientConfiguration;
import glide.api.models.configuration.NodeAddress;
import glide.api.GlideClusterClient;
// snippet-end:[pipeline-cluster-imports]
import java.util.Arrays;

/** Runs the pipeline-cluster example from the batch commands page. */
public final class PipelineCluster {
    /**
     * Executes the batch.
     *
     * @param args unused
     * @throws Exception if the client cannot connect
     */
    public static void main(String[] args) throws Exception {
        // snippet-start:[pipeline-cluster]
        // Initialize cluster client
        GlideClusterClientConfiguration config = GlideClusterClientConfiguration.builder()
            .address(
                NodeAddress.builder()
                    .host("localhost")
                    .port(7000)
                    .build()
            )
            .build();

        GlideClusterClient glideClusterClient = GlideClusterClient.createClient(config).get();

        // Configure retry strategy and pipeline options
        ClusterBatchRetryStrategy retryStrategy = ClusterBatchRetryStrategy.builder()
            .retryServerError(false)
            .retryConnectionError(true)
            .build();

        ClusterBatchOptions pipelineOptions = ClusterBatchOptions.builder()
            .timeout(5000)                          // 5-second timeout
            .retryStrategy(retryStrategy)
            .build();

        // Create pipeline spanning multiple slots
        ClusterBatch pipelineCluster = new ClusterBatch(false)
            .set("page:home:views", "100")
            .incrBy("page:home:views", 25)
            .get("page:home:views")
            .lpush("recent:logins", new String[] {"user1"})
            .lpush("recent:logins", new String[] {"user2"})
            .lrange("recent:logins", 0, 1);

        // Execute with raiseOnError = false
        Object[] pipelineResults = glideClusterClient.exec(pipelineCluster, false, pipelineOptions).get();
        System.out.println("Pipeline Cluster Results: " + Arrays.toString(pipelineResults));
        // Pipeline Cluster Results: [OK, 125, 125, 1, 2, [Ljava.lang.Object;@<hash>]
        // snippet-end:[pipeline-cluster]

        glideClusterClient.close();
    }
}
