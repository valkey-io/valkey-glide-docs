import asyncio


async def pipeline_standalone() -> None:
    # snippet-start:[pipeline-standalone]
    from glide import (
        GlideClientConfiguration,
        NodeAddress,
        GlideClient,
        Batch,
        BatchOptions
    )

    # Create client configuration
    addresses = [
        NodeAddress("localhost", 6379)
    ]
    config = GlideClientConfiguration(addresses)

    # Initialize client
    client = await GlideClient.create(config)

    # Configure batch options
    options = BatchOptions(timeout=2000)  # 2-second timeout

    # Create non-atomic batch (False indicates pipeline mode)
    pipeline = Batch(False)
    pipeline.set("temp:key1", "value1")
    pipeline.set("temp:key2", "value2")
    pipeline.get("temp:key1")
    pipeline.get("temp:key2")

    # Execute with raise_on_error = False
    results = await client.exec(pipeline, raise_on_error=False, options=options)
    print("Pipeline Results:", results)
    # Expected output: Pipeline Results: ['OK', 'OK', b'value1', b'value2']
    # snippet-end:[pipeline-standalone]

    await client.close()


if __name__ == "__main__":
    asyncio.run(pipeline_standalone())
