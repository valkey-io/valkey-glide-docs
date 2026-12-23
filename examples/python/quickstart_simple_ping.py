# snippet-start:[simple-ping]
import asyncio
from glide import GlideClient, GlideClientConfiguration, NodeAddress

async def main():
    # Create client configuration
    config = GlideClientConfiguration(
        addresses=[NodeAddress("localhost", 6379)]
    )
    client = None

    try:
        client = await GlideClient.create(config)

        # Test the connection
        response = await client.ping()

        # Valkey responds with PONG
        print(f"Connected! Server responded: {response.decode()}")

    except Exception as e:
        print(f"Connection failed: {e}")

    finally:
        if client is not None:
            await client.close()

# Run the async function
if __name__ == "__main__":
    asyncio.run(main())
# snippet-end:[simple-ping]
