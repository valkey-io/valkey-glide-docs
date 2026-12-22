import asyncio


async def atomic_batch_standalone() -> None:
    # snippet-start:[atomic-batch-standalone]
    from glide import (
        GlideClientConfiguration,
        NodeAddress,
        GlideClient,
        Batch,
        BatchOptions,
        RequestError,
    )

    # Create client configuration
    addresses = [
        NodeAddress("localhost", 6379)
    ]
    config = GlideClientConfiguration(addresses)

    # Initialize client
    client = await GlideClient.create(config)

    # Configure batch options
    options = BatchOptions(timeout=2000)

    # Create atomic batch (true indicates atomic/transaction mode)
    atomic_batch = Batch(True)
    atomic_batch.set("account:source", "100")
    atomic_batch.set("account:dest", "0")
    atomic_batch.incrby("account:dest", 50)
    atomic_batch.decrby("account:source", 50)
    atomic_batch.get("account:source")

    try:
        # Execute with raiseOnError = true
        results = await client.exec(atomic_batch, raise_on_error=True, options=options)
        print("Atomic Batch Results:", results)
        # Expected output: Atomic Batch Results: ['OK', 'OK', 50, 50, b'50']
    except RequestError as e:
        print(f"Batch failed:", e)
    # snippet-end:[atomic-batch-standalone]

    await client.close()


if __name__ == "__main__":
    asyncio.run(atomic_batch_standalone())
