package main

import (
	"context"
	"fmt"
	"os"
	"time"
)

// snippet-start:[atomic-batch-standalone-imports]
import (
	glide "github.com/valkey-io/valkey-glide/go/v2"
	"github.com/valkey-io/valkey-glide/go/v2/config"
	"github.com/valkey-io/valkey-glide/go/v2/pipeline"
)

// snippet-end:[atomic-batch-standalone-imports]

func main() {
	ctx := context.Background()

	// snippet-start:[atomic-batch-standalone]
	// Create client configuration
	clientConf := config.NewClientConfiguration().
		WithAddress(&config.NodeAddress{Host: "localhost", Port: 6379})

	// Initialize client
	client, _ := glide.NewClient(clientConf)

	// Configure batch options
	options := pipeline.NewStandaloneBatchOptions().
		WithTimeout(2 * time.Second) // 2-second timeout

	// Create atomic batch
	transaction := pipeline.NewStandaloneBatch(true).
		Set("account:source", "100").
		Set("account:dest", "0").
		IncrBy("account:dest", 50).
		DecrBy("account:source", 50).
		Get("account:source")

	// Execute with raiseOnError = true
	res, err := client.ExecWithOptions(ctx, *transaction, true, *options)
	if err != nil {
		fmt.Printf("Batch failed: %v\n", err)
	} else {
		fmt.Printf("Atomic Batch Results: %+v\n", res)
		// Atomic Batch Results: [OK OK 50 50 50]
	}
	// snippet-end:[atomic-batch-standalone]

	client.Close()
	if err != nil {
		os.Exit(1)
	}
}
