require("../support/scenario.cjs");

// snippet-start:[update-keys]
const { GlideClient } = require('@valkey/valkey-glide');

async function stringOperations() {
    const client = await GlideClient.createClient({
        addresses: [{ host: 'localhost', port: 6379 }]
    });
    
    try {
        // Set a key-value pair
        await client.set('user:1000', 'john_doe');
        console.log('✓ Key set successfully');
        
        // Get the value
        const value = await client.get('user:1000');
        console.log(`✓ Retrieved value: ${value}`);
        
    } finally {
        client.close();
    }
}

stringOperations().catch(console.error);
// snippet-end:[update-keys]
