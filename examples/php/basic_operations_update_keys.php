<?php

require __DIR__ . '/support.php';

// snippet-start:[update-keys]
// Create ValkeyGlide client
$client = new ValkeyGlide();
$client->connect(addresses: [['host' => 'localhost', 'port' => 6379]]);

try {
    // Set a key-value pair
    $client->set('user:1000', 'john_doe');
    echo "✓ Key set successfully\n";
    
    // Get the value
    $value = $client->get('user:1000');
    echo "✓ Retrieved value: {$value}\n";
    
} finally {
    $client->close();
}
// snippet-end:[update-keys]
