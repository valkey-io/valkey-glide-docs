import asyncio


async def atomic_batch_cluster() -> None:
    # snippet-start:[atomic-batch-cluster]
    from glide import (
        GlideClusterClientConfiguration,
        NodeAddress,
        GlideClusterClient,
        ClusterBatch,
        ClusterBatchOptions,
        RequestError
    )

    # Initialize cluster client configuration
    addresses = [
        NodeAddress("127.0.0.1", 7000)
    ]
    config = GlideClusterClientConfiguration(addresses)

    # Initialize client
    glideClusterClient = await GlideClusterClient.create(config)

    # Configure atomic batch options
    options = ClusterBatchOptions(timeout=3000)  # 3-second timeout

    # Create atomic cluster batch (all keys map to same slot)
    atomicClusterBatch = ClusterBatch(True)
    atomicClusterBatch.set("user:100:visits", "1")
    atomicClusterBatch.incrby("user:100:visits", 5)
    atomicClusterBatch.get("user:100:visits")

    try:
        # Execute with raise_on_error = True
        clusterResults = await glideClusterClient.exec(atomicClusterBatch, raise_on_error=True, options=options)
        print("Atomic Cluster Batch:", clusterResults)
        # Expected output: Atomic Cluster Batch: ['OK', 6, b'6']
    except RequestError as e:
        print("Atomic cluster batch failed:", e)
    # snippet-end:[atomic-batch-cluster]

    await glideClusterClient.close()


if __name__ == "__main__":
    asyncio.run(atomic_batch_cluster())
