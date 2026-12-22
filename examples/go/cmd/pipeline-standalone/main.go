package main

import (
	"context"
	"fmt"
	"os"
	"time"
)

// snippet-start:[pipeline-standalone-imports]
import (
	glide "github.com/valkey-io/valkey-glide/go/v2"
	"github.com/valkey-io/valkey-glide/go/v2/config"
	"github.com/valkey-io/valkey-glide/go/v2/pipeline"
)

// snippet-end:[pipeline-standalone-imports]

func main() {
	ctx := context.Background()

	// snippet-start:[pipeline-standalone]
	// Create client configuration
	clientConf := config.NewClientConfiguration().
		WithAddress(&config.NodeAddress{Host: "localhost", Port: 6379})

	// Initialize client
	client, _ := glide.NewClient(clientConf)

	// Configure batch options
	options := pipeline.NewStandaloneBatchOptions().
		WithTimeout(2 * time.Second) // 2-second timeout

	// Create non-atomic batch
	pipeline := pipeline.NewStandaloneBatch(false).
		Set("temp:key1", "value1").
		Set("temp:key2", "value2").
		Get("temp:key1").
		Get("temp:key2")

	res, err := client.ExecWithOptions(ctx, *pipeline, false, *options)
	fmt.Printf("Pipeline Results: %+v\n", res)
	// Pipeline Results: [OK OK value1 value2]
	// snippet-end:[pipeline-standalone]

	client.Close()
	if err != nil {
		os.Exit(1)
	}
}
