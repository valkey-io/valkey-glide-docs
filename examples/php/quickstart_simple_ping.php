<?php

require __DIR__ . '/support.php';

// snippet-start:[simple-ping]
// Create ValkeyGlide client
$client = new ValkeyGlide();

try {
    // Connect to Valkey server
    $client->connect(
        addresses: [['host' => 'localhost', 'port' => 6379]]
    );
    
    // Test the connection
    $response = $client->ping();
    
    // Valkey responds with PONG
    echo "Connected! Server responded: {$response}\n";
    
} catch (ValkeyGlideException $e) {
    echo "Connection failed: {$e->getMessage()}\n";
} finally {
    // Always close the client
    $client->close();
}
// snippet-end:[simple-ping]
