package main

import (
	"context"
	"fmt"
	"time"

	glide "github.com/valkey-io/valkey-glide/go/v2"
	"github.com/valkey-io/valkey-glide/go/v2/config"
)

func main() {
	// snippet-start:[connection-configuration]
	// Setting up connection configuration
	host := "localhost"
	port := 6379

	cfg := config.NewClientConfiguration().
		WithAddress(&config.NodeAddress{Host: host, Port: port}).
		WithRequestTimeout(5 * time.Second).
		WithUseTLS(false).
		WithDatabaseId(0)

	client, err := glide.NewClient(cfg)
	if err != nil {
		fmt.Println("There was an error: ", err)
		return
	}
	defer client.Close()
	// snippet-end:[connection-configuration]

	res, err := client.Ping(context.Background())
	if err != nil {
		fmt.Println("There was an error: ", err)
		return
	}
	fmt.Printf("Configured client responded: %s\n", res)
}
