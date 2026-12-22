<?php

require __DIR__ . '/support.php';

// snippet-start:[atomic-batch-standalone]
// Create client configuration
$client = new ValkeyGlide();
$client->connect(addresses: [['host' => 'localhost', 'port' => 6379]]);

// Create atomic transaction using multi()
$results = $client->multi(ValkeyGlide::MULTI)
    ->set('account:source', '100')
    ->set('account:dest', '0')
    ->incrby('account:dest', 50)
    ->decrby('account:source', 50)
    ->get('account:source')
    ->exec();

echo "Atomic Transaction Results: " . print_r($results, true);
// Atomic Transaction Results: Array ( [0] => 1 [1] => 1 [2] => 50 [3] => 50 [4] => 50 )
// snippet-end:[atomic-batch-standalone]

$client->close();
ensure(is_array($results) && count($results) === 5, 'Transaction did not return five results');
