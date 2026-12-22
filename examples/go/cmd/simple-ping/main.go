// snippet-start:[simple-ping]
package main

import (
	"context"
	"fmt"
	glide "github.com/valkey-io/valkey-glide/go/v2"
	"github.com/valkey-io/valkey-glide/go/v2/config"
)

func main() {
	host := "localhost"
	port := 6379

	cfg := config.NewClientConfiguration().
		WithAddress(&config.NodeAddress{Host: host, Port: port})

	client, err := glide.NewClient(cfg)
	if err != nil {
		fmt.Println("There was an error: ", err)
		return
	}
	defer client.Close()

	res, err := client.Ping(context.Background())
	if err != nil {
		fmt.Println("There was an error: ", err)
		return
	}
	// Valkey responds with PONG
	fmt.Printf("Connected! Server responded: %s\n", res)
}

// snippet-end:[simple-ping]
