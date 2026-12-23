<?php

require __DIR__ . '/support.php';

// snippet-start:[connection-configuration]
// Setting up connection configuration
$client = new ValkeyGlide();
$client->connect(
    addresses: [['host' => 'localhost', 'port' => 6379]],
    // Request timeout (milliseconds)
    request_timeout: 5000,
    // TLS configuration (if needed)
    use_tls: false,
    // Database selection
    database_id: 0
);
// snippet-end:[connection-configuration]

try {
    ensure($client->ping() !== false, 'PING with the configured client did not succeed');
} finally {
    $client->close();
}
