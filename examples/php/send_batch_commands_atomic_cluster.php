<?php

require __DIR__ . '/support.php';

// snippet-start:[atomic-batch-cluster]
// Initialize cluster client
$client = new ValkeyGlideCluster(
    addresses: [['host' => 'localhost', 'port' => 7000]]
);

// Create atomic transaction (all keys must map to same slot using hash tags)
$results = $client->multi(ValkeyGlide::MULTI)
    ->set('{user:100}:visits', '1')
    ->incrby('{user:100}:visits', 5)
    ->get('{user:100}:visits')
    ->exec();

echo "Atomic Cluster Transaction: " . print_r($results, true);
// Atomic Cluster Transaction: Array ( [0] => 1 [1] => 6 [2] => 6 )
// snippet-end:[atomic-batch-cluster]

$client->close();
ensure(is_array($results) && count($results) === 3, 'Cluster transaction did not return three results');
