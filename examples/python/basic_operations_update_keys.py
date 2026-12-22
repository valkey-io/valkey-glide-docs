# snippet-start:[update-keys]
import asyncio
from glide import GlideClient, GlideClientConfiguration, NodeAddress

async def string_operations():
    config = GlideClientConfiguration(
        addresses=[NodeAddress("localhost", 6379)]
    )
    client = await GlideClient.create(config)
    
    try:
        # Set a key-value pair
        await client.set("user:1000", "john_doe")
        print("✓ Key set successfully")
        
        # Get the value
        value = await client.get("user:1000")
        print(f"✓ Retrieved value: {value.decode()}")

    finally:
        await client.close()

if __name__ == "__main__":
    asyncio.run(string_operations())
# snippet-end:[update-keys]
