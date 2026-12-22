package main

import (
	"context"
	"fmt"
	"os"
	"time"
)

// snippet-start:[atomic-batch-cluster-imports]
import (
	glide "github.com/valkey-io/valkey-glide/go/v2"
	"github.com/valkey-io/valkey-glide/go/v2/config"
	"github.com/valkey-io/valkey-glide/go/v2/pipeline"
)

// snippet-end:[atomic-batch-cluster-imports]

func main() {
	ctx := context.Background()

	// snippet-start:[atomic-batch-cluster]
	// Create client configuration
	clientConf := config.NewClusterClientConfiguration().
		WithAddress(&config.NodeAddress{Host: "localhost", Port: 7000})

	// Initialize client
	client, _ := glide.NewClusterClient(clientConf)

	// Configure batch options
	options := pipeline.NewClusterBatchOptions().
		WithTimeout(3 * time.Second) // 3-second timeout

	// Create atomic batch
	transaction := pipeline.NewClusterBatch(true).
		Set("{user:100}:visits", "1").
		IncrBy("{user:100}:visits", 5).
		Get("{user:100}:visits")

	// Execute with raiseOnError = true
	res, err := client.ExecWithOptions(ctx, *transaction, true, *options)
	if err != nil {
		fmt.Printf("Atomic cluster batch failed: %v\n", err)
	} else {
		fmt.Printf("Atomic Cluster Batch: %+v\n", res)
		// Atomic Cluster Batch Results: [OK 6 6]
	}
	// snippet-end:[atomic-batch-cluster]

	client.Close()
	if err != nil {
		os.Exit(1)
	}
}
