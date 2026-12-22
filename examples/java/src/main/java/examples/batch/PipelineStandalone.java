package examples.batch;

// snippet-start:[pipeline-standalone-imports]
import glide.api.GlideClient;
import glide.api.models.Batch;
import glide.api.models.commands.batch.BatchOptions;
// snippet-end:[pipeline-standalone-imports]
import glide.api.models.configuration.GlideClientConfiguration;
import glide.api.models.configuration.NodeAddress;
import java.util.Arrays;

/** Runs the pipeline-standalone example from the batch commands page. */
public final class PipelineStandalone {
    /**
     * Executes the batch.
     *
     * @param args unused
     * @throws Exception if the client cannot connect
     */
    public static void main(String[] args) throws Exception {
        // snippet-start:[pipeline-standalone]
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

        Batch pipeline = new Batch(false)
            .set("temp:key1", "value1")
            .set("temp:key2", "value2")
            .get("temp:key1")
            .get("temp:key2");

        Object[] results = client.exec(pipeline, false, options).get();
        System.out.println("Pipeline Results: " + Arrays.toString(results));
        // Pipeline Results: [OK, OK, value1, value2]
        // snippet-end:[pipeline-standalone]

        client.close();
    }
}
