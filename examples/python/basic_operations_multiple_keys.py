import asyncio

from glide import GlideClient, GlideClientConfiguration, NodeAddress


async def multiple_keys() -> None:
    config = GlideClientConfiguration([NodeAddress("localhost", 6379)])
    client = await GlideClient.create(config)
    try:
        # snippet-start:[multiple-keys]
        # Set multiple keys at once
        await client.mset({"user:1001": "alice", "user:1002": "bob", "user:1003": "charlie"})
        print("✓ Multiple keys set")

        # Get multiple keys at once
        values = await client.mget(["user:1001", "user:1002", "user:1003"])
        print(f"✓ Retrieved values: {[value.decode() for value in values]}")
        # snippet-end:[multiple-keys]

        # snippet-start:[remove-keys]
        deleted_count = await client.delete(["user:1001", "user:1002", "user:1003"])
        print(f"✓ Deleted {deleted_count} keys")
        # snippet-end:[remove-keys]
    finally:
        await client.close()


if __name__ == "__main__":
    asyncio.run(multiple_keys())
