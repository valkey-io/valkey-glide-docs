require("../support/scenario.cjs");

const { GlideClient } = require('@valkey/valkey-glide');

async function multipleKeys() {
    const client = await GlideClient.createClient({
        addresses: [{ host: 'localhost', port: 6379 }]
    });

    try {
        // snippet-start:[multiple-keys]
        // Set multiple keys at once
        await client.mset({
            'user:1001': 'alice',
            'user:1002': 'bob',
            'user:1003': 'charlie'
        });
        console.log('✓ Multiple keys set');

        // Get multiple keys at once
        const values = await client.mget(['user:1001', 'user:1002', 'user:1003']);
        console.log(`✓ Retrieved values: ${values}`);
        // snippet-end:[multiple-keys]

        // snippet-start:[remove-keys]
        const deletedCount = await client.del(['user:1001', 'user:1002', 'user:1003']);
        console.log(`✓ Deleted ${deletedCount} keys`);
        // snippet-end:[remove-keys]
    } finally {
        client.close();
    }
}

multipleKeys().catch(console.error);
