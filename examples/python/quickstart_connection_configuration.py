import asyncio

from glide import GlideClient, GlideClientConfiguration, NodeAddress


async def main() -> None:
    # snippet-start:[connection-configuration]
    # Setting up connection configuration
    config = GlideClientConfiguration(
        addresses=[NodeAddress("localhost", 6379)],
        # Request timeout (milliseconds)
        request_timeout=5000,
        # TLS configuration (if needed)
        use_tls=False,
        # Database selection
        database_id=0
    )
    # snippet-end:[connection-configuration]

    client = await GlideClient.create(config)
    try:
        response = await client.ping()
        assert response == b"PONG", f"Expected PONG, got {response!r}"
    finally:
        await client.close()


if __name__ == "__main__":
    asyncio.run(main())
