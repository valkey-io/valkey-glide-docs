package main

import (
	"context"
	"fmt"
	"log"

	glide "github.com/valkey-io/valkey-glide/go/v2"
	"github.com/valkey-io/valkey-glide/go/v2/config"
)

func main() {
	clientConfig := config.NewClientConfiguration().
		WithAddress(&config.NodeAddress{Host: "localhost", Port: 6379})

	client, err := glide.NewClient(clientConfig)
	if err != nil {
		log.Fatalf("NewClient failed: %v", err)
	}
	defer client.Close()

	// snippet-start:[multiple-keys]
	// Set multiple keys at once
	keyValues := map[string]string{
		"user:1001": "alice",
		"user:1002": "bob",
		"user:1003": "charlie",
	}
	_, err = client.MSet(context.Background(), keyValues)
	if err != nil {
		log.Fatalf("MSet failed: %v", err)
	}
	fmt.Println("✓ Multiple keys set")

	// Get multiple keys at once
	keys := []string{"user:1001", "user:1002", "user:1003"}
	values, err := client.MGet(context.Background(), keys)
	if err != nil {
		log.Fatalf("MGet failed: %v", err)
	}
	fmt.Printf("✓ Retrieved values: %v\n", values)
	// snippet-end:[multiple-keys]

	removeKeys(client)
}

func removeKeys(client *glide.Client) {
	// snippet-start:[remove-keys]
	keys := []string{"user:1001", "user:1002", "user:1003"}
	deletedCount, err := client.Del(context.Background(), keys)
	if err != nil {
		log.Fatalf("Del failed: %v", err)
	}
	fmt.Printf("✓ Deleted %d keys\n", deletedCount)
	// snippet-end:[remove-keys]
}
