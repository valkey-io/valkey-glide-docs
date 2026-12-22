package main

import (
	"context"
	"fmt"
	"os"
	"time"
)

// snippet-start:[pipeline-cluster-imports]
import (
	glide "github.com/valkey-io/valkey-glide/go/v2"
	"github.com/valkey-io/valkey-glide/go/v2/config"
	"github.com/valkey-io/valkey-glide/go/v2/pipeline"
)

// snippet-end:[pipeline-cluster-imports]

func main() {
	ctx := context.Background()

	// snippet-start:[pipeline-cluster]
	// Create client configuration
	clientConf := config.NewClusterClientConfiguration().
		WithAddress(&config.NodeAddress{Host: "localhost", Port: 7000})

	// Initialize client
	client, _ := glide.NewClusterClient(clientConf)

	// Configure retry strategy and pipeline options
	retryStrategy := pipeline.NewClusterBatchRetryStrategy().
		WithRetryConnectionError(true).
		WithRetryServerError(false)

	options := pipeline.NewClusterBatchOptions().
		WithTimeout(5 * time.Second). // 5-second timeout
		WithRetryStrategy(*retryStrategy)

	// Create pipeline spanning multiple slots
	pipeline := pipeline.NewClusterBatch(false).
		Set("page:home:views", "100").
		IncrBy("page:home:views", 25).
		Get("page:home:views").
		LPush("recent:logins", []string{"user1"}).
		LPush("recent:logins", []string{"user2"}).
		LRange("recent:logins", 0, 1)

	// Execute with raiseOnError = false
	res, err := client.ExecWithOptions(ctx, *pipeline, false, *options)
	fmt.Printf("Pipeline Cluster Results: %+v\n", res)
	// Pipeline Cluster Results: [OK 125 125 1 2 [user2 user1]]
	// snippet-end:[pipeline-cluster]

	client.Close()
	if err != nil {
		os.Exit(1)
	}
}
