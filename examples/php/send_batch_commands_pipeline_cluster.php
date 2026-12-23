<?php

require __DIR__ . '/support.php';

// snippet-start:[pipeline-cluster]
// Initialize cluster client
$client = new ValkeyGlideCluster(
    addresses: [['host' => 'localhost', 'port' => 7000]]
);

// Create pipeline spanning multiple slots
$results = $client->multi(ValkeyGlide::PIPELINE)
    ->set('page:home:views', '100')
    ->incrby('page:home:views', 25)
    ->get('page:home:views')
    ->lpush('recent:logins', 'user1')
    ->lpush('recent:logins', 'user2')
    ->lrange('recent:logins', 0, 1)
    ->exec();

echo "Pipeline Cluster Results: " . print_r($results, true);
// Pipeline Cluster Results: Array ( [0] => 1 [1] => 125 [2] => 125 [3] => 1 [4] => 2 [5] => Array ( [0] => user2 [1] => user1 ) )
// snippet-end:[pipeline-cluster]

$client->close();
ensure(is_array($results) && count($results) === 6, 'Cluster pipeline did not return six results');
