<?php

require __DIR__ . '/support.php';

$client = new ValkeyGlide();
$client->connect(addresses: [['host' => 'localhost', 'port' => 6379]]);

try {
    // snippet-start:[multiple-keys]
    // Set multiple keys at once
    $client->mset([
        'user:1001' => 'alice',
        'user:1002' => 'bob',
        'user:1003' => 'charlie'
    ]);
    echo "✓ Multiple keys set\n";

    // Get multiple keys at once
    $values = $client->mget(['user:1001', 'user:1002', 'user:1003']);
    echo "✓ Retrieved values: " . implode(', ', $values) . "\n";
    // snippet-end:[multiple-keys]

    // snippet-start:[remove-keys]
    $deletedCount = $client->del(['user:1001', 'user:1002', 'user:1003']);
    echo "✓ Deleted {$deletedCount} keys\n";
    // snippet-end:[remove-keys]
} finally {
    $client->close();
}
