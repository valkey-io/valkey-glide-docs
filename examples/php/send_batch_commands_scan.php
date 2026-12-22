<?php

require __DIR__ . '/support.php';

$client = new ValkeyGlide();
$client->connect(addresses: [['host' => 'localhost', 'port' => 6379]]);

try {
    $client->sAdd('myset', 'member');

    // snippet-start:[scan-in-batch]
    $client->multi();
    try {
        $iterator = null;
        $client->sScan('myset', $iterator);
    } catch (ValkeyGlideException $e) {
        // "Can't call SCAN commands in multi or pipeline mode"
    }
    $client->exec(); // or $client->discard()

    // Run SCAN outside the batch
    $iterator = null;
    $members = $client->sScan('myset', $iterator);
    // snippet-end:[scan-in-batch]

    ensure($members === ['member'], 'SCAN outside the batch did not return the set members');
} finally {
    $client->close();
}
