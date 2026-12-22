// snippet-start:[update-keys]
package main

import (
	"context"
	"fmt"
	"log"

	glide "github.com/valkey-io/valkey-glide/go/v2"
	"github.com/valkey-io/valkey-glide/go/v2/config"
)

func main() {
	cfg := config.NewClientConfiguration().
		WithAddress(&config.NodeAddress{Host: "localhost", Port: 6379})

	client, err := glide.NewClient(cfg)
	if err != nil {
		log.Fatalf("NewClient failed: %v", err)
	}
	defer client.Close()

	// Set a key-value pair
	_, err = client.Set(context.Background(), "user:1000", "john_doe")
	if err != nil {
		log.Printf("Set failed: %v", err)
		return
	}
	fmt.Println("✓ Key set successfully")

	// Get the value
	value, err := client.Get(context.Background(), "user:1000")
	if err != nil {
		log.Printf("Get failed: %v", err)
		return
	}
	fmt.Printf("✓ Retrieved value: %v\n", value.Value())
}

// snippet-end:[update-keys]
