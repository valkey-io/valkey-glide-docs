require("./support/scenario.cjs");

// snippet-start:[simple-ping]
const { GlideClient } = require('@valkey/valkey-glide');

async function main() {
    let client;
    
    try {
        // Create client configuration
        client = await GlideClient.createClient({
            addresses: [{ host: 'localhost', port: 6379 }]
        });

        // Test the connection
        const response = await client.ping();

        // Valkey responds with PONG
        console.log(`Connected! Server responded: ${response}`);
        
    } catch (error) {
        console.error(`Connection failed: ${error.message}`);
    } finally {
        if (client) {
            client.close();
        }
    }
}

// Run the function
main().catch(console.error);
// snippet-end:[simple-ping]

async function connectWithConfiguration() {
    // snippet-start:[connection-configuration]
    // Setting up connection configuration
    const configs = {
        addresses: [{ host: 'localhost', port: 6379 }],
        // Request timeout (milliseconds)
        requestTimeout: 5000,
        // TLS configuration (if needed)
        useTLS: false,
        // Database selection
        databaseId: 0
    }
    // snippet-end:[connection-configuration]

    const client = await GlideClient.createClient(configs);
    try {
        const response = await client.ping();
        if (response !== "PONG") {
            throw new Error(`Expected PONG, got ${response}`);
        }
    } finally {
        client.close();
    }
}

connectWithConfiguration().catch(console.error);
