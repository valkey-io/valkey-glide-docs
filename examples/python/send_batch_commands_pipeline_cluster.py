import asyncio


async def pipeline_cluster() -> None:
    # snippet-start:[pipeline-cluster]
    from glide import (
        GlideClusterClientConfiguration,
        NodeAddress,
        GlideClusterClient,
        ClusterBatch,
        ClusterBatchOptions,
        BatchRetryStrategy
    )

    # Initialize cluster client configuration
    addresses = [
        NodeAddress("localhost", 7000)
    ]
    config = GlideClusterClientConfiguration(addresses)

    # Initialize client
    glideClusterClient = await GlideClusterClient.create(config)

    # Configure retry strategy and pipeline options
    retry_strategy = BatchRetryStrategy(
        retry_server_error=False,
        retry_connection_error=True
    )

    pipeline_options = ClusterBatchOptions(
        timeout=5000,                # 5-second timeout
        retry_strategy=retry_strategy
    )

    # Create pipeline spanning multiple slots
    pipeline_cluster = ClusterBatch(False)  # False indicates non-atomic (pipeline)
    pipeline_cluster.set("page:home:views", "100")
    pipeline_cluster.incrby("page:home:views", 25)
    pipeline_cluster.get("page:home:views")
    pipeline_cluster.lpush("recent:logins", ["user1"])
    pipeline_cluster.lpush("recent:logins", ["user2"])
    pipeline_cluster.lrange("recent:logins", 0, 1)

    # Execute with raise_on_error = False
    pipeline_results = await glideClusterClient.exec(pipeline_cluster, raise_on_error=False, options=pipeline_options)
    print("Pipeline Cluster Results:", pipeline_results)
    # Expected output: Pipeline Cluster Results: ['OK', 125, b'125', 1, 2, [b'user2', b'user1']]
    # snippet-end:[pipeline-cluster]

    await glideClusterClient.close()


if __name__ == "__main__":
    asyncio.run(pipeline_cluster())
