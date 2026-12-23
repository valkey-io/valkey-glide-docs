# Go examples

Runnable Go code behind the Valkey GLIDE documentation. Each directory under `cmd/` is one `package main` scenario. Every scenario runs in a fresh process against disposable Valkey servers. The module pins `github.com/valkey-io/valkey-glide/go/v2` in `go.mod` and `go.sum`; the checker also requires `gofmt` and `go vet` to pass. Go downloads modules from the network, so on the Amazon network set the proxy variables described in [examples/README.md](../README.md#go-module-proxy), which also shows how to regenerate `go.sum`.

`expected-output.json` lists text that a scenario's standard output must contain. It covers documented code that prints a failure instead of throwing.

Start the environment as described in [examples/README.md](../README.md), then run every Go scenario from `examples/`:

```bash
docker compose exec -T examples-runner node scripts/examples/check.mjs --mode release --language go
```
