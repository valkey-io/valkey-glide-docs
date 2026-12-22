<?php

require __DIR__ . '/support.php';

// snippet-start:[pipeline-standalone]
// Create client configuration
$client = new ValkeyGlide();
$client->connect(addresses: [['host' => 'localhost', 'port' => 6379]]);

// Create pipeline using multi() with PIPELINE mode
$results = $client->multi(ValkeyGlide::PIPELINE)
    ->set('temp:key1', 'value1')
    ->set('temp:key2', 'value2')
    ->get('temp:key1')
    ->get('temp:key2')
    ->exec();

echo "Pipeline Results: " . print_r($results, true);
// Pipeline Results: Array ( [0] => 1 [1] => 1 [2] => value1 [3] => value2 )
// snippet-end:[pipeline-standalone]

$client->close();
ensure(is_array($results) && count($results) === 4, 'Pipeline did not return four results');
