# Go examples

Runnable Go code behind the Valkey GLIDE documentation. Each directory under `cmd/` is one `package main` scenario. Every scenario runs in a fresh process against disposable Valkey servers. The module pins `github.com/valkey-io/valkey-glide/go/v2` in `go.mod` and `go.sum`; the checker also requires `gofmt` and `go vet` to pass. Go downloads modules from the network, so on the Amazon network set the proxy variables described in [examples/README.md](../README.md#go-module-proxy), which also shows how to regenerate `go.sum`.

`expected-output.json` lists text that a scenario's standard output must contain. It covers documented code that prints a failure instead of throwing.

Start the environment as described in [examples/README.md](../README.md), then run every Go scenario from `examples/`:

```bash
docker compose exec -T examples-runner node scripts/examples/check.mjs --mode release --language go
```

## Dev mode

Dev mode checks these scenarios against a client prepared from the client repository's `main` branch. The input is a module directory with `go.mod`, the generated `internal/protobuf`, and the native `rustbin/` outputs, used through a `replace` directive in a scratch copy of the project. `scripts/examples/prepare/go.sh` builds it with `make install-build-tools` and `make build` from `valkey-glide/go`.

```bash
cd examples
docker compose run --rm --no-deps examples-runner scripts/examples/prepare/go.sh
docker compose exec -T examples-runner sh -c \
  'node scripts/examples/check.mjs --mode dev --language go $(scripts/examples/prepare/client-arguments.sh .cache/clients go)'
```

See [Release mode and dev mode](../README.md#release-mode-and-dev-mode) for the input rules.
